/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface User {
  id: string;
  email: string;
  nombre: string;
  rol: 'Admin' | 'Empleado';
  estado: 'Activo' | 'Inactivo';
  created_at: string;
}

export interface Empleado {
  id: string;
  user_id?: string;
  nombre: string;
  apellido: string;
  telefono: string;
  salario: number;
  estado: 'Activo' | 'Inactivo';
  created_at: string;
}

export interface Turno {
  id: string;
  empleado_id: string;
  empleado_nombre: string;
  fecha_inicio: string;
  fecha_cierre?: string;
  estado: 'Abierto' | 'Cerrado';
  total_efectivo: number;
  total_nequi: number;
  total_transferencias: number;
  total_otros: number;
  total_vendido: number;
  created_at: string;
}

export interface Categoria {
  id: string;
  nombre: string;
  descripcion: string;
  estado: 'Activo' | 'Inactivo';
}

export interface Sabor {
  id: string;
  nombre: string;
  categoria_id: string; // Con Alcohol / Sin Alcohol
  estado: 'Activo' | 'Inactivo';
  require_inventario: boolean;
}

export interface Tamano {
  id: string;
  nombre: string; // 8oz, 12oz, 16oz
  volumen_ml: number;
  estado: 'Activo' | 'Inactivo';
}

export interface Topping {
  id: string;
  nombre: string;
  precio: number;
  estado: 'Activo' | 'Inactivo';
}

export interface Producto {
  id: string; // sabor_id + tamano_id or combined
  sabor_id: string;
  tamano_id: string;
  precio_base: number;
  estado: 'Activo' | 'Inactivo';
}

export interface Combo {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  estado: 'Activo' | 'Inactivo';
  fecha_inicio?: string;
  fecha_fin?: string;
  items: {
    producto_id: string;
    cantidad: number;
  }[];
}

export interface Promocion {
  id: string;
  nombre: string;
  tipo: 'porcentaje' | 'fijo' | '2x1' | 'X por Y';
  valor: number; // Porcentaje de descuento, valor fijo, etc.
  producto_id?: string; // Si aplica a un producto específico, o vacío para todos
  fecha_inicio?: string;
  fecha_fin?: string;
  hora_inicio?: string; // HH:MM
  hora_fin?: string; // HH:MM
  dias_semana?: number[]; // [1, 2, 3, 4, 5, 6, 0] para lunes-domingo (0=domingo)
  estado: 'Activo' | 'Inactivo';
}

export interface VentaItemTopping {
  topping_id: string;
  nombre: string;
  cantidad: number;
  precio: number;
}

export interface VentaItem {
  id: string;
  producto_id: string;
  sabor_nombre: string;
  tamano_nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  toppings: VentaItemTopping[];
}

export interface Venta {
  id: string;
  turno_id: string;
  fecha: string;
  total_original: number;
  descuento_aplicado: number;
  total_final: number;
  metodo_pago: 'Efectivo' | 'Nequi' | 'Transferencia' | 'Otro';
  tipo_pedido: 'Local' | 'Para llevar' | 'Domicilio';
  domicilio_detalles?: {
    direccion: string;
    telefono: string;
    observaciones: string;
    valor_domicilio: number;
  };
  estado: 'Completada' | 'Corregida' | 'Cancelada';
  items: VentaItem[];
  combo_id?: string; // opcional si se vendió como combo
  synced: boolean;
  created_at: string;
}

export interface VentaCorreccion {
  id: string;
  venta_id: string;
  turno_id: string;
  usuario_id: string;
  usuario_nombre: string;
  datos_anteriores: string; // JSON string representation
  datos_nuevos: string; // JSON string representation
  motivo: string;
  fecha: string;
}

export interface InventarioItem {
  id: string;
  nombre: string; // "Mezcla Sin Alcohol", "Vasos 8oz", "Tapas", etc.
  tipo: 'insumo' | 'topping' | 'vaso' | 'tapa' | 'pitillo';
  cantidad_actual: number;
  cantidad_minima: number;
  unidad: 'ml' | 'unidades';
  ultima_actualizacion: string;
}

export interface Receta {
  id: string;
  producto_id: string; // sabor + tamaño
  mezcla_ml: number;
  vasos: number;
  tapas: number;
  pitillos: number;
}

export interface Desperdicio {
  id: string;
  producto_id?: string;
  insumo_id?: string; // o inventario_item_id
  nombre: string; // nombre del producto o insumo
  cantidad: number;
  unidad: string;
  motivo: string;
  observacion: string;
  turno_id: string;
  usuario_nombre: string;
  fecha: string;
}

export interface Cortesia {
  id: string;
  producto_id: string;
  nombre: string;
  cantidad: number;
  motivo: string;
  turno_id: string;
  usuario_nombre: string;
  fecha: string;
}

export interface Proveedor {
  id: string;
  nombre: string;
  telefono: string;
  observaciones: string;
  created_at: string;
}

export interface Compra {
  id: string;
  proveedor_id: string;
  proveedor_nombre: string;
  fecha: string;
  factura: string;
  total: number;
  items: {
    insumo_id: string;
    nombre: string;
    cantidad: number;
    precio_unitario: number;
    subtotal: number;
  }[];
  created_at: string;
}

export interface Auditoria {
  id: string;
  usuario_id: string;
  usuario_nombre: string;
  tabla: string;
  accion: 'INSERT' | 'UPDATE' | 'DELETE' | 'CORRECCION' | 'INICIO_TURNO' | 'FIN_TURNO';
  datos_anteriores?: string;
  datos_nuevos?: string;
  fecha: string;
  ip?: string;
  user_agent?: string;
  turno_id?: string;
}

export interface HistorialPrecio {
  id: string;
  producto_id: string;
  sabor_nombre: string;
  tamano_nombre: string;
  precio_anterior: number;
  precio_nuevo: number;
  fecha: string;
  usuario_nombre: string;
}

