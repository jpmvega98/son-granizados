import path from 'path';
import fs from 'fs';
import Database from 'better-sqlite3';
import { hashPassword, isPasswordHash } from './authMiddleware';
import { initialData } from './seeds/initial_data';

const DB_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'granizados.db');
const LEGACY_JSON = path.join(DB_DIR, 'server_db.json');

let _db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (!_db) {
    throw new Error('Database not initialized. Call initServerDb() first.');
  }
  return _db;
}

export function runMigrations(db: Database.Database) {
  console.log('[Migration Runner] Checking and executing database migrations...');
  
  // Ensure schema_migrations exists
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      executed_at TEXT NOT NULL
    );
  `);

  const migrationsDir = path.join(process.cwd(), 'migrations');
  if (!fs.existsSync(migrationsDir)) {
    console.warn(`[Migration Runner] Migrations directory "${migrationsDir}" does not exist. Skipping migrations.`);
    return;
  }

  try {
    const files = fs.readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql'))
      .sort(); // ensures 001, 002, 003 run in order

    for (const file of files) {
      const alreadyExecuted = db.prepare('SELECT id FROM schema_migrations WHERE name = ?').get(file);
      if (alreadyExecuted) {
        console.log(`[Migration Runner] Migration "${file}" already executed. Skipping.`);
        continue;
      }

      console.log(`[Migration Runner] Executing migration: ${file}`);
      const filePath = path.join(migrationsDir, file);
      const sqlContent = fs.readFileSync(filePath, 'utf8');

      // Split statements by semicolon and execute each
      const statements = sqlContent
        .split(';')
        .map(stmt => stmt.trim())
        .filter(stmt => stmt.length > 0);

      db.transaction(() => {
        for (const stmt of statements) {
          try {
            db.exec(stmt);
          } catch (stmtErr: any) {
            const msg = stmtErr.message.toLowerCase();
            if (
              msg.includes('duplicate column name') || 
              msg.includes('already exists') || 
              msg.includes('near "add": syntax error') ||
              msg.includes('duplicate')
            ) {
              console.log(`[Migration Runner] [Safe Ignore] Statement in "${file}" skipped: ${stmtErr.message}`);
            } else {
              console.error(`[Migration Runner] [Error] Failed to execute statement inside "${file}":`, stmt);
              throw stmtErr; // Rollback transaction for safety on unexpected errors
            }
          }
        }

        // Record successful execution
        const migId = `mig-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
        db.prepare('INSERT INTO schema_migrations (id, name, executed_at) VALUES (?, ?, ?)')
          .run(migId, file, new Date().toISOString());
      })();

      console.log(`[Migration Runner] Successfully completed migration: ${file}`);
    }
  } catch (err: any) {
    console.error('[Migration Runner] Critical error running migrations:', err.message);
  }
}

export function initServerDb() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }

  _db = new Database(DB_FILE);
  _db.pragma('journal_mode = WAL');
  _db.pragma('foreign_keys = ON');
  _db.pragma('busy_timeout = 5000');

  // Run structured migrations
  runMigrations(_db);

  // Fallback to ensure tables and columns exist in any edge cases
  createTables(_db);
  migrateSyncColumns(_db);

  seedDefaultData(_db);
  migrateLegacyJson(_db);
  migratePlaintextPasswords(_db);
}

// ─── Table Definitions ───────────────────────────────────────────────────────

