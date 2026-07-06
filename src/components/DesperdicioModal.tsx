import React, { useState, useEffect } from 'react';

interface DesperdicioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (despInsumoId: string, despCantidad: number, despMotivo: string, despObservacion: string) => void;
  inventarioInsumos: any[];
  isDarkMode?: boolean;
}

export default function DesperdicioModal({ isOpen, onClose, onSubmit, inventarioInsumos, isDarkMode = true }: DesperdicioModalProps) {
  const [despInsumoId, setDespInsumoId] = useState('');
  const [despCantidad, setDespCantidad] = useState<number | ''>(1);
  const [despMotivo, setDespMotivo] = useState('Derrame');
  const [despObservacion, setDespObservacion] = useState('');

  useEffect(() => {
    if (inventarioInsumos.length > 0 && !despInsumoId) {
      setDespInsumoId(inventarioInsumos[0].id);
    }
  }, [inventarioInsumos, despInsumoId]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(despCantidad) || 0;
    if (qty <= 0) return;
    onSubmit(despInsumoId, qty, despMotivo, despObservacion);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className={`border rounded-2xl w-full max-w-md p-6 shadow-2xl transition-colors duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
        <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
          <span>🗑️</span> Registrar Desperdicio / Pérdida
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Insumo o Producto Afectado
            </label>
            <select
              value={despInsumoId}
              onChange={(e) => setDespInsumoId(e.target.value)}
              className={`w-full border rounded-xl p-3 text-sm focus:outline-none transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-red-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-red-500'}`}
            >
              {inventarioInsumos.map((item) => (
                <option key={item.id} value={item.id}>{item.nombre} ({item.unidad})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Cantidad a Descontar
              </label>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                placeholder="1"
                value={despCantidad}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9]/g, '');
                  setDespCantidad(clean === '' ? '' : parseInt(clean, 10));
                }}
                className={`w-full border rounded-xl p-3 text-sm outline-none transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-red-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-red-500'}`}
              />
            </div>

            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Motivo
              </label>
              <select
                value={despMotivo}
                onChange={(e) => setDespMotivo(e.target.value)}
                className={`w-full border rounded-xl p-3 text-sm focus:outline-none transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-red-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-red-500'}`}
              >
                <option value="Derrame">Derrame de mezcla</option>
                <option value="Insumo Dañado">Insumo dañado/vencido</option>
                <option value="Vaso Roto">Vaso defectuoso/roto</option>
                <option value="Error Preparación">Error de preparación</option>
              </select>
            </div>
          </div>

          <div>
            <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Observaciones / Notas
            </label>
            <textarea
              placeholder="Detalles sobre cómo ocurrió la pérdida..."
              value={despObservacion}
              onChange={(e) => setDespObservacion(e.target.value)}
              className={`w-full border rounded-xl p-3 text-sm h-20 resize-none outline-none transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-red-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-red-500'}`}
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className={`flex-1 border py-3 rounded-xl text-sm font-bold cursor-pointer transition ${isDarkMode ? 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-850' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'}`}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 bg-red-500 hover:bg-red-600 text-white py-3 rounded-xl text-sm font-bold cursor-pointer transition shadow-md"
            >
              Registrar Pérdida
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
