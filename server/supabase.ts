import { createClient } from '@supabase/supabase-js';
import 'dotenv/config';
import { getDb } from './db';

export interface PullError {
  table: string;
  recordId?: string;
  error: string;
  timestamp: string;
}

export const latestPullErrors: PullError[] = [];

export function recordPullError(table: string, recordId: string | undefined, error: string) {
  latestPullErrors.push({
    table,
    recordId,
    error,
    timestamp: new Date().toISOString()
  });
  if (latestPullErrors.length > 100) {
    latestPullErrors.shift();
  }
}


const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

let supabase: any = null;
const missingRemoteTables = new Set<string>();

function isMissingTableError(error: any): boolean {
  if (!error) return false;
  const msg = typeof error === 'string' ? error : (error.message || '');
  const code = error.code || '';
  return code === 'PGRST205' || code === '42P01' || msg.includes('Could not find the table') || msg.includes('relation does not exist') || msg.includes('does not exist');
}

if (supabaseUrl && supabaseAnonKey) {
  try {
    supabase = createClient(supabaseUrl, supabaseAnonKey);
    console.log('[Supabase] Client initialized successfully.');
  } catch (err) {
    console.error('[Supabase] Initialization error:', err);
  }
} else {
  console.warn('[Supabase] Warning: SUPABASE_URL or SUPABASE_ANON_KEY is missing in environment variables.');
}

export function resetMissingRemoteTables() {
  missingRemoteTables.clear();
  console.log('[Supabase Sync] Cleared missingRemoteTables cache.');
}

export function resetFailedSyncCounts() {
  try {
    const db = getDb();
    for (const table of TABLES_TO_SYNC) {
      try {
        const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
        if (!tableExists) continue;
        
        // Reset retry_count to 1 for all unsynced records
        const result = db.prepare(`UPDATE ${table} SET retry_count = 1 WHERE synced_at IS NULL AND retry_count > 0`).run();
        if (result.changes > 0) {
          console.log(`[Supabase Sync] Reset retry_count to 1 for ${result.changes} unsynced records in table "${table}".`);
        }
      } catch (e: any) {
        // ignore
      }
    }
    
    // Also reset intentos to 1 for sync_pending items
    const pendingResult = db.prepare('UPDATE sync_pending SET intentos = 1 WHERE intentos >= 3').run();
    if (pendingResult.changes > 0) {
      console.log(`[Supabase Sync] Reset intentos to 1 for ${pendingResult.changes} items in sync_pending.`);
    }
  } catch (err: any) {
    console.error('[Supabase Sync] Error resetting failed sync counts:', err.message);
  }
}

export function getSupabaseClient() {
  return supabase;
}

function parseIfJson(val: any) {
  if (typeof val === 'string') {
    try {
      // If it looks like JSON array or object, parse it
      if ((val.startsWith('{') && val.endsWith('}')) || (val.startsWith('[') && val.endsWith(']'))) {
        return JSON.parse(val);
      }
    } catch (e) {
      return val;
    }
  }
  return val;
}

function prepareRecordForSupabase(table: string, record: any) {
  const data = { ...record };
  
  // Strip SQLite-only synchronization columns so they do not cause schema mismatch errors in Supabase
  delete data.synced;
  delete data.retry_count;
  delete data.last_sync_error;
  delete data.synced_at;
  delete data.updated_at;
  
  // Parse boolean-like values as 1 or 0 integers to match database schema columns if present
  if ('require_inventario' in data) {
    data.require_inventario = (data.require_inventario === true || data.require_inventario === 1 || data.require_inventario === 'true' || data.require_inventario === '1') ? 1 : 0;
  }

  // Handle known JSON/JSONB fields so PostgreSQL receives actual objects/arrays
  if (table === 'ventas') {
    if (data.items) data.items = parseIfJson(data.items);
    if (data.domicilio_detalles) data.domicilio_detalles = parseIfJson(data.domicilio_detalles);
    
    // Automatically populate empleado_id from the corresponding shift (turno) to support direct references or RLS in Supabase
    if (!data.empleado_id && data.turno_id) {
      try {
        const db = getDb();
        const shift = db.prepare('SELECT empleado_id FROM turnos WHERE id = ?').get(data.turno_id) as any;
        if (shift) {
          data.empleado_id = shift.empleado_id;
        }
      } catch (err: any) {
        console.error('[Supabase Prep] Error fetching shift to auto-populate empleado_id:', err.message || err);
      }
    }
  } else if (table === 'compras') {
    if (data.items) data.items = parseIfJson(data.items);
  } else if (table === 'venta_correcciones') {
    if (data.datos_anteriores) data.datos_anteriores = parseIfJson(data.datos_anteriores);
    if (data.datos_nuevos) data.datos_nuevos = parseIfJson(data.datos_nuevos);
  } else if (table === 'auditoria') {
    if (data.datos_nuevos) data.datos_nuevos = parseIfJson(data.datos_nuevos);
  }

  return data;
}

