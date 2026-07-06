import React from 'react';
import { Sabor, Tamano, Topping, Combo, InventarioItem } from '../types';
import { Zap, Search, Filter, CheckCircle, ShoppingCart } from 'lucide-react';

interface POSCustomizerProps {
  sabores: Sabor[];
  tamanos: Tamano[];
  combos: Combo[];
  toppings: Topping[];
  selectedSabor: string | null;
  setSelectedSabor: (id: string | null) => void;
  selectedTamano: string;
  setSelectedTamano: (id: string) => void;
  selectedToppings: { [id: string]: number };
  handleToppingQtyChange: (id: string, diff: number) => void;
  handleAddCombo: (combo: Combo) => void;
  handleAddToCart: () => void;
  isDarkMode?: boolean;
  inventory?: InventarioItem[];
}

export default function POSCustomizer({
  sabores,
  tamanos,
  combos,
  toppings,
  selectedSabor,
  setSelectedSabor,
  selectedTamano,
  setSelectedTamano,
  selectedToppings,
  handleToppingQtyChange,
  handleAddCombo,
  handleAddToCart,
  isDarkMode = true,
  inventory = []
}: POSCustomizerProps) {
  const [searchQuery, setSearchQuery] = React.useState('');
  const [selectedCategory, setSelectedCategory] = React.useState<'Todos' | 'Sin Alcohol' | 'Con Alcohol'>('Todos');
  const [isAddedSuccessfully, setIsAddedSuccessfully] = React.useState(false);

  const mixMap: { [id: string]: string } = {
    'sab-mango': 'inv-mezcla-mango',
    'sab-fresa': 'inv-mezcla-fresa',
    'sab-maracuya': 'inv-mezcla-maracuya',
    'sab-blueberry': 'inv-mezcla-blueberry',
    'sab-oreo': 'inv-mezcla-oreo',
    'sab-margarita': 'inv-mezcla-margarita',
    'sab-mojito': 'inv-mezcla-mojito'
  };

  const getSaborStock = (saborId: string) => {
    if (!inventory || inventory.length === 0) return true;
    const mixInvId = mixMap[saborId];
    if (!mixInvId) return true;
    const mixItem = inventory.find(i => i.id === mixInvId);
    // smallest size requires 236ml of mixture. If less than that, it's out of stock
    if (!mixItem || mixItem.cantidad_actual < 236) {
      return false;
    }
    return true;
  };

  const getTamanoStock = (tamanoId: string) => {
    if (!inventory || inventory.length === 0) return true;
    const vasoInvId = tamanoId === 'tam-8oz' ? 'inv-vaso-8oz' : tamanoId === 'tam-12oz' ? 'inv-vaso-12oz' : 'inv-vaso-16oz';
    const vasoItem = inventory.find(i => i.id === vasoInvId);
    if (!vasoItem || vasoItem.cantidad_actual < 1) {
      return false;
    }
    return true;
  };

  const getToppingStock = (toppingId: string) => {
    if (!inventory || inventory.length === 0) return true;
    const topItem = inventory.find(i => i.id === `inv-${toppingId}`);
    // A single portion of topping needs 100ml/g
    if (!topItem || topItem.cantidad_actual < 100) {
      return false;
    }
    return true;
  };

  // Filter sabores based on search and category tab
  const filteredSabores = sabores.filter(sab => {
    const matchesSearch = sab.nombre.toLowerCase().includes(searchQuery.toLowerCase());
    const isAlcohol = sab.categoria_id === 'cat-con-alc';
    const matchesCategory = selectedCategory === 'Todos' ||
      (selectedCategory === 'Sin Alcohol' && !isAlcohol) ||
      (selectedCategory === 'Con Alcohol' && isAlcohol);
    return matchesSearch && matchesCategory;
  });

  const onAddClick = () => {
    handleAddToCart();
    setIsAddedSuccessfully(true);
    setTimeout(() => {
      setIsAddedSuccessfully(false);
    }, 1500);
  };

  return (
    <div className={`border rounded-2xl p-5 space-y-5 transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200 shadow-sm'}`} id="pos_customizer">
      {/* Sabores */}
      <div>
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-4">
          <h3 className={`text-xs font-black uppercase tracking-widest ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            1. Seleccione Sabor ({filteredSabores.length})
          </h3>
          
          {/* Search bar & Categories container */}
          <div className="flex flex-col xs:flex-row gap-2 w-full sm:w-auto">
            {/* Search Input */}
            <div className={`relative flex items-center border rounded-xl px-2.5 py-1.5 transition-all w-full sm:w-48 ${
              isDarkMode ? 'bg-slate-950 border-slate-800 focus-within:border-sky-500/50' : 'bg-slate-50 border-slate-200 focus-within:border-sky-500/50'
            }`}>
              <Search className="w-3.5 h-3.5 text-slate-400 mr-1.5" />
              <input
                type="text"
                placeholder="Buscar sabor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={`bg-transparent outline-none text-xs w-full ${isDarkMode ? 'text-white' : 'text-slate-800'}`}
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="text-[10px] font-bold text-slate-400 hover:text-slate-200 ml-1"
                >
                  ✕
                </button>
              )}
            </div>

            {/* Category Pills */}
            <div className={`flex rounded-xl p-0.5 border ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
              {(['Todos', 'Sin Alcohol', 'Con Alcohol'] as const).map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition ${
                      active
                        ? 'bg-sky-500 text-white shadow-sm'
                        : isDarkMode
                          ? 'text-slate-400 hover:text-white'
                          : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {cat === 'Todos' ? 'Todos' : cat === 'Sin Alcohol' ? 'Sin licor' : 'Con licor'}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {filteredSabores.length === 0 ? (
          <div className={`text-center py-6 border border-dashed rounded-xl ${isDarkMode ? 'border-slate-800 text-slate-500' : 'border-slate-250 text-slate-400'}`}>
            <span className="text-lg">🔍</span>
            <p className="text-xs font-bold mt-1">No se encontraron sabores con los filtros actuales</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 max-h-[220px] overflow-y-auto pr-1">
            {filteredSabores.map((sab) => {
              const isSelected = selectedSabor === sab.id;
              const emoji = sab.nombre.toLowerCase().includes('mango') ? '🥭' :
                            sab.nombre.toLowerCase().includes('fresa') ? '🍓' :
                            sab.nombre.toLowerCase().includes('maracuy') ? '🍈' :
                            sab.nombre.toLowerCase().includes('blue') ? '🫐' :
                            sab.nombre.toLowerCase().includes('oreo') ? '🍪' : '🍹';
              const hasStock = getSaborStock(sab.id);
              return (
                <button
                  key={sab.id}
                  type="button"
                  disabled={!hasStock}
                  onClick={() => setSelectedSabor(sab.id)}
                  className={`p-3 rounded-xl border transition text-left cursor-pointer flex items-center gap-2.5 relative ${
                    !hasStock
                      ? 'opacity-40 cursor-not-allowed border-dashed border-rose-500/30'
                      : isSelected
                        ? 'bg-sky-500/10 border-sky-500 text-sky-500 font-bold ring-2 ring-sky-500/20'
                        : isDarkMode
                          ? 'bg-slate-950 border-slate-800/80 text-slate-300 hover:border-slate-700'
                          : 'bg-slate-50 border-slate-200 text-slate-750 hover:bg-slate-100 hover:border-slate-300'
                  }`}
                >
                  <span className="text-lg">{emoji}</span>
                  <div className="truncate flex-1">
                    <div className={`text-xs font-bold ${isSelected ? 'text-sky-500' : isDarkMode ? 'text-slate-250' : 'text-slate-800'}`}>{sab.nombre}</div>
                    <div className="text-[9px] text-slate-500 flex justify-between items-center gap-1">
                      <span>{sab.categoria_id === 'cat-con-alc' ? 'Con Alcohol' : 'Sin Alcohol'}</span>
                      {!hasStock && (
                        <span className="text-rose-500 font-black uppercase text-[8px] tracking-wider shrink-0 bg-rose-500/10 px-1 rounded">
                          Sin stock
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Tamaños y Combos */}
      <div className={`grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t ${isDarkMode ? 'border-slate-800/60' : 'border-slate-150'}`}>
        {/* Tamaños */}
        <div>
          <h3 className={`text-xs font-black uppercase tracking-widest mb-3 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            2. Seleccione Tamaño
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {tamanos.map((tam) => {
              const isSelected = selectedTamano === tam.id;
              const hasStock = getTamanoStock(tam.id);
              return (
                <button
                  key={tam.id}
                  type="button"
                  disabled={!hasStock}
                  onClick={() => setSelectedTamano(tam.id)}
                  className={`p-3 rounded-xl border text-center transition cursor-pointer flex flex-col items-center justify-center relative ${
                    !hasStock
                      ? 'opacity-40 cursor-not-allowed border-dashed border-rose-500/30'
                      : isSelected
                        ? 'bg-sky-500/10 border-sky-500 text-sky-500 font-bold ring-2 ring-sky-500/20'
                        : isDarkMode
                          ? 'bg-slate-950 border-slate-800/80 text-slate-300 hover:border-slate-700'
                          : 'bg-slate-50 border-slate-200 text-slate-750 hover:bg-slate-100 hover:border-slate-300'
                  }`}
                >
                  <span className={`text-xs font-bold ${isSelected ? 'text-sky-500' : isDarkMode ? 'text-slate-250' : 'text-slate-800'}`}>{tam.nombre}</span>
                  <span className="text-[9px] text-slate-500 mt-0.5">{tam.volumen_ml}ml</span>
                  {!hasStock && (
                    <span className="text-rose-500 font-black uppercase text-[7px] tracking-wider mt-0.5 bg-rose-500/10 px-1.5 py-0.5 rounded shrink-0">
                      Sin vasos
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Combos Rápidos */}
        <div>
          <h3 className={`text-xs font-black uppercase tracking-widest mb-3 flex items-center gap-1 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
            <Zap className="w-3.5 h-3.5 text-sky-400 animate-pulse" />
            Combos Rápidos (1 Toque)
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {combos.map((combo) => (
              <button
                key={combo.id}
                type="button"
                onClick={() => handleAddCombo(combo)}
                className={`p-3 border rounded-xl transition cursor-pointer text-left flex flex-col justify-between ${
                  isDarkMode
                    ? 'bg-slate-950 border-slate-800 hover:border-sky-500/50 hover:bg-slate-850'
                    : 'bg-slate-50 border-slate-200 hover:border-sky-500/30 hover:bg-slate-100 shadow-sm'
                }`}
              >
                <div className={`text-[11px] font-black truncate ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>{combo.nombre}</div>
                <div className="text-[10px] text-emerald-500 font-bold mt-1">${combo.precio.toLocaleString()}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Toppings */}
      <div className={`border-t pt-4 ${isDarkMode ? 'border-slate-800/60' : 'border-slate-150'}`}>
        <h3 className={`text-xs font-black uppercase tracking-widest mb-3 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
          3. Adiciones / Toppings Extra
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {toppings.map((top) => {
            const qty = selectedToppings[top.id] || 0;
            const hasQty = qty > 0;
            const hasStock = getToppingStock(top.id);
            return (
              <div
                key={top.id}
                className={`border rounded-xl p-3 flex flex-col justify-between transition-all duration-300 relative ${
                  !hasStock && !hasQty
                    ? 'opacity-40 border-dashed border-rose-500/20'
                    : hasQty
                      ? isDarkMode
                        ? 'bg-amber-500/10 border-amber-500 text-amber-300 ring-2 ring-amber-500/20'
                        : 'bg-amber-50 border-amber-500 text-amber-950 ring-2 ring-amber-500/10'
                      : isDarkMode
                        ? 'bg-slate-950 border-slate-800/80 hover:border-slate-700'
                        : 'bg-slate-50 border-slate-200 hover:border-slate-300 shadow-sm'
                }`}
              >
                {/* Floating Quantity Badge */}
                {hasQty && (
                  <div className="absolute -top-1.5 -right-1.5 bg-amber-500 text-slate-950 text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-lg border border-white/20 animate-scaleIn">
                    {qty}
                  </div>
                )}

                <div className="flex justify-between items-start gap-1">
                  <span className={`text-[11px] font-bold truncate ${isDarkMode ? 'text-slate-300' : 'text-slate-800'} ${hasQty ? 'font-black text-amber-400' : ''}`}>{top.nombre}</span>
                  {hasStock ? (
                    <span className="text-[9px] font-mono text-emerald-500 shrink-0 font-bold">+${top.precio.toLocaleString()}</span>
                  ) : (
                    <span className="text-[8px] text-rose-500 shrink-0 font-black uppercase bg-rose-500/10 px-1 rounded">Sin stock</span>
                  )}
                </div>
                <div className={`flex items-center justify-between mt-3 border rounded-lg p-1 transition-all duration-300 ${
                  hasQty
                    ? isDarkMode
                      ? 'bg-slate-900 border-amber-500/40'
                      : 'bg-white border-amber-500/30'
                    : isDarkMode
                      ? 'bg-slate-900 border-slate-800'
                      : 'bg-white border-slate-200'
                }`}>
                  <button
                    type="button"
                    onClick={() => handleToppingQtyChange(top.id, -1)}
                    disabled={qty === 0}
                    className={`w-6 h-6 rounded font-black flex items-center justify-center text-xs cursor-pointer transition ${
                      isDarkMode
                        ? 'bg-slate-950 hover:bg-slate-800 text-slate-300 disabled:opacity-30'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-600 disabled:opacity-30'
                    }`}
                  >
                    -
                  </button>
                  <span className={`text-xs font-bold ${isDarkMode ? 'text-white' : 'text-slate-800'} ${hasQty ? 'text-amber-400 font-extrabold' : ''}`}>{qty}</span>
                  <button
                    type="button"
                    onClick={() => handleToppingQtyChange(top.id, 1)}
                    disabled={!hasStock}
                    className={`w-6 h-6 rounded font-black flex items-center justify-center text-xs cursor-pointer transition ${
                      isDarkMode
                        ? 'bg-slate-950 hover:bg-slate-800 text-slate-300 disabled:opacity-30'
                        : 'bg-slate-50 hover:bg-slate-100 text-slate-600 disabled:opacity-30'
                    }`}
                  >
                    +
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add customized item button */}
      <button
        type="button"
        onClick={onAddClick}
        disabled={!selectedSabor}
        className={`w-full font-black py-3.5 rounded-xl transition-all duration-350 shadow-lg cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2 ${
          isAddedSuccessfully
            ? 'bg-emerald-500 hover:bg-emerald-600 text-white shadow-emerald-500/20 hover:scale-[1.01]'
            : 'bg-sky-500 hover:bg-sky-600 text-white shadow-sky-500/10'
        }`}
      >
        {isAddedSuccessfully ? (
          <>
            <CheckCircle className="w-4 h-4 animate-bounce" />
            <span>¡AGREGADO CON ÉXITO! 🍧</span>
          </>
        ) : (
          <>
            <ShoppingCart className="w-4 h-4" />
            <span>AGREGAR AL CARRITO ACTUAL</span>
          </>
        )}
      </button>
    </div>
  );
}
