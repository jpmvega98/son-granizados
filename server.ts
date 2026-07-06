/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';

import { initServerDb } from './server/db';
import {
  handleLogin,
  handleGetActiveShift,
  handleGetActiveShifts,
  handleOpenShift,
  handleCloseShift,
  handleConsumeInventory
} from './server/authHandlers';
import {
  handleSaveSale,
  handleCorrectSale,
  handleInventoryPurchase
} from './server/adminOpsHandlers';
import {
  handleGetInventory,
  handleGetAudits,
  handleGetSales,
  handleGetShifts,
  handleGetCorrections,
  handleGetReportsStats,
  handleGetSuppliers,
  handleGetCatalog,
  handleGetPurchases
} from './server/adminReportsHandlers';
import {
  handleInventoryWaste,
  handleLogCourtesy,
  handleGetWastes,
  handleGetCourtesies
} from './server/wasteCourtesyHandlers';
import { requireAuth } from './server/authMiddleware';
import { requireAdmin } from './server/roleMiddleware';
import { handleSync, handleSyncStatus } from './server/syncHandler';
import { initialData } from './server/seeds/initial_data';

const app = express();
const PORT = 3000;

app.use(express.json());

// API Routes
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auth & Shifts
app.post('/api/v1/auth/login', handleLogin);
app.get('/api/v1/turno/activo/:empleadoId', requireAuth, handleGetActiveShift);
app.get('/api/v1/turnos/activos', requireAuth, handleGetActiveShifts);
app.post('/api/v1/turno', requireAuth, handleOpenShift);
app.put('/api/v1/turno/:id/cerrar', requireAuth, handleCloseShift);

// Inventory & Consumption
app.get('/api/v1/inventory', requireAuth, handleGetInventory);
app.post('/api/v1/inventory/consume', requireAuth, handleConsumeInventory);
app.post('/api/v1/inventory/purchase', requireAuth, requireAdmin, handleInventoryPurchase);
app.post('/api/v1/inventory/waste', requireAuth, handleInventoryWaste);

// Sales & Corrections
app.post('/api/v1/sales', requireAuth, handleSaveSale);
app.put('/api/v1/sales/:id', requireAuth, handleCorrectSale);

// Cortesias & Sync
app.post('/api/v1/cortesia', requireAuth, handleLogCourtesy);
app.post('/api/v1/sync', requireAuth, handleSync);
app.get('/api/v1/sync-status', requireAuth, handleSyncStatus);

// Admin Analytics
app.get('/api/v1/audits', requireAuth, requireAdmin, handleGetAudits);
app.get('/api/v1/sales', requireAuth, handleGetSales);
app.get('/api/v1/turnos', requireAuth, handleGetShifts);
app.get('/api/v1/desperdicios', requireAuth, handleGetWastes);
app.get('/api/v1/cortesias', requireAuth, handleGetCourtesies);
app.get('/api/v1/compras', requireAuth, handleGetPurchases);
app.get('/api/v1/corrections', requireAuth, requireAdmin, handleGetCorrections);
app.get('/api/v1/reports/stats', requireAuth, requireAdmin, handleGetReportsStats);
app.get('/api/v1/proveedores', requireAuth, handleGetSuppliers);
app.get('/api/v1/catalog', requireAuth, handleGetCatalog);
app.get('/api/v1/supabase-config', (req, res) => {
  res.json({
    supabaseUrl: process.env.SUPABASE_URL || '',
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY || ''
  });
});
app.get('/api/v1/seed-data', requireAuth, (req, res) => {
  res.json(initialData);
});

// Initialize server DB
initServerDb();

// Pull pre-existing data from Supabase first, then backfill any local data
import { pullFromSupabase, backfillSupabase, startSyncQueueWorker } from './server/supabase';

async function bootstrapDbSync() {
  try {
    await pullFromSupabase();
    await backfillSupabase();
    startSyncQueueWorker(); // [SRE-REVISOR] Start background sync queue worker for failures
  } catch (err) {
    console.error('[Supabase Bootstrap Error] on boot:', err);
  }
}
bootstrapDbSync();

// Vite integration middleware
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