/**
 * Enqueue a failed synchronization operation into SQLite sync_pending table.
 * [SRE-REVISOR] Saves failed transactions to guarantee zero-loss of data.
 */
export function queueFailedSync(table: string, recordId: string, action: 'upsert' | 'delete', data: any, errorMsg: string) {
  try {
    const db = getDb();
    const existing = db.prepare('SELECT id, intentos FROM sync_pending WHERE tabla = ? AND registro_id = ? AND accion = ?').get(table, recordId, action) as any;
    
    const now = new Date().toISOString();
    if (existing) {
      db.prepare('UPDATE sync_pending SET intentos = ?, ultimo_error = ?, datos = ?, created_at = ? WHERE id = ?')
        .run(existing.intentos + 1, errorMsg, data ? JSON.stringify(data) : null, now, existing.id);
    } else {
      db.prepare('INSERT INTO sync_pending (tabla, registro_id, accion, datos, intentos, ultimo_error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .run(table, recordId, action, data ? JSON.stringify(data) : null, 1, errorMsg, now);
    }
    console.log(`[Sync Queue] Queued failed sync for table "${table}", id "${recordId}".`);
  } catch (err: any) {
    console.error('[Sync Queue] Error queuing failed sync:', err.message || err);
  }
}

let isProcessingSyncQueue = false;

/**
 * Process all items currently pending in the sync_pending queue.
 * [SRE-REVISOR] Background processor to safely replay failed synchronizations in chronological order.
 */
export async function processSyncQueue(): Promise<void> {
  if (!supabase) return;
  if (isProcessingSyncQueue) {
    console.log('[Sync Queue Guard] processSyncQueue is already running. Skipping concurrent run.');
    return;
  }
  isProcessingSyncQueue = true;
  
  try {
    const db = getDb();
    const pendingItems = db.prepare('SELECT * FROM sync_pending ORDER BY id ASC LIMIT 50').all() as any[];
    if (pendingItems.length === 0) return;
    
    console.log(`[Sync Queue Worker] Processing ${pendingItems.length} pending items...`);
    
    for (const item of pendingItems) {
      if (missingRemoteTables.has(item.tabla)) {
        continue;
      }
      let success = false;
      let errorDetails = '';
      
      try {
        if (item.accion === 'upsert') {
          const payload = JSON.parse(item.datos);
          const formattedRecord = prepareRecordForSupabase(item.tabla, payload);
          const { error } = await supabase.from(item.tabla).upsert(formattedRecord, { onConflict: 'id' });
          if (!error) {
            success = true;
          } else {
            errorDetails = JSON.stringify(error);
          }
        } else if (item.accion === 'delete') {
          const { error } = await supabase.from(item.tabla).delete().eq('id', item.registro_id);
          if (!error) {
            success = true;
          } else {
            errorDetails = JSON.stringify(error);
          }
        }
      } catch (err: any) {
        errorDetails = err.message || String(err);
      }
      
      if (success) {
        db.prepare('DELETE FROM sync_pending WHERE id = ?').run(item.id);
        updateLocalSyncStatus(item.tabla, item.registro_id, true);
        console.log(`[Sync Queue Worker] Successfully synced pending item id "${item.registro_id}" for table "${item.tabla}".`);
      } else {
        if (isMissingTableError(errorDetails) || isMissingTableError(item.ultimo_error)) {
          missingRemoteTables.add(item.tabla);
          console.warn(`[Sync Queue Worker] Detected missing table "${item.tabla}" on Supabase. Added to missingRemoteTables cache and skipping subsequent retries.`);
        }
        db.prepare('UPDATE sync_pending SET intentos = intentos + 1, ultimo_error = ? WHERE id = ?')
          .run(errorDetails, item.id);
        updateLocalSyncStatus(item.tabla, item.registro_id, false, errorDetails);
        if (!missingRemoteTables.has(item.tabla)) {
          console.warn(`[Sync Queue Worker] Failed to sync pending item id "${item.registro_id}" for table "${item.tabla}". Attempt ${item.intentos + 1}.`);
        }
      }
    }
  } catch (err: any) {
    console.error('[Sync Queue Worker] Error in worker processing loop:', err.message || err);
  } finally {
    isProcessingSyncQueue = false;
  }
}

const TABLES_TO_SYNC = [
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

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error('Timeout waiting for Supabase confirmation')), timeoutMs)
    )
  ]);
}

