// server/seeds/initial_data.ts

export const initialData = {
  users: [
    { id: 'usr-admin', email: 'admin@granizados.com', nombre: 'Administrador Principal', rol: 'Admin', estado: 'Activo', password_hash: 'admin123', created_at: new Date().toISOString() },
    { id: 'usr-juan', email: 'juan@granizados.com', nombre: 'Juan Pérez', rol: 'Empleado', estado: 'Activo', password_hash: 'juan123', created_at: new Date().toISOString() },
    { id: 'usr-maria', email: 'maria@granizados.com', nombre: 'María Castro', rol: 'Empleado', estado: 'Activo', password_hash: 'maria123', created_at: new Date().toISOString() }
  ],
  empleados: [
    { id: 'emp-juan', user_id: 'usr-juan', nombre: 'Juan', apellido: 'Pérez', telefono: '3001234567', salario: 1300000, estado: 'Activo', created_at: new Date().toISOString() },
    { id: 'emp-maria', user_id: 'usr-maria', nombre: 'María', apellido: 'Castro', telefono: '3117654321', salario: 1300000, estado: 'Activo', created_at: new Date().toISOString() }
  ],
  categorias: [
    { id: 'cat-sin-alc', nombre: 'Sin Alcohol', descripcion: 'Granizados tradicionales aptos para todo público', estado: 'Activo' },
    { id: 'cat-con-alc', nombre: 'Con Alcohol', descripcion: 'Granizados con licores premium', estado: 'Activo' }
  ],
  sabores: [
    { id: 'sab-mango', nombre: 'Mango', categoria_id: 'cat-sin-alc', estado: 'Activo', require_inventario: 1 },
    { id: 'sab-fresa', nombre: 'Fresa', categoria_id: 'cat-sin-alc', estado: 'Activo', require_inventario: 1 },
    { id: 'sab-maracuya', nombre: 'Maracuyá', categoria_id: 'cat-sin-alc', estado: 'Activo', require_inventario: 1 },
    { id: 'sab-blueberry', nombre: 'Blueberry', categoria_id: 'cat-sin-alc', estado: 'Activo', require_inventario: 1 },
    { id: 'sab-oreo', nombre: 'Oreo Cream', categoria_id: 'cat-sin-alc', estado: 'Activo', require_inventario: 1 },
    { id: 'sab-margarita', nombre: 'Margarita Limón', categoria_id: 'cat-con-alc', estado: 'Activo', require_inventario: 1 },
    { id: 'sab-mojito', nombre: 'Mojito Coco', categoria_id: 'cat-con-alc', estado: 'Activo', require_inventario: 1 }
  ],
  tamanos: [
    { id: 'tam-8oz', nombre: '8oz', volumen_ml: 236, estado: 'Activo' },
    { id: 'tam-12oz', nombre: '12oz', volumen_ml: 354, estado: 'Activo' },
    { id: 'tam-16oz', nombre: '16oz', volumen_ml: 473, estado: 'Activo' }
  ],
  toppings: [
    { id: 'top-oreo', nombre: 'Oreo triturada', precio: 1000, estado: 'Activo' },
    { id: 'top-gomitas', nombre: 'Gomitas ácidas', precio: 1000, estado: 'Activo' },
    { id: 'top-choco', nombre: 'Chispas de Chocolate', precio: 1500, estado: 'Activo' },
    { id: 'top-leche', nombre: 'Leche condensada', precio: 1000, estado: 'Activo' }
  ],
  inventario: [
    { id: 'inv-mezcla-mango', nombre: 'Mezcla de Mango', tipo: 'insumo', cantidad_actual: 15000, cantidad_minima: 3000, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-mezcla-fresa', nombre: 'Mezcla de Fresa', tipo: 'insumo', cantidad_actual: 12000, cantidad_minima: 3000, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-mezcla-maracuya', nombre: 'Mezcla de Maracuyá', tipo: 'insumo', cantidad_actual: 8000, cantidad_minima: 2000, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-mezcla-blueberry', nombre: 'Mezcla de Blueberry', tipo: 'insumo', cantidad_actual: 6000, cantidad_minima: 2000, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-mezcla-oreo', nombre: 'Mezcla de Oreo Cream', tipo: 'insumo', cantidad_actual: 5000, cantidad_minima: 1500, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-mezcla-margarita', nombre: 'Mezcla Margarita (Licor)', tipo: 'insumo', cantidad_actual: 4000, cantidad_minima: 1500, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-mezcla-mojito', nombre: 'Mezcla Mojito (Licor)', tipo: 'insumo', cantidad_actual: 1200, cantidad_minima: 1500, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    
    { id: 'inv-vaso-8oz', nombre: 'Vasos 8 oz', tipo: 'vaso', cantidad_actual: 350, cantidad_minima: 100, unidad: 'unidades', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-vaso-12oz', nombre: 'Vasos 12 oz', tipo: 'vaso', cantidad_actual: 25, cantidad_minima: 50, unidad: 'unidades', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-vaso-16oz', nombre: 'Vasos 16 oz', tipo: 'vaso', cantidad_actual: 420, cantidad_minima: 100, unidad: 'unidades', ultima_actualizacion: new Date().toISOString() },
    
    { id: 'inv-tapas', nombre: 'Tapas de Vaso', tipo: 'tapa', cantidad_actual: 600, cantidad_minima: 150, unidad: 'unidades', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-pitillos', nombre: 'Pitillos / Pajillas', tipo: 'pitillo', cantidad_actual: 75, cantidad_minima: 100, unidad: 'unidades', ultima_actualizacion: new Date().toISOString() },
    
    { id: 'inv-top-oreo', nombre: 'Topping Oreo triturada', tipo: 'topping', cantidad_actual: 2000, cantidad_minima: 500, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-top-gomitas', nombre: 'Topping Gomitas ácidas', tipo: 'topping', cantidad_actual: 1500, cantidad_minima: 500, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-top-choco', nombre: 'Topping Chispas Choco', tipo: 'topping', cantidad_actual: 1000, cantidad_minima: 300, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    { id: 'inv-top-leche', nombre: 'Topping Leche condensada', tipo: 'topping', cantidad_actual: 1200, cantidad_minima: 300, unidad: 'ml', ultima_actualizacion: new Date().toISOString() },
    
    { id: 'inv-bolsa-mango', nombre: 'Bolsa Pulpa Mango', tipo: 'insumo', cantidad_actual: 1, cantidad_minima: 5, unidad: 'unidades', ultima_actualizacion: new Date().toISOString() }
  ],
  combos: [
    {
      id: 'cmb-pareja',
      nombre: 'Combo Pareja',
      descripcion: '2 Granizados de 12oz de cualquier sabor sin alcohol por un precio especial',
      precio: 15000,
      estado: 'Activo',
      items: [
        { producto_id: 'sab-mango-tam-12oz', cantidad: 2 }
      ]
    },
    {
      id: 'cmb-familiar',
      nombre: 'Combo Familiar',
      descripcion: '4 Granizados de 16oz de cualquier sabor sin alcohol',
      precio: 35000,
      estado: 'Activo',
      items: [
        { producto_id: 'sab-fresa-tam-16oz', cantidad: 4 }
      ]
    },
    {
      id: 'cmb-premium',
      nombre: 'Combo Premium Ron',
      descripcion: '2 Granizados Con Alcohol de 16oz',
      precio: 25000,
      estado: 'Inactivo',
      items: [
        { producto_id: 'sab-mojito-tam-16oz', cantidad: 2 }
      ]
    }
  ],
  promociones: [
    {
      id: 'promo-2x1-martes',
      nombre: '2x1 Martes Tradicionales',
      tipo: '2x1',
      valor: 0,
      producto_id: 'sab-mango-tam-12oz',
      hora_inicio: '12:00',
      hora_fin: '18:00',
      dias_semana: [2],
      estado: 'Activo'
    },
    {
      id: 'promo-feliz-hour',
      nombre: '20% Feliz Hour Cremosos',
      tipo: 'porcentaje',
      valor: 20,
      producto_id: 'sab-oreo-tam-12oz',
      hora_inicio: '15:00',
      hora_fin: '17:00',
      dias_semana: [1, 2, 3, 4, 5],
      estado: 'Activo'
    },
    {
      id: 'promo-fijo-3000',
      nombre: 'Descuento Fijo $3.000',
      tipo: 'fijo',
      valor: 3000,
      producto_id: 'sab-margarita-tam-16oz',
      estado: 'Inactivo'
    }
  ],
  proveedores: [
    { id: 'prov-distri', nombre: 'Distribuidora Central de Pulpa y Vasos', telefono: '3009876543', observaciones: 'Entrega los lunes por la mañana. Recibe transferencias.', created_at: new Date().toISOString() }
  ],
  auditoria: [
    {
      id: 'aud-init',
      usuario_id: 'usr-admin',
      usuario_nombre: 'Administrador Principal',
      tabla: 'sistema',
      accion: 'INSERT',
      datos_nuevos: 'Inicialización de base de datos y catálogo de productos.',
      fecha: new Date().toISOString()
    }
  ],
  precio_historial: [
    { id: 'hp-1', producto_id: 'sab-mango-tam-12oz', sabor_nombre: 'Mango', tamano_nombre: '12oz', precio_anterior: 5500, precio_nuevo: 6000, fecha: '2026-06-20T10:00:00Z', usuario_nombre: 'Administrador Principal' },
    { id: 'hp-2', producto_id: 'sab-fresa-tam-16oz', sabor_nombre: 'Fresa', tamano_nombre: '16oz', precio_anterior: 7500, precio_nuevo: 8000, fecha: '2026-06-22T14:30:00Z', usuario_nombre: 'Administrador Principal' },
    { id: 'hp-3', producto_id: 'sab-mojito-tam-16oz', sabor_nombre: 'Mojito Coco', tamano_nombre: '16oz', precio_anterior: 15000, precio_nuevo: 16000, fecha: '2026-06-24T16:45:00Z', usuario_nombre: 'Administrador Principal' }
  ],
  productos: [] as any[],
  recetas: [] as any[]
};

// Auto-generate productos and recetas based on flavors and sizes
const saboresIds = ['sab-mango', 'sab-fresa', 'sab-maracuya', 'sab-blueberry', 'sab-oreo', 'sab-margarita', 'sab-mojito'];
const tamanosDetails = [
  { id: 'tam-8oz', priceFactor: 1.0, volume: 236 },
  { id: 'tam-12oz', priceFactor: 1.5, volume: 354 },
  { id: 'tam-16oz', priceFactor: 2.0, volume: 473 }
];

for (const saborId of saboresIds) {
  const isConAlcohol = saborId === 'sab-margarita' || saborId === 'sab-mojito';
  const baseVal = isConAlcohol ? 8000 : 4000;
  for (const tam of tamanosDetails) {
    const prodId = `${saborId}-${tam.id}`;
    initialData.productos.push({
      id: prodId,
      sabor_id: saborId,
      tamano_id: tam.id,
      precio_base: baseVal * tam.priceFactor,
      estado: 'Activo'
    });

    initialData.recetas.push({
      id: `rec-${prodId}`,
      producto_id: prodId,
      mezcla_ml: tam.volume,
      vasos: 1,
      tapas: 1,
      pitillos: 1
    });
  }
}
