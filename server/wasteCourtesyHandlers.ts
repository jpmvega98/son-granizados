import { getDb, deductProductInventory, logAuditoria } from './db';
import { syncRecordToSupabase, syncRecordsToSupabase, pullSingleTable } from './supabase';

export function handleInventoryWaste(req: any, res: any) {
  try {
    const { waste } = req.body;
    if (!waste?.id) {
      return res.status(400).json({ error: 'Datos de desperdicio inválidos' });
    }

    const db = getDb();

    const doWaste = db.transaction(() => {
      db.prepare(`INSERT INTO desperdicios (id, producto_id, insumo_id, nombre, cantidad, unidad, motivo, observacion, turno_id, usuario_nombre, fecha)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        waste.id, waste.producto_id ?? null, waste.insumo_id ?? null,
        waste.nombre, waste.cantidad, waste.unidad, waste.motivo,
        waste.observacion ?? '', waste.turno_id, waste.usuario_nombre, waste.fecha
      );

      // Deduct from inventory if linked to an insumo
      if (waste.insumo_id) {
        db.prepare(`UPDATE inventario SET cantidad_actual = MAX(0, cantidad_actual - ?), ultima_actualizacion = ? WHERE id = ?`
        ).run(waste.cantidad, new Date().toISOString(), waste.insumo_id);
      }

      // Deduct from product recipe if linked to a product
      if (waste.producto_id) {
        deductProductInventory(db, waste.producto_id, waste.cantidad);
      }

      logAuditoria({
        usuario_id: req.user?.userId || 'usr-system',
        usuario_nombre: waste.usuario_nombre,
        tabla: 'desperdicios',
        accion: 'INSERT',
        datos_nuevos: JSON.stringify(waste),
        turno_id: waste.turno_id
      });
    });

    doWaste();

    // Sync to Supabase asynchronously
    try {
      syncRecordToSupabase('desperdicios', waste).catch(err => console.error('[Supabase Error] saving waste:', err));
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns with safe limit
      const currentInventory = db.prepare('SELECT id, nombre, tipo, cantidad_actual, cantidad_minima, unidad, ultima_actualizacion FROM inventario LIMIT 1000').all();
      syncRecordsToSupabase('inventario', currentInventory).catch(err => console.error('[Supabase Error] updating inventory after waste:', err));
    } catch (e) {
      console.error('[Supabase Sync Error] in handleInventoryWaste:', e);
    }

    res.json({ success: true, waste });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleLogCourtesy(req: any, res: any) {
  try {
    const { courtesy } = req.body;
    if (!courtesy?.id) {
      return res.status(400).json({ error: 'Datos de cortesía inválidos' });
    }

    const db = getDb();

    const doCourtesy = db.transaction(() => {
      db.prepare(`INSERT INTO cortesias (id, producto_id, nombre, cantidad, motivo, turno_id, usuario_nombre, fecha)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        courtesy.id, courtesy.producto_id, courtesy.nombre,
        courtesy.cantidad, courtesy.motivo, courtesy.turno_id,
        courtesy.usuario_nombre, courtesy.fecha
      );

      // Deduct inventory for the product used as courtesy
      if (courtesy.producto_id) {
        deductProductInventory(db, courtesy.producto_id, courtesy.cantidad);
      }

      logAuditoria({
        usuario_id: req.user?.userId || 'usr-system',
        usuario_nombre: courtesy.usuario_nombre,
        tabla: 'cortesias',
        accion: 'INSERT',
        datos_nuevos: JSON.stringify(courtesy),
        turno_id: courtesy.turno_id
      });
    });

    doCourtesy();

    // Sync to Supabase asynchronously
    try {
      syncRecordToSupabase('cortesias', courtesy).catch(err => console.error('[Supabase Error] saving courtesy:', err));
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns with safe limit
      const currentInventory = db.prepare('SELECT id, nombre, tipo, cantidad_actual, cantidad_minima, unidad, ultima_actualizacion FROM inventario LIMIT 1000').all();
      syncRecordsToSupabase('inventario', currentInventory).catch(err => console.error('[Supabase Error] updating inventory after courtesy:', err));
    } catch (e) {
      console.error('[Supabase Sync Error] in handleLogCourtesy:', e);
    }

    res.json({ success: true, courtesy });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function handleGetWastes(req: any, res: any) {
  try {
    const db = getDb();

    // Pull fresh desperdicios from Supabase to keep SQLite cache fully up-to-date
    try {
      await pullSingleTable(db, 'desperdicios');
    } catch (e) {
      console.error('[Supabase Pull] Error pulling waste:', e);
    }

    const desperdicios = db.prepare('SELECT id, producto_id, insumo_id, nombre, cantidad, unidad, motivo, observacion, turno_id, usuario_nombre, fecha, synced FROM desperdicios ORDER BY fecha DESC LIMIT 1000').all();
    res.json(desperdicios);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function handleGetCourtesies(req: any, res: any) {
  try {
    const db = getDb();

    // Pull fresh cortesias from Supabase to keep SQLite cache fully up-to-date
    try {
      await pullSingleTable(db, 'cortesias');
    } catch (e) {
      console.error('[Supabase Pull] Error pulling courtesies:', e);
    }

    const cortesias = db.prepare('SELECT id, producto_id, nombre, cantidad, motivo, turno_id, usuario_nombre, fecha, synced FROM cortesias ORDER BY fecha DESC LIMIT 1000').all();
    res.json(cortesias);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

