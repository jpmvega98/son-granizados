/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { User, Turno, InventarioItem, Venta } from '../../types';

export interface DashboardStats {
  salesToday: number;
  desperdiciosCount: number;
  salesTodayBreakdown: {
    efectivo: number;
    nequi: number;
    transferencia: number;
    otro: number;
  };
  orderTypeBreakdown: {
    local: number;
    paraLlevar: number;
    domicilio: number;
  };
  shiftSalesMap: Record<string, number>;
  recentSales: Venta[];
  activeShifts: Turno[];
  inventoryAlerts: InventarioItem[];
  syncQueueCount: number;
  unsyncedCount?: number;
}

export interface DashboardAdminProps {
  user: User;
  onLogout: () => void;
  onNavigate: (view: 'pos' | 'inventory' | 'promotions' | 'combos' | 'auditoria' | 'reports' | 'employees' | 'suppliers' | 'api_docs' | 'tests_runner' | 'catalog') => void;
}