export function updateLocalSyncStatus(table: string, id: string, success: boolean, errorMsg?: string) {
  try {
    const db = getDb();
    const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
    if (!tableExists) return;

    if (success) {
      const columnsInfo = db.prepare(`PRAGMA table_info(${table})`).all() as any[];
      const hasSyncedCol = columnsInfo.some(c => c.name === 'synced');
      if (hasSyncedCol) {
        db.prepare(`UPDATE ${table} SET synced_at = ?, synced = 1, retry_count = 0, last_sync_error = NULL WHERE id = ?`)
          .run(new Date().toISOString(), id);
      } else {
        db.prepare(`UPDATE ${table} SET synced_at = ?, retry_count = 0, last_sync_error = NULL WHERE id = ?`)
          .run(new Date().toISOString(), id);
      }
    } else {
      const record = db.prepare(`SELECT retry_count FROM ${table} WHERE id = ?`).get(id) as any;
      if (record) {
        const currentRetry = (record.retry_count !== null) ? record.retry_count : 0;
        const newRetry = currentRetry + 1;
        const statusText = newRetry > 3 ? 'manual_review_needed' : String(newRetry);
        
        db.prepare(`UPDATE ${table} SET retry_count = ?, last_sync_error = ?, synced_at = NULL WHERE id = ?`)
          .run(newRetry, `${errorMsg || 'Unknown sync error'} (Status: ${statusText})`, id);
      }
    }
  } catch (err: any) {
    console.error(`[DB Sync Status] Error updating sync status for ${table} / ${id}:`, err.message);
  }
}

export function batchUpdateLocalSyncStatus(table: string, updates: { id: string; success: boolean; errorMsg?: string }[]) {
  try {
    const db = getDb();
    const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
    if (!tableExists) return;

    const columnsInfo = db.prepare(`PRAGMA table_info(${table})`).all() as any[];
    const hasSyncedCol = columnsInfo.some(c => c.name === 'synced');

    const stmtSuccess = hasSyncedCol
      ? db.prepare(`UPDATE ${table} SET synced_at = ?, synced = 1, retry_count = 0, last_sync_error = NULL WHERE id = ?`)
      : db.prepare(`UPDATE ${table} SET synced_at = ?, retry_count = 0, last_sync_error = NULL WHERE id = ?`);

    const stmtFailQuery = db.prepare(`SELECT retry_count FROM ${table} WHERE id = ?`);
    const stmtFailUpdate = db.prepare(`UPDATE ${table} SET retry_count = ?, last_sync_error = ?, synced_at = NULL WHERE id = ?`);

    db.transaction(() => {
      const now = new Date().toISOString();
      for (const update of updates) {
        if (update.success) {
          stmtSuccess.run(now, update.id);
        } else {
          const record = stmtFailQuery.get(update.id) as any;
          if (record) {
            const currentRetry = (record.retry_count !== null) ? record.retry_count : 0;
            const newRetry = currentRetry + 1;
            const statusText = newRetry > 3 ? 'manual_review_needed' : String(newRetry);
            stmtFailUpdate.run(newRetry, `${update.errorMsg || 'Unknown sync error'} (Status: ${statusText})`, update.id);
          }
        }
      }
    })();
  } catch (err: any) {
    console.error(`[DB Sync Status] Error in batch update sync status for ${table}:`, err.message);
  }
}

