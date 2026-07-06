/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { db } from '../db';
import { Venta, Desperdicio, Cortesia, Turno } from '../types';
import { apiFetch, getAuthToken } from './apiClient';

export interface SyncOperation {
  id: string;
  type: 'venta' | 'turno_abrir' | 'turno_cerrar' | 'desperdicio' | 'cortesia' | 'compra' | 'proveedor' | 'proveedor_eliminar' | 'sabor' | 'sabor_eliminar' | 'tamano' | 'tamano_eliminar' | 'topping' | 'topping_eliminar' | 'producto' | 'producto_eliminar' | 'receta' | 'empleado' | 'empleado_eliminar';
  data: any;
  timestamp: string;
}

const SYNC_QUEUE_KEY = 'granizados_sync_queue';

export function getSyncQueue(): SyncOperation[] {
  try {
    const queue = localStorage.getItem(SYNC_QUEUE_KEY);
    return queue ? JSON.parse(queue) : [];
  } catch (e) {
    return [];
  }
}

export function saveSyncQueue(queue: SyncOperation[]) {
  localStorage.setItem(SYNC_QUEUE_KEY, JSON.stringify(queue));
}

export function addToSyncQueue(type: SyncOperation['type'], data: any) {
  const queue = getSyncQueue();
  const newOp: SyncOperation = {
    id: `${type}-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
    type,
    data,
    timestamp: new Date().toISOString()
  };
  queue.push(newOp);
  saveSyncQueue(queue);

  // Dispatch custom event to let components know sync queue changed
  window.dispatchEvent(new Event('sync_queue_updated'));
}

// Helper to pull entire catalog and menu structure from server with strategic caching
export async function pullCatalogFromServer(force?: boolean): Promise<void> {
  if (!navigator.onLine) {
    console.log('[Cache] Offline - using local IndexedDB data cache.');
    return; // Silent bypass if offline
  }

  const now = Date.now();
  const CACHE_24H = 24 * 60 * 60 * 1000;
  const CACHE_5M = 5 * 60 * 1000;

  const lastCatalogTime = Number(localStorage.getItem('granizados_cache_catalog_time') || '0');
  const lastLiveTime = Number(localStorage.getItem('granizados_cache_live_time') || '0');

  const needCatalog = force || (now - lastCatalogTime) >= CACHE_24H;
  const needLive = force || (now - lastLiveTime) >= CACHE_5M;

  if (!needCatalog && !needLive) {
    console.log('[Cache] Both catalog (24h) and live data (5m) caches are fresh. Skipping fetch.');
    return;
  }

  try {
    // 1. Live Data: Inventario (5 minutes cache)
    if (needLive) {
      console.log('[Cache] Live data cache expired. Pulling fresh inventory...');
      const res = await apiFetch('/api/v1/inventory');
      if (res.ok) {
        const inventory = await res.json();
        if (Array.isArray(inventory) && inventory.length > 0) {
          await db.inventario.clear();
          await db.inventario.bulkPut(inventory);
        }
      }

      // Also pull active turnos as part of turnos (5m cache)
      console.log('[Cache] Pulling fresh active shifts...');
      try {
        const resTurnos = await apiFetch('/api/v1/turnos/activos');
        if (resTurnos.ok) {
          const activeShifts = await resTurnos.json();
          if (Array.isArray(activeShifts) && activeShifts.length > 0) {
            // Delete active/open turnos first to avoid stale entries
            await db.turnos.where('estado').equals('Abierto').delete();
            await db.turnos.bulkPut(activeShifts);
          }
        }
      } catch (err) {
        console.warn('Could not fetch active shifts for live cache:', err);
      }
    }

    // 2. Catalog & Live data (employees, users)
    if (needCatalog || needLive) {
      console.log(`[Cache] Pulling catalog (Catalog expired: ${needCatalog}, Live expired: ${needLive})...`);
      const resCat = await apiFetch('/api/v1/catalog');
      if (resCat.ok) {
        const cat = await resCat.json();
        
        // Save catalog tables (24 hours cache)
        if (needCatalog) {
          if (cat.categorias) {
            await db.categorias.clear();
            if (cat.categorias.length > 0) await db.categorias.bulkPut(cat.categorias);
          }
          if (cat.sabores) {
            await db.sabores.clear();
            if (cat.sabores.length > 0) await db.sabores.bulkPut(cat.sabores);
          }
          if (cat.tamanos) {
            await db.tamanos.clear();
            if (cat.tamanos.length > 0) await db.tamanos.bulkPut(cat.tamanos);
          }
          if (cat.toppings) {
            await db.toppings.clear();
            if (cat.toppings.length > 0) await db.toppings.bulkPut(cat.toppings);
          }
          if (cat.productos) {
            await db.productos.clear();
            if (cat.productos.length > 0) await db.productos.bulkPut(cat.productos);
          }
          if (cat.recetas) {
            await db.recetas.clear();
            if (cat.recetas.length > 0) await db.recetas.bulkPut(cat.recetas);
          }
          if (cat.proveedores) {
            await db.proveedores.clear();
            if (cat.proveedores.length > 0) await db.proveedores.bulkPut(cat.proveedores);
          }
          localStorage.setItem('granizados_cache_catalog_time', String(now));
          console.log('[Cache] Catalog cache updated (24h).');
        }

        // Save live tables (5 minutes cache): empleados & users
        if (needLive) {
          if (cat.users) {
            await db.users.clear();
            if (cat.users.length > 0) await db.users.bulkPut(cat.users);
          }
          if (cat.empleados) {
            await db.empleados.clear();
            if (cat.empleados.length > 0) await db.empleados.bulkPut(cat.empleados);
          }
          localStorage.setItem('granizados_cache_live_time', String(now));
          console.log('[Cache] Live members cache updated (5m).');
        }
      }
    }
  } catch (err) {
    console.error('Error pulling full catalog from server with caching:', err);
  }
}

// Fetch past transactions/sales/shifts/waste/gifts from server to keep local DB entirely up-to-date with central store
export async function pullOperationalDataFromServer(): Promise<void> {
  if (!getAuthToken() || !navigator.onLine) return;

  try {
    console.log('[Cache] Pulling operational data from server to Dexie...');
    
    // 1. Pull sales
    const resSales = await apiFetch('/api/v1/sales?limit=1000');
    if (resSales.ok) {
      const salesJson = await resSales.json();
      if (salesJson && Array.isArray(salesJson.data)) {
        // Map string items back to JSON objects if needed
        const sales = salesJson.data.map((v: any) => ({
          ...v,
          items: typeof v.items === 'string' ? JSON.parse(v.items) : v.items,
          domicilio_detalles: typeof v.domicilio_detalles === 'string' ? JSON.parse(v.domicilio_detalles) : v.domicilio_detalles,
          synced: true
        }));
        if (sales.length > 0) {
          await db.ventas.bulkPut(sales);
        }
      }
    }

    // 2. Pull shifts
    const resShifts = await apiFetch('/api/v1/turnos?limit=1000');
    if (resShifts.ok) {
      const shiftsJson = await resShifts.json();
      if (shiftsJson && Array.isArray(shiftsJson.data)) {
        if (shiftsJson.data.length > 0) {
          await db.turnos.bulkPut(shiftsJson.data);
        }
      }
    }

    // 3. Pull wastes (desperdicios)
    const resWastes = await apiFetch('/api/v1/desperdicios');
    if (resWastes.ok) {
      const wastes = await resWastes.json();
      if (Array.isArray(wastes) && wastes.length > 0) {
        await db.desperdicios.bulkPut(wastes);
      }
    }

    // 4. Pull courtesies (cortesias)
    const resCourtesies = await apiFetch('/api/v1/cortesias');
    if (resCourtesies.ok) {
      const courtesies = await resCourtesies.json();
      if (Array.isArray(courtesies) && courtesies.length > 0) {
        await db.cortesias.bulkPut(courtesies);
      }
    }

    // 5. Pull purchases (compras)
    const resPurchases = await apiFetch('/api/v1/compras');
    if (resPurchases.ok) {
      const json = await resPurchases.json();
      const purchasesList = Array.isArray(json) ? json : (json && Array.isArray(json.data) ? json.data : []);
      if (purchasesList.length > 0) {
        const parsedPurchases = purchasesList.map((p: any) => ({
          ...p,
          items: typeof p.items === 'string' ? JSON.parse(p.items) : p.items
        }));
        await db.compras.bulkPut(parsedPurchases);
      }
    }

    // 6. Pull corrections (venta_correcciones)
    try {
      const resCorrections = await apiFetch('/api/v1/corrections?limit=1000');
      if (resCorrections.ok) {
        const json = await resCorrections.json();
        const correctionsList = json && Array.isArray(json.data) ? json.data : [];
        if (correctionsList.length > 0) {
          const parsedCorrections = correctionsList.map((c: any) => ({
            ...c,
            datos_anteriores: typeof c.datos_anteriores === 'string' ? JSON.parse(c.datos_anteriores) : c.datos_anteriores,
            datos_nuevos: typeof c.datos_nuevos === 'string' ? JSON.parse(c.datos_nuevos) : c.datos_nuevos
          }));
          await db.venta_correcciones.bulkPut(parsedCorrections);
        }
      }
    } catch (err) {
      console.warn('Could not pull corrections:', err);
    }

    // 7. Pull audit logs (auditoria)
    try {
      const resAudits = await apiFetch('/api/v1/audits?limit=1000');
      if (resAudits.ok) {
        const json = await resAudits.json();
        const auditsList = json && Array.isArray(json.data) ? json.data : [];
        if (auditsList.length > 0) {
          const parsedAudits = auditsList.map((a: any) => ({
            ...a,
            datos_anteriores: typeof a.datos_anteriores === 'string' ? JSON.parse(a.datos_anteriores) : a.datos_anteriores,
            datos_nuevos: typeof a.datos_nuevos === 'string' ? JSON.parse(a.datos_nuevos) : a.datos_nuevos
          }));
          await db.auditoria.bulkPut(parsedAudits);
        }
      }
    } catch (err) {
      console.warn('Could not pull audit logs:', err);
    }

    console.log('[Cache] Operational data successfully synced from server to local DB.');
  } catch (err) {
    console.error('Error pulling operational data from server:', err);
  }
}

// Perform sync with the server
export async function runSynchronization(): Promise<{ success: boolean; results?: any[]; error?: string }> {
  if (!getAuthToken()) {
    return { success: false, error: 'Usuario no autenticado' };
  }

  if (!navigator.onLine) {
    return { success: false, error: 'No hay conexión a internet' };
  }

  const queue = getSyncQueue();
  if (queue.length === 0) {
    // If empty queue, pull latest inventory, suppliers, and full catalog to keep Dexie in sync
    try {
      await pullCatalogFromServer(true);
      await pullOperationalDataFromServer();
      return { success: true, results: [] };
    } catch (e) {
      return { success: false, error: 'Error al actualizar datos desde el servidor' };
    }
  }

  try {
    const response = await apiFetch('/api/v1/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ syncQueue: queue })
    });

    if (!response.ok) {
      throw new Error(`Servidor retornó código ${response.status}`);
    }

    const result = await response.json();
    if (result.success) {
      // Clear queue on success
      saveSyncQueue([]);
      window.dispatchEvent(new Event('sync_queue_updated'));

      // Pull latest full catalog & operational data to stay completely synced
      await pullCatalogFromServer(true);
      await pullOperationalDataFromServer();

      // Mark all local synchronized sales as synced in Dexie
      const salesInQueue = queue.filter(op => op.type === 'venta');
      for (const saleOp of salesInQueue) {
        await db.ventas.where('id').equals(saleOp.data.id).modify({ synced: true });
      }

      return { success: true, results: result.results };
    } else {
      return { success: false, error: 'El servidor falló la sincronización' };
    }
  } catch (error: any) {
    console.error('Sync error:', error);
    return { success: false, error: error.message || 'Error de red al sincronizar' };
  }
}
