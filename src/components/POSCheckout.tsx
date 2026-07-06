import React from 'react';

interface POSCheckoutProps {
  finalTotal: number;
  tipoPedido: 'Local' | 'Para llevar' | 'Domicilio';
  setTipoPedido: (tipo: 'Local' | 'Para llevar' | 'Domicilio') => void;
  metodoPago: 'Efectivo' | 'Nequi' | 'Transferencia' | 'Otro';
  setMetodoPago: (metodo: 'Efectivo' | 'Nequi' | 'Transferencia' | 'Otro') => void;
  domDireccion: string;
  setDomDireccion: (v: string) => void;
  domTelefono: string;
  setDomTelefono: (v: string) => void;
  domObs: string;
  setDomObs: (v: string) => void;
  domValor: number | '';
  setDomValor: (v: number | '') => void;
  cashReceived: string;
  setCashReceived: React.Dispatch<React.SetStateAction<string>>;
  changeAmount: number;
  setIsCheckingOut: (v: boolean) => void;
  handleFinalizeSale: () => void;
  isDarkMode?: boolean;
}

export default function POSCheckout({
  finalTotal,
  tipoPedido,
  setTipoPedido,
  metodoPago,
  setMetodoPago,
  domDireccion,
  setDomDireccion,
  domTelefono,
  setDomTelefono,
  domObs,
  setDomObs,
  domValor,
  setDomValor,
  cashReceived,
  setCashReceived,
  changeAmount,
  setIsCheckingOut,
  handleFinalizeSale,
  isDarkMode = true
}: POSCheckoutProps) {
  const handleKeypadPress = (val: string) => {
    if (val === 'C') {
      setCashReceived('');
    } else {
      setCashReceived(prev => prev + val);
    }
  };

  // Generate smart dynamic cash suggestions based on finalTotal (Colombia COP bills focus)
  const getSmartCashSuggestions = () => {
    if (finalTotal <= 0) return ['10000', '20000', '50000'];
    
    const suggestions: number[] = [finalTotal]; // Exact pay is always first
    
    // Standard bills: 2000, 5000, 10000, 20000, 50000, 100000
    const standardBills = [2000, 5000, 10000, 20000, 50000, 100000];
    
    // Find next standard bill higher than total
    const higherBill = standardBills.find(b => b > finalTotal);
    if (higherBill && !suggestions.includes(higherBill)) {
      suggestions.push(higherBill);
    }
    
    // Find next rounded 10k bill
    const roundTo10k = Math.ceil(finalTotal / 10000) * 10000;
    if (roundTo10k > finalTotal && !suggestions.includes(roundTo10k)) {
      suggestions.push(roundTo10k);
    }
    
    // Find next rounded 20k bill
    const roundTo20k = Math.ceil(finalTotal / 20000) * 20000;
    if (roundTo20k > finalTotal && !suggestions.includes(roundTo20k) && suggestions.length < 4) {
      suggestions.push(roundTo20k);
    }

    // Find next rounded 50k bill
    const roundTo50k = Math.ceil(finalTotal / 50000) * 50000;
    if (roundTo50k > finalTotal && !suggestions.includes(roundTo50k) && suggestions.length < 4) {
      suggestions.push(roundTo50k);
    }
    
    // Fill up remaining spots if we have fewer than 4 suggestions
    const extraBills = [5000, 10000, 20000, 50000, 100000];
    for (const bill of extraBills) {
      if (bill > finalTotal && !suggestions.includes(bill) && suggestions.length < 4) {
        suggestions.push(bill);
      }
    }
    
    // Sort ascending and format
    return suggestions.sort((a, b) => a - b).slice(0, 4);
  };

  const smartSuggestions = getSmartCashSuggestions();

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8" id="checkout_operating_layout">
      {/* Left panel: Payment preferences & details */}
      <div className={`border rounded-2xl p-6 space-y-6 transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
        <h3 className={`text-base font-black uppercase tracking-wider border-b pb-3 flex items-center justify-between ${isDarkMode ? 'text-white border-slate-800' : 'text-slate-800 border-slate-100'}`}>
          <span>Método de Pago y Pedido</span>
          <span className="text-emerald-500 font-mono text-lg font-black">${finalTotal.toLocaleString()} COP</span>
        </h3>

        {/* Tipo Pedido */}
        <div>
          <label className={`block text-xs font-bold uppercase tracking-widest mb-2 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Tipo de Pedido
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(['Local', 'Para llevar', 'Domicilio'] as const).map((tipo) => (
              <button
                key={tipo}
                type="button"
                onClick={() => setTipoPedido(tipo)}
                className={`py-3.5 px-2 rounded-xl border text-xs font-bold text-center cursor-pointer transition ${
                  tipoPedido === tipo
                    ? isDarkMode 
                      ? 'bg-sky-500/10 border-sky-500 text-white'
                      : 'bg-sky-50 border-sky-500 text-sky-700 font-bold'
                    : isDarkMode 
                      ? 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tipo}
              </button>
            ))}
          </div>
        </div>

        {/* Domicilio details conditional */}
        {tipoPedido === 'Domicilio' && (
          <div className={`p-4 rounded-xl border space-y-3 animate-fadeIn ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] text-slate-500 uppercase font-black tracking-wider mb-1">
                  Dirección de Entrega
                </label>
                <input
                  type="text"
                  placeholder="Calle 12 # 34-56"
                  value={domDireccion}
                  onChange={(e) => setDomDireccion(e.target.value)}
                  className={`w-full rounded-lg p-2.5 text-xs outline-none border ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-sm'}`}
                  required
                />
              </div>
              <div>
                <label className="block text-[9px] text-slate-500 uppercase font-black tracking-wider mb-1">
                  Teléfono Cliente
                </label>
                <input
                  type="text"
                  placeholder="300 123 4567"
                  value={domTelefono}
                  onChange={(e) => setDomTelefono(e.target.value)}
                  className={`w-full rounded-lg p-2.5 text-xs outline-none border ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-sm'}`}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[9px] text-slate-500 uppercase font-black tracking-wider mb-1">
                  Costo Domicilio ($)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  placeholder="0"
                  value={domValor}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9]/g, '');
                    setDomValor(clean === '' ? '' : parseInt(clean, 10));
                  }}
                  className={`w-full rounded-lg p-2.5 text-xs outline-none border ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-sm'}`}
                />
              </div>
              <div>
                <label className="block text-[9px] text-slate-500 uppercase font-black tracking-wider mb-1">
                  Observaciones
                </label>
                <input
                  type="text"
                  placeholder="Ej. Casa de rejas blancas"
                  value={domObs}
                  onChange={(e) => setDomObs(e.target.value)}
                  className={`w-full rounded-lg p-2.5 text-xs outline-none border ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800 shadow-sm'}`}
                />
              </div>
            </div>
          </div>
        )}

        {/* Método de Pago */}
        <div>
          <label className={`block text-xs font-bold uppercase tracking-widest mb-2 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            Método de Pago
          </label>
          <div className="grid grid-cols-2 gap-3">
            {(['Efectivo', 'Nequi', 'Transferencia', 'Otro'] as const).map((metodo) => (
              <button
                key={metodo}
                type="button"
                onClick={() => {
                  setMetodoPago(metodo);
                  if (metodo !== 'Efectivo') setCashReceived('');
                }}
                className={`py-4 px-3 rounded-xl border text-xs font-bold text-center cursor-pointer transition ${
                  metodoPago === metodo
                    ? isDarkMode 
                      ? 'bg-emerald-500/10 border-emerald-500 text-white font-bold ring-2 ring-emerald-550/20'
                      : 'bg-emerald-50 border-emerald-500 text-emerald-700 font-bold ring-2 ring-emerald-550/20'
                    : isDarkMode 
                      ? 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {metodo === 'Efectivo' ? '💵 Efectivo' :
                 metodo === 'Nequi' ? '📲 Nequi' :
                 metodo === 'Transferencia' ? '🏦 Transferencia' : '⚙️ Otro'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Right panel: Physical Cash Pad (Si es Efectivo) or final validation */}
      <div className={`border rounded-2xl p-6 flex flex-col justify-between transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`}>
        {metodoPago === 'Efectivo' ? (
          <div>
            <h4 className={`text-xs font-black uppercase tracking-wider mb-3 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              💵 Recibido en Efectivo (Teclado Inteligente)
            </h4>

            <div className={`border focus-within:border-emerald-500/50 rounded-xl p-4 mb-4 flex justify-between items-center transition ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              <label htmlFor="cash_received_input" className="text-xs text-slate-500 font-bold cursor-pointer uppercase">Recibido ($):</label>
              <div className="flex items-center text-xl font-black font-mono gap-1">
                <span className="text-slate-500">$</span>
                <input
                  id="cash_received_input"
                  type="text"
                  pattern="[0-9]*"
                  inputMode="numeric"
                  placeholder="0"
                  autoFocus
                  value={cashReceived === '' ? '' : Number(cashReceived).toLocaleString('en-US').replace(/,/g, '')}
                  onChange={(e) => {
                    const clean = e.target.value.replace(/[^0-9]/g, '');
                    setCashReceived(clean === '' ? '' : parseInt(clean, 10).toString());
                  }}
                  className={`bg-transparent text-right outline-none w-36 font-black font-mono placeholder-slate-700 ${isDarkMode ? 'text-white' : 'text-slate-800'}`}
                />
              </div>
            </div>

            {/* Smart dynamic cash suggestions based on total */}
            <div className="mb-4">
              <span className={`text-[10px] uppercase font-bold tracking-wider block mb-2 ${isDarkMode ? 'text-slate-500' : 'text-slate-400'}`}>
                Sugerencias de Pago Rápido:
              </span>
              <div className="grid grid-cols-2 gap-2">
                {smartSuggestions.map((suggest) => {
                  const isExact = suggest === finalTotal;
                  return (
                    <button
                      key={suggest}
                      type="button"
                      onClick={() => setCashReceived(suggest.toString())}
                      className={`py-3 px-2 rounded-xl text-xs font-bold transition cursor-pointer border flex flex-col items-center justify-center gap-0.5 ${
                        isExact 
                          ? isDarkMode
                            ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400 font-black'
                            : 'bg-emerald-50 border-emerald-500 text-emerald-700 font-black shadow-sm'
                          : isDarkMode 
                            ? 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-300' 
                            : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-650 shadow-sm'
                      }`}
                    >
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest leading-none">
                        {isExact ? '✨ Pago Exacto' : 'Billete / Redondeo'}
                      </span>
                      <span className="text-sm font-mono mt-0.5">${suggest.toLocaleString()}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Digital Keypad */}
            <div className="grid grid-cols-3 gap-2 mb-4" id="digital_keypad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '00', 'C'].map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleKeypadPress(key)}
                  className={`py-3.5 rounded-xl text-sm font-black cursor-pointer select-none border transition ${
                    isDarkMode 
                      ? 'bg-slate-950 border-slate-800 hover:bg-slate-850 text-white' 
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-800 shadow-sm'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>

            {/* Cambio calculation */}
            {Number(cashReceived) >= finalTotal && (
              <div className={`border rounded-xl p-4 flex justify-between items-center mb-4 animate-fadeIn ${
                isDarkMode 
                  ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-400' 
                  : 'bg-emerald-50 border-emerald-500/30 text-emerald-700'
              }`}>
                <span className="text-xs font-black uppercase">CAMBIO A ENTREGAR:</span>
                <span className="text-xl font-black font-mono">${changeAmount.toLocaleString()} COP</span>
              </div>
            )}
          </div>
        ) : (
          <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
            <div className={`w-16 h-16 rounded-full border flex items-center justify-center text-2xl ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              📱
            </div>
            <div className={`text-sm font-bold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>Pago Digital Seleccionado</div>
            <p className="text-xs max-w-xs text-slate-400">
              Por favor solicite al cliente el comprobante de transferencia y valide el código de operación.
            </p>
          </div>
        )}

        {/* Back to POS / Finalize buttons */}
        <div className={`flex gap-4 border-t pt-4 mt-6 ${isDarkMode ? 'border-slate-800' : 'border-slate-150'}`}>
          <button
            onClick={() => setIsCheckingOut(false)}
            className={`flex-1 border py-4 rounded-xl font-black text-xs cursor-pointer text-center transition ${
              isDarkMode 
                ? 'bg-slate-950 border-slate-800 hover:bg-slate-850 text-slate-450' 
                : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-600'
            }`}
          >
            Volver al Carrito
          </button>

          <button
            onClick={handleFinalizeSale}
            disabled={metodoPago === 'Efectivo' && Number(cashReceived) < finalTotal}
            className="flex-[2] bg-emerald-500 hover:bg-emerald-600 disabled:opacity-30 text-white font-black py-4 rounded-xl shadow-lg shadow-emerald-500/10 text-xs cursor-pointer text-center transition"
          >
            CONFIRMAR Y REGISTRAR VENTA
          </button>
        </div>
      </div>
    </div>
  );
}