function createTables(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      nombre TEXT NOT NULL,
      rol TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Activo',
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS empleados (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      nombre TEXT NOT NULL,
      apellido TEXT NOT NULL,
      telefono TEXT,
      salario REAL DEFAULT 0,
      estado TEXT NOT NULL DEFAULT 'Activo',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS turnos (
      id TEXT PRIMARY KEY,
      empleado_id TEXT NOT NULL,
      empleado_nombre TEXT NOT NULL,
      fecha_inicio TEXT NOT NULL,
      fecha_cierre TEXT,
      estado TEXT NOT NULL DEFAULT 'Abierto',
      total_efectivo REAL DEFAULT 0,
      total_nequi REAL DEFAULT 0,
      total_transferencias REAL DEFAULT 0,
      total_otros REAL DEFAULT 0,
      total_vendido REAL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS ventas (
      id TEXT PRIMARY KEY,
      turno_id TEXT NOT NULL,
      fecha TEXT NOT NULL,
      total_original REAL NOT NULL,
      descuento_aplicado REAL DEFAULT 0,
      total_final REAL NOT NULL,
      metodo_pago TEXT NOT NULL,
      tipo_pedido TEXT NOT NULL,
      domicilio_detalles TEXT,
      estado TEXT NOT NULL DEFAULT 'Completada',
      items TEXT NOT NULL,
      combo_id TEXT,
      synced INTEGER DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS venta_correcciones (
      id TEXT PRIMARY KEY,
      venta_id TEXT NOT NULL,
      turno_id TEXT NOT NULL,
      usuario_id TEXT NOT NULL,
      usuario_nombre TEXT NOT NULL,
      datos_anteriores TEXT NOT NULL,
      datos_nuevos TEXT NOT NULL,
      motivo TEXT NOT NULL,
      fecha TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS inventario (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      tipo TEXT NOT NULL,
      cantidad_actual REAL DEFAULT 0,
      cantidad_minima REAL DEFAULT 0,
      unidad TEXT NOT NULL,
      ultima_actualizacion TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS desperdicios (
      id TEXT PRIMARY KEY,
      producto_id TEXT,
      insumo_id TEXT,
      nombre TEXT NOT NULL,
      cantidad REAL NOT NULL,
      unidad TEXT NOT NULL,
      motivo TEXT NOT NULL,
      observacion TEXT,
      turno_id TEXT NOT NULL,
      usuario_nombre TEXT NOT NULL,
      fecha TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cortesias (
      id TEXT PRIMARY KEY,
      producto_id TEXT NOT NULL,
      nombre TEXT NOT NULL,
      cantidad INTEGER NOT NULL,
      motivo TEXT NOT NULL,
      turno_id TEXT NOT NULL,
      usuario_nombre TEXT NOT NULL,
      fecha TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS compras (
      id TEXT PRIMARY KEY,
      proveedor_id TEXT NOT NULL,
      proveedor_nombre TEXT NOT NULL,
      fecha TEXT NOT NULL,
      factura TEXT,
      total REAL NOT NULL,
      items TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS proveedores (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      telefono TEXT,
      observaciones TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auditoria (
      id TEXT PRIMARY KEY,
      usuario_id TEXT NOT NULL,
      usuario_nombre TEXT NOT NULL,
      tabla TEXT NOT NULL,
      accion TEXT NOT NULL,
      datos_anteriores TEXT,
      datos_nuevos TEXT,
      fecha TEXT NOT NULL,
      ip TEXT,
      user_agent TEXT,
      turno_id TEXT
    );

    CREATE TABLE IF NOT EXISTS productos (
      id TEXT PRIMARY KEY,
      sabor_id TEXT NOT NULL,
      tamano_id TEXT NOT NULL,
      precio_base REAL NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Activo'
    );

    CREATE TABLE IF NOT EXISTS recetas (
      id TEXT PRIMARY KEY,
      producto_id TEXT NOT NULL,
      mezcla_ml REAL NOT NULL,
      vasos INTEGER NOT NULL DEFAULT 1,
      tapas INTEGER NOT NULL DEFAULT 1,
      pitillos INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS categorias (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      descripcion TEXT,
      estado TEXT NOT NULL DEFAULT 'Activo'
    );

    CREATE TABLE IF NOT EXISTS sabores (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      categoria_id TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Activo',
      require_inventario INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS tamanos (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      volumen_ml REAL NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Activo'
    );

    CREATE TABLE IF NOT EXISTS toppings (
      id TEXT PRIMARY KEY,
      nombre TEXT NOT NULL,
      precio REAL NOT NULL,
      estado TEXT NOT NULL DEFAULT 'Activo'
    );

    -- [SRE-REVISOR] Performance Indexes
    CREATE INDEX IF NOT EXISTS idx_ventas_fecha ON ventas(fecha DESC);
    CREATE INDEX IF NOT EXISTS idx_ventas_turno_estado ON ventas(turno_id, estado);
    CREATE INDEX IF NOT EXISTS idx_turnos_estado_inicio ON turnos(estado, fecha_inicio DESC);
    CREATE INDEX IF NOT EXISTS idx_auditoria_tabla_fecha ON auditoria(tabla, fecha DESC);
    CREATE INDEX IF NOT EXISTS idx_desperdicios_turno_fecha ON desperdicios(turno_id, fecha);
    CREATE INDEX IF NOT EXISTS idx_inventario_tipo ON inventario(tipo);
    
    CREATE INDEX IF NOT EXISTS idx_ventas_estado ON ventas(estado);
    CREATE INDEX IF NOT EXISTS idx_turnos_empleado_id ON turnos(empleado_id);
    CREATE INDEX IF NOT EXISTS idx_cortesias_turno_id ON cortesias(turno_id);
    CREATE INDEX IF NOT EXISTS idx_cortesias_fecha ON cortesias(fecha);

    CREATE INDEX IF NOT EXISTS idx_productos_sabor_tamano ON productos(sabor_id, tamano_id);
    CREATE INDEX IF NOT EXISTS idx_sabores_categoria_id ON sabores(categoria_id);

    -- [SRE-REVISOR] Sync Pending Queue Table for robust Offline-First sync retry
    CREATE TABLE IF NOT EXISTS sync_pending (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tabla TEXT NOT NULL,
      registro_id TEXT NOT NULL,
      accion TEXT NOT NULL, -- 'upsert' or 'delete'
      datos TEXT, -- JSON payload
      intentos INTEGER DEFAULT 0,
      ultimo_error TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sync_pending_lookup ON sync_pending(tabla, registro_id);
  `);
}

// ─── Seed default data ────────────────────────────────────────────────────────

function seedDefaultData(db: Database.Database) {
  const seedAll = db.transaction(() => {
    const now = new Date().toISOString();

    // 1. Users
    const userCount = (db.prepare('SELECT COUNT(*) as count FROM users').get() as any).count;
    if (userCount === 0) {
      const insertUser = db.prepare(`INSERT OR IGNORE INTO users (id, email, nombre, rol, estado, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)`);
      for (const u of initialData.users) {
        const passHash = isPasswordHash(u.password_hash) ? u.password_hash : hashPassword(u.password_hash);
        insertUser.run(u.id, u.email, u.nombre, u.rol, u.estado, passHash, u.created_at || now);
      }
    }

    // 2. Empleados
    const empCount = (db.prepare('SELECT COUNT(*) as count FROM empleados').get() as any).count;
    if (empCount === 0) {
      const insertEmp = db.prepare(`INSERT OR IGNORE INTO empleados (id, user_id, nombre, apellido, telefono, salario, estado, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const e of initialData.empleados) {
        insertEmp.run(e.id, e.user_id, e.nombre, e.apellido, e.telefono, e.salario || 0, e.estado, e.created_at || now);
      }
    }

    // 3. Categorias
    const catCount = (db.prepare('SELECT COUNT(*) as count FROM categorias').get() as any).count;
    if (catCount === 0) {
      const insertCat = db.prepare(`INSERT OR IGNORE INTO categorias (id, nombre, descripcion, estado) VALUES (?, ?, ?, ?)`);
      for (const c of initialData.categorias) {
        insertCat.run(c.id, c.nombre, c.descripcion || null, c.estado);
      }
    }

    // 4. Sabores
    const sabCount = (db.prepare('SELECT COUNT(*) as count FROM sabores').get() as any).count;
    if (sabCount === 0) {
      const insertSab = db.prepare(`INSERT OR IGNORE INTO sabores (id, nombre, categoria_id, estado, require_inventario) VALUES (?, ?, ?, ?, ?)`);
      for (const s of initialData.sabores) {
        insertSab.run(s.id, s.nombre, s.categoria_id, s.estado, s.require_inventario ?? 1);
      }
    }

    // 5. Tamanos
    const tamCount = (db.prepare('SELECT COUNT(*) as count FROM tamanos').get() as any).count;
    if (tamCount === 0) {
      const insertTam = db.prepare(`INSERT OR IGNORE INTO tamanos (id, nombre, volumen_ml, estado) VALUES (?, ?, ?, ?)`);
      for (const t of initialData.tamanos) {
        insertTam.run(t.id, t.nombre, t.volumen_ml, t.estado);
      }
    }

    // 6. Toppings
    const topCount = (db.prepare('SELECT COUNT(*) as count FROM toppings').get() as any).count;
    if (topCount === 0) {
      const insertTop = db.prepare(`INSERT OR IGNORE INTO toppings (id, nombre, precio, estado) VALUES (?, ?, ?, ?)`);
      for (const t of initialData.toppings) {
        insertTop.run(t.id, t.nombre, t.precio, t.estado);
      }
    }

    // 7. Inventario
    const invCount = (db.prepare('SELECT COUNT(*) as count FROM inventario').get() as any).count;
    if (invCount === 0) {
      const insertInv = db.prepare(`INSERT OR IGNORE INTO inventario (id, nombre, tipo, cantidad_actual, cantidad_minima, unidad, ultima_actualizacion) VALUES (?, ?, ?, ?, ?, ?, ?)`);
      for (const i of initialData.inventario) {
        insertInv.run(i.id, i.nombre, i.tipo, i.cantidad_actual || 0, i.cantidad_minima || 0, i.unidad, i.ultima_actualizacion || now);
      }
    }

    // 8. Productos
    const prodCount = (db.prepare('SELECT COUNT(*) as count FROM productos').get() as any).count;
    if (prodCount === 0) {
      const insertProd = db.prepare(`INSERT OR IGNORE INTO productos (id, sabor_id, tamano_id, precio_base, estado) VALUES (?, ?, ?, ?, ?)`);
      for (const p of initialData.productos) {
        insertProd.run(p.id, p.sabor_id, p.tamano_id, p.precio_base, p.estado);
      }
    }

    // 9. Recetas
    const recCount = (db.prepare('SELECT COUNT(*) as count FROM recetas').get() as any).count;
    if (recCount === 0) {
      const insertRec = db.prepare(`INSERT OR IGNORE INTO recetas (id, producto_id, mezcla_ml, vasos, tapas, pitillos) VALUES (?, ?, ?, ?, ?, ?)`);
      for (const r of initialData.recetas) {
        insertRec.run(r.id, r.producto_id, r.mezcla_ml, r.vasos ?? 1, r.tapas ?? 1, r.pitillos ?? 1);
      }
    }

    // 10. Proveedores
    const provCount = (db.prepare('SELECT COUNT(*) as count FROM proveedores').get() as any).count;
    if (provCount === 0) {
      const insertProv = db.prepare(`INSERT OR IGNORE INTO proveedores (id, nombre, telefono, observaciones, created_at) VALUES (?, ?, ?, ?, ?)`);
      for (const p of initialData.proveedores) {
        insertProv.run(p.id, p.nombre, p.telefono || null, p.observaciones || null, p.created_at || now);
      }
    }

    // 11. Auditoria
    const audCount = (db.prepare('SELECT COUNT(*) as count FROM auditoria').get() as any).count;
    if (audCount === 0) {
      const insertAud = db.prepare(`INSERT OR IGNORE INTO auditoria (id, usuario_id, usuario_nombre, tabla, accion, datos_anteriores, datos_nuevos, fecha) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const a of initialData.auditoria) {
        insertAud.run(a.id, a.usuario_id, a.usuario_nombre, a.tabla, a.accion, (a as any).datos_anteriores || null, a.datos_nuevos || null, a.fecha || now);
      }
    }
  });

  seedAll();
}

// ─── Legacy JSON migration ────────────────────────────────────────────────────

function migrateLegacyJson(db: Database.Database) {
  if (!fs.existsSync(LEGACY_JSON)) return;

  // Check if migration was already done (more than 3 users = already migrated or has real data)
  const existing = (db.prepare('SELECT COUNT(*) as count FROM ventas').get() as any).count;
  if (existing > 0) return;

  try {
    const raw = fs.readFileSync(LEGACY_JSON, 'utf-8');
    const legacy = JSON.parse(raw);

    const migrate = db.transaction(() => {
      // Migrate turnos
      const insertTurno = db.prepare(`INSERT OR IGNORE INTO turnos (id, empleado_id, empleado_nombre, fecha_inicio, fecha_cierre, estado, total_efectivo, total_nequi, total_transferencias, total_otros, total_vendido, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const t of (legacy.turnos || [])) {
        insertTurno.run(t.id, t.empleado_id, t.empleado_nombre, t.fecha_inicio, t.fecha_cierre ?? null, t.estado, t.total_efectivo ?? 0, t.total_nequi ?? 0, t.total_transferencias ?? 0, t.total_otros ?? 0, t.total_vendido ?? 0, t.created_at ?? t.fecha_inicio);
      }

      // Migrate ventas
      const insertVenta = db.prepare(`INSERT OR IGNORE INTO ventas (id, turno_id, fecha, total_original, descuento_aplicado, total_final, metodo_pago, tipo_pedido, domicilio_detalles, estado, items, combo_id, synced, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const v of (legacy.ventas || [])) {
        insertVenta.run(v.id, v.turno_id, v.fecha, v.total_original, v.descuento_aplicado ?? 0, v.total_final, v.metodo_pago, v.tipo_pedido, v.domicilio_detalles ? JSON.stringify(v.domicilio_detalles) : null, v.estado, JSON.stringify(v.items), v.combo_id ?? null, 1, v.created_at ?? v.fecha);
      }

      // Migrate corrections
      const insertCor = db.prepare(`INSERT OR IGNORE INTO venta_correcciones (id, venta_id, turno_id, usuario_id, usuario_nombre, datos_anteriores, datos_nuevos, motivo, fecha) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const c of (legacy.venta_correcciones || [])) {
        insertCor.run(c.id, c.venta_id, c.turno_id, c.usuario_id, c.usuario_nombre, c.datos_anteriores, c.datos_nuevos, c.motivo, c.fecha);
      }

      // Migrate desperdicios
      const insertDesp = db.prepare(`INSERT OR IGNORE INTO desperdicios (id, producto_id, insumo_id, nombre, cantidad, unidad, motivo, observacion, turno_id, usuario_nombre, fecha) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const d of (legacy.desperdicios || [])) {
        insertDesp.run(d.id, d.producto_id ?? null, d.insumo_id ?? null, d.nombre, d.cantidad, d.unidad, d.motivo, d.observacion ?? '', d.turno_id, d.usuario_nombre, d.fecha);
      }

      // Migrate cortesias
      const insertCort = db.prepare(`INSERT OR IGNORE INTO cortesias (id, producto_id, nombre, cantidad, motivo, turno_id, usuario_nombre, fecha) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const c of (legacy.cortesias || [])) {
        insertCort.run(c.id, c.producto_id, c.nombre, c.cantidad, c.motivo, c.turno_id, c.usuario_nombre, c.fecha);
      }

      // Migrate compras
      const insertComp = db.prepare(`INSERT OR IGNORE INTO compras (id, proveedor_id, proveedor_nombre, fecha, factura, total, items, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const c of (legacy.compras || [])) {
        insertComp.run(c.id, c.proveedor_id, c.proveedor_nombre, c.fecha, c.factura ?? '', c.total, JSON.stringify(c.items), c.created_at ?? c.fecha);
      }

      // Migrate proveedores
      const insertProv = db.prepare(`INSERT OR IGNORE INTO proveedores (id, nombre, telefono, observaciones, created_at) VALUES (?, ?, ?, ?, ?)`);
      for (const p of (legacy.proveedores || [])) {
        insertProv.run(p.id, p.nombre, p.telefono ?? null, p.observaciones ?? null, p.created_at ?? new Date().toISOString());
      }

      // Migrate auditoria
      const insertAud = db.prepare(`INSERT OR IGNORE INTO auditoria (id, usuario_id, usuario_nombre, tabla, accion, datos_anteriores, datos_nuevos, fecha, ip, user_agent, turno_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
      for (const a of (legacy.auditoria || [])) {
        insertAud.run(a.id, a.usuario_id, a.usuario_nombre, a.tabla, a.accion, a.datos_anteriores ?? null, a.datos_nuevos ?? null, a.fecha, a.ip ?? null, a.user_agent ?? null, a.turno_id ?? null);
      }

      // Update inventory quantities from legacy (override seed values)
      const updateInv = db.prepare(`UPDATE inventario SET cantidad_actual=?, ultima_actualizacion=? WHERE id=?`);
      for (const inv of (legacy.inventario || [])) {
        updateInv.run(inv.cantidad_actual, inv.ultima_actualizacion, inv.id);
      }
    });

    migrate();
    console.log('[DB] Legacy JSON migrated to SQLite successfully.');
    // Rename legacy file so migration doesn't run again
    fs.renameSync(LEGACY_JSON, LEGACY_JSON + '.migrated');
  } catch (err) {
    console.error('[DB] Legacy migration failed (non-fatal):', err);
  }
}

// ─── Inventory deduction helper ───────────────────────────────────────────────

function migratePlaintextPasswords(db: Database.Database) {
  const users = db.prepare('SELECT id, password_hash FROM users').all() as any[];
  const update = db.prepare('UPDATE users SET password_hash = ? WHERE id = ?');

  const migrate = db.transaction(() => {
    for (const user of users) {
      if (typeof user.password_hash === 'string' && !isPasswordHash(user.password_hash)) {
        update.run(hashPassword(user.password_hash), user.id);
      }
    }
  });

  migrate();
}

export function deductProductInventory(
  db: Database.Database,
  productoId: string,
  cantidad: number,
  toppings: any[] = []
) {
  const parts = productoId.split('-');
  const sabor = parts.slice(0, 2).join('-');
  const tamano = parts.slice(2).join('-');

  const recipe = db.prepare('SELECT * FROM recetas WHERE producto_id = ?').get(productoId) as any || {
    mezcla_ml: tamano === 'tam-8oz' ? 236 : tamano === 'tam-12oz' ? 354 : 473,
    vasos: 1,
    tapas: 1,
    pitillos: 1
  };

  const updateInv = db.prepare(`
    UPDATE inventario
    SET cantidad_actual = MAX(0, cantidad_actual - ?),
        ultima_actualizacion = ?
    WHERE id = ?
  `);

  const now = new Date().toISOString();
  const flavorName = sabor.substring(4);
  updateInv.run(recipe.mezcla_ml * cantidad, now, `inv-mezcla-${flavorName}`);

  const sizeName = tamano.substring(4);
  updateInv.run(recipe.vasos * cantidad, now, `inv-vaso-${sizeName}`);
  updateInv.run(recipe.tapas * cantidad, now, 'inv-tapas');
  updateInv.run(recipe.pitillos * cantidad, now, 'inv-pitillos');

  for (const top of toppings) {
    updateInv.run(100 * top.cantidad * cantidad, now, `inv-${top.topping_id}`);
  }
}

export function restoreProductInventory(
  db: Database.Database,
  productoId: string,
  cantidad: number,
  toppings: any[] = []
) {
  const parts = productoId.split('-');
  const sabor = parts.slice(0, 2).join('-');
  const tamano = parts.slice(2).join('-');

  const recipe = db.prepare('SELECT * FROM recetas WHERE producto_id = ?').get(productoId) as any || {
    mezcla_ml: tamano === 'tam-8oz' ? 236 : tamano === 'tam-12oz' ? 354 : 473,
    vasos: 1,
    tapas: 1,
    pitillos: 1
  };

  const updateInv = db.prepare(`
    UPDATE inventario
    SET cantidad_actual = cantidad_actual + ?,
        ultima_actualizacion = ?
    WHERE id = ?
  `);

  const now = new Date().toISOString();
  const flavorName = sabor.substring(4);
  updateInv.run(recipe.mezcla_ml * cantidad, now, `inv-mezcla-${flavorName}`);

  const sizeName = tamano.substring(4);
  updateInv.run(recipe.vasos * cantidad, now, `inv-vaso-${sizeName}`);
  updateInv.run(recipe.tapas * cantidad, now, 'inv-tapas');
  updateInv.run(recipe.pitillos * cantidad, now, 'inv-pitillos');

  for (const top of toppings) {
    updateInv.run(100 * top.cantidad * cantidad, now, `inv-${top.topping_id}`);
  }
}

export function logAuditoria(data: {
  usuario_id: string;
  usuario_nombre: string;
  tabla: string;
  accion: string;
  datos_anteriores?: string | null;
  datos_nuevos?: string | null;
  turno_id?: string | null;
  ip?: string | null;
  user_agent?: string | null;
}) {
  try {
    const db = getDb();
    const id = `aud-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`;
    const fecha = new Date().toISOString();

    db.prepare(`
      INSERT INTO auditoria (
        id, usuario_id, usuario_nombre, tabla, accion, 
        datos_anteriores, datos_nuevos, fecha, ip, user_agent, turno_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      data.usuario_id,
      data.usuario_nombre,
      data.tabla,
      data.accion,
      data.datos_anteriores || null,
      data.datos_nuevos || null,
      fecha,
      data.ip || null,
      data.user_agent || null,
      data.turno_id || null
    );

    const record = {
      id,
      usuario_id: data.usuario_id,
      usuario_nombre: data.usuario_nombre,
      tabla: data.tabla,
      accion: data.accion,
      datos_anteriores: data.datos_anteriores || null,
      datos_nuevos: data.datos_nuevos || null,
      fecha,
      ip: data.ip || null,
      user_agent: data.user_agent || null,
      turno_id: data.turno_id || null,
      synced_at: null as string | null
    };

    // Dynamically import syncRecordToSupabase to avoid circular dependency
    import('./supabase').then(({ syncRecordToSupabase }) => {
      syncRecordToSupabase('auditoria', record).then((res) => {
        if (res.success) {
          try {
            db.prepare('UPDATE auditoria SET synced_at = ? WHERE id = ?').run(new Date().toISOString(), id);
          } catch (updateErr: any) {
            console.error('[Auditoria Update Error] failed to mark auditoria as synced:', updateErr.message);
          }
        }
      }).catch((err) => {
        console.error('[Supabase Sync Error] failed to sync auditoria log:', err.message || err);
      });
    }).catch((err) => {
      console.error('[Supabase Import Error] in logAuditoria:', err.message || err);
    });

    return record;
  } catch (err: any) {
    console.error('[Database Auditoria Error] failed to log auditoria:', err.message || err);
  }
}

export function migrateSyncColumns(db: Database.Database) {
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
      const columnsInfo = db.prepare(`PRAGMA table_info(${table})`).all() as any[];
      const validColumns = columnsInfo.map(c => c.name);

      if (!validColumns.includes('retry_count')) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN retry_count INTEGER DEFAULT 0`);
      }
      if (!validColumns.includes('last_sync_error')) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN last_sync_error TEXT`);
      }
      if (!validColumns.includes('synced_at')) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN synced_at TEXT`);
      }
      if (!validColumns.includes('updated_at')) {
        db.exec(`ALTER TABLE ${table} ADD COLUMN updated_at TEXT`);
      }
    } catch (e) {
      console.error(`[DB Migration] Failed to migrate sync columns for ${table}:`, e);
    }
  }

  // Create sync_conflicts table
  db.exec(`
    CREATE TABLE IF NOT EXISTS sync_conflicts (
      id TEXT PRIMARY KEY,
      tabla TEXT NOT NULL,
      registro_id TEXT NOT NULL,
      datos_locales TEXT,
      datos_servidor TEXT,
      fecha TEXT NOT NULL,
      resuelto INTEGER DEFAULT 0
    );
  `);
}
