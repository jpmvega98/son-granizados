import { getDb, deductProductInventory, restoreProductInventory, logAuditoria } from './db';
import { validateSale } from './validators';
import { syncRecordToSupabase, syncRecordsToSupabase } from './supabase';

export function handleSaveSale(req: any, res: any) {
  try {
    const { sale } = req.body;

    const validation = validateSale(sale);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const db = getDb();
    const exists = db.prepare('SELECT id FROM ventas WHERE id = ?').get(sale.id);
    if (exists) {
      return res.json({ success: true, alreadyExists: true });
    }

    const saveSale = db.transaction(() => {
      db.prepare(`INSERT INTO ventas (id, turno_id, fecha, total_original, descuento_aplicado, total_final, metodo_pago, tipo_pedido, domicilio_detalles, estado, items, combo_id, synced, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        sale.id, sale.turno_id, sale.fecha, sale.total_original, sale.descuento_aplicado ?? 0,
        sale.total_final, sale.metodo_pago, sale.tipo_pedido,
        sale.domicilio_detalles ? JSON.stringify(sale.domicilio_detalles) : null,
        sale.estado ?? 'Completada', JSON.stringify(sale.items), sale.combo_id ?? null, 0,
        sale.created_at ?? sale.fecha
      );

      // Deduct inventory per item
      for (const item of sale.items) {
        deductProductInventory(db, item.producto_id, item.cantidad, item.toppings);
      }

      // Update shift totals
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns
      const shift = db.prepare('SELECT id, total_vendido, total_efectivo, total_nequi, total_transferencias, total_otros FROM turnos WHERE id = ?').get(sale.turno_id) as any;
      if (shift) {
        const updates: any = { total_vendido: shift.total_vendido + sale.total_final };
        if (sale.metodo_pago === 'Efectivo') updates.total_efectivo = shift.total_efectivo + sale.total_final;
        else if (sale.metodo_pago === 'Nequi') updates.total_nequi = shift.total_nequi + sale.total_final;
        else if (sale.metodo_pago === 'Transferencia') updates.total_transferencias = shift.total_transferencias + sale.total_final;
        else updates.total_otros = shift.total_otros + sale.total_final;
 
        db.prepare(`UPDATE turnos SET total_vendido=?, total_efectivo=?, total_nequi=?, total_transferencias=?, total_otros=? WHERE id=?`
        ).run(
          updates.total_vendido ?? shift.total_vendido,
          updates.total_efectivo ?? shift.total_efectivo,
          updates.total_nequi ?? shift.total_nequi,
          updates.total_transferencias ?? shift.total_transferencias,
          updates.total_otros ?? shift.total_otros,
          sale.turno_id
        );
      }
 
      // Audit log
      logAuditoria({
        usuario_id: req.user?.userId || 'usr-system',
        usuario_nombre: req.user?.nombre || 'Sistema',
        tabla: 'ventas',
        accion: 'INSERT',
        datos_nuevos: JSON.stringify(sale),
        turno_id: sale.turno_id
      });
    });
 
    saveSale();
 
    // Sync to Supabase asynchronously
    try {
      syncRecordToSupabase('ventas', sale).catch(err => console.error('[Supabase Error] saving sale:', err));
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns
      const shift = db.prepare('SELECT id, empleado_id, empleado_nombre, fecha_inicio, fecha_cierre, estado, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, created_at FROM turnos WHERE id = ?').get(sale.turno_id);
      if (shift) {
        syncRecordToSupabase('turnos', shift).catch(err => console.error('[Supabase Error] updating shift:', err));
      }
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns with safe limit
      const currentInventory = db.prepare('SELECT id, nombre, tipo, cantidad_actual, cantidad_minima, unidad, ultima_actualizacion FROM inventario LIMIT 1000').all();
      syncRecordsToSupabase('inventario', currentInventory).catch(err => console.error('[Supabase Error] updating inventory:', err));
    } catch (e) {
      console.error('[Supabase Sync Error] in handleSaveSale:', e);
    }

    res.json({ success: true, id: sale.id, created_at: sale.fecha, synced: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleCorrectSale(req: any, res: any) {
  try {
    const { id } = req.params;
    const { datos_anteriores, datos_nuevos, motivo, usuario_nombre, usuario_id, turno_id } = req.body;
    const db = getDb();

    // [SRE-REVISOR] Avoid SELECT * and specify exact columns
    const sale = db.prepare('SELECT id, turno_id, fecha, total_original, descuento_aplicado, total_final, metodo_pago, estado, items, domicilio_detalles, synced FROM ventas WHERE id = ?').get(id) as any;
    if (!sale) {
      return res.status(404).json({ error: 'Venta no encontrada' });
    }

    const origSale = JSON.parse(datos_anteriores);
    const newSale = JSON.parse(datos_nuevos);
    const correctionId = `cor-${Date.now()}`;
    const now = new Date().toISOString();

    const correctSale = db.transaction(() => {
      // Insert correction record
      db.prepare(`INSERT INTO venta_correcciones (id, venta_id, turno_id, usuario_id, usuario_nombre, datos_anteriores, datos_nuevos, motivo, fecha) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(correctionId, id, turno_id, usuario_id, usuario_nombre, datos_anteriores, datos_nuevos, motivo, now);

      // Update sale
      db.prepare(`UPDATE ventas SET estado='Corregida', total_original=?, descuento_aplicado=?, total_final=?, items=? WHERE id=?`
      ).run(newSale.total_original, newSale.descuento_aplicado, newSale.total_final, JSON.stringify(newSale.items), id);

      for (const item of (origSale.items || [])) {
        restoreProductInventory(db, item.producto_id, item.cantidad, item.toppings);
      }

      for (const item of (newSale.items || [])) {
        deductProductInventory(db, item.producto_id, item.cantidad, item.toppings);
      }

      // Adjust shift totals (remove old, add new)
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns
      const shift = db.prepare('SELECT id, total_vendido, total_efectivo, total_nequi, total_transferencias, total_otros FROM turnos WHERE id = ?').get(turno_id) as any;
      if (shift) {
        let ef = shift.total_efectivo, nq = shift.total_nequi, tr = shift.total_transferencias, ot = shift.total_otros, tv = shift.total_vendido;

        // Subtract original
        tv -= origSale.total_final;
        if (origSale.metodo_pago === 'Efectivo') ef -= origSale.total_final;
        else if (origSale.metodo_pago === 'Nequi') nq -= origSale.total_final;
        else if (origSale.metodo_pago === 'Transferencia') tr -= origSale.total_final;
        else ot -= origSale.total_final;

        // Add new
        tv += newSale.total_final;
        if (newSale.metodo_pago === 'Efectivo') ef += newSale.total_final;
        else if (newSale.metodo_pago === 'Nequi') nq += newSale.total_final;
        else if (newSale.metodo_pago === 'Transferencia') tr += newSale.total_final;
        else ot += newSale.total_final;

        db.prepare(`UPDATE turnos SET total_vendido=?, total_efectivo=?, total_nequi=?, total_transferencias=?, total_otros=? WHERE id=?`
        ).run(tv, ef, nq, tr, ot, turno_id);
      }

      // Audit log
      logAuditoria({
        usuario_id,
        usuario_nombre,
        tabla: 'ventas',
        accion: 'CORRECCION',
        datos_anteriores,
        datos_nuevos,
        turno_id
      });
    });

    correctSale();

    // Sync to Supabase asynchronously
    try {
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns
      const updatedSale = db.prepare('SELECT id, turno_id, fecha, total_original, descuento_aplicado, total_final, metodo_pago, estado, items, domicilio_detalles, synced FROM ventas WHERE id = ?').get(id);
      if (updatedSale) {
        syncRecordToSupabase('ventas', updatedSale).catch(err => console.error('[Supabase Error] updating corrected sale:', err));
      }
      const correction = {
        id: correctionId,
        venta_id: id,
        turno_id,
        usuario_id,
        usuario_nombre,
        datos_anteriores,
        datos_nuevos,
        motivo,
        fecha: now
      };
      syncRecordToSupabase('venta_correcciones', correction).catch(err => console.error('[Supabase Error] creating correction:', err));
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns
      const shift = db.prepare('SELECT id, empleado_id, empleado_nombre, fecha_inicio, fecha_cierre, estado, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, created_at FROM turnos WHERE id = ?').get(turno_id);
      if (shift) {
        syncRecordToSupabase('turnos', shift).catch(err => console.error('[Supabase Error] updating shift after correction:', err));
      }
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns with safe limit
      const currentInventory = db.prepare('SELECT id, nombre, tipo, cantidad_actual, cantidad_minima, unidad, ultima_actualizacion FROM inventario LIMIT 1000').all();
      syncRecordsToSupabase('inventario', currentInventory).catch(err => console.error('[Supabase Error] updating inventory after correction:', err));
    } catch (e) {
      console.error('[Supabase Sync Error] in handleCorrectSale:', e);
    }

    res.json({ success: true, correction: { id: correctionId, venta_id: id, turno_id, usuario_id, usuario_nombre, datos_anteriores, datos_nuevos, motivo, fecha: now } });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleInventoryPurchase(req: any, res: any) {
  try {
    const { purchase, usuario_nombre } = req.body;
    const db = getDb();

    const exists = db.prepare('SELECT id FROM compras WHERE id = ?').get(purchase?.id);
    if (exists) {
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns with safe limit
      const currentInventory = db.prepare('SELECT id, nombre, tipo, cantidad_actual, cantidad_minima, unidad, ultima_actualizacion FROM inventario LIMIT 1000').all();
      return res.json({ success: true, alreadyExists: true, purchase, currentInventory });
    }

    const doPurchase = db.transaction(() => {
      db.prepare(`INSERT INTO compras (id, proveedor_id, proveedor_nombre, fecha, factura, total, items, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        purchase.id, purchase.proveedor_id, purchase.proveedor_nombre, purchase.fecha,
        purchase.factura ?? '', purchase.total, JSON.stringify(purchase.items),
        purchase.created_at ?? purchase.fecha
      );

      for (const item of purchase.items) {
        db.prepare(`UPDATE inventario SET cantidad_actual = cantidad_actual + ?, ultima_actualizacion = ? WHERE id = ?`
        ).run(item.cantidad, new Date().toISOString(), item.insumo_id);
      }

      logAuditoria({
        usuario_id: 'usr-admin',
        usuario_nombre: usuario_nombre || 'Administrador',
        tabla: 'compras',
        accion: 'INSERT',
        datos_nuevos: JSON.stringify(purchase)
      });
    });

    doPurchase();
    // [SRE-REVISOR] Avoid SELECT * and specify exact columns with safe limit
    const currentInventory = db.prepare('SELECT id, nombre, tipo, cantidad_actual, cantidad_minima, unidad, ultima_actualizacion FROM inventario LIMIT 1000').all();

    // Sync to Supabase asynchronously
    try {
      syncRecordToSupabase('compras', purchase).catch(err => console.error('[Supabase Error] saving purchase:', err));
      syncRecordsToSupabase('inventario', currentInventory).catch(err => console.error('[Supabase Error] updating inventory after purchase:', err));
    } catch (e) {
      console.error('[Supabase Sync Error] in handleInventoryPurchase:', e);
    }

    res.json({ success: true, purchase, currentInventory });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}
