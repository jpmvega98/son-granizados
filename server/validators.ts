/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export function validateLogin(email?: string, password?: string): { valid: boolean; error?: string } {
  if (!email || typeof email !== 'string' || !email.includes('@')) {
    return { valid: false, error: 'Correo electrónico no válido.' };
  }
  if (!password || typeof password !== 'string' || password.length < 4) {
    return { valid: false, error: 'La contraseña debe tener al menos 4 caracteres.' };
  }
  return { valid: true };
}

export function validateSale(sale?: any): { valid: boolean; error?: string } {
  if (!sale) {
    return { valid: false, error: 'Datos de venta no proporcionados.' };
  }
  if (!sale.id || typeof sale.id !== 'string') {
    return { valid: false, error: 'El ID de la venta es requerido y debe ser texto.' };
  }
  if (!sale.items || !Array.isArray(sale.items) || sale.items.length === 0) {
    return { valid: false, error: 'La venta debe contener al menos un producto.' };
  }
  if (typeof sale.total_final !== 'number' || sale.total_final < 0) {
    return { valid: false, error: 'El total de la venta debe ser un número mayor o igual a cero.' };
  }
  if (!sale.metodo_pago || !['Efectivo', 'Nequi', 'Transferencia', 'Otro'].includes(sale.metodo_pago)) {
    return { valid: false, error: 'Método de pago no válido.' };
  }
  return { valid: true };
}

export function validateTurnoClose(totals?: any): { valid: boolean; error?: string } {
  if (!totals) {
    return { valid: false, error: 'Totales de cierre no proporcionados.' };
  }
  if (typeof totals.total_efectivo !== 'number' || totals.total_efectivo < 0) {
    return { valid: false, error: 'El total en efectivo de cierre debe ser un número positivo.' };
  }
  if (typeof totals.total_nequi !== 'number' || totals.total_nequi < 0) {
    return { valid: false, error: 'El total en Nequi de cierre debe ser un número positivo.' };
  }
  return { valid: true };
}
