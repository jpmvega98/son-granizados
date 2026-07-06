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
  created_at TEXT NOT NULL,
  FOREIGN KEY (turno_id) REFERENCES turnos(id) ON DELETE CASCADE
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
  fecha TEXT NOT NULL,
  FOREIGN KEY (insumo_id) REFERENCES inventario(id)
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

CREATE TABLE IF NOT EXISTS sync_pending (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tabla TEXT NOT NULL,
  registro_id TEXT NOT NULL,
  accion TEXT NOT NULL,
  datos TEXT,
  intentos INTEGER DEFAULT 0,
  ultimo_error TEXT,
  created_at TEXT NOT NULL
);
