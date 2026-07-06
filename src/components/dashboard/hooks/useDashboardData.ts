/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { db } from '../../../db';
import { getSyncQueue } from '../../../services/syncService';
import { DashboardStats } from '../types';
import { apiFetch } from '../../../services/apiClient';

const initialStats: DashboardStats = {
  salesToday: 0,
  desperdiciosCount: 0,
  salesTodayBreakdown: {
    efectivo: 0,
    nequi: 0,
    transferencia: 0,
    otro: 0
  },
  orderTypeBreakdown: {
    local: 0,
    paraLlevar: 0,
    domicilio: 0
  },
  shiftSalesMap: {},
  recentSales: [],
  activeShifts: [],
  inventoryAlerts: [],
  syncQueueCount: 0
};

// Global Memory Cache for the Dashboard Query (React Query Cache simulation)
interface GlobalQueryCache {
  data: DashboardStats | null;
  lastUpdated: number;
}

const cacheContainer: GlobalQueryCache = {
  data: null,
  lastUpdated: 0,
};

/**
 * Custom hook with SWR (Stale-While-Revalidate) caching mechanism.
 * Instantly yields cached records while performing background index-optimized queries to refresh.
 */
export function useDashboardData() {
  const [data, setData] = useState<DashboardStats>(() => {
    // Return stale data if present in memory (React Query cache lookup)
    return cacheContainer.data || initialStats;
  });
  const [loading, setLoading] = useState(() => {
    // If cache is empty, we must show the skeleton. Otherwise, load in background
    return !cacheContainer.data;
  });
  const [error, setError] = useState<Error | null>(null);

  const loadData = useCallback(async (isBackground = false) => {
    if (!isBackground && !cacheContainer.data) {
      setLoading(true);
    }

    try {
      // 1. Index-Optimized queries using Dexie Index scan
      const shifts = await db.turnos.where('estado').equals('Abierto').toArray();

      // 2. Fetch inventory and check for alerts
      const items = await db.inventario.toArray();
      const alerts = items.filter(item => item.cantidad_actual <= item.cantidad_minima);

      // 3. Load sync queue
      const queueCount = getSyncQueue().length;

      // 4. Compute statistics from local sales for TODAY
      const todayStr = new Date().toISOString().slice(0, 10);
      const allSales = await db.ventas.where('estado').notEqual('Cancelada').toArray();
      const todaySales = allSales.filter(v => v.fecha && v.fecha.startsWith(todayStr));
      
      const sumToday = todaySales.reduce((sum, v) => sum + v.total_final, 0);

      // Compute payment breakdown for today
      let efectivo = 0;
      let nequi = 0;
      let transferencia = 0;
      let otro = 0;
      let local = 0;
      let paraLlevar = 0;
      let domicilio = 0;

      todaySales.forEach(v => {
        if (v.metodo_pago === 'Efectivo') efectivo += v.total_final;
        else if (v.metodo_pago === 'Nequi') nequi += v.total_final;
        else if (v.metodo_pago === 'Transferencia') transferencia += v.total_final;
        else otro += v.total_final;

        if (v.tipo_pedido === 'Local') local++;
        else if (v.tipo_pedido === 'Para llevar') paraLlevar++;
        else if (v.tipo_pedido === 'Domicilio') domicilio++;
      });

      // Compute sales per active shift (Index optimized query per open shift)
      const shiftSales: Record<string, number> = {};
      for (const s of shifts) {
        const shiftSalesList = allSales.filter(v => v.turno_id === s.id);
        shiftSales[s.id] = shiftSalesList.reduce((sum, v) => sum + v.total_final, 0);
      }

      // Sort sales using fast timestamp key comparison
      const sortedSales = [...allSales].sort((a, b) => b.created_at.localeCompare(a.created_at));
      const topSales = sortedSales.slice(0, 50); // Fetch top 50 to accommodate client virtualization

      // 5. Desperdicios count
      const despList = await db.desperdicios.toArray();

      // 6. Fetch unsynced count from server
      let unsyncedCount = 0;
      try {
        const syncStatusRes = await apiFetch('/api/v1/sync-status');
        if (syncStatusRes.ok) {
          const syncStatusJson = await syncStatusRes.json();
          unsyncedCount = syncStatusJson.unsynced_count || 0;
        }
      } catch (err) {
        console.error("Failed to fetch sync status:", err);
      }

      const freshStats: DashboardStats = {
        salesToday: sumToday,
        desperdiciosCount: despList.length,
        salesTodayBreakdown: { efectivo, nequi, transferencia, otro },
        orderTypeBreakdown: { local, paraLlevar, domicilio },
        shiftSalesMap: shiftSales,
        recentSales: topSales,
        activeShifts: shifts,
        inventoryAlerts: alerts,
        syncQueueCount: queueCount,
        unsyncedCount
      };

      // Write to Query Cache
      cacheContainer.data = freshStats;
      cacheContainer.lastUpdated = Date.now();

      setData(freshStats);
      setError(null);
    } catch (err) {
      console.error("Failed to load dashboard statistics:", err);
      setError(err as Error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // If we have cached data, trigger a silent background revalidation (stale-while-revalidate)
    const isBackground = !!cacheContainer.data;
    loadData(isBackground);

    const handleQueueUpdate = () => {
      setData(prev => ({
        ...prev,
        syncQueueCount: getSyncQueue().length
      }));
    };

    const handleDbUpdate = () => {
      loadData(true);
    };

    window.addEventListener('sync_queue_updated', handleQueueUpdate);
    window.addEventListener('dexie_db_updated', handleDbUpdate);
    return () => {
      window.removeEventListener('sync_queue_updated', handleQueueUpdate);
      window.removeEventListener('dexie_db_updated', handleDbUpdate);
    };
  }, [loadData]);

  const refresh = useCallback(() => {
    loadData(true);
  }, [loadData]);

  return { data, loading, error, refresh };
}
