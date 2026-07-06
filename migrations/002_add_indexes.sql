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
CREATE INDEX IF NOT EXISTS idx_sync_pending_lookup ON sync_pending(tabla, registro_id);
