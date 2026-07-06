import { getDb } from './db';
import { pullSingleTable } from './supabase';

export function handleGetInventory(req: any, res: any) {
  try {
    const db = getDb();
    // [SRE-REVISOR] Avoid SELECT * and add safety query limit
    const inventario = db.prepare('SELECT id, nombre, tipo, cantidad_actual, cantidad_minima, unidad, ultima_actualizacion FROM inventario ORDER BY tipo, nombre LIMIT 1000').all();
    res.json(inventario);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleGetAudits(req: any, res: any) {
  try {
    const db = getDb();
    let { limit = 500, offset = 0, tabla, accion } = req.query;
    
    // [SRE-REVISOR] Limit check to prevent large heap allocations
    let safeLimit = Number(limit);
    if (isNaN(safeLimit) || safeLimit > 500) {
      safeLimit = 500;
    }
    const safeOffset = Number(offset) || 0;

    // [SRE-REVISOR] Replace SELECT * with specific columns
    let query = 'SELECT id, usuario_id, accion, tabla, registro_id, detalles, fecha, turno_id FROM auditoria WHERE 1=1';
    const params: any[] = [];

    if (tabla) { query += ' AND tabla = ?'; params.push(tabla); }
    if (accion) { query += ' AND accion = ?'; params.push(accion); }

    query += ' ORDER BY fecha DESC LIMIT ? OFFSET ?';
    params.push(safeLimit, safeOffset);

    const auditoria = db.prepare(query).all(...params);
    const total = (db.prepare('SELECT COUNT(*) as count FROM auditoria').get() as any).count;
    res.json({ data: auditoria, total, limit: safeLimit, offset: safeOffset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function handleGetSales(req: any, res: any) {
  try {
    const db = getDb();
    const filterUserId = req.user.rol !== 'Admin' ? req.user.userId : undefined;
    
    // Pull fresh sales from Supabase to keep SQLite cache fully up-to-date
    try {
      await pullSingleTable(db, 'ventas', filterUserId);
    } catch (e) {
      console.error('[Supabase Pull] Error pulling sales:', e);
    }

    let { limit = 500, offset = 0, turno_id, estado } = req.query;

    // [SRE-REVISOR] Safety check on maximum limit for reports
    let safeLimit = Number(limit);
    if (isNaN(safeLimit) || safeLimit > 500) {
      safeLimit = 500;
    }
    const safeOffset = Number(offset) || 0;

    // [SRE-REVISOR] Replace SELECT * with specific columns
    let query = `
      SELECT 
        v.id, 
        v.turno_id, 
        v.fecha, 
        v.total_original, 
        v.descuento_aplicado, 
        v.total_final, 
        v.metodo_pago, 
        v.tipo_pedido, 
        v.domicilio_detalles, 
        v.estado, 
        v.items, 
        v.combo_id, 
        v.synced, 
        v.created_at,
        t.empleado_id
      FROM ventas v
      LEFT JOIN turnos t ON v.turno_id = t.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (filterUserId) {
      query += ' AND t.empleado_id = ?';
      params.push(filterUserId);
    }
    if (turno_id) { query += ' AND v.turno_id = ?'; params.push(turno_id); }
    if (estado) { query += ' AND v.estado = ?'; params.push(estado); }

    query += ' ORDER BY v.fecha DESC LIMIT ? OFFSET ?';
    params.push(safeLimit, safeOffset);

    const ventas = db.prepare(query).all(...params).map((v: any) => ({
      ...v,
      items: JSON.parse(v.items || '[]'),
      domicilio_detalles: v.domicilio_detalles ? JSON.parse(v.domicilio_detalles) : undefined
    }));

    const countQuery = filterUserId 
      ? 'SELECT COUNT(*) as count FROM ventas v LEFT JOIN turnos t ON v.turno_id = t.id WHERE t.empleado_id = ?' 
      : 'SELECT COUNT(*) as count FROM ventas';
    const total = (db.prepare(countQuery).get(...(filterUserId ? [filterUserId] : [])) as any).count;
    res.json({ data: ventas, total, limit: safeLimit, offset: safeOffset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function handleGetShifts(req: any, res: any) {
  try {
    const db = getDb();
    const filterUserId = req.user.rol !== 'Admin' ? req.user.userId : undefined;

    // Pull fresh shifts from Supabase to keep SQLite cache fully up-to-date
    try {
      await pullSingleTable(db, 'turnos', filterUserId);
    } catch (e) {
      console.error('[Supabase Pull] Error pulling shifts:', e);
    }

    let { limit = 200, offset = 0, estado } = req.query;

    // [SRE-REVISOR] Limit checks
    let safeLimit = Number(limit);
    if (isNaN(safeLimit) || safeLimit > 200) {
      safeLimit = 200;
    }
    const safeOffset = Number(offset) || 0;

    // [SRE-REVISOR] Replace SELECT * with specific columns
    let query = `
      SELECT 
        id, 
        empleado_id, 
        empleado_nombre, 
        fecha_inicio, 
        fecha_cierre, 
        estado, 
        total_efectivo, 
        total_nequi, 
        total_transferencias, 
        total_otros, 
        total_vendido, 
        created_at, 
        (CASE WHEN synced_at IS NOT NULL THEN 1 ELSE 0 END) as synced 
      FROM turnos 
      WHERE 1=1
    `;
    const params: any[] = [];

    if (filterUserId) {
      query += ' AND empleado_id = ?';
      params.push(filterUserId);
    }
    if (estado) { query += ' AND estado = ?'; params.push(estado); }

    query += ' ORDER BY fecha_inicio DESC LIMIT ? OFFSET ?';
    params.push(safeLimit, safeOffset);

    const turnos = db.prepare(query).all(...params);
    const countQuery = filterUserId ? 'SELECT COUNT(*) as count FROM turnos WHERE empleado_id = ?' : 'SELECT COUNT(*) as count FROM turnos';
    const total = (db.prepare(countQuery).get(...(filterUserId ? [filterUserId] : [])) as any).count;
    res.json({ data: turnos, total, limit: safeLimit, offset: safeOffset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleGetCorrections(req: any, res: any) {
  try {
    const db = getDb();
    let { limit = 50, offset = 0 } = req.query;
    let safeLimit = Number(limit);
    if (isNaN(safeLimit) || safeLimit > 500) {
      safeLimit = 500;
    }
    const safeOffset = Number(offset) || 0;

    const corrections = db.prepare(`
      SELECT 
        id, 
        venta_id, 
        turno_id, 
        usuario_id, 
        usuario_nombre, 
        datos_anteriores, 
        datos_nuevos, 
        motivo, 
        fecha 
      FROM venta_correcciones 
      ORDER BY fecha DESC 
      LIMIT ? OFFSET ?
    `).all(safeLimit, safeOffset);

    const total = (db.prepare('SELECT COUNT(*) as count FROM venta_correcciones').get() as any).count;
    res.json({ data: corrections, total, limit: safeLimit, offset: safeOffset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleGetReportsStats(req: any, res: any) {
  try {
    const db = getDb();

    const { totalSalesCount, totalRevenue } = db.prepare(`
      SELECT
        COUNT(*) as totalSalesCount,
        COALESCE(SUM(CASE WHEN estado IN ('Completada','Corregida') THEN total_final ELSE 0 END), 0) as totalRevenue
      FROM ventas
    `).get() as any;

    const { totalDesperdiciosCount } = db.prepare('SELECT COUNT(*) as totalDesperdiciosCount FROM desperdicios').get() as any;
    const { totalCortesiasCount } = db.prepare('SELECT COUNT(*) as totalCortesiasCount FROM cortesias').get() as any;

    const paymentRows = db.prepare(`
      SELECT metodo_pago, COALESCE(SUM(total_final), 0) as total
      FROM ventas WHERE estado != 'Cancelada'
      GROUP BY metodo_pago
    `).all() as any[];

    const salesByPaymentMethod: Record<string, number> = {};
    for (const row of paymentRows) {
      salesByPaymentMethod[row.metodo_pago] = row.total;
    }

    // Sales by day (last 30 days)
    const salesByDay = db.prepare(`
      SELECT DATE(fecha) as day, COUNT(*) as count, COALESCE(SUM(total_final),0) as revenue
      FROM ventas WHERE estado != 'Cancelada'
      AND fecha >= DATE('now', '-30 days')
      GROUP BY DATE(fecha)
      ORDER BY day ASC
    `).all();

    res.json({
      totalSalesCount,
      totalRevenue,
      totalDesperdiciosCount,
      totalCortesiasCount,
      salesByPaymentMethod,
      salesByDay
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleGetSuppliers(req: any, res: any) {
  try {
    const db = getDb();
    // [SRE-REVISOR] Replace SELECT * with specific columns and apply safety limit of 1000
    const proveedores = db.prepare('SELECT id, nombre, contacto, telefono, email, direccion, estado FROM proveedores ORDER BY nombre LIMIT 1000').all();
    res.json(proveedores);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleGetCatalog(req: any, res: any) {
  try {
    const db = getDb();
    
    // [SRE-REVISOR] Map each table to its explicit, required columns to avoid SELECT * and prevent accidental leak of password hashes
    const tableColumnsMap: Record<string, string> = {
      users: 'id, email, nombre, rol, estado, created_at',
      empleados: 'id, user_id, nombre, apellido, telefono, salario, estado, created_at',
      categorias: 'id, nombre, descripcion, estado',
      sabores: 'id, nombre, categoria_id, estado, require_inventario',
      tamanos: 'id, nombre, volumen_ml, estado',
      toppings: 'id, nombre, precio, estado',
      productos: 'id, sabor_id, tamano_id, precio_base, estado',
      recetas: 'id, producto_id, mezcla_ml, vasos, tapas, pitillos',
      proveedores: 'id, nombre, telefono, observaciones, created_at'
    };

    const safeGetAll = (table: string) => {
      try {
        const tableExists = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table);
        if (!tableExists) return [];
        const columns = tableColumnsMap[table] || '*';
        return db.prepare(`SELECT ${columns} FROM ${table} LIMIT 1000`).all();
      } catch (e) {
        return [];
      }
    };

    const users = safeGetAll('users');
    const empleados = safeGetAll('empleados');
    const categorias = safeGetAll('categorias');
    const sabores = safeGetAll('sabores');
    const tamanos = safeGetAll('tamanos');
    const toppings = safeGetAll('toppings');
    const productos = safeGetAll('productos');
    const recetas = safeGetAll('recetas');
    const proveedores = safeGetAll('proveedores');

    const formattedSabores = sabores.map((s: any) => ({
      ...s,
      require_inventario: s.require_inventario === 1 || s.require_inventario === '1' || s.require_inventario === true
    }));

    res.json({
      users,
      empleados,
      categorias,
      sabores: formattedSabores,
      tamanos,
      toppings,
      productos,
      recetas,
      proveedores
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function handleGetPurchases(req: any, res: any) {
  try {
    const db = getDb();
    
    // Pull fresh purchases from Supabase to keep SQLite cache fully up-to-date
    try {
      await pullSingleTable(db, 'compras');
    } catch (e) {
      console.error('[Supabase Pull] Error pulling purchases:', e);
    }

    let { limit = 50, offset = 0 } = req.query;
    let safeLimit = Number(limit);
    if (isNaN(safeLimit) || safeLimit > 500) {
      safeLimit = 500;
    }
    const safeOffset = Number(offset) || 0;

    const compras = db.prepare(`
      SELECT id, proveedor_id, proveedor_nombre, fecha, factura, total, items, created_at, 
      (CASE WHEN synced_at IS NOT NULL THEN 1 ELSE 0 END) as synced 
      FROM compras ORDER BY fecha DESC LIMIT ? OFFSET ?
    `).all(safeLimit, safeOffset);

    const total = (db.prepare('SELECT COUNT(*) as count FROM compras').get() as any).count;
    res.json({ data: compras, total, limit: safeLimit, offset: safeOffset });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

