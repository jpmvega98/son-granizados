import { getDb, deductProductInventory, logAuditoria } from './db';
import { validateSale } from './validators';
import { syncRecordsToSupabase, getSupabaseClient, processSyncQueue, latestPullErrors, resetMissingRemoteTables, resetFailedSyncCounts } from './supabase';

export async function handleSync(req: any, res: any) {
  try {
    // Clear missing remote tables and reset fail counts so we actively retry them
    resetMissingRemoteTables();
    resetFailedSyncCounts();

    // Proactively trigger background processing of sync queue in the server
    processSyncQueue().catch(err => {
      console.error('[Sync API] Error in background processSyncQueue:', err);
    });

    const { syncQueue } = req.body;
    if (!syncQueue || !Array.isArray(syncQueue)) {
      return res.status(400).json({ error: 'syncQueue es requerido y debe ser un array' });
    }

    const db = getDb();
    const results: any[] = [];
    const supabaseSyncQueue: { table: string; data: any }[] = [];
    const supabaseDeleteQueue: { table: string; id: string }[] = [];

    // Process the entire sync queue inside a single transaction for atomicity
    const doSync = db.transaction(() => {
      for (const op of syncQueue) {
        try {
          if (op.type === 'venta') {
            const sale = op.data;
            const validation = validateSale(sale);
            if (!validation.valid) {
              results.push({ id: sale?.id, success: false, error: validation.error });
              continue;
            }

            const exists = db.prepare('SELECT id FROM ventas WHERE id = ?').get(sale.id);
            if (!exists) {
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
                let ef = shift.total_efectivo, nq = shift.total_nequi, tr = shift.total_transferencias, ot = shift.total_otros;
                const tv = shift.total_vendido + sale.total_final;

                if (sale.metodo_pago === 'Efectivo') ef += sale.total_final;
                else if (sale.metodo_pago === 'Nequi') nq += sale.total_final;
                else if (sale.metodo_pago === 'Transferencia') tr += sale.total_final;
                else ot += sale.total_final;

                db.prepare('UPDATE turnos SET total_vendido=?, total_efectivo=?, total_nequi=?, total_transferencias=?, total_otros=? WHERE id=?'
                ).run(tv, ef, nq, tr, ot, sale.turno_id);
              }

              logAuditoria({
                usuario_id: req.user?.userId || 'usr-system',
                usuario_nombre: req.user?.nombre || 'Sincronizador',
                tabla: 'ventas',
                accion: 'INSERT',
                datos_nuevos: JSON.stringify(sale),
                turno_id: sale.turno_id
              });
            }
            results.push({ id: sale.id, success: true, action: 'inserted' });
            supabaseSyncQueue.push({ table: 'ventas', data: sale });

          } else if (op.type === 'turno_abrir') {
            const turno = op.data;
            const exists = db.prepare('SELECT id FROM turnos WHERE id = ?').get(turno.id);
            if (!exists) {
              db.prepare(`INSERT INTO turnos (id, empleado_id, empleado_nombre, fecha_inicio, fecha_cierre, estado, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              ).run(
                turno.id, turno.empleado_id, turno.empleado_nombre, turno.fecha_inicio,
                turno.fecha_cierre ?? null, turno.estado, turno.total_efectivo ?? 0,
                turno.total_nequi ?? 0, turno.total_transferencias ?? 0,
                turno.total_otros ?? 0, turno.total_vendido ?? 0,
                turno.created_at ?? turno.fecha_inicio
              );
            }
            results.push({ id: turno.id, success: true, action: 'turno_abierto' });
            supabaseSyncQueue.push({ table: 'turnos', data: turno });

          } else if (op.type === 'turno_cerrar') {
            const turno = op.data;
            const exists = db.prepare('SELECT id FROM turnos WHERE id = ?').get(turno.id);
            if (exists) {
              db.prepare(`UPDATE turnos SET estado=?, fecha_cierre=?, total_efectivo=?, total_nequi=?, total_transferencias=?, total_otros=?, total_vendido=? WHERE id=?`
              ).run(
                turno.estado, turno.fecha_cierre ?? null, turno.total_efectivo ?? 0,
                turno.total_nequi ?? 0, turno.total_transferencias ?? 0,
                turno.total_otros ?? 0, turno.total_vendido ?? 0, turno.id
              );
            }
            results.push({ id: turno.id, success: true, action: 'turno_cerrado' });
            supabaseSyncQueue.push({ table: 'turnos', data: turno });

          } else if (op.type === 'desperdicio') {
            const waste = op.data;
            const exists = db.prepare('SELECT id FROM desperdicios WHERE id = ?').get(waste.id);
            if (!exists) {
              db.prepare(`INSERT INTO desperdicios (id, producto_id, insumo_id, nombre, cantidad, unidad, motivo, observacion, turno_id, usuario_nombre, fecha)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
              ).run(
                waste.id, waste.producto_id ?? null, waste.insumo_id ?? null,
                waste.nombre, waste.cantidad, waste.unidad, waste.motivo,
                waste.observacion ?? '', waste.turno_id, waste.usuario_nombre, waste.fecha
              );

              if (waste.insumo_id) {
                db.prepare('UPDATE inventario SET cantidad_actual = MAX(0, cantidad_actual - ?), ultima_actualizacion = ? WHERE id = ?'
                ).run(waste.cantidad, new Date().toISOString(), waste.insumo_id);
              }
            }
            results.push({ id: waste.id, success: true, action: 'desperdicio' });
            supabaseSyncQueue.push({ table: 'desperdicios', data: waste });

          } else if (op.type === 'cortesia') {
            const courtesy = op.data;
            const exists = db.prepare('SELECT id FROM cortesias WHERE id = ?').get(courtesy.id);
            if (!exists) {
              db.prepare(`INSERT INTO cortesias (id, producto_id, nombre, cantidad, motivo, turno_id, usuario_nombre, fecha)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
              ).run(
                courtesy.id, courtesy.producto_id, courtesy.nombre,
                courtesy.cantidad, courtesy.motivo, courtesy.turno_id,
                courtesy.usuario_nombre, courtesy.fecha
              );
              deductProductInventory(db, courtesy.producto_id, courtesy.cantidad);
            }
            results.push({ id: courtesy.id, success: true, action: 'cortesia' });
            supabaseSyncQueue.push({ table: 'cortesias', data: courtesy });

          } else if (op.type === 'compra') {
            const purchase = op.data;
            const exists = db.prepare('SELECT id FROM compras WHERE id = ?').get(purchase.id);
            if (!exists) {
              db.prepare(`INSERT INTO compras (id, proveedor_id, proveedor_nombre, fecha, factura, total, items, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
              ).run(
                purchase.id, purchase.proveedor_id, purchase.proveedor_nombre,
                purchase.fecha, purchase.factura ?? '', purchase.total,
                JSON.stringify(purchase.items || []), purchase.created_at ?? purchase.fecha
              );

              for (const item of (purchase.items || [])) {
                db.prepare('UPDATE inventario SET cantidad_actual = cantidad_actual + ?, ultima_actualizacion = ? WHERE id = ?'
                ).run(item.cantidad, new Date().toISOString(), item.insumo_id);
              }

              logAuditoria({
                usuario_id: req.user?.userId || 'usr-system',
                usuario_nombre: req.user?.nombre || 'Sincronizador',
                tabla: 'compras',
                accion: 'INSERT',
                datos_nuevos: JSON.stringify(purchase)
              });
            }
            results.push({ id: purchase.id, success: true, action: 'compra' });
            supabaseSyncQueue.push({ table: 'compras', data: purchase });
          } else if (op.type === 'proveedor') {
            const prov = op.data;
            const exists = db.prepare('SELECT id FROM proveedores WHERE id = ?').get(prov.id);
            if (!exists) {
              db.prepare(`INSERT INTO proveedores (id, nombre, telefono, observaciones, created_at)
                VALUES (?, ?, ?, ?, ?)`
              ).run(
                prov.id, prov.nombre, prov.telefono ?? null,
                prov.observaciones ?? null, prov.created_at ?? new Date().toISOString()
              );
            } else {
              db.prepare(`UPDATE proveedores SET nombre = ?, telefono = ?, observaciones = ? WHERE id = ?`
              ).run(
                prov.nombre, prov.telefono ?? null,
                prov.observaciones ?? null, prov.id
              );
            }
            results.push({ id: prov.id, success: true, action: 'proveedor' });
            supabaseSyncQueue.push({ table: 'proveedores', data: prov });
          } else if (op.type === 'proveedor_eliminar') {
            const provId = op.data.id;
            db.prepare('DELETE FROM proveedores WHERE id = ?').run(provId);
            results.push({ id: provId, success: true, action: 'proveedor_eliminar' });
            supabaseDeleteQueue.push({ table: 'proveedores', id: provId });
          } else if (op.type === 'sabor') {
            const item = op.data;
            const exists = db.prepare('SELECT id FROM sabores WHERE id = ?').get(item.id);
            if (!exists) {
              db.prepare('INSERT INTO sabores (id, nombre, categoria_id, estado, require_inventario) VALUES (?, ?, ?, ?, ?)')
                .run(item.id, item.nombre, item.categoria_id, item.estado, item.require_inventario ? 1 : 0);
            } else {
              db.prepare('UPDATE sabores SET nombre = ?, categoria_id = ?, estado = ?, require_inventario = ? WHERE id = ?')
                .run(item.nombre, item.categoria_id, item.estado, item.require_inventario ? 1 : 0, item.id);
            }
            results.push({ id: item.id, success: true, action: 'sabor' });
            supabaseSyncQueue.push({ table: 'sabores', data: item });
          } else if (op.type === 'sabor_eliminar') {
            const itemId = op.data.id;
            const linkedProducts = db.prepare('SELECT id FROM productos WHERE sabor_id = ?').all(itemId) as any[];
            for (const p of linkedProducts) {
              db.prepare('DELETE FROM recetas WHERE producto_id = ?').run(p.id);
              db.prepare('DELETE FROM productos WHERE id = ?').run(p.id);
              supabaseDeleteQueue.push({ table: 'recetas', id: `rec-${p.id}` });
              supabaseDeleteQueue.push({ table: 'productos', id: p.id });
            }
            db.prepare('DELETE FROM sabores WHERE id = ?').run(itemId);
            results.push({ id: itemId, success: true, action: 'sabor_eliminar' });
            supabaseDeleteQueue.push({ table: 'sabores', id: itemId });
          } else if (op.type === 'tamano') {
            const item = op.data;
            const exists = db.prepare('SELECT id FROM tamanos WHERE id = ?').get(item.id);
            if (!exists) {
              db.prepare('INSERT INTO tamanos (id, nombre, volumen_ml, estado) VALUES (?, ?, ?, ?)')
                .run(item.id, item.nombre, item.volumen_ml, item.estado);
            } else {
              db.prepare('UPDATE tamanos SET nombre = ?, volumen_ml = ?, estado = ? WHERE id = ?')
                .run(item.nombre, item.volumen_ml, item.estado, item.id);
            }
            results.push({ id: item.id, success: true, action: 'tamano' });
            supabaseSyncQueue.push({ table: 'tamanos', data: item });
          } else if (op.type === 'tamano_eliminar') {
            const itemId = op.data.id;
            const linkedProducts = db.prepare('SELECT id FROM productos WHERE tamano_id = ?').all(itemId) as any[];
            for (const p of linkedProducts) {
              db.prepare('DELETE FROM recetas WHERE producto_id = ?').run(p.id);
              db.prepare('DELETE FROM productos WHERE id = ?').run(p.id);
              supabaseDeleteQueue.push({ table: 'recetas', id: `rec-${p.id}` });
              supabaseDeleteQueue.push({ table: 'productos', id: p.id });
            }
            db.prepare('DELETE FROM tamanos WHERE id = ?').run(itemId);
            results.push({ id: itemId, success: true, action: 'tamano_eliminar' });
            supabaseDeleteQueue.push({ table: 'tamanos', id: itemId });
          } else if (op.type === 'topping') {
            const item = op.data;
            const exists = db.prepare('SELECT id FROM toppings WHERE id = ?').get(item.id);
            if (!exists) {
              db.prepare('INSERT INTO toppings (id, nombre, precio, estado) VALUES (?, ?, ?, ?)')
                .run(item.id, item.nombre, item.precio, item.estado);
            } else {
              db.prepare('UPDATE toppings SET nombre = ?, precio = ?, estado = ? WHERE id = ?')
                .run(item.nombre, item.precio, item.estado, item.id);
            }
            results.push({ id: item.id, success: true, action: 'topping' });
            supabaseSyncQueue.push({ table: 'toppings', data: item });
          } else if (op.type === 'topping_eliminar') {
            const itemId = op.data.id;
            db.prepare('DELETE FROM toppings WHERE id = ?').run(itemId);
            results.push({ id: itemId, success: true, action: 'topping_eliminar' });
            supabaseDeleteQueue.push({ table: 'toppings', id: itemId });
          } else if (op.type === 'producto') {
            const item = op.data;
            const exists = db.prepare('SELECT id FROM productos WHERE id = ?').get(item.id);
            if (!exists) {
              db.prepare('INSERT INTO productos (id, sabor_id, tamano_id, precio_base, estado) VALUES (?, ?, ?, ?, ?)')
                .run(item.id, item.sabor_id, item.tamano_id, item.precio_base, item.estado);
            } else {
              db.prepare('UPDATE productos SET sabor_id = ?, tamano_id = ?, precio_base = ?, estado = ? WHERE id = ?')
                .run(item.sabor_id, item.tamano_id, item.precio_base, item.estado, item.id);
            }
            results.push({ id: item.id, success: true, action: 'producto' });
            supabaseSyncQueue.push({ table: 'productos', data: item });
          } else if (op.type === 'producto_eliminar') {
            const itemId = op.data.id;
            db.prepare('DELETE FROM recetas WHERE producto_id = ?').run(itemId);
            db.prepare('DELETE FROM productos WHERE id = ?').run(itemId);
            results.push({ id: itemId, success: true, action: 'producto_eliminar' });
            supabaseDeleteQueue.push({ table: 'recetas', id: `rec-${itemId}` });
            supabaseDeleteQueue.push({ table: 'productos', id: itemId });
          } else if (op.type === 'receta') {
            const item = op.data;
            const exists = db.prepare('SELECT id FROM recetas WHERE id = ?').get(item.id);
            if (!exists) {
              db.prepare('INSERT INTO recetas (id, producto_id, mezcla_ml, vasos, tapas, pitillos) VALUES (?, ?, ?, ?, ?, ?)')
                .run(item.id, item.producto_id, item.mezcla_ml, item.vasos, item.tapas, item.pitillos);
            } else {
              db.prepare('UPDATE recetas SET producto_id = ?, mezcla_ml = ?, vasos = ?, tapas = ?, pitillos = ? WHERE id = ?')
                .run(item.producto_id, item.mezcla_ml, item.vasos, item.tapas, item.pitillos, item.id);
            }
            results.push({ id: item.id, success: true, action: 'receta' });
            supabaseSyncQueue.push({ table: 'recetas', data: item });
          } else if (op.type === 'empleado') {
            const item = op.data;
            const exists = db.prepare('SELECT id FROM empleados WHERE id = ?').get(item.id);
            if (!exists) {
              db.prepare('INSERT INTO empleados (id, user_id, nombre, apellido, telefono, salario, estado, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
                .run(item.id, item.user_id, item.nombre, item.apellido, item.telefono, item.salario, item.estado, item.created_at || new Date().toISOString());
            } else {
              db.prepare('UPDATE empleados SET user_id = ?, nombre = ?, apellido = ?, telefono = ?, salario = ?, estado = ? WHERE id = ?')
                .run(item.user_id, item.nombre, item.apellido, item.telefono, item.salario, item.estado, item.id);
            }
            results.push({ id: item.id, success: true, action: 'empleado' });
            supabaseSyncQueue.push({ table: 'empleados', data: item });
          } else if (op.type === 'empleado_eliminar') {
            const itemId = op.data.id;
            const userId = op.data.user_id;
            db.prepare('DELETE FROM empleados WHERE id = ?').run(itemId);
            if (userId) {
              db.prepare('DELETE FROM users WHERE id = ?').run(userId);
              supabaseDeleteQueue.push({ table: 'users', id: userId });
            }
            results.push({ id: itemId, success: true, action: 'empleado_eliminar' });
            supabaseDeleteQueue.push({ table: 'empleados', id: itemId });
          }
        } catch (err: any) {
          results.push({ error: err.message, op });
        }
      }
    });

    doSync();

    // [SRE-REVISOR] Avoid SELECT * and specify exact columns with safe limit
    const currentInventory = db.prepare('SELECT id, nombre, tipo, cantidad_actual, cantidad_minima, unidad, ultima_actualizacion FROM inventario LIMIT 1000').all();

    // Trigger asynchronous sync of SQLite records and updated states to Supabase
    if (supabaseSyncQueue.length > 0 || currentInventory.length > 0) {
      const recordsByTable: Record<string, any[]> = {};

      for (const item of supabaseSyncQueue) {
        if (!recordsByTable[item.table]) {
          recordsByTable[item.table] = [];
        }
        recordsByTable[item.table].push(item.data);
      }

      // Sync latest inventory levels
      if (currentInventory.length > 0) {
        recordsByTable['inventario'] = currentInventory;
      }

      // If sales were added, they modified shift totals. Let's pull the latest totals for these shifts from SQLite
      const shiftIds = new Set<string>();
      for (const op of syncQueue) {
        if (op.type === 'venta' && op.data?.turno_id) {
          shiftIds.add(op.data.turno_id);
        }
      }
      if (shiftIds.size > 0) {
        const turnosToSync: any[] = [];
        for (const shiftId of shiftIds) {
          // [SRE-REVISOR] Avoid SELECT * and specify exact columns
          const shift = db.prepare('SELECT id, empleado_id, empleado_nombre, fecha_inicio, fecha_cierre, estado, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, created_at FROM turnos WHERE id = ?').get(shiftId);
          if (shift) {
            turnosToSync.push(shift);
          }
        }
        if (turnosToSync.length > 0) {
          if (!recordsByTable['turnos']) {
            recordsByTable['turnos'] = [];
          }
          const existingTurnoIds = new Set(recordsByTable['turnos'].map(t => t.id));
          for (const t of turnosToSync) {
            if (!existingTurnoIds.has(t.id)) {
              recordsByTable['turnos'].push(t);
            }
          }
        }
      }

      // Sync all tables to Supabase sequentially in topological order to avoid foreign key violations
      const tableSyncOrder = [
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

      const sortedEntries = Object.entries(recordsByTable).sort((a, b) => {
        const indexA = tableSyncOrder.indexOf(a[0]);
        const indexB = tableSyncOrder.indexOf(b[0]);
        const posA = indexA !== -1 ? indexA : 999;
        const posB = indexB !== -1 ? indexB : 999;
        return posA - posB;
      });

      try {
        for (const [table, records] of sortedEntries) {
          if (records && records.length > 0) {
            console.log(`[Supabase Sync] Syncing table "${table}" (${records.length} records) in topological sequence...`);
            await syncRecordsToSupabase(table, records);
          }
        }
        console.log('[Supabase] Successfully finished syncing tables sequentially:', sortedEntries.map(e => e[0]));
      } catch (err: any) {
        console.error('[Supabase] Supabase synchronization failed:', err.message || err);
      }
    }

    // Process queued deletions in Supabase asynchronously after transaction
    if (supabaseDeleteQueue.length > 0) {
      const sClient = getSupabaseClient();
      if (sClient) {
        const tableDeleteOrder = [
          'recetas',
          'venta_correcciones',
          'ventas',
          'productos',
          'sabores',
          'tamanos',
          'toppings',
          'inventario',
          'desperdicios',
          'cortesias',
          'compras',
          'auditoria',
          'turnos',
          'empleados',
          'users',
          'proveedores',
          'categorias'
        ];

        const sortedDeletes = [...supabaseDeleteQueue].sort((a, b) => {
          const indexA = tableDeleteOrder.indexOf(a.table);
          const indexB = tableDeleteOrder.indexOf(b.table);
          const posA = indexA !== -1 ? indexA : 999;
          const posB = indexB !== -1 ? indexB : 999;
          return posA - posB;
        });

        (async () => {
          console.log(`[Supabase Delete Worker] Starting sequential deletion of ${sortedDeletes.length} records...`);
          for (const del of sortedDeletes) {
            try {
              console.log(`[Supabase Delete] Deleting record "${del.id}" from table "${del.table}"`);
              const { error } = await sClient.from(del.table).delete().eq('id', del.id);
              if (error) {
                const errorMsg = typeof error === 'object' ? JSON.stringify(error) : String(error);
                console.error(`[Supabase Delete] Error deleting "${del.id}" from "${del.table}":`, errorMsg);
                // Queue the failed deletion to SQLite sync_pending so background worker retries it
                const { queueFailedSync } = await import('./supabase');
                queueFailedSync(del.table, del.id, 'delete', null, errorMsg);
              } else {
                console.log(`[Supabase Delete] Successfully deleted "${del.id}" from "${del.table}"`);
              }
            } catch (err: any) {
              const errMsg = err.message || String(err);
              console.error(`[Supabase Delete] Exception deleting "${del.id}" from "${del.table}":`, errMsg);
              const { queueFailedSync } = await import('./supabase');
              queueFailedSync(del.table, del.id, 'delete', null, errMsg);
            }
          }
          console.log('[Supabase Delete Worker] Finished sequential deletion of all queued records.');
        })().catch(err => {
          console.error('[Supabase Delete Worker] Fatal error in delete background routine:', err);
        });
      }
    }

    res.json({ success: true, results, currentInventory });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleSyncStatus(req: any, res: any) {
  try {
    // Clear missing remote tables and reset fail counts so we actively retry them
    resetMissingRemoteTables();
    resetFailedSyncCounts();

    // Proactively trigger background processing of sync queue in the server
    processSyncQueue().catch(err => {
      console.error('[Sync Status API] Error in background processSyncQueue:', err);
    });

    const db = getDb();
    let unsyncedCount = 0;
    const details: Record<string, number> = {};
    const supabaseConfigured = !!getSupabaseClient();

    if (supabaseConfigured) {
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
        try {
          const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
          if (!tableExists) continue;

          // Count rows where synced_at is null OR retry_count > 0
          const row = db.prepare(`SELECT COUNT(*) as count FROM ${table} WHERE synced_at IS NULL OR retry_count > 0`).get() as any;
          const count = row ? row.count : 0;
          if (count > 0) {
            details[table] = count;
            unsyncedCount += count;
          }
        } catch (err) {
          // ignore table errors
        }
      }
    }

    res.json({
      unsynced_count: unsyncedCount,
      details,
      latest_pull_errors: latestPullErrors,
      supabase_configured: supabaseConfigured
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}
