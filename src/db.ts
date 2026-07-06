/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Dexie, { Table } from 'dexie';
import {
  User,
  Empleado,
  Turno,
  Categoria,
  Sabor,
  Tamano,
  Topping,
  Producto,
  Combo,
  Promocion,
  Venta,
  VentaCorreccion,
  InventarioItem,
  Receta,
  Desperdicio,
  Cortesia,
  Proveedor,
  Compra,
  Auditoria,
  HistorialPrecio
} from './types';

export class GranizadosDB extends Dexie {
  users!: Table<User>;
  empleados!: Table<Empleado>;
  turnos!: Table<Turno>;
  categorias!: Table<Categoria>;
  sabores!: Table<Sabor>;
  tamanos!: Table<Tamano>;
  toppings!: Table<Topping>;
  productos!: Table<Producto>;
  combos!: Table<Combo>;
  promociones!: Table<Promocion>;
  ventas!: Table<Venta>;
  venta_correcciones!: Table<VentaCorreccion>;
  inventario!: Table<InventarioItem>;
  recetas!: Table<Receta>;
  desperdicios!: Table<Desperdicio>;
  cortesias!: Table<Cortesia>;
  proveedores!: Table<Proveedor>;
  compras!: Table<Compra>;
  auditoria!: Table<Auditoria>;
  precio_historial!: Table<HistorialPrecio>;

  constructor() {
    super('GranizadosDatabase');
    this.version(3).stores({
      users: 'id, email, nombre, rol, estado',
      empleados: 'id, nombre, estado',
      turnos: 'id, empleado_id, estado, created_at',
      categorias: 'id, nombre, estado',
      sabores: 'id, nombre, categoria_id, estado',
      tamanos: 'id, nombre, estado',
      toppings: 'id, nombre, estado',
      productos: 'id, sabor_id, tamano_id, estado',
      combos: 'id, nombre, estado',
      promociones: 'id, nombre, estado',
      ventas: 'id, turno_id, fecha, estado, synced',
      venta_correcciones: 'id, venta_id, turno_id',
      inventario: 'id, nombre, tipo',
      recetas: 'id, producto_id',
      desperdicios: 'id, producto_id, insumo_id, fecha',
      cortesias: 'id, producto_id, fecha',
      proveedores: 'id, nombre',
      compras: 'id, proveedor_id, fecha',
      auditoria: 'id, fecha, accion, tabla',
      precio_historial: 'id, producto_id, fecha'
    });
    this.version(4).stores({
      users: 'id, email, nombre, rol, estado',
      empleados: 'id, nombre, estado',
      turnos: 'id, empleado_id, estado, created_at',
      categorias: 'id, nombre, estado',
      sabores: 'id, nombre, categoria_id, estado',
      tamanos: 'id, nombre, estado',
      toppings: 'id, nombre, estado',
      productos: 'id, sabor_id, tamano_id, estado',
      combos: 'id, nombre, estado',
      promociones: 'id, nombre, estado',
      ventas: 'id, turno_id, fecha, estado, synced',
      venta_correcciones: 'id, venta_id, turno_id',
      inventario: 'id, nombre, tipo',
      recetas: 'id, producto_id',
      desperdicios: 'id, producto_id, insumo_id, fecha, turno_id',
      cortesias: 'id, producto_id, fecha, turno_id',
      proveedores: 'id, nombre',
      compras: 'id, proveedor_id, fecha',
      auditoria: 'id, fecha, accion, tabla',
      precio_historial: 'id, producto_id, fecha'
    });
  }
}

export const db = new GranizadosDB();

// Function to populate seed data if DB is empty
export async function populateSeedData() {
  // Seeding is now retrieved dynamically from the server upon successful login.
  return;
}

export async function clearLocalDatabase(skipSeeding: boolean) {
  if (skipSeeding) {
    localStorage.setItem('skip_seeding', 'true');
  } else {
    localStorage.removeItem('skip_seeding');
  }
  
  const tables = [
    db.users, db.empleados, db.turnos, db.categorias, db.sabores, 
    db.tamanos, db.toppings, db.productos, db.combos, db.promociones, 
    db.ventas, db.venta_correcciones, db.inventario, db.recetas, 
    db.desperdicios, db.cortesias, db.proveedores, db.compras, 
    db.auditoria, db.precio_historial
  ];
  
  await Promise.all(tables.map(t => t.clear()));
  localStorage.removeItem('granizados_user');
  localStorage.removeItem('granizados_shift_id');
}

