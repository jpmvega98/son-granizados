import React, { useState, useEffect } from 'react';
import { InventarioItem, Proveedor } from '../types';

interface InventoryPurchaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (buyInsumoId: string, buyCantidad: number, buyPrecioUnitario: number, invoiceNumber: string, selectedProveedorId: string) => void;
  items: InventarioItem[];
  proveedores: Proveedor[];
}

export default function InventoryPurchaseModal({
  isOpen,
  onClose,
  onSubmit,
  items,
  proveedores
}: InventoryPurchaseModalProps) {
  const [selectedProveedorId, setSelectedProveedorId] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [buyInsumoId, setBuyInsumoId] = useState('');
  const [buyCantidad, setBuyCantidad] = useState<number | ''>(100);
  const [buyPrecioUnitario, setBuyPrecioUnitario] = useState<number | ''>(50);

  useEffect(() => {
    if (items.length > 0 && !buyInsumoId) {
      setBuyInsumoId(items[0].id);
    }
  }, [items, buyInsumoId]);

  useEffect(() => {
    if (proveedores.length > 0 && !selectedProveedorId) {
      setSelectedProveedorId(proveedores[0].id);
    }
  }, [proveedores, selectedProveedorId]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(buyCantidad) || 0;
    const price = Number(buyPrecioUnitario) || 0;
    if (qty <= 0 || price <= 0) return;
    onSubmit(buyInsumoId, qty, price, invoiceNumber, selectedProveedorId);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-md p-6 shadow-2xl">
        <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
          <span>📦</span> Registrar Compra / Abastecer Stock
        </h3>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Proveedor
              </label>
              <select
                value={selectedProveedorId}
                onChange={(e) => setSelectedProveedorId(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-sm"
              >
                {proveedores.map(p => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Número de Factura
              </label>
              <input
                type="text"
                placeholder="FAC-1234"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Insumo a Comprar
            </label>
            <select
              value={buyInsumoId}
              onChange={(e) => setBuyInsumoId(e.target.value)}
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
                Cantidad Comprada
              </label>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                placeholder="100"
                value={buyCantidad}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9]/g, '');
                  setBuyCantidad(clean === '' ? '' : parseInt(clean, 10));
                }}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-sm outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Costo Unitario ($)
              </label>
              <input
                type="text"
                pattern="[0-9]*"
                inputMode="numeric"
                placeholder="50"
                value={buyPrecioUnitario}
                onChange={(e) => {
                  const clean = e.target.value.replace(/[^0-9]/g, '');
                  setBuyPrecioUnitario(clean === '' ? '' : parseInt(clean, 10));
                }}
                className="w-full bg-slate-950 border border-slate-800 text-white rounded-xl p-3 text-sm outline-none"
              />
            </div>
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
              className="flex-1 bg-emerald-500 hover:bg-emerald-600 text-white py-3 rounded-xl text-sm font-bold cursor-pointer"
            >
              Confirmar Abasto
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
