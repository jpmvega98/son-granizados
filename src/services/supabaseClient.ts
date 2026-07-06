import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { db } from '../db';
import { User } from '../types';
import { apiFetch } from './apiClient';

let clientInstance: SupabaseClient | null = null;
let activeChannels: any[] = [];

function parseIfNeeded(val: any) {
  if (typeof val === 'string') {
    try {
      if ((val.startsWith('{') && val.endsWith('}')) || (val.startsWith('[') && val.endsWith(']'))) {
        return JSON.parse(val);
      }
    } catch (e) {
      return val;
    }
  }
  return val;
}

export async function getClient(): Promise<SupabaseClient | null> {
  if (clientInstance) return clientInstance;

  try {
    const res = await apiFetch('/api/v1/supabase-config');
    if (!res.ok) {
      console.error('[Supabase Client] Failed to fetch config from server:', res.status);
      return null;
    }

    const config = await res.json();
    if (!config.supabaseUrl || !config.supabaseAnonKey) {
      console.warn('[Supabase Client] Config empty or missing URL/AnonKey.');
      return null;
    }

    clientInstance = createClient(config.supabaseUrl, config.supabaseAnonKey);
    console.log('[Supabase Client] Client initialized client-side successfully.');
    return clientInstance;
  } catch (err) {
    console.error('[Supabase Client] Setup error:', err);
    return null;
  }
}

export async function startRealtimeSync(user: User): Promise<void> {
  // First clean up any active subscriptions
  stopRealtimeSync();

  const supabase = await getClient();
  if (!supabase) {
    console.warn('[Realtime Sync] Supabase client not available. Skipping real-time subscriptions.');
    return;
  }

  const tables = [
    'users',
    'empleados',
    'turnos',
    'ventas',
    'venta_correcciones',
    'inventario',
    'desperdicios',
    'cortesias',
    'compras',
    'auditoria',
    'proveedores',
    'productos',
    'recetas',
    'categorias',
    'sabores',
    'tamanos',
    'toppings'
  ];

  console.log(`[Realtime Sync] Setting up real-time postgres_changes listeners for user: ${user.nombre} (${user.rol})...`);

  for (const table of tables) {
    try {
      const channel = supabase
        .channel(`public:${table}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table },
          async (payload: any) => {
            console.log(`[Realtime Sync] Event received on table "${table}":`, payload.eventType, payload.new || payload.old);

            const { eventType, new: newRecord, old: oldRecord } = payload;

            // Handle DELETE
            if (eventType === 'DELETE') {
              if (oldRecord && oldRecord.id) {
                try {
                  const dexieTable = db.table(table);
                  if (dexieTable) {
                    await dexieTable.delete(oldRecord.id);
                    console.log(`[Realtime Sync] Deleted id "${oldRecord.id}" from local table "${table}".`);
                  }
                } catch (err) {
                  console.error(`[Realtime Sync] Error deleting from local table "${table}":`, err);
                }
              }
              return;
            }

            // Handle INSERT & UPDATE
            if (newRecord && newRecord.id) {
              // 1. RLS enforcement in UI: Employee should only sync their own turnos and ventas
              if (user.rol === 'Empleado' && (table === 'turnos' || table === 'ventas')) {
                if (table === 'turnos' && newRecord.empleado_id !== user.id) {
                  console.log(`[Realtime Sync] Filtering out row from "${table}" since it belongs to employee ${newRecord.empleado_id} instead of logged user ${user.id}`);
                  return;
                }
                if (table === 'ventas') {
                  const shift = await db.table('turnos').get(newRecord.turno_id);
                  if (shift) {
                    if (shift.empleado_id !== user.id) {
                      console.log(`[Realtime Sync] Filtering out row from "${table}" since its shift ${newRecord.turno_id} belongs to employee ${shift.empleado_id} instead of logged user ${user.id}`);
                      return;
                    }
                  } else {
                    console.log(`[Realtime Sync] Shift ${newRecord.turno_id} not found locally yet. Allowing sale sync to be safe.`);
                  }
                }
              }

              // 2. Normalize properties
              const normalizedRecord = { ...newRecord };
              
              // Mark as synced locally
              normalizedRecord.synced = true;

              // Parse stringified JSON fields to objects for Dexie
              if (table === 'ventas') {
                if (normalizedRecord.items) normalizedRecord.items = parseIfNeeded(normalizedRecord.items);
                if (normalizedRecord.domicilio_detalles) normalizedRecord.domicilio_detalles = parseIfNeeded(normalizedRecord.domicilio_detalles);
              } else if (table === 'compras') {
                if (normalizedRecord.items) normalizedRecord.items = parseIfNeeded(normalizedRecord.items);
              } else if (table === 'venta_correcciones') {
                if (normalizedRecord.datos_anteriores) normalizedRecord.datos_anteriores = parseIfNeeded(normalizedRecord.datos_anteriores);
                if (normalizedRecord.datos_nuevos) normalizedRecord.datos_nuevos = parseIfNeeded(normalizedRecord.datos_nuevos);
              } else if (table === 'auditoria') {
                if (normalizedRecord.datos_nuevos) normalizedRecord.datos_nuevos = parseIfNeeded(normalizedRecord.datos_nuevos);
              }

              try {
                const dexieTable = db.table(table);
                if (dexieTable) {
                  await dexieTable.put(normalizedRecord);
                  console.log(`[Realtime Sync] Put record id "${normalizedRecord.id}" into local table "${table}".`);
                }
              } catch (err) {
                console.error(`[Realtime Sync] Error storing record into local table "${table}":`, err);
              }
            }
          }
        )
        .subscribe((status) => {
          console.log(`[Realtime Sync] Subscription status for "${table}":`, status);
        });

      activeChannels.push(channel);
    } catch (err) {
      console.error(`[Realtime Sync] Failed to register subscription channel for table "${table}":`, err);
    }
  }
}

export function stopRealtimeSync(): void {
  if (activeChannels.length > 0) {
    console.log(`[Realtime Sync] Unsubscribing from ${activeChannels.length} channels...`);
    activeChannels.forEach(channel => {
      try {
        channel.unsubscribe();
      } catch (e) {
        // Safe bypass
      }
    });
    activeChannels = [];
  }
}