async function checkAndResolveConflict(table: string, record: any): Promise<{ overwrite: boolean; serverRecord?: any }> {
  if (!record.id || !record.updated_at) {
    return { overwrite: true };
  }
  try {
    const { data: serverRecord, error } = await supabase
      .from(table)
      .select('*')
      .eq('id', record.id)
      .maybeSingle();

    if (error || !serverRecord) {
      return { overwrite: true };
    }

    const serverUpdated = serverRecord.updated_at ? new Date(serverRecord.updated_at).getTime() : 0;
    const localUpdated = record.updated_at ? new Date(record.updated_at).getTime() : 0;

    if (serverUpdated > localUpdated) {
      console.warn(`[Sync Conflict] Conflict on table "${table}" ID "${record.id}". Server record is newer. Using last-write-wins: Server Wins.`);
      
      const db = getDb();
      db.prepare(`
        INSERT OR REPLACE INTO sync_conflicts (id, tabla, registro_id, datos_locales, datos_servidor, fecha, resuelto)
        VALUES (?, ?, ?, ?, ?, ?, 0)
      `).run(
        `conf-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        table,
        record.id,
        JSON.stringify(record),
        JSON.stringify(serverRecord),
        new Date().toISOString()
      );

      // Update local record to match server record to stay in sync
      try {
        const columnsInfo = db.prepare(`PRAGMA table_info(${table})`).all() as any[];
        const validColumns = columnsInfo.map(c => c.name);
        const updateFields: string[] = [];
        const updateValues: any[] = [];
        for (const col of validColumns) {
          if (col !== 'id' && col in serverRecord) {
            let val = serverRecord[col];
            if (typeof val === 'object' && val !== null) {
              val = JSON.stringify(val);
            }
            updateFields.push(`${col} = ?`);
            updateValues.push(val);
          }
        }
        if (updateFields.length > 0) {
          db.prepare(`UPDATE ${table} SET ${updateFields.join(', ')} WHERE id = ?`).run(...updateValues, record.id);
        }
      } catch (e) {
        console.error('[Sync Conflict] Failed to sync local record with server record:', e);
      }

      return { overwrite: false, serverRecord };
    } else if (localUpdated > serverUpdated) {
      console.log(`[Sync Conflict] Conflict on table "${table}" ID "${record.id}". Local record is newer. Using last-write-wins: Local Wins.`);
      
      const db = getDb();
      db.prepare(`
        INSERT OR REPLACE INTO sync_conflicts (id, tabla, registro_id, datos_locales, datos_servidor, fecha, resuelto)
        VALUES (?, ?, ?, ?, ?, ?, 0)
      `).run(
        `conf-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        table,
        record.id,
        JSON.stringify(record),
        JSON.stringify(serverRecord),
        new Date().toISOString()
      );

      return { overwrite: true, serverRecord };
    }
  } catch (err) {
    console.error('[Sync Conflict Check] Error checking conflicts:', err);
  }
  return { overwrite: true };
}

export async function retryFailedSyncs() {
  if (!supabase) return;
  const db = getDb();

  console.log('[Retry Worker] Checking for records with pending retries...');
  for (const table of TABLES_TO_SYNC) {
    try {
      const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
      if (!tableExists) continue;

      // Select records with retry_count > 0 and retry_count <= 3
      const records = db.prepare(`SELECT * FROM ${table} WHERE retry_count > 0 AND retry_count <= 3`).all() as any[];
      if (records.length === 0) continue;

      console.log(`[Retry Worker] Found ${records.length} records to retry in table "${table}".`);
      for (const record of records) {
        console.log(`[Retry Worker] Retrying sync for ${table} record ID ${record.id} (Current attempt: ${record.retry_count})`);
        const res = await syncRecordToSupabase(table, record);
        if (res.success) {
          console.log(`[Retry Worker] Successfully synced record ID ${record.id} on retry.`);
        } else {
          console.warn(`[Retry Worker] Retry failed for record ID ${record.id}:`, res.error);
        }
      }
    } catch (err: any) {
      console.error(`[Retry Worker] Error retrying syncs for table "${table}":`, err.message);
    }
  }
}

let isWorkerRunning = false;
let isRetryWorkerRunning = false;
/**
 * Starts background sync retry loop.
 */
