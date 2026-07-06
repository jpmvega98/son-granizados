import React, { useState, useEffect } from 'react';
import { InventarioItem } from '../types';

interface InventoryWasteModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (wasteInsumoId: string, wasteCantidad: number, wasteMotivo: string, wasteObs: string) => void;
  items: InventarioItem[];
}

export default function InventoryWasteModal({
  isOpen,
  onClose,
  onSubmit,
  items
}: InventoryWasteModalProps) {
  const [wasteInsumoId, setWasteInsumoId] = useState('');
  const [wasteCantidad, setWasteCantidad] = useState<number | ''>(1);
  const [wasteMotivo, setWasteMotivo] = useState('Derrame');
  const [wasteObs, setWasteObs] = useState('');

  useEffect(() => {
    if (items.length > 0 && !wasteInsumoId) {
      setWasteInsumoId(items[0].id);
    }
  }, [items, wasteInsumoId]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(wasteCantidad) || 0;
    if (qty <= 0) return;
    onSubmit(wasteInsumoId, qty, wasteMotivo, wasteObs);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <span>🗑️</span> Registrar Baja de Insumo (Pérdida)
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Insumo Afectado
            </label>
            <select
              value={wasteInsumoId}
              onChange={(e) => setWasteInsumoId(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-sm"
            >
              {items.map(i => (
                <option key={i.id} value={i.id}>{i.nombre} ({i.unidad})</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Cantidad Perdida
              </label>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                placeholder="1"
                value={wasteCantidad}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9]/g, '');
                  setWasteCantidad(clean === '' ? '' : parseInt(clean, 10));
                }}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Motivo
              </label>
              <select
                value={wasteMotivo}
                onChange={(e) => setWasteMotivo(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-sm"
              >
                <option value="Derrame">Derrame de mezcla</option>
                <option value="Vencido">Insumo dañado/vencido</option>
                <option value="Vaso Roto">Vaso defectuoso/roto</option>
                <option value="Otros">Otros motivos de pérdida</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Observaciones / Notas
            </label>
            <textarea
              placeholder="Detalles sobre la pérdida..."
              value={wasteObs}
              onChange={(e) => setWasteObs(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-sm h-20 resize-none outline-none"
            />
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 bg-slate-950 border border-slate-800 hover:bg-slate-850 text-slate-300 py-3 rounded-xl text-sm font-bold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex-1 bg-red-500 hover:bg-red-600 text-white py-3 rounded-xl text-sm font-bold cursor-pointer"
            >
              Confirmar Pérdida
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
