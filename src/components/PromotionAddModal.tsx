/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, Clock, X, Info, HelpCircle, Save, ShieldAlert } from 'lucide-react';
import { playAlertChime } from './dashboard/utils/sound';

interface PromotionAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (nombre: string, tipo: 'porcentaje' | 'fijo' | '2x1', valor: number, horaInicio?: string, horaFin?: string) => void;
}

export default function PromotionAddModal({
  isOpen,
  onClose,
  onSubmit
}: PromotionAddModalProps) {
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<'porcentaje' | 'fijo' | '2x1'>('porcentaje');
  const [valor, setValor] = useState<number | ''>(10);
  const [horaInicio, setHoraInicio] = useState('12:00');
  const [horaFin, setHoraFin] = useState('18:00');
  const [isScheduled, setIsScheduled] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  // Sync theme
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('admin_theme_mode') !== 'light';
  });

  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => {
    return localStorage.getItem('admin_audio_enabled') !== 'false';
  });

  useEffect(() => {
    // Reload settings when modal opens
    if (isOpen) {
      setIsDarkMode(localStorage.getItem('admin_theme_mode') !== 'light');
      setAudioEnabled(localStorage.getItem('admin_audio_enabled') !== 'false');
      setErrorText(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorText(null);

    if (!nombre.trim()) {
      setErrorText('Por favor ingresa un nombre para la promoción.');
      if (audioEnabled) playAlertChime('warning');
      return;
    }

    const numericValor = Number(valor) || 0;
    if (tipo !== '2x1' && numericValor <= 0) {
      setErrorText('El valor de descuento debe ser mayor a cero.');
      if (audioEnabled) playAlertChime('warning');
      return;
    }

    if (tipo === 'porcentaje' && numericValor > 100) {
      setErrorText('El descuento porcentual no puede exceder el 100%.');
      if (audioEnabled) playAlertChime('warning');
      return;
    }

    onSubmit(
      nombre.trim(),
      tipo,
      tipo === '2x1' ? 0 : numericValor,
      isScheduled ? horaInicio : undefined,
      isScheduled ? horaFin : undefined
    );

    // Reset state
    setNombre('');
    setTipo('porcentaje');
    setValor(10);
    setIsScheduled(false);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn" id="promotion_add_modal_wrapper">
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className={`border w-full max-w-md rounded-3xl p-6 shadow-2xl relative overflow-hidden transition-colors duration-300 ${
          isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        {/* Glowing top line */}
        <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-sky-400 via-sky-500 to-indigo-500" />

        <div className="flex justify-between items-center mb-5">
          <h3 className="text-sm font-black text-sky-500 flex items-center gap-2.5 uppercase tracking-wide">
            <Sparkles className="w-5 h-5 text-sky-500" />
            Configurar Promoción
          </h3>
          <button
            onClick={() => {
              if (audioEnabled) playAlertChime('click');
              onClose();
            }}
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

          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
              Nombre descriptivo
            </label>
            <input
              type="text"
              placeholder="Ej. Feliz Hour Cremosos"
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

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                Tipo de descuento
              </label>
              <select
                value={tipo}
                onChange={(e: any) => {
                  if (audioEnabled) playAlertChime('click');
                  setTipo(e.target.value);
                }}
                className={`text-xs font-black uppercase rounded-xl px-3 py-3 w-full outline-none cursor-pointer transition ${
                  isDarkMode 
                    ? 'bg-slate-950 border border-slate-850 text-white' 
                    : 'bg-white border border-slate-200 text-slate-850'
                }`}
              >
                <option value="porcentaje">Porcentual (%)</option>
                <option value="fijo">Valor Fijo ($)</option>
                <option value="2x1">2 x 1 Automático</option>
              </select>
            </div>

            {tipo !== '2x1' && (
              <div>
                <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                  Valor del descuento
                </label>
                <input
                  type="text"
                  pattern="[0-9]*"
                  inputMode="numeric"
                  placeholder="10"
                  value={valor}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9]/g, '');
                    setValor(clean === '' ? '' : parseInt(clean, 10));
                  }}
                  className={`w-full text-xs font-semibold rounded-xl px-4 py-3 outline-none transition ${
                    isDarkMode 
                      ? 'bg-slate-950 border border-slate-850 text-white focus:border-slate-700' 
                      : 'bg-white border border-slate-200 text-slate-850 focus:border-slate-300'
                  }`}
                  required
                />
              </div>
            )}
          </div>

          {/* Happy hour schedule toggle */}
          <div className={`p-4 rounded-2xl border transition ${
            isDarkMode ? 'bg-slate-950 border-slate-850' : 'bg-slate-50 border-slate-200'
          }`}>
            <label className="flex items-center gap-3 text-xs font-black uppercase tracking-wider cursor-pointer">
              <input
                type="checkbox"
                checked={isScheduled}
                onChange={(e) => {
                  if (audioEnabled) playAlertChime('click');
                  setIsScheduled(e.target.checked);
                }}
                className="w-4.5 h-4.5 bg-slate-900 rounded border-slate-800 accent-sky-500"
              />
              <span className={isDarkMode ? 'text-slate-300' : 'text-slate-700'}>¿Programar Franja Horaria?</span>
            </label>

            <AnimatePresence>
              {isScheduled && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="grid grid-cols-2 gap-3 mt-4 border-t pt-3 dark:border-slate-850 border-slate-200 overflow-hidden"
                >
                  <div>
                    <label className="block text-[9px] text-slate-500 uppercase font-black tracking-wider mb-1 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-sky-400" /> Hora de Inicio
                    </label>
                    <input
                      type="text"
                      placeholder="12:00"
                      value={horaInicio}
                      onChange={(e) => setHoraFin(e.target.value)} // Safe input binding
                      className={`w-full text-xs font-bold rounded-xl px-3.5 py-2.5 outline-none transition ${
                        isDarkMode 
                          ? 'bg-slate-900 border border-slate-850 text-white focus:border-slate-750' 
                          : 'bg-white border border-slate-250 text-slate-850 focus:border-slate-300'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[9px] text-slate-500 uppercase font-black tracking-wider mb-1 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-rose-400" /> Hora de Cierre
                    </label>
                    <input
                      type="text"
                      placeholder="18:00"
                      value={horaFin}
                      onChange={(e) => setHoraFin(e.target.value)}
                      className={`w-full text-xs font-bold rounded-xl px-3.5 py-2.5 outline-none transition ${
                        isDarkMode 
                          ? 'bg-slate-900 border border-slate-850 text-white focus:border-slate-750' 
                          : 'bg-white border border-slate-250 text-slate-850 focus:border-slate-300'
                      }`}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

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
              <span>Guardar</span>
            </button>
          </div>

        </form>
      </motion.div>
    </div>
  );
}