export function startSyncQueueWorker() {
  if (!supabase) {
    console.warn('[Sync Queue Worker] Supabase is not configured. Worker will not start.');
    return;
  }
  
  // Run every 30 seconds
  setInterval(async () => {
    if (isWorkerRunning) return;
    isWorkerRunning = true;
    try {
      await processSyncQueue();
    } catch (err) {
      // safe ignore
    } finally {
      isWorkerRunning = false;
    }
  }, 30000);

  // Run failed transaction column-based retries every 30 seconds
  setInterval(async () => {
    if (isRetryWorkerRunning) return;
    isRetryWorkerRunning = true;
    try {
      await retryFailedSyncs();
    } catch (err) {
      // safe ignore
    } finally {
      isRetryWorkerRunning = false;
    }
  }, 30000);
  
  console.log('[Sync Queue Worker] Workers initialized: SyncQueue (every 30s), RetryFailedSyncs (every 30s).');
}

/**
 * Helper to execute a Supabase database operation with exponential backoff retry.
 * [SRE-REVISOR] Prevents synchronicity dropouts on transient network/gateway issues.
 */
async function executeWithRetry(
  operation: () => Promise<{ error?: any; status?: number }>,
  retries = 3,
  delay = 1000
): Promise<{ success: boolean; error?: any }> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const { error, status } = await operation();
      if (!error) {
        return { success: true };
      }

      // Identify transient status codes (network loss, rate limiting, server gateway overload)
      const isTransient = !status || [429, 500, 502, 503, 504].includes(status);
      if (!isTransient || attempt === retries) {
        return { success: false, error };
      }

      const backoff = delay * Math.pow(2, attempt - 1);
      console.warn(`[Supabase Sync] Attempt ${attempt} failed with status ${status || 'unknown'}. Retrying in ${backoff}ms...`);
      await new Promise(resolve => setTimeout(resolve, backoff));
    } catch (err: any) {
      if (attempt === retries) {
        return { success: false, error: err.message || err };
      }
      const backoff = delay * Math.pow(2, attempt - 1);
      console.warn(`[Supabase Sync] Attempt ${attempt} threw exception. Retrying in ${backoff}ms...`, err);
      await new Promise(resolve => setTimeout(resolve, backoff));
    }
  }
  return { success: false, error: 'Maximum retry attempts reached' };
}

/**
 * Upserts a single record to a Supabase table.
 * [SRE-REVISOR] Uses executeWithRetry to guarantee sync completion. If it fails, queues in SQLite.
 */
export async function syncRecordToSupabase(table: string, record: any): Promise<{ success: boolean; error?: any }> {
  if (!supabase) {
    return { success: false, error: 'Supabase client not initialized' };
  }

  if (missingRemoteTables.has(table)) {
    return { success: false, error: `Table "${table}" is missing on remote Supabase` };
  }

  // Conflict handling
  const conflictRes = await checkAndResolveConflict(table, record);
  if (!conflictRes.overwrite) {
    updateLocalSyncStatus(table, record.id, true);
    return { success: true };
  }

  const formattedRecord = prepareRecordForSupabase(table, record);
  console.log(`[Supabase] Syncing single record to table "${table}" with id:`, record.id);

  try {
    const res = await withTimeout(
      executeWithRetry(() => 
        supabase
          .from(table)
          .upsert(formattedRecord, { onConflict: 'id' })
      ),
      5000
    );

    if (!res.success && isMissingTableError(res.error)) {
      missingRemoteTables.add(table);
      console.warn(`[Supabase Sync] Added missing table "${table}" to cache dynamically.`);
    }

    updateLocalSyncStatus(table, record.id, res.success, res.error ? JSON.stringify(res.error) : undefined);
    if (!res.success) {
      queueFailedSync(table, record.id, 'upsert', record, String(res.error?.message || res.error));
    }
    return res;
  } catch (err: any) {
    if (isMissingTableError(err)) {
      missingRemoteTables.add(table);
    }
    updateLocalSyncStatus(table, record.id, false, err.message || String(err));
    queueFailedSync(table, record.id, 'upsert', record, err.message || String(err));
    return { success: false, error: err };
  }
}

/**
 * Bulk upserts multiple records to a Supabase table.
 * [SRE-REVISOR] Uses executeWithRetry. If bulk upsert fails, queues each record individually.
 */
