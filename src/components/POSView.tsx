/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { db } from '../db';
import { Sabor, Tamano, Topping, Venta, VentaItem, VentaItemTopping, Turno, User, Combo, Promocion, InventarioItem, Receta } from '../types';
import { addToSyncQueue, runSynchronization } from '../services/syncService';
import { ArrowLeft, Trash2, ShoppingCart, Percent, Sparkles, AlertTriangle, Sun, Moon, Printer, CheckCircle, Info } from 'lucide-react';
import { playAlertChime } from './dashboard/utils/sound';
import POSCheckout from './POSCheckout';
import POSCustomizer from './POSCustomizer';

interface POSViewProps {
  user: User;
  activeShift: Turno;
  onGoBack: () => void;
  onSaleCompleted: () => void;
}

export default function POSView({ user, activeShift, onGoBack, onSaleCompleted }: POSViewProps) {
  // Catalogs
  const [sabores, setSabores] = useState<Sabor[]>([]);
  const [tamanos, setTamanos] = useState<Tamano[]>([]);
  const [toppings, setToppings] = useState<Topping[]>([]);
  const [combos, setCombos] = useState<Combo[]>([]);
  const [promociones, setPromociones] = useState<Promocion[]>([]);
  const [inventory, setInventory] = useState<InventarioItem[]>([]);
  const [recetas, setRecetas] = useState<Receta[]>([]);

  // Selection state
  const [selectedSabor, setSelectedSabor] = useState<string | null>(null);
  const [selectedTamano, setSelectedTamano] = useState<string>('tam-12oz');
  const [selectedToppings, setSelectedToppings] = useState<{ [id: string]: number }>({});

  // Cart
  const [cartItems, setCartItems] = useState<VentaItem[]>([]);
  const [appliedCombo, setAppliedCombo] = useState<string | null>(null);

  // Checkout (Cobro) Screen states
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [metodoPago, setMetodoPago] = useState<'Efectivo' | 'Nequi' | 'Transferencia' | 'Otro'>('Efectivo');
  const [tipoPedido, setTipoPedido] = useState<'Local' | 'Para llevar' | 'Domicilio'>('Local');
  
  // Domicilio details
  const [domDireccion, setDomDireccion] = useState('');
  const [domTelefono, setDomTelefono] = useState('');
  const [domObs, setDomObs] = useState('');
  const [domValor, setDomValor] = useState<number | ''>(3000);

  // Cash keypad
  const [cashReceived, setCashReceived] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState('');
  const [completedSale, setCompletedSale] = useState<Venta | null>(null);
  const [isPrinting, setIsPrinting] = useState(false);
  const [stockAlert, setStockAlert] = useState<string | null>(null);
  const [allowNoStock, setAllowNoStock] = useState(false);

  // Floating Toast notifications state and helpers
  const [toasts, setToasts] = useState<{ id: string; message: string; type: 'success' | 'error' | 'warning' | 'info' }[]>([]);
  const showToast = (message: string, type: 'success' | 'error' | 'warning' | 'info' = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    setToasts(prev => [...prev, { id, message, type }]);
    
    // Play sound chimes based on type
    if (type === 'success') {
      playAlertChime('success');
    } else if (type === 'error' || type === 'warning') {
      playAlertChime('warning');
    } else {
      playAlertChime('click');
    }

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 5000);
  };

  // Day/Night theme state
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const savedEmployee = localStorage.getItem('theme_mode');
    const savedAdmin = localStorage.getItem('admin_theme_mode');
    if (user.rol === 'Admin' && savedAdmin) return savedAdmin !== 'light';
    if (savedEmployee) return savedEmployee !== 'light';
    return true; // default to dark
  });

  const toggleTheme = () => {
    setIsDarkMode(prev => {
      const next = !prev;
      if (user.rol === 'Admin') {
        localStorage.setItem('admin_theme_mode', next ? 'dark' : 'light');
      } else {
        localStorage.setItem('theme_mode', next ? 'dark' : 'light');
      }
      return next;
    });
  };

  useEffect(() => {
    loadCatalogs();
  }, []);

  const loadCatalogs = async () => {
    const sab = await db.sabores.where('estado').equals('Activo').toArray();
    setSabores(sab);
    const tam = await db.tamanos.where('estado').equals('Activo').toArray();
    setTamanos(tam);
    const top = await db.toppings.where('estado').equals('Activo').toArray();
    setToppings(top);
    const cmb = await db.combos.where('estado').equals('Activo').toArray();
    setCombos(cmb);
    const prom = await db.promociones.where('estado').equals('Activo').toArray();
    setPromociones(prom);

    const inv = await db.inventario.toArray();
    setInventory(inv);
    const rec = await db.recetas.toArray();
    setRecetas(rec);

    if (sab.length > 0 && !selectedSabor) {
      setSelectedSabor(sab[0].id);
    }
  };

  const checkStock = (saborId: string, tamanoId: string, toppingsSelected: { [id: string]: number } = {}): { hasStock: boolean; details: string[] } => {
    const prodId = `${saborId}-${tamanoId}`;
    const recipe = recetas.find(r => r.producto_id === prodId) || {
      id: `rec-${prodId}`,
      producto_id: prodId,
      mezcla_ml: tamanoId === 'tam-8oz' ? 236 : tamanoId === 'tam-12oz' ? 354 : 473,
      vasos: 1,
      tapas: 1,
      pitillos: 1
    };

    const details: string[] = [];
    let hasStock = true;

    // 1. Check mix stock
    const mixMap: { [id: string]: string } = {
      'sab-mango': 'inv-mezcla-mango',
      'sab-fresa': 'inv-mezcla-fresa',
      'sab-maracuya': 'inv-mezcla-maracuya',
      'sab-blueberry': 'inv-mezcla-blueberry',
      'sab-oreo': 'inv-mezcla-oreo',
      'sab-margarita': 'inv-mezcla-margarita',
      'sab-mojito': 'inv-mezcla-mojito'
    };
    const mixInvId = mixMap[saborId];
    if (mixInvId) {
      const mixItem = inventory.find(i => i.id === mixInvId);
      if (!mixItem || mixItem.cantidad_actual < recipe.mezcla_ml) {
        hasStock = false;
        details.push(`Falta mezcla de sabor (${mixItem ? mixItem.cantidad_actual : 0}ml de ${recipe.mezcla_ml}ml)`);
      }
    }

    // 2. Check cup stock
    const vasoInvId = tamanoId === 'tam-8oz' ? 'inv-vaso-8oz' : tamanoId === 'tam-12oz' ? 'inv-vaso-12oz' : 'inv-vaso-16oz';
    const vasoItem = inventory.find(i => i.id === vasoInvId);
    if (!vasoItem || vasoItem.cantidad_actual < recipe.vasos) {
      hasStock = false;
      details.push(`Faltan Vasos (${vasoItem ? vasoItem.cantidad_actual : 0} disp.)`);
    }

    // 3. Check lids and straws
    const lidItem = inventory.find(i => i.id === 'inv-tapas');
    if (!lidItem || lidItem.cantidad_actual < recipe.tapas) {
      hasStock = false;
      details.push(`Faltan Tapas (${lidItem ? lidItem.cantidad_actual : 0} disp.)`);
    }
    const strawItem = inventory.find(i => i.id === 'inv-pitillos');
    if (!strawItem || strawItem.cantidad_actual < recipe.pitillos) {
      hasStock = false;
      details.push(`Faltan Pitillos (${strawItem ? strawItem.cantidad_actual : 0} disp.)`);
    }

    // 4. Check toppings stock
    Object.entries(toppingsSelected).forEach(([topId, qty]) => {
      if (qty > 0) {
        const topItem = inventory.find(i => i.id === `inv-${topId}`);
        const needed = 100 * qty;
        if (!topItem || topItem.cantidad_actual < needed) {
          hasStock = false;
          details.push(`Falta Topping ${topItem ? topItem.nombre : topId} (${topItem ? topItem.cantidad_actual : 0}ml disp.)`);
        }
      }
    });

    return { hasStock, details };
  };

  const calculatePromoDiscount = (productoId: string, basePrice: number, quantity: number): { discount: number; promoName: string | null } => {
    const now = new Date();
    const hour = now.getHours();
    const minute = now.getMinutes();
    const currentDay = now.getDay();

    for (const promo of promociones) {
      if (promo.producto_id && promo.producto_id !== productoId) continue;
      if (promo.dias_semana && !promo.dias_semana.includes(currentDay)) continue;

      if (promo.hora_inicio && promo.hora_fin) {
        const [startH, startM] = promo.hora_inicio.split(':').map(Number);
        const [endH, endM] = promo.hora_fin.split(':').map(Number);

        const nowMins = hour * 60 + minute;
        const startMins = startH * 60 + startM;
        const endMins = endH * 60 + endM;

        if (nowMins < startMins || nowMins > endMins) continue;
      }

      if (promo.tipo === '2x1') {
        const pairs = Math.floor(quantity / 2);
        return { discount: pairs * basePrice, promoName: promo.nombre };
      } else if (promo.tipo === 'porcentaje') {
        return { discount: Math.round((basePrice * quantity) * (promo.valor / 100)), promoName: promo.nombre };
      } else if (promo.tipo === 'fijo') {
        return { discount: Math.min(basePrice * quantity, promo.valor * quantity), promoName: promo.nombre };
      }
    }

    return { discount: 0, promoName: null };
  };

  const handleAddToCart = async () => {
    try {
      if (!selectedSabor) return;
      const saborObj = sabores.find(s => s.id === selectedSabor);
      const tamanoObj = tamanos.find(t => t.id === selectedTamano);
      if (!saborObj || !tamanoObj) return;

      const productoId = `${selectedSabor}-${selectedTamano}`;

      // Preventative stock check
      const { hasStock, details } = checkStock(selectedSabor, selectedTamano, selectedToppings);
      if (!hasStock && !allowNoStock) {
        setStockAlert(`No se puede agregar: ${details.join(', ')}`);
        setTimeout(() => setStockAlert(null), 4000);
        return;
      }

      // Dynamic price lookup from IndexedDB
      const product = await db.productos.get(productoId);
      const finalBase = product ? product.precio_base : (selectedSabor.startsWith('sab-margarita') || selectedSabor.startsWith('sab-mojito') ? 8000 : 4000) * (selectedTamano === 'tam-8oz' ? 1.0 : selectedTamano === 'tam-12oz' ? 1.5 : 2.0);

      const toppingsList: VentaItemTopping[] = [];
      let toppingsTotal = 0;
      Object.entries(selectedToppings).forEach(([id, val]) => {
        const qty = val as number;
        if (qty <= 0) return;
        const tObj = toppings.find(t => t.id === id);
        if (tObj) {
          toppingsList.push({
            topping_id: id,
            nombre: tObj.nombre,
            cantidad: qty,
            precio: tObj.precio
          });
          toppingsTotal += tObj.precio * qty;
        }
      });

      const itemSubtotal = (finalBase + toppingsTotal);
      const newItem: VentaItem = {
        id: `item-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
        producto_id: productoId,
        sabor_nombre: saborObj.nombre,
        tamano_nombre: tamanoObj.nombre,
        cantidad: 1,
        precio_unitario: itemSubtotal,
        subtotal: itemSubtotal,
        toppings: toppingsList
      };

      setCartItems(prev => [...prev, newItem]);
      setSelectedToppings({});
      setStockAlert(null); // Clear previous alerts on success
    } catch (err: any) {
      console.error('Error adding product to cart:', err);
      setStockAlert(`Error al agregar al carrito: ${err?.message || err}`);
      setTimeout(() => setStockAlert(null), 5000);
    }
  };

  const handleAddFavorite = async (saborId: string, tamanoId: string) => {
    const saborObj = sabores.find(s => s.id === saborId);
    const tamanoObj = tamanos.find(t => t.id === tamanoId);
    if (!saborObj || !tamanoObj) return;

    // Preventative stock check
    const { hasStock, details } = checkStock(saborId, tamanoId, {});
    if (!hasStock && !allowNoStock) {
      setStockAlert(`No se puede agregar favorito: ${details.join(', ')}`);
      setTimeout(() => setStockAlert(null), 4000);
      return;
    }

    const productoId = `${saborId}-${tamanoId}`;
    const product = await db.productos.get(productoId);
    const itemSubtotal = product ? product.precio_base : (saborId.startsWith('sab-margarita') || saborId.startsWith('sab-mojito') ? 8000 : 4000) * (tamanoId === 'tam-8oz' ? 1.0 : tamanoId === 'tam-12oz' ? 1.5 : 2.0);

    const newItem: VentaItem = {
      id: `item-fav-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      producto_id: productoId,
      sabor_nombre: saborObj.nombre,
      tamano_nombre: tamanoObj.nombre,
      cantidad: 1,
      precio_unitario: itemSubtotal,
      subtotal: itemSubtotal,
      toppings: []
    };

    setCartItems(prev => [...prev, newItem]);
  };

  const handleAddCombo = async (combo: Combo) => {
    // Check stock for all items in combo preventatively
    let canSellCombo = true;
    const allDetails: string[] = [];

    combo.items.forEach((item) => {
      const parts = item.producto_id.split('-');
      const saborId = parts.slice(0, 2).join('-');
      const tamanoId = parts.slice(2).join('-');
      
      const { hasStock, details } = checkStock(saborId, tamanoId, {});
      if (!hasStock) {
        canSellCombo = false;
        allDetails.push(...details);
      }
    });

    if (!canSellCombo && !allowNoStock) {
      setStockAlert(`No se puede agregar combo: ${allDetails.join(', ')}`);
      setTimeout(() => setStockAlert(null), 4000);
      return;
    }

    setCartItems([]);
    setAppliedCombo(combo.id);

    combo.items.forEach((item, index) => {
      const parts = item.producto_id.split('-');
      const saborId = parts.slice(0, 2).join('-');
      const tamanoId = parts.slice(2).join('-');

      const saborObj = sabores.find(s => s.id === saborId) || { nombre: 'Granizado' };
      const tamanoObj = tamanos.find(t => t.id === tamanoId) || { nombre: '12oz' };

      const comboItem: VentaItem = {
        id: `combo-item-${index}-${Date.now()}`,
        producto_id: item.producto_id,
        sabor_nombre: saborObj.nombre,
        tamano_nombre: tamanoObj.nombre,
        cantidad: item.cantidad,
        precio_unitario: Math.round(combo.precio / combo.items.reduce((sum, i) => sum + i.cantidad, 0)),
        subtotal: Math.round(combo.precio / combo.items.reduce((sum, i) => sum + i.cantidad, 0)) * item.cantidad,
        toppings: []
      };

      setCartItems(prev => [...prev, comboItem]);
    });
  };

  const handleToppingQtyChange = (toppingId: string, diff: number) => {
    setSelectedToppings(prev => {
      const current = prev[toppingId] || 0;
      const next = Math.max(0, current + diff);
      return { ...prev, [toppingId]: next };
    });
  };

  const totalOriginal = cartItems.reduce((sum, i) => sum + i.subtotal, 0);
  let totalDiscount = 0;
  const promoDetails: string[] = [];

  if (appliedCombo) {
    const comboObj = combos.find(c => c.id === appliedCombo);
    if (comboObj) {
      const calcSubtotal = cartItems.reduce((sum, i) => sum + i.subtotal, 0);
      totalDiscount = Math.max(0, calcSubtotal - comboObj.precio);
      promoDetails.push(`Combo: ${comboObj.nombre}`);
    }
  } else {
    cartItems.forEach(item => {
      const { discount, promoName } = calculatePromoDiscount(item.producto_id, item.precio_unitario, item.cantidad);
      if (discount > 0) {
        totalDiscount += discount;
        if (promoName && !promoDetails.includes(promoName)) {
          promoDetails.push(promoName);
        }
      }
    });
  }

  const finalTotal = Math.max(0, totalOriginal - totalDiscount + (tipoPedido === 'Domicilio' ? Number(domValor) : 0));
  const changeAmount = (Number(cashReceived) || 0) > 0 ? Math.max(0, (Number(cashReceived) || 0) - finalTotal) : 0;

  const handleFinalizeSale = async () => {
    if (cartItems.length === 0) return;

    const saleRecord: Venta = {
      id: `vnt-${Date.now()}`,
      turno_id: activeShift.id,
      fecha: new Date().toISOString(),
      total_original: totalOriginal,
      descuento_aplicado: totalDiscount,
      total_final: finalTotal,
      metodo_pago: metodoPago,
      tipo_pedido: tipoPedido,
      domicilio_detalles: tipoPedido === 'Domicilio' ? {
        direccion: domDireccion,
        telefono: domTelefono,
        observaciones: domObs,
        valor_domicilio: Number(domValor)
      } : undefined,
      estado: 'Completada',
      items: cartItems,
      combo_id: appliedCombo || undefined,
      synced: false,
      created_at: new Date().toISOString()
    };

    await db.ventas.add(saleRecord);

    for (const item of cartItems) {
      const parts = item.producto_id.split('-');
      const saborId = parts.slice(0, 2).join('-');
      const tamanoId = parts.slice(2).join('-');
      const mlNeeded = tamanoId === 'tam-8oz' ? 236 : tamanoId === 'tam-12oz' ? 354 : 473;
      const mixMap: { [id: string]: string } = {
        'sab-mango': 'inv-mezcla-mango',
        'sab-fresa': 'inv-mezcla-fresa',
        'sab-maracuya': 'inv-mezcla-maracuya',
        'sab-blueberry': 'inv-mezcla-blueberry',
        'sab-oreo': 'inv-mezcla-oreo',
        'sab-margarita': 'inv-mezcla-margarita',
        'sab-mojito': 'inv-mezcla-mojito'
      };

      const mixInvId = mixMap[saborId];
      if (mixInvId) {
        await db.inventario.where('id').equals(mixInvId).modify((invItem) => {
          invItem.cantidad_actual = Math.max(0, invItem.cantidad_actual - (mlNeeded * item.cantidad));
          invItem.ultima_actualizacion = new Date().toISOString();
        });
      }

      const vasoInvId = tamanoId === 'tam-8oz' ? 'inv-vaso-8oz' : tamanoId === 'inv-vaso-12oz' ? 'inv-vaso-12oz' : 'inv-vaso-16oz';
      await db.inventario.where('id').equals(vasoInvId).modify((invItem) => {
        invItem.cantidad_actual = Math.max(0, invItem.cantidad_actual - item.cantidad);
      });

      await db.inventario.where('id').equals('inv-tapas').modify((invItem) => {
        invItem.cantidad_actual = Math.max(0, invItem.cantidad_actual - item.cantidad);
      });
      await db.inventario.where('id').equals('inv-pitillos').modify((invItem) => {
        invItem.cantidad_actual = Math.max(0, invItem.cantidad_actual - item.cantidad);
      });

      for (const top of item.toppings) {
        await db.inventario.where('id').equals(`inv-${top.topping_id}`).modify((invItem) => {
          invItem.cantidad_actual = Math.max(0, invItem.cantidad_actual - (100 * top.cantidad * item.cantidad));
        });
      }
    }

    await db.turnos.where('id').equals(activeShift.id).modify((shift) => {
      shift.total_vendido += finalTotal;
      if (metodoPago === 'Efectivo') shift.total_efectivo += finalTotal;
      else if (metodoPago === 'Nequi') shift.total_nequi += finalTotal;
      else if (metodoPago === 'Transferencia') shift.total_transferencias += finalTotal;
      else shift.total_otros += finalTotal;
    });

    addToSyncQueue('venta', saleRecord);
    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: user.id,
      usuario_nombre: user.nombre,
      tabla: 'ventas',
      accion: 'INSERT',
      datos_nuevos: JSON.stringify(saleRecord),
      fecha: new Date().toISOString(),
      turno_id: activeShift.id
    });

    if (navigator.onLine) {
      runSynchronization();
    }

    // Refresh local stock inventory states
    await loadCatalogs();

    setSuccessMessage('VENTA REGISTRADA CON ÉXITO');
    setCompletedSale(saleRecord);
  };

  return (
    <div className={`min-h-screen transition-colors duration-300 pb-12 ${isDarkMode ? 'bg-[#030712] text-slate-100' : 'bg-slate-50 text-slate-850'}`} id="pos_container_root">
      <div className="max-w-7xl mx-auto p-4 md:p-6" id="pos_container">
        {stockAlert && (
          <div className="bg-rose-950/40 border border-rose-500/30 text-rose-300 px-4 py-3 rounded-xl mb-4 text-xs font-bold flex items-center gap-2 animate-bounce">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{stockAlert}</span>
          </div>
        )}

        <div className={`flex flex-col sm:flex-row justify-between items-start sm:items-center border rounded-2xl p-4 mb-6 gap-4 transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
          <div className="flex items-center gap-3">
            <button
              onClick={onGoBack}
              className={`flex items-center gap-2 text-xs font-bold transition cursor-pointer mr-2 ${isDarkMode ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'}`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver al Dashboard</span>
            </button>
            <span className={`text-sm font-black tracking-widest uppercase flex items-center gap-1.5 border-l pl-4 ${isDarkMode ? 'text-slate-200 border-slate-800' : 'text-slate-800 border-slate-200'}`}>
              <span className="text-sky-400">🍧</span> Son Granizados POS
            </span>
          </div>

          <div className="flex items-center gap-6">
            {/* Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-xl border transition-all duration-300 cursor-pointer ${
                isDarkMode 
                  ? 'bg-slate-950 border-slate-800 hover:border-slate-700 text-yellow-400' 
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-indigo-600 shadow-sm'
              }`}
              title={isDarkMode ? "Cambiar a Modo Claro" : "Cambiar a Modo Oscuro"}
            >
              {isDarkMode ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
            </button>

            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input 
                type="checkbox" 
                checked={allowNoStock} 
                onChange={(e) => setAllowNoStock(e.target.checked)} 
                className={`rounded text-sky-500 focus:ring-sky-500 w-3.5 h-3.5 cursor-pointer ${isDarkMode ? 'border-slate-700 bg-slate-950' : 'border-slate-300 bg-white'}`}
              />
              <span className="text-[10px] uppercase tracking-widest font-black text-slate-400">Permitir ventas sin stock</span>
            </label>
            <div className="text-right">
              <span className="text-[10px] uppercase tracking-widest font-bold text-slate-500">Operador:</span>
              <span className="text-xs font-bold text-sky-400 ml-1.5">{user.nombre}</span>
            </div>
          </div>
        </div>

      {completedSale ? (
        <div className="max-w-md mx-auto my-6 animate-fadeIn" id="pos_success_ticket_screen">
          {/* Status Alert */}
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 dark:text-emerald-400 px-4 py-3.5 rounded-2xl mb-6 text-center text-xs font-black tracking-widest uppercase flex items-center justify-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-500" />
            <span>VENTA REGISTRADA CON ÉXITO</span>
          </div>

          {/* Thermal Receipt Paper card */}
          <div className="bg-[#FAF9F5] text-slate-900 font-mono text-xs p-6 shadow-xl rounded-2xl border border-slate-200 relative overflow-hidden" id="thermal_receipt_paper">
            {/* Soft decorative jagged edge on top & bottom */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-200 via-transparent to-transparent opacity-50"></div>

            {/* Receipt Header */}
            <div className="text-center space-y-1 mb-4">
              <span className="text-sm font-black tracking-wider block">🍧 SON GRANIZADOS</span>
              <p className="text-[10px] text-slate-500 font-bold">Refrescando Momentos S.A.S.</p>
              <p className="text-[9px] text-slate-500">NIT 901.453.882-3</p>
              <p className="text-[9px] text-slate-500">Calle Principal #12-45, Bucaramanga</p>
              <p className="text-[9px] text-slate-500">Teléfono: +57 312 456 7890</p>
              <div className="border-b border-dashed border-slate-300 my-2"></div>
            </div>

            {/* Receipt metadata */}
            <div className="space-y-1 text-[10px] text-slate-650">
              <div className="flex justify-between">
                <span>FACTURA:</span>
                <span className="font-bold">{completedSale.id}</span>
              </div>
              <div className="flex justify-between">
                <span>FECHA:</span>
                <span>{new Date(completedSale.fecha).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>CAJERO:</span>
                <span>{user.nombre.toUpperCase()}</span>
              </div>
              <div className="flex justify-between">
                <span>PEDIDO:</span>
                <span className="font-bold uppercase">{completedSale.tipo_pedido}</span>
              </div>
              {completedSale.domicilio_detalles && (
                <div className="bg-slate-150/50 p-2 rounded mt-1.5 space-y-0.5 border border-slate-250">
                  <div className="font-bold uppercase text-[8px] text-slate-500">Detalles de Entrega:</div>
                  <div>Dir: {completedSale.domicilio_detalles.direccion}</div>
                  <div>Tel: {completedSale.domicilio_detalles.telefono}</div>
                  {completedSale.domicilio_detalles.observaciones && <div>Obs: {completedSale.domicilio_detalles.observaciones}</div>}
                </div>
              )}
              <div className="border-b border-dashed border-slate-300 my-2"></div>
            </div>

            {/* Receipt items list */}
            <div className="space-y-2 my-3">
              <div className="grid grid-cols-12 font-bold text-[10px] text-slate-700">
                <span className="col-span-6">ITEM</span>
                <span className="col-span-2 text-center">CANT</span>
                <span className="col-span-4 text-right">TOTAL</span>
              </div>
              <div className="border-b border-slate-200 my-1"></div>

              {completedSale.items.map((item, idx) => (
                <div key={idx} className="text-[10px] text-slate-800 space-y-0.5">
                  <div className="grid grid-cols-12">
                    <span className="col-span-6 font-bold truncate">{item.sabor_nombre} {item.tamano_nombre}</span>
                    <span className="col-span-2 text-center">x{item.cantidad}</span>
                    <span className="col-span-4 text-right font-bold">${item.subtotal.toLocaleString()}</span>
                  </div>
                  {item.toppings.length > 0 && (
                    <div className="pl-3 text-[9px] text-slate-500 italic">
                      + Toppings: {item.toppings.map(t => `${t.nombre} (x${t.cantidad})`).join(', ')}
                    </div>
                  )}
                </div>
              ))}
              <div className="border-b border-dashed border-slate-300 my-2"></div>
            </div>

            {/* Totals */}
            <div className="space-y-1.5 text-xs text-slate-800">
              <div className="flex justify-between text-[10px] text-slate-600">
                <span>SUBTOTAL:</span>
                <span>${completedSale.total_original.toLocaleString()}</span>
              </div>
              {completedSale.descuento_aplicado > 0 && (
                <div className="flex justify-between text-[10px] text-emerald-600">
                  <span>DESCUENTO PROMO:</span>
                  <span>-${completedSale.descuento_aplicado.toLocaleString()}</span>
                </div>
              )}
              {completedSale.domicilio_detalles && completedSale.domicilio_detalles.valor_domicilio > 0 && (
                <div className="flex justify-between text-[10px] text-slate-600">
                  <span>DOMICILIO:</span>
                  <span>+${completedSale.domicilio_detalles.valor_domicilio.toLocaleString()}</span>
                </div>
              )}
              <div className="border-b border-slate-200 my-1"></div>
              <div className="flex justify-between font-black text-sm text-slate-900">
                <span>TOTAL A PAGAR:</span>
                <span>${completedSale.total_final.toLocaleString()} COP</span>
              </div>
              <div className="flex justify-between text-[10px] text-slate-650">
                <span>MÉTODO DE PAGO:</span>
                <span className="font-bold">{completedSale.metodo_pago}</span>
              </div>
              {completedSale.metodo_pago === 'Efectivo' && cashReceived && (
                <>
                  <div className="flex justify-between text-[10px] text-slate-650">
                    <span>EFECTIVO RECIBIDO:</span>
                    <span>${Number(cashReceived).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between text-[10px] text-emerald-650 font-bold">
                    <span>CAMBIO ENTREGADO:</span>
                    <span>${(Math.max(0, Number(cashReceived) - completedSale.total_final)).toLocaleString()} COP</span>
                  </div>
                </>
              )}
              <div className="border-b border-dashed border-slate-300 my-2"></div>
            </div>

            {/* Receipt Footer */}
            <div className="text-center space-y-1 mt-4">
              <span className="text-[10px] font-bold block">¡GRACIAS POR TU COMPRA!</span>
              <p className="text-[9px] text-slate-500">¿Qué tal estuvo tu granizado?</p>
              <p className="text-[9px] text-slate-400 italic">Siguenos en Instagram @SonGranizados</p>
              <div className="flex justify-center pt-2 opacity-60">
                {/* Visual mock barcode using styled spans */}
                <div className="flex items-stretch h-6 gap-0.5">
                  {[2, 1, 3, 1, 2, 4, 1, 3, 2, 1, 4, 1, 2, 1].map((w, idx) => (
                    <div key={idx} className="bg-slate-900" style={{ width: `${w}px` }}></div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col sm:flex-row gap-3 mt-6">
            <button
              onClick={() => {
                setIsPrinting(true);
                setTimeout(() => {
                  setIsPrinting(false);
                }, 1800);
              }}
              disabled={isPrinting}
              className={`flex-1 border py-3.5 px-4 rounded-xl font-black text-xs cursor-pointer flex items-center justify-center gap-2 transition ${
                isDarkMode 
                  ? 'bg-slate-900 border-slate-800 hover:bg-slate-850 text-sky-400 disabled:opacity-50' 
                  : 'bg-white border-slate-200 hover:bg-slate-50 text-sky-600 shadow-sm disabled:opacity-50'
              }`}
            >
              <Printer className={`w-4 h-4 ${isPrinting ? 'animate-spin' : ''}`} />
              <span>{isPrinting ? 'Imprimiendo...' : 'Imprimir Recibo'}</span>
            </button>

            <button
              onClick={() => {
                setCompletedSale(null);
                setSuccessMessage('');
                setCartItems([]);
                setAppliedCombo(null);
                setSelectedToppings({});
                setIsCheckingOut(false);
                setCashReceived('');
                onSaleCompleted();
              }}
              className="flex-1 bg-sky-500 hover:bg-sky-600 text-white font-black py-3.5 px-4 rounded-xl shadow-lg shadow-sky-500/10 text-xs cursor-pointer text-center transition animate-pulse"
            >
              Nueva Venta
            </button>
          </div>
        </div>
      ) : !isCheckingOut ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6" id="pos_operating_layout">
          <div className="md:col-span-7 lg:col-span-8 space-y-6">
            <div className={`border rounded-2xl p-5 transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`} id="pos_favorites">
              <h3 className={`text-xs font-black uppercase tracking-widest mb-3 flex items-center gap-1.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                <Sparkles className="w-3.5 h-3.5 text-yellow-400 animate-pulse" />
                Venta Rápida (Favoritos)
              </h3>
              <div className="grid grid-cols-3 gap-3">
                <button
                  onClick={() => handleAddFavorite('sab-mango', 'tam-12oz')}
                  className={`border p-3 rounded-xl transition cursor-pointer flex flex-col items-center text-center gap-1 ${
                    isDarkMode 
                      ? 'bg-slate-950 hover:bg-slate-850 border-slate-800 hover:border-sky-500/50 text-white' 
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 hover:border-sky-500/30 text-slate-800 shadow-sm'
                  }`}
                >
                  <span className="text-xl">🥭</span>
                  <span className="text-xs font-bold">Mango 12oz</span>
                  <span className="text-[10px] text-slate-500 font-mono font-bold">$6.000</span>
                </button>
                <button
                  onClick={() => handleAddFavorite('sab-fresa', 'tam-12oz')}
                  className={`border p-3 rounded-xl transition cursor-pointer flex flex-col items-center text-center gap-1 ${
                    isDarkMode 
                      ? 'bg-slate-950 hover:bg-slate-850 border-slate-800 hover:border-sky-500/50 text-white' 
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 hover:border-sky-500/30 text-slate-800 shadow-sm'
                  }`}
                >
                  <span className="text-xl">🍓</span>
                  <span className="text-xs font-bold">Fresa 12oz</span>
                  <span className="text-[10px] text-slate-500 font-mono font-bold">$6.000</span>
                </button>
                <button
                  onClick={() => handleAddFavorite('sab-oreo', 'tam-16oz')}
                  className={`border p-3 rounded-xl transition cursor-pointer flex flex-col items-center text-center gap-1 ${
                    isDarkMode 
                      ? 'bg-slate-950 hover:bg-slate-850 border-slate-800 hover:border-sky-500/50 text-white' 
                      : 'bg-slate-50 hover:bg-slate-100 border-slate-200 hover:border-sky-500/30 text-slate-800 shadow-sm'
                  }`}
                >
                  <span className="text-xl">🍪</span>
                  <span className="text-xs font-bold">Oreo Cream 16oz</span>
                  <span className="text-[10px] text-slate-500 font-mono font-bold">$8.000</span>
                </button>
              </div>
            </div>

            <POSCustomizer
              sabores={sabores}
              tamanos={tamanos}
              combos={combos}
              toppings={toppings}
              selectedSabor={selectedSabor}
              setSelectedSabor={setSelectedSabor}
              selectedTamano={selectedTamano}
              setSelectedTamano={setSelectedTamano}
              selectedToppings={selectedToppings}
              handleToppingQtyChange={handleToppingQtyChange}
              handleAddCombo={handleAddCombo}
              handleAddToCart={handleAddToCart}
              isDarkMode={isDarkMode}
              inventory={inventory}
            />
          </div>

          <div className={`md:col-span-5 lg:col-span-4 border rounded-2xl p-5 flex flex-col justify-between h-fit transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`} id="pos_cart">
            <div>
              <h3 className={`text-sm font-black uppercase tracking-widest mb-4 flex items-center gap-1.5 border-b pb-2 ${isDarkMode ? 'text-slate-300 border-slate-800' : 'text-slate-700 border-slate-100'}`}>
                <ShoppingCart className="w-4 h-4 text-sky-400" />
                Carrito Actual ({cartItems.length})
              </h3>

              {cartItems.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs">
                  El carrito está vacío.<br />Selecciona un favorito o personaliza un granizado.
                </div>
              ) : (
                <div className="space-y-4 max-h-[340px] overflow-y-auto pr-1" id="cart_items_list">
                  {cartItems.map((item) => (
                    <div key={item.id} className={`p-3 rounded-xl border flex flex-col justify-between gap-1 transition-all duration-300 ${isDarkMode ? 'bg-slate-950 border-slate-850' : 'bg-slate-50 border-slate-150'}`}>
                      <div className="flex justify-between items-start">
                        <div>
                          <div className={`text-xs font-bold ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>{item.sabor_nombre}</div>
                          <div className="text-[10px] text-slate-400 font-medium mt-0.5">Tamaño: {item.tamano_nombre}</div>
                        </div>
                        <button
                          onClick={() => {
                            setCartItems(prev => prev.filter(i => i.id !== item.id));
                            setAppliedCombo(null);
                          }}
                          className="text-slate-500 hover:text-red-400 transition cursor-pointer p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {item.toppings.length > 0 && (
                        <div className={`mt-1.5 flex flex-wrap gap-1 border-t pt-1.5 ${isDarkMode ? 'border-slate-900' : 'border-slate-200'}`}>
                          {item.toppings.map((top, idx) => (
                            <span key={idx} className={`text-[8px] font-bold px-1.5 py-0.5 rounded border ${isDarkMode ? 'bg-slate-900 text-slate-400 border-slate-850' : 'bg-white text-slate-600 border-slate-200'}`}>
                              {top.nombre} x{top.cantidad}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className={`flex justify-between items-center border-t pt-1.5 mt-1 ${isDarkMode ? 'border-slate-900' : 'border-slate-200'}`}>
                        <span className="text-[10px] text-slate-500 font-bold">Total:</span>
                        <span className={`text-xs font-black font-mono ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>${item.subtotal.toLocaleString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={`mt-6 border-t pt-4 space-y-3 ${isDarkMode ? 'border-slate-800' : 'border-slate-150'}`} id="cart_totals">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Subtotal</span>
                <span className={`font-mono font-bold ${isDarkMode ? 'text-white' : 'text-slate-700'}`}>${totalOriginal.toLocaleString()}</span>
              </div>

              {totalDiscount > 0 && (
                <div className={`flex justify-between text-xs p-2 rounded-lg ${isDarkMode ? 'text-emerald-400 bg-emerald-950/20 border border-emerald-500/20' : 'text-emerald-600 bg-emerald-500/5 border border-emerald-500/20'}`}>
                  <span className="flex items-center gap-1 font-bold">
                    <Percent className="w-3 h-3" />
                    Promo/Descuento:
                  </span>
                  <span className="font-black font-mono">-${totalDiscount.toLocaleString()}</span>
                </div>
              )}

              {promoDetails.length > 0 && (
                <div className="text-[9px] text-slate-400 italic">Promo aplicada: {promoDetails.join(', ')}</div>
              )}

              <div className={`flex justify-between text-base font-black border-t pt-3 ${isDarkMode ? 'text-white border-slate-800/80' : 'text-slate-800 border-slate-200'}`}>
                <span>TOTAL A PAGAR</span>
                <span className="text-lg text-emerald-500 font-mono font-black">${finalTotal.toLocaleString()}</span>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => {
                    setCartItems([]);
                    setAppliedCombo(null);
                    setSelectedToppings({});
                  }}
                  disabled={cartItems.length === 0}
                  className={`flex-1 border transition p-3 rounded-xl font-bold text-xs cursor-pointer disabled:opacity-30 ${isDarkMode ? 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-200' : 'bg-white border-slate-200 hover:border-slate-300 text-slate-500 hover:text-slate-750 shadow-sm'}`}
                >
                  Limpiar
                </button>
                <button
                  onClick={() => setIsCheckingOut(true)}
                  disabled={cartItems.length === 0}
                  className="flex-[2] bg-emerald-500 hover:bg-emerald-600 text-white font-black p-3 rounded-xl transition shadow-lg shadow-emerald-500/10 text-xs cursor-pointer disabled:opacity-30"
                >
                  COBRAR / PAGAR
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <POSCheckout
          finalTotal={finalTotal}
          tipoPedido={tipoPedido}
          setTipoPedido={setTipoPedido}
          metodoPago={metodoPago}
          setMetodoPago={setMetodoPago}
          domDireccion={domDireccion}
          setDomDireccion={setDomDireccion}
          domTelefono={domTelefono}
          setDomTelefono={setDomTelefono}
          domObs={domObs}
          setDomObs={setDomObs}
          domValor={domValor}
          setDomValor={setDomValor}
          cashReceived={cashReceived}
          setCashReceived={setCashReceived}
          changeAmount={changeAmount}
          setIsCheckingOut={setIsCheckingOut}
          handleFinalizeSale={handleFinalizeSale}
          isDarkMode={isDarkMode}
        />
      )}
      </div>
    </div>
  );
}
