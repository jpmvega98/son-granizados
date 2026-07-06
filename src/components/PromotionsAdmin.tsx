/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../db';
import { Promocion } from '../types';
import { 
  ArrowLeft, PlusCircle, Sparkles, Sliders, Check, Clock, AlertTriangle, 
  Trash2, Search, Settings, HelpCircle, Moon, Sun, Volume2, VolumeX,
  TrendingUp, Layers, Percent, DollarSign, Calendar, Copy, Grid, List,
  Eye, RefreshCw, ToggleLeft, ToggleRight, CheckCircle2, ShieldAlert, Info, X
} from 'lucide-react';
import { playAlertChime } from './dashboard/utils/sound';
import PromotionAddModal from './PromotionAddModal';

interface PromotionsAdminProps {
  onGoBack: () => void;
}

type TabViewType = 'activas' | 'todas' | 'inactivas';

interface ToastAlert {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

export default function PromotionsAdmin({ onGoBack }: PromotionsAdminProps) {
  // Navigation & Sub-Tab states
  const [activeTab, setActiveTab] = useState<TabViewType>('todas');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  // Theme support synced with rest of console
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('admin_theme_mode');
    return saved !== 'light';
  });

  // Sound capability
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => {
    return localStorage.getItem('admin_audio_enabled') !== 'false';
  });

  // Database list of promotions
  const [promos, setPromos] = useState<Promocion[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<Promocion | null>(null);

  // Search & Filters State
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('todos');
  const [scheduleFilter, setScheduleFilter] = useState('todos');
  const [sortBy, setSortBy] = useState<'alphabetical' | 'discount_desc' | 'recent_added'>('alphabetical');

  // Dynamic Toasts List
  const [toasts, setToasts] = useState<ToastAlert[]>([]);

  useEffect(() => {
    loadPromotions();
  }, []);

  const loadPromotions = async () => {
    const list = await db.promociones.toArray();
    setPromos(list);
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

  const handleCreatePromoSubmit = async (
    nombre: string,
    tipo: 'porcentaje' | 'fijo' | '2x1',
    valor: number,
    horaInicio?: string,
    horaFin?: string
  ) => {
    const newPromo: Promocion = {
      id: `promo-${Date.now()}`,
      nombre: nombre.trim(),
      tipo,
      valor,
      hora_inicio: horaInicio,
      hora_fin: horaFin,
      estado: 'Activo',
    };

    try {
      await db.promociones.add(newPromo);

      // Audit log
      await db.auditoria.add({
        id: `aud-${Date.now()}`,
        usuario_id: 'usr-admin',
        usuario_nombre: 'Administrador',
        tabla: 'promociones',
        accion: 'INSERT',
        datos_nuevos: JSON.stringify(newPromo),
        fecha: new Date().toISOString()
      });

      addToast('success', `Promoción "${nombre}" creada exitosamente.`);
      setShowAddForm(false);
      loadPromotions();
    } catch (err) {
      console.error(err);
      addToast('error', 'Ocurrió un error al registrar la promoción.');
    }
  };

  const handleTogglePromoStatus = async (promo: Promocion) => {
    const nextStatus = promo.estado === 'Activo' ? 'Inactivo' : 'Activo';
    
    try {
      await db.promociones.where('id').equals(promo.id).modify({ estado: nextStatus });

      // Audit log
      await db.auditoria.add({
        id: `aud-${Date.now()}`,
        usuario_id: 'usr-admin',
        usuario_nombre: 'Administrador',
        tabla: 'promociones',
        accion: 'UPDATE',
        datos_anteriores: JSON.stringify(promo),
        datos_nuevos: JSON.stringify({ ...promo, estado: nextStatus }),
        fecha: new Date().toISOString()
      });

      addToast('success', `Promoción "${promo.nombre}" ${nextStatus === 'Activo' ? 'activada' : 'desactivada'} correctamente.`);
      loadPromotions();
    } catch (err) {
      console.error(err);
      addToast('error', 'Ocurrió un error al cambiar el estado de la promoción.');
    }
  };

  const handleDeletePromo = (promo: Promocion) => {
    if (audioEnabled) playAlertChime('click');
    setDeleteConfirm(promo);
  };

  const executeDeletePromo = async () => {
    if (!deleteConfirm) return;
    const promo = deleteConfirm;
    setDeleteConfirm(null);

    try {
      await db.promociones.delete(promo.id);

      // Audit log
      await db.auditoria.add({
        id: `aud-${Date.now()}`,
        usuario_id: 'usr-admin',
        usuario_nombre: 'Administrador',
        tabla: 'promociones',
        accion: 'DELETE',
        datos_anteriores: JSON.stringify(promo),
        fecha: new Date().toISOString()
      });

      addToast('warning', `Promoción "${promo.nombre}" eliminada del sistema.`);
      loadPromotions();
    } catch (err) {
      console.error(err);
      addToast('error', 'No se pudo eliminar la promoción.');
    }
  };

  // Memoized analytic summary
  const analyticsSummary = useMemo(() => {
    const total = promos.length;
    const activas = promos.filter(p => p.estado === 'Activo').length;
    const programadas = promos.filter(p => p.estado === 'Activo' && p.hora_inicio).length;
    
    // Distribute promo types
    const pctCount = promos.filter(p => p.tipo === 'porcentaje').length;
    const fijoCount = promos.filter(p => p.tipo === 'fijo').length;
    const dosPorUnoCount = promos.filter(p => p.tipo === '2x1').length;

    return {
      total,
      activas,
      programadas,
      pctCount,
      fijoCount,
      dosPorUnoCount
    };
  }, [promos]);

  // Filters & Sorting logic
  const filteredAndSortedPromos = useMemo(() => {
    let result = promos.filter(p => {
      // 1. Tab filter
      if (activeTab === 'activas' && p.estado !== 'Activo') return false;
      if (activeTab === 'inactivas' && p.estado !== 'Inactivo') return false;

      // 2. Search query
      const query = searchTerm.toLowerCase();
      const matchName = p.nombre.toLowerCase().includes(query);
      const matchType = p.tipo.toLowerCase().includes(query);
      const matchSearch = matchName || matchType;

      // 3. Dropdown Type Filter
      const matchTypeFilter = typeFilter === 'todos' || p.tipo === typeFilter;

      // 4. Dropdown Schedule Filter
      let matchScheduleFilter = true;
      if (scheduleFilter === 'programada') {
        matchScheduleFilter = !!p.hora_inicio;
      } else if (scheduleFilter === 'continua') {
        matchScheduleFilter = !p.hora_inicio;
      }

      return matchSearch && matchTypeFilter && matchScheduleFilter;
    });

    // 5. Sorting
    if (sortBy === 'alphabetical') {
      result.sort((a, b) => a.nombre.localeCompare(b.nombre));
    } else if (sortBy === 'discount_desc') {
      result.sort((a, b) => {
        // Safe comparison: 2x1 can be treated as high priority or a virtual value
        const valA = a.tipo === '2x1' ? 999999 : a.valor;
        const valB = b.tipo === '2x1' ? 999999 : b.valor;
        return valB - valA;
      });
    } else if (sortBy === 'recent_added') {
      result.sort((a, b) => b.id.localeCompare(a.id)); // Assuming ID prefix contains timestamp/sequence
    }

    return result;
  }, [promos, activeTab, searchTerm, typeFilter, scheduleFilter, sortBy]);

  return (
    <div className={`min-h-screen transition-colors duration-500 relative pb-16 select-none ${
      isDarkMode ? 'bg-[#030712] text-slate-100' : 'bg-slate-50 text-slate-800'
    }`} id="promotions_admin_wrapper">

      {/* Floating Dynamic Toasts Alert Panel */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 w-full max-w-sm" id="promotions_toast_container">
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

      <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6" id="promotions_admin_container">
        
        {/* HEADER CONTROL PANEL BAR */}
        <div className={`border rounded-3xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-colors duration-300 shadow-xl ${
          isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`} id="promotions_header_panel">
          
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
                <Sparkles className="w-5 h-5 text-sky-500 animate-pulse" />
                <h1 className={`text-lg font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  Control de Promociones
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                Configuración de descuentos por porcentaje, valores fijos, esquemas 2x1 automatizados y franjas horarias (Happy Hour).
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
              <span>Nueva Promoción</span>
            </button>
          </div>
        </div>

        {/* METRICS & BUSINESS ANALYSIS STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" id="promotions_intelligence_dashboard">
          
          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Configuradas</div>
              <div className="text-lg font-black font-mono mt-0.5">{analyticsSummary.total}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
              <Check className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Activas Hoy</div>
              <div className="text-lg font-black font-mono mt-0.5 text-emerald-500">{analyticsSummary.activas}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Happy Hour Programadas</div>
              <div className="text-lg font-black font-mono mt-0.5">{analyticsSummary.programadas}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
              <Percent className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Mix de Descuentos</div>
              <div className="text-[10px] font-bold font-mono mt-1 text-purple-400">
                {analyticsSummary.pctCount}% | {analyticsSummary.fijoCount}$ | {analyticsSummary.dosPorUnoCount} 2x1
              </div>
            </div>
          </div>

        </div>

        {/* COMPREHENSIVE ACTION HUBS & FILTER CRITERIA */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between" id="promotions_action_panel">
          
          {/* Main Module Sub-Tabs */}
          <div className="flex gap-1 p-1 bg-slate-900/10 dark:bg-slate-950/40 rounded-2xl border dark:border-slate-850 w-full md:w-auto">
            {(['todas', 'activas', 'inactivas'] as TabViewType[]).map((tab) => (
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
                {tab === 'todas' && '📋 Todas'}
                {tab === 'activas' && '🟢 Activas'}
                {tab === 'inactivas' && '🔴 Inactivas'}
              </button>
            ))}
          </div>

          {/* Quick Search */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar promoción por nombre..."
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
        }`} id="promotions_sorting_panel">
          
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            
            {/* Filter by Type */}
            <select
              value={typeFilter}
              onChange={(e) => {
                if (audioEnabled) playAlertChime('click');
                setTypeFilter(e.target.value);
              }}
              className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                isDarkMode 
                  ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              <option value="todos">Esquema (Todos)</option>
              <option value="porcentaje">Porcentaje (%)</option>
              <option value="fijo">Valor Fijo ($)</option>
              <option value="2x1">2 x 1 Automático</option>
            </select>

            {/* Filter by Scheduled clock */}
            <select
              value={scheduleFilter}
              onChange={(e) => {
                if (audioEnabled) playAlertChime('click');
                setScheduleFilter(e.target.value);
              }}
              className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                isDarkMode 
                  ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                  : 'bg-white border border-slate-200 text-slate-700'
              }`}
            >
              <option value="todos">Vigencia (Todas)</option>
              <option value="programada">⏱️ Programada (Happy Hour)</option>
              <option value="continua">⚡ Continua (Todo el día)</option>
            </select>

            {/* Sorting trigger */}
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
              <option value="alphabetical">Orden Alfabético</option>
              <option value="discount_desc">Mayor Impacto de Descuento</option>
              <option value="recent_added">Creadas Recientemente</option>
            </select>

          </div>

          {/* Grid vs Table views switches */}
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

        {/* PROMOTIONS CONTAINER LIST */}
        <div id="promotions_display_layout">
          <AnimatePresence mode="wait">
            {filteredAndSortedPromos.length === 0 ? (
              <motion.div
                key="empty-promos"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`border rounded-3xl p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3 ${
                  isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <Sliders className="w-12 h-12 text-slate-400 animate-pulse" />
                <span className="text-xs">No se encontraron promociones con los filtros seleccionados.</span>
              </motion.div>
            ) : viewMode === 'grid' ? (
              
              // GRID VIEW
              <motion.div
                key="grid-promos"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                id="promos_cards_grid"
              >
                {filteredAndSortedPromos.map((promo) => {
                  const isActive = promo.estado === 'Activo';
                  const isScheduled = !!promo.hora_inicio;

                  return (
                    <motion.div
                      key={promo.id}
                      whileHover={{ y: -3, scale: 1.015 }}
                      className={`border rounded-3xl p-5 shadow-lg flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                        isDarkMode 
                          ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700 text-white' 
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
                      }`}
                    >
                      {/* Top banner styling */}
                      <div className="flex justify-between items-start gap-3">
                        <div className="space-y-1">
                          <h4 className="text-base font-black tracking-tight">{promo.nombre}</h4>
                          <span className="text-[9px] text-slate-400 font-mono tracking-wider">{promo.id}</span>
                        </div>

                        {/* Status badge */}
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border transition-all ${
                          isActive 
                            ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                            : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
                          {promo.estado}
                        </span>
                      </div>

                      {/* Promo core details badge */}
                      <div className="my-5 p-4 rounded-2xl border dark:border-slate-850 bg-slate-950/15 dark:bg-slate-950/40 flex items-center justify-between">
                        <div>
                          <div className="text-[8px] text-slate-400 font-bold uppercase tracking-wider">Esquema Beneficio</div>
                          <div className="text-sm font-black text-sky-400 mt-0.5">
                            {promo.tipo === 'porcentaje' && 'Porcentual (%)'}
                            {promo.tipo === 'fijo' && 'Fijo ($)'}
                            {promo.tipo === '2x1' && 'Paga 1 Lleva 2 (2x1)'}
                          </div>
                        </div>

                        {/* Value Badge circles */}
                        <div className="w-12 h-12 rounded-full bg-sky-500/10 border border-sky-500/20 flex flex-col items-center justify-center shrink-0">
                          <span className="text-xs font-black text-sky-400 font-mono">
                            {promo.tipo === 'porcentaje' && `${promo.valor}%`}
                            {promo.tipo === 'fijo' && `$${promo.valor}`}
                            {promo.tipo === '2x1' && '2x1'}
                          </span>
                        </div>
                      </div>

                      {/* Bottom Scheduler */}
                      <div className="space-y-3 mb-5">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            Programación
                          </span>
                          <span className={`font-mono text-[10px] ${isScheduled ? 'text-sky-400 font-bold' : 'text-slate-400'}`}>
                            {isScheduled ? `${promo.hora_inicio} - ${promo.hora_fin}` : 'Vigencia Continua (24H)'}
                          </span>
                        </div>

                        {isScheduled && (
                          <div className="p-2.5 rounded-xl text-[10px] font-bold bg-sky-500/5 border border-sky-500/10 text-sky-400/90 flex items-center gap-2">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Happy Hour: Se aplicará automáticamente en caja.</span>
                          </div>
                        )}
                      </div>

                      {/* Controls Footer */}
                      <div className={`pt-4 border-t flex justify-between items-center ${
                        isDarkMode ? 'border-slate-850' : 'border-slate-100'
                      }`}>
                        
                        {/* Status Toggle Switch */}
                        <button
                          onClick={() => {
                            if (audioEnabled) playAlertChime('click');
                            handleTogglePromoStatus(promo);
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
                          onClick={() => handleDeletePromo(promo)}
                          className={`p-2 rounded-xl border transition cursor-pointer ${
                            isDarkMode 
                              ? 'bg-slate-950 hover:bg-red-950/20 border-slate-850 text-slate-400 hover:text-red-400' 
                              : 'bg-white hover:bg-red-50 border-slate-200 text-slate-600 hover:text-red-600'
                          }`}
                          title="Eliminar promoción"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                      </div>

                    </motion.div>
                  );
                })}
              </motion.div>
            ) : (
              
              // TABLE SPREADSHEET VIEW
              <motion.div
                key="table-promos"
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
                        <th className="pb-4">Promoción</th>
                        <th className="pb-4">Esquema</th>
                        <th className="pb-4">Valor Descuento</th>
                        <th className="pb-4">Horario Programado</th>
                        <th className="pb-4 text-center">Estado</th>
                        <th className="pb-4 text-right">Controles</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-850' : 'divide-slate-100'}`}>
                      {filteredAndSortedPromos.map((promo) => {
                        const isActive = promo.estado === 'Activo';
                        return (
                          <tr 
                            key={promo.id}
                            className={`transition-colors duration-200 ${
                              isDarkMode ? 'hover:bg-slate-950/30' : 'hover:bg-slate-50/50'
                            }`}
                          >
                            <td className="py-4 font-black flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500 shadow-sm shrink-0">
                                <Sparkles className="w-4 h-4" />
                              </div>
                              <div>
                                <span className={`text-sm font-black ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>{promo.nombre}</span>
                                <div className="text-[9px] text-slate-400 font-mono mt-0.5">{promo.id}</div>
                              </div>
                            </td>
                            <td className="py-4 font-bold uppercase tracking-wider text-slate-400 text-[10px]">
                              {promo.tipo}
                            </td>
                            <td className="py-4 font-bold text-sm font-mono text-sky-400">
                              {promo.tipo === 'porcentaje' && `${promo.valor}%`}
                              {promo.tipo === 'fijo' && `$${promo.valor}`}
                              {promo.tipo === '2x1' && '2x1'}
                            </td>
                            <td className="py-4 text-slate-400 font-medium font-mono text-[10px]">
                              {promo.hora_inicio ? `⏱️ ${promo.hora_inicio} - ${promo.hora_fin}` : '⚡ Continua (24H)'}
                            </td>
                            <td className="py-4 text-center">
                              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                                isActive 
                                  ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                                  : 'bg-slate-500/10 text-slate-400 border-slate-500/20'
                              }`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${isActive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-400'}`} />
                                {promo.estado}
                              </span>
                            </td>
                            <td className="py-4 text-right">
                              <div className="flex gap-2 justify-end">
                                <button
                                  onClick={() => {
                                    if (audioEnabled) playAlertChime('click');
                                    handleTogglePromoStatus(promo);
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
                                  onClick={() => handleDeletePromo(promo)}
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

      {/* NEW PROMOTION ADD MODAL FORM */}
      <PromotionAddModal
        isOpen={showAddForm}
        onClose={() => setShowAddForm(false)}
        onSubmit={handleCreatePromoSubmit}
      />

      {/* DIÁLOGO DE CONFIRMACIÓN DE ELIMINACIÓN DE PROMOCIÓN */}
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
                  ¿Estás seguro de que deseas eliminar permanentemente la promoción <span className="font-bold text-slate-200">"{deleteConfirm.nombre}"</span>? Esta acción se registrará en la auditoría técnica.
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
                    onClick={executeDeletePromo}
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
