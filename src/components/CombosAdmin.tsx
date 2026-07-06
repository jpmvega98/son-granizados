/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../db';
import { Combo, Producto, Sabor, Tamano } from '../types';
import { 
  ArrowLeft, PlusCircle, Sparkles, Sliders, Check, Clock, AlertTriangle, 
  Trash2, Search, Settings, HelpCircle, Moon, Sun, Volume2, VolumeX,
  TrendingUp, Layers, Percent, DollarSign, Calendar, Copy, Grid, List,
  Eye, RefreshCw, ToggleLeft, ToggleRight, CheckCircle2, ShieldAlert, Info, X, Zap
} from 'lucide-react';
import { playAlertChime } from './dashboard/utils/sound';
import ComboAddModal from './ComboAddModal';

interface CombosAdminProps {
  onGoBack: () => void;
}

type TabViewType = 'all' | 'active' | 'inactive';

interface ToastAlert {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

export default function CombosAdmin({ onGoBack }: CombosAdminProps) {
  // Navigation & View Mode
  const [activeTab, setActiveTab] = useState<TabViewType>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Theme Sync
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('admin_theme_mode');
    return saved !== 'light';
  });

  // Sound Config
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => {
    return localStorage.getItem('admin_audio_enabled') !== 'false';
  });

  // Main State
  const [combos, setCombos] = useState<Combo[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<Combo | null>(null);
  const [allProducts, setAllProducts] = useState<{ id: string; name: string; precio_base: number }[]>([]);

  // Search & Advanced Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [comboSizeFilter, setComboSizeFilter] = useState<'all' | 'couple' | 'family'>('all');
  const [sortBy, setSortBy] = useState<'name' | 'price_desc' | 'price_asc' | 'savings_desc' | 'recent'>('name');

  // Toasts
  const [toasts, setToasts] = useState<ToastAlert[]>([]);

  useEffect(() => {
    loadCombos();
    loadProductsForComposition();
  }, []);

  const loadCombos = async () => {
    const list = await db.combos.toArray();
    setCombos(list);
  };

  const loadProductsForComposition = async () => {
    const productsList = await db.productos.toArray();
    const flavorsList = await db.sabores.toArray();
    const sizesList = await db.tamanos.toArray();

    const formatted = productsList.map(p => {
      const flavorObj = flavorsList.find(f => f.id === p.sabor_id);
      const sizeObj = sizesList.find(s => s.id === p.tamano_id);
      return {
        id: p.id,
        name: `${flavorObj?.nombre || 'Granizado'} - ${sizeObj?.nombre || '12oz'}`,
        precio_base: p.precio_base || 0
      };
    });

    setAllProducts(formatted);
  };

  const addToast = useCallback((type: ToastAlert['type'], message: string) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    
    if (audioEnabled) {
      if (type === 'success') playAlertChime('success');
      else if (type === 'warning' || type === 'error') playAlertChime('warning');
    }

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, [audioEnabled]);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const toggleTheme = () => {
    const nextTheme = !isDarkMode;
    setIsDarkMode(nextTheme);
    localStorage.setItem('admin_theme_mode', nextTheme ? 'dark' : 'light');
    if (audioEnabled) playAlertChime('click');
  };

  const toggleAudio = () => {
    const nextAudio = !audioEnabled;
    setAudioEnabled(nextAudio);
    localStorage.setItem('admin_audio_enabled', nextAudio ? 'true' : 'false');
    if (nextAudio) playAlertChime('click');
  };

  const handleCreateComboSubmit = async (
    nombre: string,
    descripcion: string,
    precio: number,
    items: { producto_id: string; cantidad: number }[]
  ) => {
    const newCombo: Combo = {
      id: `cmb-${Date.now()}`,
      nombre: nombre.trim(),
      descripcion: descripcion.trim(),
      precio: Number(precio),
      estado: 'Activo',
      items
    };

    try {
      await db.combos.add(newCombo);

      // Audit log
      await db.auditoria.add({
        id: `aud-${Date.now()}`,
        usuario_id: 'usr-admin',
        usuario_nombre: 'Administrador',
        tabla: 'combos',
        accion: 'INSERT',
        datos_nuevos: JSON.stringify(newCombo),
        fecha: new Date().toISOString()
      });

      addToast('success', `Combo "${nombre}" creado exitosamente.`);
      setShowAddForm(false);
      loadCombos();
    } catch (err) {
      console.error(err);
      addToast('error', 'Ocurrió un error al registrar el combo.');
    }
  };

  const handleToggleComboStatus = async (combo: Combo) => {
    const nextStatus = combo.estado === 'Activo' ? 'Inactivo' : 'Activo';
    
    try {
      await db.combos.where('id').equals(combo.id).modify({ estado: nextStatus });

      // Audit log
      await db.auditoria.add({
        id: `aud-${Date.now()}`,
        usuario_id: 'usr-admin',
        usuario_nombre: 'Administrador',
        tabla: 'combos',
        accion: 'UPDATE',
        datos_anteriores: JSON.stringify(combo),
        datos_nuevos: JSON.stringify({ ...combo, estado: nextStatus }),
        fecha: new Date().toISOString()
      });

      addToast('success', `Combo "${combo.nombre}" ${nextStatus === 'Activo' ? 'activado' : 'desactivado'} correctamente.`);
      loadCombos();
    } catch (err) {
      console.error(err);
      addToast('error', 'Ocurrió un error al cambiar el estado del combo.');
    }
  };

  const handleDeleteCombo = (combo: Combo) => {
    if (audioEnabled) playAlertChime('click');
    setDeleteConfirm(combo);
  };

  const executeDeleteCombo = async () => {
    if (!deleteConfirm) return;
    const combo = deleteConfirm;
    setDeleteConfirm(null);

    try {
      await db.combos.delete(combo.id);

      // Audit log
      await db.auditoria.add({
        id: `aud-${Date.now()}`,
        usuario_id: 'usr-admin',
        usuario_nombre: 'Administrador',
        tabla: 'combos',
        accion: 'DELETE',
        datos_anteriores: JSON.stringify(combo),
        fecha: new Date().toISOString()
      });

      addToast('warning', `Combo "${combo.nombre}" eliminado permanentemente.`);
      loadCombos();
    } catch (err) {
      console.error(err);
      addToast('error', 'No se pudo eliminar el combo.');
    }
  };

  // Compute stats helper
  const comboStats = useMemo(() => {
    const total = combos.length;
    const activos = combos.filter(c => c.estado === 'Activo').length;
    
    // Savings calculations
    let totalSavingsPercent = 0;
    let computedCombosCount = 0;

    combos.forEach(c => {
      let regularPriceSum = 0;
      c.items.forEach(it => {
        const matchingProd = allProducts.find(p => p.id === it.producto_id);
        if (matchingProd) {
          regularPriceSum += matchingProd.precio_base * it.cantidad;
        }
      });

      if (regularPriceSum > 0) {
        const saved = regularPriceSum - c.precio;
        if (saved > 0) {
          totalSavingsPercent += (saved / regularPriceSum) * 100;
        }
        computedCombosCount++;
      }
    });

    const avgSaving = computedCombosCount > 0 ? Math.round(totalSavingsPercent / computedCombosCount) : 0;

    return {
      total,
      activos,
      avgSaving
    };
  }, [combos, allProducts]);

  // Filters & Sorting logic
  const filteredAndSortedCombos = useMemo(() => {
    let result = combos.filter(c => {
      // 1. Tab filter
      if (activeTab === 'active' && c.estado !== 'Activo') return false;
      if (activeTab === 'inactive' && c.estado !== 'Inactivo') return false;

      // 2. Search query (matches combo name, description or names of products inside it)
      const query = searchTerm.toLowerCase();
      const matchName = c.nombre.toLowerCase().includes(query);
      const matchDesc = c.descripcion.toLowerCase().includes(query);
      
      let matchProducts = false;
      c.items.forEach(it => {
        const pObj = allProducts.find(p => p.id === it.producto_id);
        if (pObj && pObj.name.toLowerCase().includes(query)) {
          matchProducts = true;
        }
      });

      const matchSearch = matchName || matchDesc || matchProducts;

      // 3. Size Filter (total volume or quantity of cups)
      const totalCups = c.items.reduce((sum, item) => sum + item.cantidad, 0);
      let matchSize = true;
      if (comboSizeFilter === 'couple') {
        matchSize = totalCups === 2;
      } else if (comboSizeFilter === 'family') {
        matchSize = totalCups > 2;
      }

      return matchSearch && matchSize;
    });

    // 4. Sorting
    result.sort((a, b) => {
      const getComboSavings = (c: Combo) => {
        let regularPrice = 0;
        c.items.forEach(it => {
          const pObj = allProducts.find(p => p.id === it.producto_id);
          if (pObj) regularPrice += pObj.precio_base * it.cantidad;
        });
        return Math.max(0, regularPrice - c.precio);
      };

      if (sortBy === 'name') {
        return a.nombre.localeCompare(b.nombre);
      } else if (sortBy === 'price_desc') {
        return b.precio - a.precio;
      } else if (sortBy === 'price_asc') {
        return a.precio - b.precio;
      } else if (sortBy === 'savings_desc') {
        return getComboSavings(b) - getComboSavings(a);
      } else if (sortBy === 'recent') {
        return b.id.localeCompare(a.id);
      }
      return 0;
    });

    return result;
  }, [combos, activeTab, searchTerm, comboSizeFilter, sortBy, allProducts]);

  return (
    <div className={`min-h-screen transition-colors duration-500 relative pb-16 select-none ${
      isDarkMode ? 'bg-[#030712] text-slate-100' : 'bg-slate-50 text-slate-800'
    }`} id="combos_admin_wrapper">

      {/* Floating Dynamic Toasts Alert Panel */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 w-full max-w-sm" id="combos_toast_container">
        <AnimatePresence mode="popLayout">
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: -20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
              className={`p-4 rounded-2xl border shadow-2xl flex justify-between items-center gap-3 backdrop-blur-md ${
                toast.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
                  : toast.type === 'warning'
                  ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                  : toast.type === 'error'
                  ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                  : 'bg-sky-500/10 border-sky-500/20 text-sky-400'
              }`}
            >
              <div className="flex items-center gap-2.5 text-xs font-bold uppercase tracking-tight">
                {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                {toast.type === 'warning' && <AlertTriangle className="w-4 h-4 shrink-0" />}
                {toast.type === 'error' && <ShieldAlert className="w-4 h-4 shrink-0" />}
                {toast.type === 'info' && <Info className="w-4 h-4 shrink-0" />}
                <span>{toast.message}</span>
              </div>
              <button 
                onClick={() => removeToast(toast.id)} 
                className="text-slate-400 hover:text-white transition p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6" id="combos_admin_inner_container">
        
        {/* HEADER CONTROL PANEL BAR */}
        <div className={`border rounded-3xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-colors duration-300 shadow-xl ${
          isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`} id="combos_header_panel">
          
          <div className="flex items-center gap-4">
            <button
              onClick={() => {
                if (audioEnabled) playAlertChime('click');
                onGoBack();
              }}
              className={`p-3 rounded-2xl border transition duration-300 cursor-pointer ${
                isDarkMode 
                  ? 'bg-slate-950 border-slate-850 hover:border-slate-700 text-slate-400 hover:text-white' 
                  : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900'
              }`}
              title="Volver a consola"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <Zap className="w-5 h-5 text-violet-400 animate-pulse" />
                <h1 className={`text-lg font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  Control de Combos de Ventas
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                Gestione combos de pareja, familiares o promociones especiales con múltiples granizados y un precio consolidado competitivo.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 w-full sm:w-auto">
            {/* Audio configuration Switch */}
            <button
              onClick={toggleAudio}
              className={`p-3 rounded-2xl border transition duration-300 cursor-pointer ${
                isDarkMode 
                  ? 'bg-slate-950 border-slate-850 text-slate-400 hover:text-white' 
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
              title={audioEnabled ? "Silenciar sonidos" : "Activar retroalimentación acústica"}
            >
              {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Dark/Light Mode switcher */}
            <button
              onClick={toggleTheme}
              className={`p-3 rounded-2xl border transition duration-300 cursor-pointer ${
                isDarkMode 
                  ? 'bg-slate-950 border-slate-850 text-slate-400 hover:text-yellow-400' 
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-950'
              }`}
              title="Alternar Modo Visual"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                if (audioEnabled) playAlertChime('click');
                setShowAddForm(true);
              }}
              className="flex-1 sm:flex-initial bg-sky-500 hover:bg-sky-600 text-white font-black text-xs uppercase tracking-wider py-3.5 px-5 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-sky-500/10 hover:shadow-sky-500/20 border border-sky-400/20"
            >
              <PlusCircle className="w-4.5 h-4.5" />
              <span>Nuevo Combo</span>
            </button>
          </div>
        </div>

        {/* METRICS & ANALYSIS STRIP */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4" id="combos_intelligence_dashboard">
          
          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Combos Totales</div>
              <div className="text-lg font-black font-mono mt-0.5">{comboStats.total}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
              <Check className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Combos Activos</div>
              <div className="text-lg font-black font-mono mt-0.5 text-emerald-500">{comboStats.activos}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Ahorro Promedio Cliente</div>
              <div className="text-lg font-black font-mono mt-0.5 text-amber-500">{comboStats.avgSaving}% ahorrado</div>
            </div>
          </div>

        </div>

        {/* COMBOS FILTER BAR */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between" id="combos_action_panel">
          
          {/* Main Tabs */}
          <div className="flex gap-1 p-1 bg-slate-900/10 dark:bg-slate-950/40 rounded-2xl border dark:border-slate-850 w-full md:w-auto">
            {(['all', 'active', 'inactive'] as TabViewType[]).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  if (audioEnabled) playAlertChime('click');
                  setActiveTab(tab);
                }}
                className={`flex-1 md:flex-initial px-4 py-2.5 rounded-xl font-black text-[10px] uppercase tracking-wider transition duration-200 cursor-pointer ${
                  activeTab === tab
                    ? isDarkMode 
                      ? 'bg-slate-900 text-sky-400 shadow-md border border-slate-800' 
                      : 'bg-white text-sky-600 shadow-sm border border-slate-200'
                    : 'text-slate-400 hover:text-sky-500'
                }`}
              >
                {tab === 'all' && '📋 Todos'}
                {tab === 'active' && '🟢 Activos'}
                {tab === 'inactive' && '🔴 Inactivos'}
              </button>
            ))}
          </div>

          {/* Quick Search */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar combo o producto..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full text-xs font-semibold rounded-xl pl-10 pr-3 py-2.5 outline-none transition uppercase ${
                isDarkMode 
                  ? 'bg-slate-950 border border-slate-850 text-slate-300 focus:border-slate-700' 
                  : 'bg-white border border-slate-200 text-slate-700 focus:border-slate-300'
              }`}
            />
          </div>
        </div>

        {/* ADVANCED CRITERIA FILTERS PANEL */}
        <div className={`border rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-center justify-between transition shadow-sm ${
          isDarkMode ? 'bg-slate-900/40 border-slate-850' : 'bg-slate-100/60 border-slate-200'
        }`} id="combos_sorting_panel">
          
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            
            {/* Filter by Size */}
            <select
              value={comboSizeFilter}
              onChange={(e) => {
                if (audioEnabled) playAlertChime('click');
                setComboSizeFilter(e.target.value as any);
              }}
              className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                isDarkMode 
                  ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              <option value="all">Filtro de Vasos (Todos)</option>
              <option value="couple">Pareja (2 vasos)</option>
              <option value="family">Familiar/Amigos (3+ vasos)</option>
            </select>

            {/* Sorting */}
            <select
              value={sortBy}
              onChange={(e) => {
                if (audioEnabled) playAlertChime('click');
                setSortBy(e.target.value as any);
              }}
              className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                isDarkMode 
                  ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              <option value="name">Orden Alfabético</option>
              <option value="price_desc">Precio: Mayor a Menor</option>
              <option value="price_asc">Precio: Menor a Mayor</option>
              <option value="savings_desc">Mayor Margen de Ahorro</option>
              <option value="recent">Agregados Recientemente</option>
            </select>

          </div>

          {/* Grid vs Table View Toggle */}
          <div className="flex border dark:border-slate-800 rounded-xl p-0.5 bg-slate-900/5 dark:bg-slate-950/20 shrink-0">
            <button
              onClick={() => {
                if (audioEnabled) playAlertChime('click');
                setViewMode('grid');
              }}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-sky-500 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Vista en Tarjetas"
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => {
                if (audioEnabled) playAlertChime('click');
                setViewMode('table');
              }}
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-sky-500 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title="Vista de Tabla"
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>

        </div>

        {/* COMBOS DISPLAY LIST */}
        <div id="combos_display_layout">
          <AnimatePresence mode="wait">
            {filteredAndSortedCombos.length === 0 ? (
              <motion.div
                key="empty-combos"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`border rounded-3xl p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3 ${
                  isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <Sliders className="w-12 h-12 text-slate-400 animate-pulse" />
                <span className="text-xs">No se encontraron combos con los criterios especificados.</span>
              </motion.div>
            ) : viewMode === 'grid' ? (
              
              // GRID CARD VIEW
              <motion.div
                key="grid-combos"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                id="combos_cards_grid"
              >
                {filteredAndSortedCombos.map((combo) => {
                  const isActive = combo.estado === 'Activo';
                  
                  // Compute combo details like regular price and savings
                  let regularPriceSum = 0;
                  combo.items.forEach(it => {
                    const matched = allProducts.find(p => p.id === it.producto_id);
                    if (matched) {
                      regularPriceSum += matched.precio_base * it.cantidad;
                    }
                  });
                  const savingsAmount = Math.max(0, regularPriceSum - combo.precio);
                  const savingsPercentage = regularPriceSum > 0 ? Math.round((savingsAmount / regularPriceSum) * 100) : 0;

                  return (
                    <motion.div
                      key={combo.id}
                      whileHover={{ y: -3, scale: 1.015 }}
                      className={`border rounded-3xl p-5 shadow-lg flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                        isDarkMode 
                          ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700 text-white' 
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
                      }`}
                    >
                      {/* Top Bar */}
                      <div>
                        <div className="flex justify-between items-start gap-3">
                          <div className="space-y-1">
                            <h4 className="text-base font-black tracking-tight">{combo.nombre}</h4>
                            <span className="text-[9px] text-slate-400 font-mono tracking-wider">{combo.id}</span>
                          </div>

                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border transition-all ${
                            isActive 
                              ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                              : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
                            {combo.estado}
                          </span>
                        </div>

                        <p className={`text-[10px] mt-2 italic line-clamp-2 ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                          {combo.descripcion || 'Sin descripción detallada.'}
                        </p>
                      </div>

                      {/* Combo Items / Composition */}
                      <div className="my-4 space-y-2">
                        <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Composición del Combo:</div>
                        <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1">
                          {combo.items.map((it, idx) => {
                            const matched = allProducts.find(p => p.id === it.producto_id);
                            return (
                              <div 
                                key={idx} 
                                className={`flex justify-between items-center text-xs p-2 rounded-xl border ${
                                  isDarkMode ? 'bg-slate-950/40 border-slate-850/65' : 'bg-slate-50 border-slate-100'
                                }`}
                              >
                                <span className="font-bold truncate max-w-[170px]">{matched?.name || 'Producto Desconocido'}</span>
                                <span className="font-mono text-[10px] font-black text-sky-400 bg-sky-500/10 px-2 py-0.5 rounded-lg shrink-0">
                                  x{it.cantidad}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Pricing block */}
                      <div className={`p-4 rounded-2xl border mb-5 ${
                        isDarkMode ? 'bg-slate-950/50 border-slate-850' : 'bg-slate-50 border-slate-200'
                      }`}>
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-[10px] text-slate-400 font-bold uppercase">Precio Regular</span>
                          <span className="font-mono text-xs text-slate-500 line-through">${regularPriceSum.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-xs font-black text-sky-400 uppercase">Precio Combo</span>
                          <span className="font-mono text-base font-black text-emerald-400">${combo.precio.toLocaleString()}</span>
                        </div>
                        {savingsAmount > 0 && (
                          <div className="flex justify-between items-center pt-2 border-t border-dashed dark:border-slate-850 border-slate-200 mt-2">
                            <span className="text-[10px] font-bold text-amber-500 uppercase">Cliente Ahorra</span>
                            <span className="font-mono text-xs font-bold text-amber-500">
                              -${savingsAmount.toLocaleString()} ({savingsPercentage}%)
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Footer controls */}
                      <div className={`pt-4 border-t flex justify-between items-center ${
                        isDarkMode ? 'border-slate-850' : 'border-slate-100'
                      }`}>
                        
                        <button
                          onClick={() => {
                            if (audioEnabled) playAlertChime('click');
                            handleToggleComboStatus(combo);
                          }}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[10px] font-black uppercase tracking-wider transition duration-200 cursor-pointer ${
                            isActive
                              ? 'bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/20 text-rose-400'
                              : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-400'
                          }`}
                        >
                          {isActive ? 'Desactivar' : 'Activar'}
                        </button>

                        <button
                          onClick={() => handleDeleteCombo(combo)}
                          className={`p-2 rounded-xl border transition cursor-pointer ${
                            isDarkMode 
                              ? 'bg-slate-950 hover:bg-red-950/20 border-slate-850 text-slate-400 hover:text-red-400' 
                              : 'bg-white hover:bg-red-50 border-slate-200 text-slate-600 hover:text-red-600'
                          }`}
                          title="Eliminar combo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                      </div>

                    </motion.div>
                  );
                })}
              </motion.div>
            ) : (
              
              // TABLE SHEET VIEW
              <motion.div
                key="table-combos"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className={`border rounded-3xl p-6 shadow-xl transition ${
                  isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className={`border-b text-slate-500 uppercase font-black tracking-wider text-[10px] ${
                        isDarkMode ? 'border-slate-800' : 'border-slate-100'
                      }`}>
                        <th className="pb-4">Combo</th>
                        <th className="pb-4">Composición / Vasos</th>
                        <th className="pb-4">Precio Regular</th>
                        <th className="pb-4">Precio Combo</th>
                        <th className="pb-4">Ahorro Cliente</th>
                        <th className="pb-4 text-center">Estado</th>
                        <th className="pb-4 text-right">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-850' : 'divide-slate-100'}`}>
                      {filteredAndSortedCombos.map((combo) => {
                        const isActive = combo.estado === 'Activo';
                        
                        let regularPriceSum = 0;
                        let cupsCount = 0;
                        combo.items.forEach(it => {
                          cupsCount += it.cantidad;
                          const pObj = allProducts.find(p => p.id === it.producto_id);
                          if (pObj) regularPriceSum += pObj.precio_base * it.cantidad;
                        });

                        const savingAmt = Math.max(0, regularPriceSum - combo.precio);
                        const savingPct = regularPriceSum > 0 ? Math.round((savingAmt / regularPriceSum) * 100) : 0;

                        return (
                          <tr 
                            key={combo.id}
                            className={`transition-colors duration-200 ${
                              isDarkMode ? 'hover:bg-slate-950/30' : 'hover:bg-slate-50/50'
                            }`}
                          >
                            <td className="py-4 font-black flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 shadow-sm shrink-0">
                                <Zap className="w-4 h-4" />
                              </div>
                              <div>
                                <span className={`text-sm font-black ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>{combo.nombre}</span>
                                <div className="text-[9px] text-slate-400 font-mono mt-0.5">{combo.id}</div>
                              </div>
                            </td>
                            <td className="py-4">
                              <span className="font-bold text-slate-400 text-[10px]">{cupsCount} Vasos</span>
                              <div className="text-[10px] text-slate-500 max-w-xs truncate mt-0.5">
                                {combo.items.map(it => {
                                  const prod = allProducts.find(p => p.id === it.producto_id);
                                  return `${prod?.name || 'Granizado'} (x${it.cantidad})`;
                                }).join(', ')}
                              </div>
                            </td>
                            <td className="py-4 font-mono font-bold text-slate-500 line-through">
                              ${regularPriceSum.toLocaleString()}
                            </td>
                            <td className="py-4 font-bold text-sm font-mono text-emerald-400">
                              ${combo.precio.toLocaleString()}
                            </td>
                            <td className="py-4 font-bold text-amber-500 font-mono text-[11px]">
                              {savingAmt > 0 ? `-$${savingAmt.toLocaleString()} (${savingPct}%)` : 'Sin ahorro'}
                            </td>
                            <td className="py-4 text-center">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                                isActive 
                                  ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                                  : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
                                {combo.estado}
                              </span>
                            </td>
                            <td className="py-4 text-right">
                              <div className="flex gap-2 justify-end">
                                <button
                                  onClick={() => {
                                    if (audioEnabled) playAlertChime('click');
                                    handleToggleComboStatus(combo);
                                  }}
                                  className={`px-3 py-1.5 border rounded-xl text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                                    isActive
                                      ? 'bg-rose-500/10 hover:bg-rose-500/20 border-rose-500/20 text-rose-400'
                                      : 'bg-emerald-500/10 hover:bg-emerald-500/20 border-emerald-500/20 text-emerald-400'
                                  }`}
                                >
                                  {isActive ? 'Desactivar' : 'Activar'}
                                </button>
                                <button
                                  onClick={() => handleDeleteCombo(combo)}
                                  className={`p-2 rounded-xl border transition cursor-pointer ${
                                    isDarkMode 
                                      ? 'bg-slate-950 hover:bg-red-950/20 border-slate-850 text-slate-400 hover:text-red-400' 
                                      : 'bg-white hover:bg-red-50 border-slate-200 text-slate-600 hover:text-red-600 shadow-sm'
                                  }`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </motion.div>

            )}
          </AnimatePresence>
        </div>

      </div>

      {/* NEW COMBO CREATION MODAL */}
      <ComboAddModal
        isOpen={showAddForm}
        onClose={() => setShowAddForm(false)}
        onSubmit={handleCreateComboSubmit}
        allProducts={allProducts}
      />

      {/* DIÁLOGO DE CONFIRMACIÓN DE ELIMINACIÓN DE COMBO */}
      <AnimatePresence>
        {deleteConfirm && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className={`border rounded-3xl w-full max-w-sm p-6 shadow-2xl relative select-none ${
                isDarkMode ? 'bg-slate-900 border-slate-850 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex flex-col items-center text-center p-2">
                <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-500 flex items-center justify-center mb-4">
                  <Trash2 className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-black uppercase tracking-wider mb-2">
                  Confirmar Eliminación
                </h3>
                <p className="text-xs text-slate-400 mb-6">
                  ¿Estás seguro de que deseas eliminar permanentemente el combo <span className="font-bold text-slate-200">"{deleteConfirm.nombre}"</span>? Esta acción se registrará en la auditoría técnica.
                </p>
                
                <div className="flex gap-3 w-full">
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm(null)}
                    className={`flex-1 py-3 text-xs font-bold rounded-xl border transition cursor-pointer ${
                      isDarkMode 
                        ? 'bg-slate-950 hover:bg-slate-850 border-slate-850 text-slate-400 hover:text-white' 
                        : 'bg-slate-100 hover:bg-slate-250 border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={executeDeleteCombo}
                    className="flex-1 py-3 text-xs font-bold rounded-xl bg-red-600 hover:bg-red-500 text-white transition cursor-pointer shadow-lg shadow-red-600/15"
                  >
                    Sí, eliminar
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
