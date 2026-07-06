/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Clock, X, Info, HelpCircle, Save, ShieldAlert, Trash2, Plus, Minus } from 'lucide-react';
import { playAlertChime } from './dashboard/utils/sound';

interface ComboAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (nombre: string, descripcion: string, precio: number, items: { producto_id: string; cantidad: number }[]) => void;
  allProducts: { id: string; name: string; precio_base: number }[];
}

export default function ComboAddModal({
  isOpen,
  onClose,
  onSubmit,
  allProducts
}: ComboAddModalProps) {
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [precio, setPrecio] = useState<number | ''>(0);
  
  // Multiple Items State
  const [items, setItems] = useState<{ producto_id: string; cantidad: number }[]>([]);
  
  // Currently selected product & quantity in dropdown to add to combo
  const [currentProductId, setCurrentProductId] = useState('');
  const [currentQty, setCurrentQty] = useState(1);
  
  // Validation feedback
  const [errorText, setErrorText] = useState<string | null>(null);

  // Sync settings
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('admin_theme_mode') !== 'light';
  });

  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => {
    return localStorage.getItem('admin_audio_enabled') !== 'false';
  });

  useEffect(() => {
    if (isOpen) {
      setIsDarkMode(localStorage.getItem('admin_theme_mode') !== 'light');
      setAudioEnabled(localStorage.getItem('admin_audio_enabled') !== 'false');
      setErrorText(null);
      setNombre('');
      setDescripcion('');
      setPrecio(0);
      setItems([]);
      setCurrentQty(1);

      if (allProducts.length > 0) {
        setCurrentProductId(allProducts[0].id);
      }
    }
  }, [isOpen, allProducts]);

  if (!isOpen) return null;

  // Add selected item to the dynamic combo composition
  const handleAddItem = () => {
    if (!currentProductId) return;

    if (audioEnabled) playAlertChime('click');

    setItems((prev) => {
      const existingIdx = prev.findIndex(item => item.producto_id === currentProductId);
      if (existingIdx > -1) {
        // Increment quantity if already exists
        const updated = [...prev];
        updated[existingIdx].cantidad += currentQty;
        return updated;
      } else {
        // Add as new item
        return [...prev, { producto_id: currentProductId, cantidad: currentQty }];
      }
    });

    // Reset current quantity added
    setCurrentQty(1);
  };

  const handleRemoveItem = (prodId: string) => {
    if (audioEnabled) playAlertChime('click');
    setItems((prev) => prev.filter(it => it.producto_id !== prodId));
  };

  const handleUpdateItemQty = (prodId: string, diff: number) => {
    if (audioEnabled) playAlertChime('click');
    setItems((prev) => {
      return prev.map(it => {
        if (it.producto_id === prodId) {
          const nextQty = Math.max(1, it.cantidad + diff);
          return { ...it, cantidad: nextQty };
        }
        return it;
      });
    });
  };

  // Calculate regular sum of selected items
  const regularPriceSum = items.reduce((sum, item) => {
    const prod = allProducts.find(p => p.id === item.producto_id);
    return sum + (prod ? prod.precio_base * item.cantidad : 0);
  }, 0);

  // Automatically suggest a discounted price when items change, if price is still 0
  const suggestedPrice = Math.round(regularPriceSum * 0.85); // 15% discount as standard suggest
  
  const clientSavingsAmount = Math.max(0, regularPriceSum - (Number(precio) || 0));
  const clientSavingsPct = regularPriceSum > 0 ? Math.round((clientSavingsAmount / regularPriceSum) * 100) : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);

    if (!nombre.trim()) {
      setErrorText('Por favor ingresa un nombre para el combo.');
      if (audioEnabled) playAlertChime('warning');
      return;
    }

    if (items.length === 0) {
      setErrorText('Debes agregar al menos un producto a la composición del combo.');
      if (audioEnabled) playAlertChime('warning');
      return;
    }

    const numericPrecio = Number(precio) || 0;
    if (numericPrecio <= 0) {
      setErrorText('El precio de venta del combo debe ser mayor a cero.');
      if (audioEnabled) playAlertChime('warning');
      return;
    }

    onSubmit(nombre.trim(), descripcion.trim(), numericPrecio, items);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn" id="combo_add_modal_wrapper">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className={`border w-full max-w-lg rounded-3xl p-6 shadow-2xl relative overflow-hidden transition-colors duration-300 ${
          isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Top styling band */}
        <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-violet-500 via-sky-500 to-indigo-500" />

        <div className="flex justify-between items-center mb-5">
          <h3 className="text-sm font-black text-sky-500 flex items-center gap-2.5 uppercase tracking-wide">
            <Sparkles className="w-5 h-5 text-sky-400" />
            Configurar Combo Pareja/Familiar
          </h3>
          <button
            onClick={() => {
              if (audioEnabled) playAlertChime('click');
              onClose();
            }}
            type="button"
            className={`p-1.5 rounded-xl border transition cursor-pointer ${
              isDarkMode 
                ? 'border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800' 
                : 'border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          
          {errorText && (
            <div className="bg-rose-500/15 border border-rose-500/20 text-rose-400 p-3.5 rounded-2xl text-xs flex items-center gap-2 animate-fadeIn font-bold">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorText}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Combo Name */}
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                Nombre del Combo
              </label>
              <input
                type="text"
                placeholder="Ej. Combo Amigos 16oz"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className={`w-full text-xs font-semibold rounded-xl px-4 py-3 outline-none transition uppercase ${
                  isDarkMode 
                    ? 'bg-slate-950 border border-slate-850 text-white focus:border-slate-700' 
                    : 'bg-white border border-slate-200 text-slate-850 focus:border-slate-300'
                }`}
                required
              />
            </div>

            {/* Description */}
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                Descripción Corta
              </label>
              <input
                type="text"
                placeholder="Ej. 3 Granizados de cualquier sabor"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                className={`w-full text-xs font-semibold rounded-xl px-4 py-3 outline-none transition uppercase ${
                  isDarkMode 
                    ? 'bg-slate-950 border border-slate-850 text-white focus:border-slate-700' 
                    : 'bg-white border border-slate-200 text-slate-850 focus:border-slate-300'
                }`}
                required
              />
            </div>
          </div>

          {/* DYNAMIC ITEM BUILDER PANEL */}
          <div className={`p-4 rounded-2xl border ${
            isDarkMode ? 'bg-slate-950 border-slate-850' : 'bg-slate-50 border-slate-200'
          }`}>
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
              Componer Combo (Granizados Incluidos)
            </label>

            {/* Selector Fields */}
            <div className="flex gap-2 items-center">
              <select
                value={currentProductId}
                onChange={(e) => setCurrentProductId(e.target.value)}
                className={`text-xs font-bold uppercase rounded-xl px-3 py-2.5 flex-1 outline-none cursor-pointer transition truncate ${
                  isDarkMode 
                    ? 'bg-slate-900 border border-slate-800 text-white' 
                    : 'bg-white border border-slate-200 text-slate-850'
                }`}
              >
                {allProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} - (${p.precio_base.toLocaleString()})
                  </option>
                ))}
              </select>

              {/* Quantity selectors */}
              <div className="flex items-center border dark:border-slate-800 rounded-xl bg-slate-900/5 dark:bg-slate-900/40 p-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setCurrentQty(prev => Math.max(1, prev - 1))}
                  className="p-1 rounded hover:bg-slate-500/10 transition"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-8 text-center text-xs font-mono font-black">{currentQty}</span>
                <button
                  type="button"
                  onClick={() => setCurrentQty(prev => prev + 1)}
                  className="p-1 rounded hover:bg-slate-500/10 transition"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAddItem}
                className="bg-sky-500 hover:bg-sky-600 text-white text-[10px] font-black uppercase px-3 py-3 rounded-xl transition"
              >
                + Añadir
              </button>
            </div>

            {/* List of Added Items */}
            <div className="mt-4 space-y-2 max-h-36 overflow-y-auto pr-1">
              {items.length === 0 ? (
                <div className="text-center py-4 text-[11px] text-slate-500 italic">
                  Aún no has agregado productos a la composición.
                </div>
              ) : (
                items.map((item, index) => {
                  const productDetails = allProducts.find(p => p.id === item.producto_id);
                  const subTotalRegular = productDetails ? productDetails.precio_base * item.cantidad : 0;
                  
                  return (
                    <div 
                      key={index}
                      className={`flex justify-between items-center text-xs p-2 rounded-xl border ${
                        isDarkMode ? 'bg-slate-900 border-slate-850' : 'bg-white border-slate-100'
                      }`}
                    >
                      <div className="truncate pr-2">
                        <span className="font-bold">{productDetails?.name || 'Desconocido'}</span>
                        <div className="text-[10px] text-slate-400 font-mono">
                          Subtotal regular: ${subTotalRegular.toLocaleString()}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        {/* Adjust qty in list directly */}
                        <div className="flex items-center border dark:border-slate-850 rounded-lg p-0.5">
                          <button
                            type="button"
                            onClick={() => handleUpdateItemQty(item.producto_id, -1)}
                            className="p-1 rounded hover:bg-slate-500/10"
                          >
                            <Minus className="w-2.5 h-2.5" />
                          </button>
                          <span className="w-6 text-center text-[10px] font-black font-mono">{item.cantidad}</span>
                          <button
                            type="button"
                            onClick={() => handleUpdateItemQty(item.producto_id, 1)}
                            className="p-1 rounded hover:bg-slate-500/10"
                          >
                            <Plus className="w-2.5 h-2.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.producto_id)}
                          className="text-rose-400 hover:text-rose-300 p-1.5 rounded-lg hover:bg-rose-500/10 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

          </div>

          {/* PRICING MATH PANEL */}
          <div className={`p-4 rounded-2xl border grid grid-cols-1 md:grid-cols-2 gap-4 ${
            isDarkMode ? 'bg-slate-950/40 border-slate-850/60' : 'bg-slate-50 border-slate-200'
          }`}>
            {/* Regular price indicator (uneditable) */}
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                Precio Regular Acumulado
              </label>
              <div className={`text-sm font-black font-mono rounded-xl px-4 py-3 border select-all ${
                isDarkMode ? 'bg-slate-950 border-slate-850 text-slate-400' : 'bg-slate-100 border-slate-250 text-slate-500'
              }`}>
                ${regularPriceSum.toLocaleString()}
              </div>
            </div>

            {/* Custom Combo Price input */}
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5 flex justify-between">
                <span>Precio Especial Combo ($)</span>
                {regularPriceSum > 0 && (precio === 0 || precio === '') && (
                  <button
                    type="button"
                    onClick={() => {
                      if (audioEnabled) playAlertChime('click');
                      setPrecio(suggestedPrice);
                    }}
                    className="text-[9px] text-sky-400 hover:underline font-bold"
                  >
                    Sugerir: ${suggestedPrice.toLocaleString()}
                  </button>
                )}
              </label>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                placeholder="Ej. 12000"
                value={precio}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9]/g, '');
                  setPrecio(clean === '' ? '' : parseInt(clean, 10));
                }}
                className={`w-full text-xs font-black font-mono rounded-xl px-4 py-3 outline-none transition ${
                  isDarkMode 
                    ? 'bg-slate-950 border border-slate-850 text-emerald-400 focus:border-slate-700' 
                    : 'bg-white border border-slate-200 text-emerald-600 focus:border-slate-300'
                }`}
                required
              />
            </div>

            {/* Client Savings Helper Banner */}
            {regularPriceSum > 0 && precio > 0 && (
              <div className="md:col-span-2 p-3 rounded-xl border dark:bg-amber-500/5 dark:border-amber-500/20 bg-amber-50 border-amber-100 text-[11px] font-semibold text-amber-500 flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" />
                <span>
                  El cliente ahorrará <strong>${clientSavingsAmount.toLocaleString()} COP</strong> ({clientSavingsPct}% de descuento).
                </span>
              </div>
            )}
          </div>

          {/* Submission and Cancel buttons */}
          <div className="flex gap-3 pt-4 border-t dark:border-slate-850/60 border-slate-150">
            <button
              type="button"
              onClick={() => {
                if (audioEnabled) playAlertChime('click');
                onClose();
              }}
              className={`flex-1 py-3 border rounded-2xl text-xs font-black uppercase tracking-wider cursor-pointer transition ${
                isDarkMode 
                  ? 'bg-slate-950 border-slate-800 hover:bg-slate-850 text-slate-300' 
                  : 'bg-slate-50 border-slate-250 hover:bg-slate-100 text-slate-700'
              }`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 bg-sky-500 hover:bg-sky-600 text-white py-3 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-sky-500/15 border border-sky-400/20"
            >
              <Save className="w-4.5 h-4.5" />
              <span>Guardar Combo</span>
            </button>
          </div>

        </form>
      </motion.div>
    </div>
  );
}
