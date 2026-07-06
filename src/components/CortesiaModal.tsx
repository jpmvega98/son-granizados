import React, { useState, useEffect } from 'react';

interface CortesiaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (cortSaborId: string, cortTamanoId: string, cortCantidad: number, cortMotivo: string) => void;
  sabores: any[];
  isDarkMode?: boolean;
}

export default function CortesiaModal({ isOpen, onClose, onSubmit, sabores, isDarkMode = true }: CortesiaModalProps) {
  const [cortSaborId, setCortSaborId] = useState('');
  const [cortTamanoId, setCortTamanoId] = useState('tam-12oz');
  const [cortCantidad, setCortCantidad] = useState<number | ''>(1);
  const [cortMotivo, setCortMotivo] = useState('Cliente VIP');

  useEffect(() => {
    if (sabores.length > 0 && !cortSaborId) {
      setCortSaborId(sabores[0].id);
    }
  }, [sabores, cortSaborId]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(cortSaborId, cortTamanoId, Math.max(1, Number(cortCantidad)), cortMotivo);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className={`border rounded-2xl w-full max-w-md p-6 shadow-2xl transition-colors duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800'}`}>
        <h3 className={`text-lg font-bold mb-4 flex items-center gap-2 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
          <span>🎁</span> Registrar Cortesía Directa
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Producto de Cortesía
            </label>
            <select
              value={cortSaborId}
              onChange={(e) => setCortSaborId(e.target.value)}
              className={`w-full border rounded-xl p-3 text-sm focus:outline-none transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-sky-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-sky-500'}`}
            >
              {sabores.map((s) => (
                <option key={s.id} value={s.id}>{s.nombre}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Tamaño
              </label>
              <select
                value={cortTamanoId}
                onChange={(e) => setCortTamanoId(e.target.value)}
                className={`w-full border rounded-xl p-3 text-sm focus:outline-none transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-sky-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-sky-500'}`}
              >
                <option value="tam-8oz">8 oz</option>
                <option value="tam-12oz">12 oz</option>
                <option value="tam-16oz">16 oz</option>
              </select>
            </div>

            <div>
              <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                Cantidad
              </label>
              <input
                type="number"
                min="1"
                placeholder="1"
                value={cortCantidad}
                onChange={(e) => setCortCantidad(e.target.value === '' ? '' : Number(e.target.value))}
                className={`w-full border rounded-xl p-3 text-sm focus:outline-none transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-sky-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-sky-500'}`}
              />
            </div>
          </div>

          <div>
            <label className={`block text-xs font-semibold uppercase tracking-wider mb-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              Motivo de la Cortesía
            </label>
            <select
              value={cortMotivo}
              onChange={(e) => setCortMotivo(e.target.value)}
              className={`w-full border rounded-xl p-3 text-sm focus:outline-none transition-colors duration-200 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white focus:border-sky-500' : 'bg-slate-50 border-slate-200 text-slate-800 focus:border-sky-500'}`}
            >
              <option value="Cliente VIP">Cliente VIP</option>
              <option value="Degustación">Degustación de prueba</option>
              <option value="Reclamación">Atención de reclamo</option>
              <option value="Cortesía Administrador">Instrucción Administrador</option>
            </select>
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
              className="flex-1 bg-amber-500 hover:bg-amber-600 text-white py-3 rounded-xl text-sm font-bold cursor-pointer transition shadow-md"
            >
              Guardar Cortesía
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
