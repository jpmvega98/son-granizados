CREATE TABLE IF NOT EXISTS sync_conflicts (
  id TEXT PRIMARY KEY,
  tabla TEXT NOT NULL,
  registro_id TEXT NOT NULL,
  datos_locales TEXT,
  datos_servidor TEXT,
  fecha TEXT NOT NULL,
  resuelto INTEGER DEFAULT 0
);

ALTER TABLE users ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE users ADD COLUMN last_sync_error TEXT;
ALTER TABLE users ADD COLUMN synced_at TEXT;

ALTER TABLE empleados ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE empleados ADD COLUMN last_sync_error TEXT;
ALTER TABLE empleados ADD COLUMN synced_at TEXT;

ALTER TABLE turnos ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE turnos ADD COLUMN last_sync_error TEXT;
ALTER TABLE turnos ADD COLUMN synced_at TEXT;

ALTER TABLE ventas ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE ventas ADD COLUMN last_sync_error TEXT;
ALTER TABLE ventas ADD COLUMN synced_at TEXT;

ALTER TABLE venta_correcciones ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE venta_correcciones ADD COLUMN last_sync_error TEXT;
ALTER TABLE venta_correcciones ADD COLUMN synced_at TEXT;

ALTER TABLE inventario ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE inventario ADD COLUMN last_sync_error TEXT;
ALTER TABLE inventario ADD COLUMN synced_at TEXT;

ALTER TABLE desperdicios ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE desperdicios ADD COLUMN last_sync_error TEXT;
ALTER TABLE desperdicios ADD COLUMN synced_at TEXT;

ALTER TABLE cortesias ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE cortesias ADD COLUMN last_sync_error TEXT;
ALTER TABLE cortesias ADD COLUMN synced_at TEXT;

ALTER TABLE compras ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE compras ADD COLUMN last_sync_error TEXT;
ALTER TABLE compras ADD COLUMN synced_at TEXT;

ALTER TABLE auditoria ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE auditoria ADD COLUMN last_sync_error TEXT;
ALTER TABLE auditoria ADD COLUMN synced_at TEXT;

ALTER TABLE proveedores ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE proveedores ADD COLUMN last_sync_error TEXT;
ALTER TABLE proveedores ADD COLUMN synced_at TEXT;

ALTER TABLE productos ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE productos ADD COLUMN last_sync_error TEXT;
ALTER TABLE productos ADD COLUMN synced_at TEXT;

ALTER TABLE recetas ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE recetas ADD COLUMN last_sync_error TEXT;
ALTER TABLE recetas ADD COLUMN synced_at TEXT;

ALTER TABLE categorias ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE categorias ADD COLUMN last_sync_error TEXT;
ALTER TABLE categorias ADD COLUMN synced_at TEXT;

ALTER TABLE sabores ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE sabores ADD COLUMN last_sync_error TEXT;
ALTER TABLE sabores ADD COLUMN synced_at TEXT;

ALTER TABLE tamanos ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE tamanos ADD COLUMN last_sync_error TEXT;
ALTER TABLE tamanos ADD COLUMN synced_at TEXT;

ALTER TABLE toppings ADD COLUMN retry_count INTEGER DEFAULT 0;
ALTER TABLE toppings ADD COLUMN last_sync_error TEXT;
ALTER TABLE toppings ADD COLUMN synced_at TEXT;
