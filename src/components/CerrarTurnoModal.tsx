import React, { useState, useEffect } from 'react';
import { Turno } from '../types';

interface CerrarTurnoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (cierreEfectivo: number, cierreNequi: number, cierreTransferencias: number, cierreOtros: number) => void;
  shiftStats: Turno;
  isDarkMode?: boolean;
}

export default function CerrarTurnoModal({ isOpen, onClose, onSubmit, shiftStats, isDarkMode = true }: CerrarTurnoModalProps) {
  const [cierreEfectivo, setCierreEfectivo] = useState<number | ''>(0);
  const [cierreNequi, setCierreNequi] = useState<number | ''>(0);
  const [cierreTransferencias, setCierreTransferencias] = useState<number | ''>(0);
  const [cierreOtros, setCierreOtros] = useState<number | ''>(0);

  useEffect(() => {
    if (isOpen) {
      setCierreEfectivo(shiftStats.total_efectivo);
      setCierreNequi(shiftStats.total_nequi);
      setCierreTransferencias(shiftStats.total_transferencias);
      setCierreOtros(shiftStats.total_otros);
    }
  }, [isOpen, shiftStats]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(
      Number(cierreEfectivo || 0),
      Number(cierreNequi || 0),
      Number(cierreTransferencias || 0),
      Number(cierreOtros || 0)
    );
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className={`border rounded-2xl w-full max-w-lg p-6 shadow-2xl transition-colors duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
        <h3 className={`text-lg font-bold mb-2 flex items-center gap-2 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
          🔒 Arqueo de Caja y Cierre de Jornada
        </h3>
        <p className={`text-xs mb-6 border-b pb-2 ${isDarkMode ? 'text-slate-400 border-slate-800' : 'text-slate-500 border-slate-100'}`}>
          Por favor cuente el dinero en caja y digite los montos físicos correspondientes. El sistema detectará automáticamente cualquier descuadre.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Efectivo Real en Caja ($)
              </label>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                placeholder="0"
                value={cierreEfectivo}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9]/g, '');
                  setCierreEfectivo(clean === '' ? '' : parseInt(clean, 10));
                }}
                className={`w-full border rounded-xl p-3 text-sm font-bold transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-red-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-red-500'}`}
              />
              <span className={`text-[10px] ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Sistema: ${Number(shiftStats.total_efectivo).toLocaleString()}</span>
            </div>

            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Monto Real en Nequi ($)
              </label>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                placeholder="0"
                value={cierreNequi}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9]/g, '');
                  setCierreNequi(clean === '' ? '' : parseInt(clean, 10));
                }}
                className={`w-full border rounded-xl p-3 text-sm font-bold transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-red-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-red-500'}`}
              />
              <span className={`text-[10px] ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Sistema: ${Number(shiftStats.total_nequi).toLocaleString()}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Transferencias Bancarias ($)
              </label>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                placeholder="0"
                value={cierreTransferencias}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9]/g, '');
                  setCierreTransferencias(clean === '' ? '' : parseInt(clean, 10));
                }}
                className={`w-full border rounded-xl p-3 text-sm font-bold transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-red-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-red-500'}`}
              />
              <span className={`text-[10px] ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Sistema: ${Number(shiftStats.total_transferencias).toLocaleString()}</span>
            </div>

            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Otros Medios ($)
              </label>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                placeholder="0"
                value={cierreOtros}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9]/g, '');
                  setCierreOtros(clean === '' ? '' : parseInt(clean, 10));
                }}
                className={`w-full border rounded-xl p-3 text-sm font-bold transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-red-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-red-500'}`}
              />
              <span className={`text-[10px] ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>Sistema: ${Number(shiftStats.total_otros).toLocaleString()}</span>
            </div>
          </div>

          {Math.abs(Number(cierreEfectivo) - shiftStats.total_efectivo) > 0 && (
            <div className={`text-xs rounded-xl p-3 flex flex-col gap-1 mt-2 border ${isDarkMode ? 'bg-amber-950/20 border-amber-500/30 text-amber-300' : 'bg-amber-50 border-amber-200 text-amber-800'}`}>
              <span className="font-bold">⚠️ Diferencia Detectada en Efectivo:</span>
              <span>El monto digitado difiere del total reportado por el sistema en ${(Number(cierreEfectivo) - shiftStats.total_efectivo).toLocaleString()} COP. Se generará un registro de auditoría.</span>
            </div>
          )}

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className={`flex-1 border py-3 rounded-xl text-sm font-bold cursor-pointer transition ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-850' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'}`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 bg-red-550 hover:bg-red-600 text-white py-3 rounded-xl text-sm font-bold cursor-pointer transition shadow-md flex justify-center items-center gap-1.5"
            >
              <span>Confirmar Cierre</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