export async function syncRecordsToSupabase(table: string, records: any[]): Promise<{ success: boolean; error?: any }> {
  if (!supabase) {
    return { success: false, error: 'Supabase client not initialized' };
  }
  if (!records || records.length === 0) {
    return { success: true };
  }

  if (missingRemoteTables.has(table)) {
    return { success: false, error: `Table "${table}" is missing on remote Supabase` };
  }

  // Filter records based on conflict check
  const allowedRecords: any[] = [];
  const initialUpdates: { id: string; success: boolean }[] = [];
  
  for (const record of records) {
    const conflictRes = await checkAndResolveConflict(table, record);
    if (conflictRes.overwrite) {
      allowedRecords.push(record);
    } else {
      initialUpdates.push({ id: record.id, success: true });
    }
  }

  if (initialUpdates.length > 0) {
    batchUpdateLocalSyncStatus(table, initialUpdates);
  }

  if (allowedRecords.length === 0) {
    return { success: true };
  }

  const formattedRecords = allowedRecords.map(r => prepareRecordForSupabase(table, r));
  console.log(`[Supabase] Bulk syncing ${allowedRecords.length} records to table "${table}"`);

  try {
    const res = await withTimeout(
      executeWithRetry(() => 
        supabase
          .from(table)
          .upsert(formattedRecords, { onConflict: 'id' })
      ),
      5000
    );

    if (!res.success && isMissingTableError(res.error)) {
      missingRemoteTables.add(table);
      console.warn(`[Supabase Sync] Added missing table "${table}" to cache dynamically.`);
    }

    const finalUpdates = allowedRecords.map(record => ({
      id: record.id,
      success: res.success,
      errorMsg: res.error ? JSON.stringify(res.error) : undefined
    }));
    batchUpdateLocalSyncStatus(table, finalUpdates);

    if (!res.success) {
      console.warn(`[Supabase] Bulk sync for "${table}" failed. Enqueueing ${allowedRecords.length} items to sync queue individually.`);
      const errorMsg = String(res.error?.message || res.error);
      for (const record of allowedRecords) {
        queueFailedSync(table, record.id, 'upsert', record, errorMsg);
      }
    }
    return res;
  } catch (err: any) {
    if (isMissingTableError(err)) {
      missingRemoteTables.add(table);
    }
    const errorUpdates = allowedRecords.map(record => ({
      id: record.id,
      success: false,
      errorMsg: err.message || String(err)
    }));
    batchUpdateLocalSyncStatus(table, errorUpdates);

    for (const record of allowedRecords) {
      queueFailedSync(table, record.id, 'upsert', record, err.message || String(err));
    }
    return { success: false, error: err };
  }
}

/**
 * Backfills any existing SQLite data to Supabase.
 * Runs asynchronously on server boot to make sure any previously offline
 * or pre-existing SQLite rows are synced.
 */
export async function backfillSupabase() {
  if (!supabase) {
    console.warn('[Supabase Backfill] Supabase client not initialized. Skipping backfill.');
    return;
  }

  console.log('[Supabase Backfill] Starting automatic backfill of all local SQLite data to Supabase...');
  try {
    const { getDb } = await import('./db');
    const db = getDb();

    const tables = [
      'users',
      'categorias',
      'tamanos',
      'toppings',
      'proveedores',
      'inventario',
      'empleados',
      'turnos',
      'sabores',
      'productos',
      'recetas',
      'ventas',
      'venta_correcciones',
      'desperdicios',
      'cortesias',
      'compras',
      'auditoria'
    ];

    for (const table of tables) {
      if (missingRemoteTables.has(table)) {
        console.log(`[Supabase Backfill] Skipping table "${table}" because it is missing on the remote Supabase schema.`);
        continue;
      }
      try {
        // Check if table exists in SQLite
        const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
        if (!tableExists) {
          console.log(`[Supabase Backfill] SQLite table "${table}" does not exist yet. Skipping.`);
          continue;
        }

        const records = db.prepare(`SELECT * FROM ${table}`).all();
        if (records && records.length > 0) {
          console.log(`[Supabase Backfill] Found ${records.length} records in SQLite table "${table}". Syncing to Supabase...`);
          const { success, error } = await syncRecordsToSupabase(table, records);
          if (success) {
            console.log(`[Supabase Backfill] Successfully synced table "${table}" to Supabase.`);
          } else {
            console.error(`[Supabase Backfill] Failed to sync table "${table}" to Supabase:`, error);
          }
        } else {
          console.log(`[Supabase Backfill] No local records found for table "${table}".`);
        }
      } catch (tableErr: any) {
        console.error(`[Supabase Backfill] Error backfilling table "${table}":`, tableErr.message || tableErr);
      }
    }
    console.log('[Supabase Backfill] Finished automatic backfill of local data to Supabase.');
  } catch (err: any) {
    console.error('[Supabase Backfill] General backfill error:', err.message || err);
  }
}

