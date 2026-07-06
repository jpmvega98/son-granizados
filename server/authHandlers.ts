import { getDb, deductProductInventory, logAuditoria } from './db';
import { validateLogin, validateTurnoClose } from './validators';
import { generateToken, hashPassword, isPasswordHash, JwtPayload, verifyPassword } from './authMiddleware';
import { syncRecordToSupabase, syncRecordsToSupabase } from './supabase';

export function handleLogin(req: any, res: any) {
  try {
    const { email, password } = req.body;
    const validation = validateLogin(email, password);
    if (!validation.valid) {
      return res.status(400).json({ success: false, message: validation.error });
    }

    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    // [SRE-REVISOR] Avoid SELECT * and request explicit columns
    const user = db.prepare('SELECT id, email, password_hash, nombre, rol, estado FROM users WHERE email = ? AND estado = ?').get(normalizedEmail, 'Activo') as any;

    if (user && verifyPassword(password, user.password_hash)) {
      if (!isPasswordHash(user.password_hash)) {
        db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), user.id);
      }
      const { password_hash, ...safeUser } = user;
      const payload: JwtPayload = {
        userId: user.id,
        email: user.email,
        nombre: user.nombre,
        rol: user.rol as 'Admin' | 'Empleado'
      };
      const token = generateToken(payload);
      return res.json({ success: true, user: safeUser, token });
    }
    return res.status(401).json({ success: false, message: 'Credenciales inválidas' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
}

export function handleGetActiveShift(req: any, res: any) {
  try {
    const { empleadoId } = req.params;
    const db = getDb();
    // [SRE-REVISOR] Avoid SELECT * and specify exact columns
    const activeShift = db.prepare(`
      SELECT id, empleado_id, empleado_nombre, fecha_inicio, fecha_cierre, estado, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, created_at 
      FROM turnos WHERE empleado_id = ? AND estado = 'Abierto' LIMIT 1
    `).get(empleadoId) ?? null;
    res.json(activeShift);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleGetActiveShifts(req: any, res: any) {
  try {
    const db = getDb();
    // [SRE-REVISOR] Avoid SELECT * and specify exact columns
    const activeShifts = db.prepare(`
      SELECT id, empleado_id, empleado_nombre, fecha_inicio, fecha_cierre, estado, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, created_at 
      FROM turnos WHERE estado = 'Abierto' ORDER BY fecha_inicio DESC LIMIT 200
    `).all();
    res.json(activeShifts);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleOpenShift(req: any, res: any) {
  try {
    const { empleado_id, empleado_nombre, fecha_inicio } = req.body;
    if (!empleado_id) {
      return res.status(400).json({ error: 'empleado_id es obligatorio' });
    }

    const db = getDb();
    const alreadyOpen = db.prepare(`SELECT id FROM turnos WHERE empleado_id = ? AND estado = 'Abierto' LIMIT 1`).get(empleado_id);
    if (alreadyOpen) {
      return res.status(400).json({ error: 'Ya existe un turno abierto para este empleado' });
    }

    const newTurno = {
      id: `trn-${Date.now()}`,
      empleado_id,
      empleado_nombre: empleado_nombre || 'Empleado',
      fecha_inicio: fecha_inicio || new Date().toISOString(),
      fecha_cierre: null,
      estado: 'Abierto',
      total_efectivo: 0,
      total_nequi: 0,
      total_transferencias: 0,
      total_otros: 0,
      total_vendido: 0,
      created_at: fecha_inicio || new Date().toISOString()
    };

    const openShift = db.transaction(() => {
      db.prepare(`INSERT INTO turnos (id, empleado_id, empleado_nombre, fecha_inicio, fecha_cierre, estado, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, created_at)
        VALUES (@id, @empleado_id, @empleado_nombre, @fecha_inicio, @fecha_cierre, @estado, @total_efectivo, @total_nequi, @total_transferencias, @total_otros, @total_vendido, @created_at)`
      ).run(newTurno);

      logAuditoria({
        usuario_id: empleado_id,
        usuario_nombre: empleado_nombre || 'Empleado',
        tabla: 'turnos',
        accion: 'INICIO_TURNO',
        datos_nuevos: JSON.stringify(newTurno)
      });
    });

    openShift();

    // Sync to Supabase asynchronously
    try {
      syncRecordToSupabase('turnos', newTurno).catch(err => console.error('[Supabase Error] opening shift:', err));
    } catch (e) {
      console.error('[Supabase Sync Error] in handleOpenShift:', e);
    }

    res.json(newTurno);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleCloseShift(req: any, res: any) {
  try {
    const { id } = req.params;
    const { total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, fecha_cierre } = req.body;

    const validation = validateTurnoClose({ total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido });
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const db = getDb();
    // [SRE-REVISOR] Avoid SELECT * and specify exact columns
    const turno = db.prepare('SELECT id, empleado_id, empleado_nombre, fecha_inicio, fecha_cierre, estado, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, created_at FROM turnos WHERE id = ?').get(id) as any;
    if (!turno) {
      return res.status(404).json({ error: 'Turno no encontrado' });
    }

    const closeShift = db.transaction(() => {
      db.prepare(`UPDATE turnos SET estado='Cerrado', fecha_cierre=?, total_efectivo=?, total_nequi=?, total_transferencias=?, total_otros=?, total_vendido=? WHERE id=?`
      ).run(fecha_cierre, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, id);

      const updatedTurno = { ...turno, estado: 'Cerrado', fecha_cierre, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido };

      logAuditoria({
        usuario_id: turno.empleado_id,
        usuario_nombre: turno.empleado_nombre,
        tabla: 'turnos',
        accion: 'FIN_TURNO',
        datos_nuevos: JSON.stringify(updatedTurno),
        turno_id: id
      });

      return updatedTurno;
    });

    const result = closeShift();

    // Sync to Supabase asynchronously
    try {
      syncRecordToSupabase('turnos', result).catch(err => console.error('[Supabase Error] closing shift:', err));
    } catch (e) {
      console.error('[Supabase Sync Error] in handleCloseShift:', e);
    }

    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export function handleConsumeInventory(req: any, res: any) {
  try {
    const { producto_id, cantidad } = req.body;
    const db = getDb();
    deductProductInventory(db, producto_id, cantidad);

    // Sync to Supabase asynchronously
    try {
      // [SRE-REVISOR] Avoid SELECT * and specify exact columns with safe limit
      const currentInventory = db.prepare('SELECT id, nombre, tipo, cantidad_actual, cantidad_minima, unidad, ultima_actualizacion FROM inventario LIMIT 1000').all();
      syncRecordsToSupabase('inventario', currentInventory).catch(err => console.error('[Supabase Error] updating inventory after consumption:', err));
    } catch (e) {
      console.error('[Supabase Sync Error] in handleConsumeInventory:', e);
    }

    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}