/**
 * Helper to pull a single table from Supabase with pagination, delay, and custom deduplication.
 */
export async function pullSingleTable(db: any, table: string, filterUserId?: string): Promise<void> {
  if (missingRemoteTables.has(table)) {
    console.log(`[Supabase Pull] Table "${table}" is missing on remote Supabase. Skipping pull.`);
    return;
  }
  // Verify table exists locally
  const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
  if (!tableExists) {
    console.log(`[Supabase Pull] Local table "${table}" does not exist yet. Skipping.`);
    return;
  }

  // Fetch columns of local table to filter out mismatching properties
  const columnsInfo = db.prepare(`PRAGMA table_info(${table})`).all() as any[];
  const validColumns = columnsInfo.map(c => c.name);

  // Pre-pull employee shifts from Supabase to ensure they exist locally before filtering sales
  if (filterUserId && table === 'ventas') {
    try {
      console.log(`[Supabase Pull] Pre-pulling turnos for employee ${filterUserId} to resolve ventas dependencies...`);
      await pullSingleTable(db, 'turnos', filterUserId);
    } catch (turnosPullErr: any) {
      console.error(`[Supabase Pull] Error pre-pulling turnos for employee ${filterUserId}:`, turnosPullErr.message || turnosPullErr);
    }
  }

  let offset = 0;
  const limit = 1000;
  let hasMore = true;
  let totalFetched = 0;

  while (hasMore) {
    console.log(`[Supabase Pull] Querying Supabase for table "${table}" (offset: ${offset}, limit: ${limit}, filterUserId: ${filterUserId || 'none'})...`);
    
    let query = supabase.from(table).select('*');
    if (filterUserId) {
      if (table === 'turnos') {
        query = query.eq('empleado_id', filterUserId);
      } else if (table === 'ventas') {
        const localShifts = db.prepare('SELECT id FROM turnos WHERE empleado_id = ?').all(filterUserId) as { id: string }[];
        const shiftIds = localShifts.map(s => s.id);
        if (shiftIds.length > 0) {
          query = query.in('turno_id', shiftIds);
        } else {
          console.log(`[Supabase Pull] No local turnos found for employee ${filterUserId}. Skipping pulling sales.`);
          return;
        }
      }
    }

    const { data, error } = await query.range(offset, offset + limit - 1);

    if (error) {
      if (isMissingTableError(error)) {
        console.warn(`[Supabase Pull] Table "${table}" is not present in the remote Supabase schema yet. Skipping pull.`);
        missingRemoteTables.add(table);
        return;
      }

      const errorMsg = `Supabase pull error: ${JSON.stringify(error)}`;
      console.error(`
======================================================================
[SUPABASE TABLE FETCH ERROR]
Table: "${table}"
Offset: ${offset}
Error Details: ${errorMsg}
======================================================================
`);
      recordPullError(table, undefined, errorMsg);
      throw error;
    }

    if (data && data.length > 0) {
      totalFetched += data.length;
      console.log(`[Supabase Pull] Fetched ${data.length} records for "${table}". Syncing into local SQLite...`);
      
      for (const row of data) {
        try {
          db.transaction(() => {
            const filteredRow: any = {};
            for (const col of validColumns) {
              if (col in row) {
                let val = row[col];
                // Convert boolean back to integer for SQLite if necessary
                if (col === 'synced' && (val === true || val === 'true')) {
                  val = 1;
                } else if (col === 'synced' && (val === false || val === 'false')) {
                  val = 0;
                }
                if (col === 'require_inventario' && (val === true || val === 'true')) {
                  val = 1;
                } else if (col === 'require_inventario' && (val === false || val === 'false')) {
                  val = 0;
                }
                
                // If it's an object/array, stringify for SQLite
                if (val !== null && typeof val === 'object') {
                  val = JSON.stringify(val);
                }
                filteredRow[col] = val;
              }
            }

            // Since this row is pulled from Supabase, it is already synced.
            // Mark it as synced in local SQLite to avoid count mismatches.
            if (validColumns.includes('synced_at')) {
              filteredRow.synced_at = row.synced_at || new Date().toISOString();
            }
            if (validColumns.includes('retry_count')) {
              filteredRow.retry_count = 0;
            }
            if (validColumns.includes('last_sync_error')) {
              filteredRow.last_sync_error = null;
            }

            const keys = Object.keys(filteredRow);
            if (keys.length === 0) return;

            const cols = keys.join(', ');
            const placeholders = keys.map(() => '?').join(', ');
            const vals = keys.map(k => filteredRow[k]);

            // Deduplicación:
            // Antes de insertar, consultar SELECT COUNT(*) FROM tabla WHERE id = ?.
            // Si existe, usar INSERT OR REPLACE. Si no existe, solo INSERT.
            let exists = false;
            if (filteredRow.id !== undefined && filteredRow.id !== null) {
              try {
                const check = db.prepare(`SELECT COUNT(*) as count FROM ${table} WHERE id = ?`).get(filteredRow.id) as any;
                if (check && check.count > 0) {
                  exists = true;
                }
              } catch (err) {
                // Fallback to false if query fails or id doesn't exist
              }
            }

            if (exists) {
              db.prepare(`INSERT OR REPLACE INTO ${table} (${cols}) VALUES (${placeholders})`).run(...vals);
            } else {
              db.prepare(`INSERT INTO ${table} (${cols}) VALUES (${placeholders})`).run(...vals);
            }
          })();
        } catch (rowErr: any) {
          const errMsg = rowErr.message || String(rowErr);
          console.error(`
======================================================================
[SUPABASE ROW SYNC ERROR]
Table: "${table}"
Record ID: "${row.id || 'unknown'}"
Error Message: ${errMsg}
======================================================================
`);
          recordPullError(table, row.id || 'unknown', errMsg);
        }
      }
      console.log(`[Supabase Pull] Done inserting/updating "${table}" batch (offset ${offset}).`);

      if (data.length < limit) {
        hasMore = false;
      } else {
        offset += limit;
        // Agregar delay de 100ms entre batches para no sobrecargar SQLite
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    } else {
      hasMore = false;
    }
  }

  if (totalFetched === 0) {
    console.log(`[Supabase Pull] No records found in Supabase table "${table}".`);
  } else {
    console.log(`[Supabase Pull] Finished pulling "${table}" with ${totalFetched} total records.`);
  }
}

/**
 * Pulls all records from Supabase tables into local SQLite on boot.
 * This ensures any data already loaded/saved in Supabase is displayed correctly.
 */
export async function pullFromSupabase() {
  if (!supabase) {
    console.warn('[Supabase Pull] Supabase client not initialized. Skipping pull.');
    return;
  }

  console.log('[Supabase Pull] Starting automatic pull of pre-existing data from Supabase...');
  try {
    const { getDb } = await import('./db');
    const db = getDb();

    const tables = [
      'users',
      'categorias',
      'tamanos',
      'toppings',
      'proveedores',
      'inventario',
      'empleados',
      'turnos',
      'sabores',
      'productos',
      'recetas',
      'ventas',
      'venta_correcciones',
      'desperdicios',
      'cortesias',
      'compras',
      'auditoria'
    ];

    // Download a maximum of 3 tables in parallel (chunked by 3)
    const chunks: string[][] = [];
    for (let i = 0; i < tables.length; i += 3) {
      chunks.push(tables.slice(i, i + 3));
    }

    for (const chunk of chunks) {
      console.log(`[Supabase Pull] Processing parallel chunk of tables: ${chunk.join(', ')}`);
      const results = await Promise.allSettled(chunk.map(table => pullSingleTable(db, table)));
      results.forEach((res, idx) => {
        const table = chunk[idx];
        if (res.status === 'rejected') {
          console.error(`[Supabase Pull] Chunk execution failed for table "${table}":`, res.reason);
        } else {
          console.log(`[Supabase Pull] Chunk execution succeeded for table "${table}".`);
        }
      });
    }

    console.log('[Supabase Pull] Finished automatic pull of pre-existing data from Supabase.');
  } catch (err: any) {
    console.error('[Supabase Pull] General pull error:', err.message || err);
  }
}

