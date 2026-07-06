/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../db';
import { InventarioItem, Compra, Desperdicio, Proveedor } from '../types';
import { addToSyncQueue, runSynchronization } from '../services/syncService';
import { 
  ArrowLeft, Search, PlusCircle, Trash2, CheckCircle2, AlertTriangle, ShieldAlert,
  Edit2, Plus, Volume2, VolumeX, Moon, Sun, Layers, DollarSign,
  TrendingDown, FileText, ShoppingBag, Grid, List, Calendar, Settings, Sparkles, Check, X, HelpCircle,
  Eye, RefreshCw, Archive
} from 'lucide-react';
import { playAlertChime } from './dashboard/utils/sound';
import InventoryPurchaseModal from './InventoryPurchaseModal';
import InventoryWasteModal from './InventoryWasteModal';

interface InventoryAdminProps {
  onGoBack: () => void;
}

type TabViewType = 'inventario' | 'compras' | 'bajas';

interface ToastAlert {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

export default function InventoryAdmin({ onGoBack }: InventoryAdminProps) {
  // Navigation & Sub-Tab states
  const [activeTab, setActiveTab] = useState<TabViewType>('inventario');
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

  // Database lists
  const [items, setItems] = useState<InventarioItem[]>([]);
  const [proveedores, setProveedores] = useState<Proveedor[]>([]);
  const [recentCompras, setRecentCompras] = useState<Compra[]>([]);
  const [recentBajas, setRecentBajas] = useState<Desperdicio[]>([]);

  // Search, Type, Status & Sort Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('todos');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [sortBy, setSortBy] = useState<'alphabetical' | 'stock_asc' | 'stock_desc'>('alphabetical');

  // Modals visibility toggles
  const [showBuyModal, setShowBuyModal] = useState(false);
  const [showWasteModal, setShowWasteModal] = useState(false);
  const [showInsumoModal, setShowInsumoModal] = useState(false);

  // Dynamic Toasts List
  const [toasts, setToasts] = useState<ToastAlert[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<InventarioItem | null>(null);

  // Add/Edit Insumo Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formNombre, setFormNombre] = useState('');
  const [formTipo, setFormTipo] = useState<'insumo' | 'topping' | 'vaso' | 'tapa' | 'pitillo'>('insumo');
  const [formCantidadActual, setFormCantidadActual] = useState<number | ''>('');
  const [formCantidadMinima, setFormCantidadMinima] = useState<number | ''>('');
  const [formUnidad, setFormUnidad] = useState<'ml' | 'unidades'>('ml');

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    const list = await db.inventario.toArray();
    const provs = await db.proveedores.toArray();
    const comps = await db.compras.orderBy('fecha').reverse().toArray();
    const bajs = await db.desperdicios.orderBy('fecha').reverse().toArray();

    setItems(list);
    setProveedores(provs);
    setRecentCompras(comps);
    setRecentBajas(bajs);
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

  // Create or Edit Insumo Save
  const handleSaveInsumo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNombre.trim()) {
      addToast('warning', 'Por favor ingresa un nombre para el insumo.');
      return;
    }

    if (formCantidadActual === '' || Number(formCantidadActual) < 0) {
      addToast('warning', 'Por favor ingresa una existencia actual válida.');
      return;
    }

    if (formCantidadMinima === '' || Number(formCantidadMinima) < 0) {
      addToast('warning', 'Por favor ingresa un umbral mínimo válido.');
      return;
    }

    const adminUser = await db.users.where('rol').equals('Admin').first();
    const userNombre = adminUser?.nombre || 'Administrador';

    try {
      if (editingId) {
        // Edit Mode
        const existing = await db.inventario.get(editingId);
        if (existing) {
          const updated: InventarioItem = {
            ...existing,
            nombre: formNombre.trim(),
            tipo: formTipo,
            cantidad_actual: Number(formCantidadActual),
            cantidad_minima: Number(formCantidadMinima),
            unidad: formUnidad,
            ultima_actualizacion: new Date().toISOString()
          };

          await db.inventario.put(updated);

          // Audit log
          await db.auditoria.add({
            id: `aud-${Date.now()}`,
            usuario_id: adminUser?.id || 'admin',
            usuario_nombre: userNombre,
            tabla: 'inventario',
            accion: 'UPDATE',
            datos_anteriores: JSON.stringify(existing),
            datos_nuevos: JSON.stringify(updated),
            fecha: new Date().toISOString()
          });

          addToast('success', `Insumo "${formNombre}" modificado correctamente.`);
        }
      } else {
        // Create Mode
        const newId = `inv-${formTipo}-${Date.now()}`;
        const newItem: InventarioItem = {
          id: newId,
          nombre: formNombre.trim(),
          tipo: formTipo,
          cantidad_actual: Number(formCantidadActual),
          cantidad_minima: Number(formCantidadMinima),
          unidad: formUnidad,
          ultima_actualizacion: new Date().toISOString()
        };

        await db.inventario.put(newItem);

        // Audit log
        await db.auditoria.add({
          id: `aud-${Date.now()}`,
          usuario_id: adminUser?.id || 'admin',
          usuario_nombre: userNombre,
          tabla: 'inventario',
          accion: 'INSERT',
          datos_nuevos: JSON.stringify(newItem),
          fecha: new Date().toISOString()
        });

        addToast('success', `Nuevo insumo "${formNombre}" registrado.`);
      }

      setShowInsumoModal(false);
      loadAllData();
    } catch (error) {
      console.error(error);
      addToast('error', 'Ocurrió un error al guardar el insumo.');
    }
  };

  const handleOpenAddInsumo = () => {
    if (audioEnabled) playAlertChime('click');
    setEditingId(null);
    setFormNombre('');
    setFormTipo('insumo');
    setFormCantidadActual('');
    setFormCantidadMinima('');
    setFormUnidad('ml');
    setShowInsumoModal(true);
  };

  const handleOpenEditInsumo = (item: InventarioItem) => {
    if (audioEnabled) playAlertChime('click');
    setEditingId(item.id);
    setFormNombre(item.nombre);
    setFormTipo(item.tipo);
    setFormCantidadActual(item.cantidad_actual);
    setFormCantidadMinima(item.cantidad_minima);
    setFormUnidad(item.unidad);
    setShowInsumoModal(true);
  };

  const handleDeleteInsumo = (item: InventarioItem) => {
    if (audioEnabled) playAlertChime('click');
    setDeleteConfirm(item);
  };

  const executeDeleteInsumo = async () => {
    if (!deleteConfirm) return;
    const item = deleteConfirm;
    setDeleteConfirm(null);

    if (audioEnabled) playAlertChime('warning');
    const adminUser = await db.users.where('rol').equals('Admin').first();
    const userNombre = adminUser?.nombre || 'Administrador';

    await db.inventario.delete(item.id);

    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: adminUser?.id || 'admin',
      usuario_nombre: userNombre,
      tabla: 'inventario',
      accion: 'DELETE',
      datos_anteriores: JSON.stringify(item),
      fecha: new Date().toISOString()
    });

    addToast('success', `Insumo "${item.nombre}" eliminado correctamente del almacén.`);
    loadAllData();
  };

  // Register Purchase Handle
  const handleRegisterPurchase = async (
    buyInsumoId: string,
    buyCantidad: number,
    buyPrecioUnitario: number,
    invoiceNumber: string,
    selectedProveedorId: string
  ) => {
    const item = items.find(i => i.id === buyInsumoId);
    const prov = proveedores.find(p => p.id === selectedProveedorId) || { nombre: 'Distribuidor Directo' };
    if (!item) return;

    const subtotal = buyCantidad * buyPrecioUnitario;

    const purchaseRecord: Compra = {
      id: `cmp-${Date.now()}`,
      proveedor_id: selectedProveedorId,
      proveedor_nombre: prov.nombre,
      fecha: new Date().toISOString(),
      factura: invoiceNumber || `FAC-${Date.now().toString().slice(-6)}`,
      total: subtotal,
      items: [{
        insumo_id: buyInsumoId,
        nombre: item.nombre,
        cantidad: buyCantidad,
        precio_unitario: buyPrecioUnitario,
        subtotal
      }],
      created_at: new Date().toISOString()
    };

    await db.compras.add(purchaseRecord);

    await db.inventario.where('id').equals(buyInsumoId).modify((invItem) => {
      invItem.cantidad_actual += buyCantidad;
      invItem.ultima_actualizacion = new Date().toISOString();
    });

    addToSyncQueue('compra', purchaseRecord);

    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: 'usr-admin',
      usuario_nombre: 'Administrador',
      tabla: 'compras',
      accion: 'INSERT',
      datos_nuevos: JSON.stringify(purchaseRecord),
      fecha: new Date().toISOString()
    });

    addToast('success', `Abastecimiento registrado: +${buyCantidad} ${item.unidad} de ${item.nombre}.`);
    setShowBuyModal(false);
    loadAllData();

    if (navigator.onLine) runSynchronization();
  };

  // Register Waste Handle
  const handleRegisterWaste = async (
    wasteInsumoId: string,
    wasteCantidad: number,
    wasteMotivo: string,
    wasteObs: string
  ) => {
    const item = items.find(i => i.id === wasteInsumoId);
    if (!item) return;

    const wasteRecord: Desperdicio = {
      id: `wst-${Date.now()}`,
      insumo_id: wasteInsumoId,
      nombre: item.nombre,
      cantidad: wasteCantidad,
      unidad: item.unidad,
      motivo: wasteMotivo,
      observacion: wasteObs,
      turno_id: 'turno-admin-simulado',
      usuario_nombre: 'Administrador',
      fecha: new Date().toISOString()
    };

    await db.desperdicios.add(wasteRecord);

    await db.inventario.where('id').equals(wasteInsumoId).modify((invItem) => {
      invItem.cantidad_actual = Math.max(0, invItem.cantidad_actual - wasteCantidad);
      invItem.ultima_actualizacion = new Date().toISOString();
    });

    addToSyncQueue('desperdicio', wasteRecord);

    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: 'usr-admin',
      usuario_nombre: 'Administrador',
      tabla: 'desperdicios',
      accion: 'INSERT',
      datos_nuevos: JSON.stringify(wasteRecord),
      fecha: new Date().toISOString()
    });

    addToast('warning', `Baja registrada: -${wasteCantidad} ${item.unidad} de ${item.nombre} por "${wasteMotivo}".`);
    setShowWasteModal(false);
    loadAllData();

    if (navigator.onLine) runSynchronization();
  };

  // Memoized lists filtering & sorting
  const filteredAndSortedItems = useMemo(() => {
    let result = items.filter((item) => {
      const matchSearch = item.nombre.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          item.tipo.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchType = typeFilter === 'todos' || item.tipo === typeFilter;
      
      let matchStatus = true;
      const isCritico = item.cantidad_actual <= item.cantidad_minima / 2;
      const isBajo = item.cantidad_actual <= item.cantidad_minima && item.cantidad_actual > item.cantidad_minima / 2;
      const isNormal = item.cantidad_actual > item.cantidad_minima;

      if (statusFilter === 'critico') matchStatus = isCritico;
      else if (statusFilter === 'bajo') matchStatus = isBajo;
      else if (statusFilter === 'normal') matchStatus = isNormal;

      return matchSearch && matchType && matchStatus;
    });

    if (sortBy === 'alphabetical') {
      result.sort((a, b) => a.nombre.localeCompare(b.nombre));
    } else if (sortBy === 'stock_asc') {
      result.sort((a, b) => a.cantidad_actual - b.cantidad_actual);
    } else if (sortBy === 'stock_desc') {
      result.sort((a, b) => b.cantidad_actual - a.cantidad_actual);
    }

    return result;
  }, [items, searchTerm, typeFilter, statusFilter, sortBy]);

  // General intelligence analytics counts
  const analyticsSummary = useMemo(() => {
    const totalTracked = items.length;
    const criticos = items.filter(i => i.cantidad_actual <= i.cantidad_minima / 2).length;
    const bajos = items.filter(i => i.cantidad_actual <= i.cantidad_minima && i.cantidad_actual > i.cantidad_minima / 2).length;
    
    // Total financial outlay for purchases
    const purchaseOutlay = recentCompras.reduce((sum, c) => sum + c.total, 0);
    // Total physical count of losses/waste records
    const wasteCount = recentBajas.length;

    return {
      totalTracked,
      criticos,
      bajos,
      purchaseOutlay,
      wasteCount
    };
  }, [items, recentCompras, recentBajas]);

  return (
    <div className={`min-h-screen transition-colors duration-500 relative pb-16 select-none ${
      isDarkMode ? 'bg-[#030712] text-slate-100' : 'bg-slate-50 text-slate-800'
    }`} id="inventory_admin_wrapper">
      
      {/* Dynamic Floating Toast Alerts */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 w-full max-w-sm" id="inventory_toast_container">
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
                {toast.type === 'info' && <HelpCircle className="w-4 h-4 shrink-0" />}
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

      <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6" id="inventory_admin_container">
        
        {/* HEADER CONTROL PANEL */}
        <div className={`border rounded-3xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-colors duration-300 shadow-xl ${
          isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`} id="inventory_header_panel">
          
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
                <Archive className="w-5 h-5 text-emerald-500" />
                <h1 className={`text-lg font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  Control de Inventario
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                Almacén central, monitoreo de alertas de stock, registro de compras de insumos y bitácora de mermas.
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
              title={audioEnabled ? "Silenciar alarmas" : "Activar alarmas acústicas"}
            >
              {audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {/* Dark Mode Switch */}
            <button
              onClick={toggleTheme}
              className={`p-3 rounded-2xl border transition duration-300 cursor-pointer ${
                isDarkMode 
                  ? 'bg-slate-950 border-slate-850 text-slate-400 hover:text-yellow-400' 
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-950'
              }`}
              title="Cambiar Modo Visual"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={handleOpenAddInsumo}
              className="flex-1 sm:flex-initial bg-sky-500 hover:bg-sky-600 text-white font-black text-xs uppercase tracking-wider py-3 px-4 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer shadow-md border border-sky-400/20"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Insumo</span>
            </button>
          </div>
        </div>

        {/* ENTERPRISE LOGISTICS STATS STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4" id="inventory_intelligence_dashboard">
          
          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500 shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Insumos Registrados</div>
              <div className="text-lg font-black font-mono mt-0.5">{analyticsSummary.totalTracked}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-500 shrink-0">
              <ShieldAlert className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Stock Crítico</div>
              <div className={`text-lg font-black font-mono mt-0.5 ${analyticsSummary.criticos > 0 ? 'text-rose-500' : ''}`}>
                {analyticsSummary.criticos}
              </div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Stock Bajo</div>
              <div className={`text-lg font-black font-mono mt-0.5 ${analyticsSummary.bajos > 0 ? 'text-amber-500' : ''}`}>
                {analyticsSummary.bajos}
              </div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Costo Compras</div>
              <div className="text-lg font-black font-mono mt-0.5">${analyticsSummary.purchaseOutlay.toLocaleString()}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 shrink-0">
              <TrendingDown className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Mermas / Pérdidas</div>
              <div className="text-lg font-black font-mono mt-0.5">{analyticsSummary.wasteCount} reg.</div>
            </div>
          </div>

        </div>

        {/* COMPREHENSIVE ACTION HUBS & INTERFACE CONFIGURATION */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between" id="inventory_action_panel">
          
          {/* Main Module Sub-Tabs */}
          <div className="flex gap-1 p-1 bg-slate-900/10 dark:bg-slate-950/40 rounded-2xl border dark:border-slate-850 w-full md:w-auto">
            {(['inventario', 'compras', 'bajas'] as TabViewType[]).map((tab) => (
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
                {tab === 'inventario' && '📦 Inventario de Insumos'}
                {tab === 'compras' && '🛒 Abastecimientos'}
                {tab === 'bajas' && '🗑️ Mermas y Bajas'}
              </button>
            ))}
          </div>

          {/* Logistics Core Transactions Triggers */}
          <div className="flex gap-2 w-full md:w-auto shrink-0 justify-end">
            <button
              onClick={() => {
                if (audioEnabled) playAlertChime('click');
                setShowBuyModal(true);
              }}
              className="flex-1 md:flex-none bg-emerald-500 hover:bg-emerald-600 text-white font-black text-[11px] uppercase tracking-widest px-4 py-3 rounded-2xl transition cursor-pointer flex justify-center items-center gap-1.5 shadow-lg shadow-emerald-500/10"
            >
              <PlusCircle className="w-4 h-4" />
              Registrar Compra
            </button>

            <button
              onClick={() => {
                if (audioEnabled) playAlertChime('click');
                setShowWasteModal(true);
              }}
              className="flex-1 md:flex-none bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 text-red-400 font-black text-[11px] uppercase tracking-widest px-4 py-3 rounded-2xl transition cursor-pointer flex justify-center items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" />
              Registrar Baja
            </button>
          </div>

        </div>

        {/* ADVANCED MULTI-VARIABLE FILTERS AND DISPLAY SETTINGS (Only for main inventory view) */}
        {activeTab === 'inventario' && (
          <div className={`border rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-center justify-between transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/40 border-slate-850' : 'bg-slate-100/60 border-slate-200'
          }`} id="inventory_sorting_panel">
            
            {/* Search inputs */}
            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Filtrar por insumo o tipo..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className={`w-full text-xs font-semibold rounded-xl pl-10 pr-3 py-2.5 outline-none transition uppercase ${
                  isDarkMode 
                    ? 'bg-slate-950 border border-slate-850 text-slate-300 focus:border-slate-700' 
                    : 'bg-white border border-slate-200 text-slate-700 focus:border-slate-300'
                }`}
              />
            </div>

            {/* Selection filters */}
            <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
              
              {/* Type Filter selector */}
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
                <option value="todos">Tipo (Todos)</option>
                <option value="insumo">Mezclas y Bases</option>
                <option value="topping">Toppings</option>
                <option value="vaso">Vasos</option>
                <option value="tapa">Tapas de Vaso</option>
                <option value="pitillo">Pitillos / Pajillas</option>
              </select>

              {/* Status Alert selector */}
              <select
                value={statusFilter}
                onChange={(e) => {
                  if (audioEnabled) playAlertChime('click');
                  setStatusFilter(e.target.value);
                }}
                className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                  isDarkMode 
                    ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                    : 'bg-white border border-slate-200 text-slate-700'
                }`}
              >
                <option value="todos">Stock (Todos)</option>
                <option value="critico">🔴 Crítico (Reabastecer Ya)</option>
                <option value="bajo">🟡 Bajo (Prevención)</option>
                <option value="normal">🟢 Óptimo / Normal</option>
              </select>

              {/* Sort selector */}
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
                <option value="stock_asc">Menor Existencia Primero</option>
                <option value="stock_desc">Mayor Existencia Primero</option>
              </select>

              {/* View Mode Grid/List buttons */}
              <div className="flex border dark:border-slate-800 rounded-xl p-0.5 shrink-0 bg-slate-900/5 dark:bg-slate-950/20">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-lg transition cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Vista Cuadrícula Premium"
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-lg transition cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-sky-500 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                  title="Vista Tabla de Cálculo"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>

            </div>
          </div>
        )}

        {/* TAB ACTIVE CONTAINER */}
        <div id="active_tab_layout_view">
          <AnimatePresence mode="wait">
            
            {/* TAB 1: INVENTARIO CENTRAL */}
            {activeTab === 'inventario' && (
              <motion.div
                key="inventario-central"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-6"
              >
                {filteredAndSortedItems.length === 0 ? (
                  <div className={`border rounded-3xl p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3 ${
                    isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}>
                    <Layers className="w-12 h-12 text-slate-400" />
                    <span className="text-xs">No se encontraron insumos con los filtros seleccionados.</span>
                  </div>
                ) : viewMode === 'grid' ? (
                  
                  // GRID VIEW DESIGN
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6" id="inventory_cards_grid">
                    {filteredAndSortedItems.map((item) => {
                      const isCritico = item.cantidad_actual <= item.cantidad_minima / 2;
                      const isBajo = item.cantidad_actual <= item.cantidad_minima && item.cantidad_actual > item.cantidad_minima / 2;
                      
                      // Progress Bar Calculation
                      // Safe calculation: if 0 minima, assume 1 to avoid NaN.
                      const threshold = item.cantidad_minima || 10;
                      // Optimal reference point is double the minimum
                      const optimalMax = threshold * 2;
                      const fillPercent = Math.min(100, Math.round((item.cantidad_actual / optimalMax) * 100));

                      // Calculated portion conversion for slush mixes
                      const canServeGlasses = item.tipo === 'insumo' && item.unidad === 'ml'
                        ? Math.floor(item.cantidad_actual / 350)
                        : null;

                      return (
                        <motion.div
                          key={item.id}
                          whileHover={{ y: -3, scale: 1.01 }}
                          className={`border rounded-3xl p-5 shadow-lg flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                            isDarkMode 
                              ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700 text-white' 
                              : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
                          }`}
                        >
                          {/* Top Status and Type Strip */}
                          <div className="flex justify-between items-start gap-2">
                            <div className="space-y-1">
                              <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${
                                item.tipo === 'insumo' ? 'bg-sky-500/10 text-sky-500' :
                                item.tipo === 'topping' ? 'bg-violet-500/10 text-violet-500' :
                                item.tipo === 'vaso' ? 'bg-amber-500/10 text-amber-500' :
                                'bg-slate-500/10 text-slate-500'
                              }`}>
                                {item.tipo === 'insumo' && '🧪 Mezcla'}
                                {item.tipo === 'topping' && '🍬 Topping'}
                                {item.tipo === 'vaso' && '🥤 Vaso'}
                                {item.tipo === 'tapa' && '🛸 Tapa'}
                                {item.tipo === 'pitillo' && '🎋 Pitillo'}
                              </span>
                              <h4 className="text-base font-black tracking-tight mt-1.5">{item.nombre}</h4>
                            </div>

                            {/* Risk Alert Badge */}
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                              isCritico 
                                ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' 
                                : isBajo 
                                ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' 
                                : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                            }`}>
                              {isCritico ? 'CRÍTICO' : isBajo ? 'BAJO' : 'ÓPTIMO'}
                            </span>
                          </div>

                          {/* Central Metrics Meter */}
                          <div className="my-5 space-y-3.5">
                            <div className="flex justify-between items-baseline">
                              <span className="text-[10px] text-slate-400 font-bold uppercase">Existencia Real</span>
                              <span className="text-lg font-black font-mono tracking-tight text-right">
                                {item.cantidad_actual.toLocaleString()}{' '}
                                <span className="text-xs font-medium text-slate-400">{item.unidad}</span>
                              </span>
                            </div>

                            {/* Custom Colored Progress Gauge bar */}
                            <div className="w-full bg-slate-900/10 dark:bg-slate-950/60 h-2 rounded-full overflow-hidden border border-transparent dark:border-slate-850">
                              <div
                                style={{ width: `${fillPercent}%` }}
                                className={`h-full rounded-full transition-all duration-700 ease-out ${
                                  isCritico ? 'bg-rose-500 shadow-sm shadow-rose-500/20' : 
                                  isBajo ? 'bg-amber-500 shadow-sm shadow-amber-500/20' : 
                                  'bg-emerald-500 shadow-sm shadow-emerald-500/20'
                                }`}
                              />
                            </div>

                            {/* Threshold markers info */}
                            <div className="flex justify-between text-[10px] text-slate-400 font-semibold font-mono">
                              <span>Mínimo: {item.cantidad_minima}</span>
                              <span>Meta: {optimalMax}</span>
                            </div>

                            {/* Portions calculation for slush mixtures */}
                            {canServeGlasses !== null && (
                              <div className={`p-2.5 rounded-xl text-[10px] font-bold flex items-center gap-2 border ${
                                isCritico 
                                  ? 'bg-rose-500/5 border-rose-500/10 text-rose-400/90' 
                                  : 'bg-emerald-500/5 border-emerald-500/10 text-emerald-400/90'
                              }`}>
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>Rendimiento Estimado: ~{canServeGlasses} vasos (de 350ml estándar)</span>
                              </div>
                            )}
                          </div>

                          {/* Footer and Management controls */}
                          <div className={`pt-4 border-t flex justify-between items-center ${
                            isDarkMode ? 'border-slate-850' : 'border-slate-100'
                          }`}>
                            <span className="text-[8px] text-slate-400 font-bold uppercase font-mono tracking-tight">
                              ACTUALIZACIÓN: {new Date(item.ultima_actualizacion).toLocaleDateString()}
                            </span>

                            <div className="flex gap-1.5">
                              <button
                                onClick={() => handleOpenEditInsumo(item)}
                                className={`p-2 rounded-xl border transition cursor-pointer ${
                                  isDarkMode 
                                    ? 'bg-slate-950 hover:bg-slate-800 border-slate-850 text-slate-400 hover:text-white' 
                                    : 'bg-white hover:bg-slate-50 border-slate-250 text-slate-600 hover:text-slate-900 shadow-sm'
                                }`}
                                title="Editar parámetros"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => handleDeleteInsumo(item)}
                                className={`p-2 rounded-xl border transition cursor-pointer ${
                                  isDarkMode 
                                    ? 'bg-slate-950 hover:bg-red-950/20 border-slate-850 text-slate-400 hover:text-red-400' 
                                    : 'bg-white hover:bg-red-50 border-slate-250 text-slate-600 hover:text-red-600 shadow-sm'
                                }`}
                                title="Eliminar insumo"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                ) : (
                  
                  // COMPREHENSIVE TABLE VIEW (SPREADSHEET DESIGN)
                  <div className={`border rounded-3xl p-6 shadow-xl transition ${
                    isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className={`border-b text-slate-500 uppercase font-black tracking-wider text-[10px] ${
                            isDarkMode ? 'border-slate-800' : 'border-slate-100'
                          }`}>
                            <th className="pb-4">Nombre del Insumo / Recurso</th>
                            <th className="pb-4">Clasificación</th>
                            <th className="pb-4">Existencia Real</th>
                            <th className="pb-4">Umbral Mínimo</th>
                            <th className="pb-4 text-center">Estado Alerta</th>
                            <th className="pb-4 text-right">Controles</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y ${isDarkMode ? 'divide-slate-850' : 'divide-slate-100'}`}>
                          {filteredAndSortedItems.map((item) => {
                            const isCritico = item.cantidad_actual <= item.cantidad_minima / 2;
                            const isBajo = item.cantidad_actual <= item.cantidad_minima && item.cantidad_actual > item.cantidad_minima / 2;
                            return (
                              <tr 
                                key={item.id} 
                                className={`transition-colors duration-200 ${
                                  isDarkMode ? 'hover:bg-slate-950/30' : 'hover:bg-slate-50/50'
                                }`}
                              >
                                <td className="py-4 font-black flex items-center gap-3">
                                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 font-bold shadow-sm">
                                    <Archive className="w-4.5 h-4.5" />
                                  </div>
                                  <div>
                                    <span className={`text-sm font-black ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>{item.nombre}</span>
                                    <div className="text-[9px] text-slate-500 font-mono mt-0.5">{item.id}</div>
                                  </div>
                                </td>
                                <td className="py-4">
                                  <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                                    item.tipo === 'insumo' ? 'bg-sky-500/10 text-sky-500 border-sky-500/20' :
                                    item.tipo === 'topping' ? 'bg-violet-500/10 text-violet-500 border-violet-500/20' :
                                    'bg-slate-500/10 text-slate-500 border-slate-500/20'
                                  }`}>
                                    {item.tipo}
                                  </span>
                                </td>
                                <td className="py-4 font-bold text-sm">
                                  {item.cantidad_actual.toLocaleString()}{' '}
                                  <span className="text-[10px] text-slate-400 font-semibold">{item.unidad}</span>
                                </td>
                                <td className="py-4 font-bold text-slate-400">
                                  {item.cantidad_minima.toLocaleString()} {item.unidad}
                                </td>
                                <td className="py-4 text-center">
                                  <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border transition ${
                                    isCritico
                                      ? 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                                      : isBajo
                                      ? 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                                      : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                  }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full ${isCritico ? 'bg-rose-400 animate-pulse' : isBajo ? 'bg-amber-400' : 'bg-emerald-400'}`}></span>
                                    {isCritico ? 'Crítico' : isBajo ? 'Bajo' : 'Óptimo'}
                                  </span>
                                </td>
                                <td className="py-4 text-right">
                                  <div className="flex gap-1.5 justify-end">
                                    <button
                                      onClick={() => handleOpenEditInsumo(item)}
                                      className={`p-2 rounded-xl border transition cursor-pointer ${
                                        isDarkMode 
                                          ? 'bg-slate-950 hover:bg-slate-800 border-slate-850 text-slate-400 hover:text-white' 
                                          : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 shadow-sm'
                                      }`}
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleDeleteInsumo(item)}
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
                  </div>

                )}
              </motion.div>
            )}

            {/* TAB 2: COMPRAS (ABASTECIMIENTOS RECIENTES) */}
            {activeTab === 'compras' && (
              <motion.div
                key="compras-bitacora"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className={`border rounded-3xl p-6 shadow-xl transition ${
                  isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <h3 className="text-sm font-black uppercase tracking-wider mb-4 flex items-center gap-2">
                  <ShoppingBag className="w-4.5 h-4.5 text-emerald-500" />
                  Bitácora de Abastecimiento de Bodega
                </h3>
                {recentCompras.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
                    <ShoppingBag className="w-10 h-10 text-slate-400" />
                    <span className="text-xs">No hay compras registradas recientemente en la base de datos local.</span>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className={`border-b text-slate-500 uppercase font-black tracking-wider text-[10px] ${
                          isDarkMode ? 'border-slate-800' : 'border-slate-100'
                        }`}>
                          <th className="pb-3">Código/Factura</th>
                          <th className="pb-3">Insumo Comprado</th>
                          <th className="pb-3">Proveedor</th>
                          <th className="pb-3">Costo Unitario</th>
                          <th className="pb-3">Fecha del Log</th>
                          <th className="pb-3 text-right">Total Invertido</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDarkMode ? 'divide-slate-850' : 'divide-slate-100'}`}>
                        {recentCompras.map((compra) => {
                          const mainItem = compra.items?.[0] || { nombre: 'Insumo', cantidad: 0, precio_unitario: 0 };
                          return (
                            <tr key={compra.id} className={`${isDarkMode ? 'hover:bg-slate-950/20' : 'hover:bg-slate-50/50'}`}>
                              <td className="py-3.5 font-bold font-mono text-sky-500">{compra.factura}</td>
                              <td className="py-3.5">
                                <span className="font-bold text-slate-200 dark:text-white">{mainItem.nombre}</span>
                                <div className="text-[10px] text-slate-400 mt-0.5">Cantidad: {mainItem.cantidad.toLocaleString()} uds.</div>
                              </td>
                              <td className="py-3.5 text-slate-400 font-medium">{compra.proveedor_nombre}</td>
                              <td className="py-3.5 font-mono">${mainItem.precio_unitario.toLocaleString()} /ud</td>
                              <td className="py-3.5 text-slate-400 font-medium">{new Date(compra.fecha).toLocaleString()}</td>
                              <td className="py-3.5 text-right font-black font-mono text-emerald-500 text-sm">
                                ${compra.total.toLocaleString()}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.div>
            )}

            {/* TAB 3: BAJAS Y MERMAS LOCALES */}
            {activeTab === 'bajas' && (
              <motion.div
                key="bajas-bitacora"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className={`border rounded-3xl p-6 shadow-xl transition ${
                  isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <h3 className="text-sm font-black uppercase tracking-wider mb-4 flex items-center gap-2">
                  <TrendingDown className="w-4.5 h-4.5 text-red-500" />
                  Registro Técnico de Pérdidas y Mermas
                </h3>
                {recentBajas.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
                    <Trash2 className="w-10 h-10 text-slate-400" />
                    <span className="text-xs">No se han registrado mermas o bajas de stock en esta bodega.</span>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className={`border-b text-slate-500 uppercase font-black tracking-wider text-[10px] ${
                          isDarkMode ? 'border-slate-800' : 'border-slate-100'
                        }`}>
                          <th className="pb-3">Insumo Perdido</th>
                          <th className="pb-3">Cantidad</th>
                          <th className="pb-3">Motivo / Causa</th>
                          <th className="pb-3">Observación</th>
                          <th className="pb-3">Responsable</th>
                          <th className="pb-3 text-right">Fecha</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDarkMode ? 'divide-slate-850' : 'divide-slate-100'}`}>
                        {recentBajas.map((baja) => (
                          <tr key={baja.id} className={`${isDarkMode ? 'hover:bg-slate-950/20' : 'hover:bg-slate-50/50'}`}>
                            <td className="py-3.5 font-bold text-rose-400">{baja.nombre}</td>
                            <td className="py-3.5 font-black font-mono">-{baja.cantidad.toLocaleString()} {baja.unidad}</td>
                            <td className="py-3.5">
                              <span className="px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider bg-rose-500/10 text-rose-500 border border-rose-500/20">
                                {baja.motivo}
                              </span>
                            </td>
                            <td className="py-3.5 text-slate-400 max-w-xs truncate" title={baja.observacion}>
                              {baja.observacion || '-'}
                            </td>
                            <td className="py-3.5 text-slate-400 font-medium">{baja.usuario_nombre}</td>
                            <td className="py-3.5 text-right font-medium text-slate-400">
                              {new Date(baja.fecha).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.div>
            )}

          </AnimatePresence>
        </div>

      </div>

      {/* CORE MODAL 1: REGISTER STOCK PURCHASE */}
      <InventoryPurchaseModal
        isOpen={showBuyModal}
        onClose={() => setShowBuyModal(false)}
        onSubmit={handleRegisterPurchase}
        items={items}
        proveedores={proveedores}
      />

      {/* CORE MODAL 2: REGISTER WASTE / LOSS */}
      <InventoryWasteModal
        isOpen={showWasteModal}
        onClose={() => setShowWasteModal(false)}
        onSubmit={handleRegisterWaste}
        items={items}
      />

      {/* CORE MODAL 3: ADD/EDIT COMPREHENSIVE INSUMO PARAMETERS */}
      <AnimatePresence>
        {showInsumoModal && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className={`border rounded-3xl w-full max-w-md p-6 shadow-2xl ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-250 text-slate-900'
              }`}
            >
              <div className="flex justify-between items-center mb-5">
                <h3 className="text-base font-black uppercase tracking-tight flex items-center gap-2">
                  <Settings className="w-5 h-5 text-sky-500" />
                  <span>{editingId ? 'Editar Parámetros de Insumo' : 'Registrar Nuevo Insumo'}</span>
                </h3>
                <button 
                  onClick={() => {
                    if (audioEnabled) playAlertChime('click');
                    setShowInsumoModal(false);
                  }}
                  className="text-slate-400 hover:text-slate-200 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSaveInsumo} className="space-y-4">
                
                {/* Name */}
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider mb-1 text-slate-400">
                    Nombre Descriptivo
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Mezcla Fresa Premium, Vaso Litro..."
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    className={`w-full text-xs font-semibold rounded-xl p-3 outline-none transition uppercase ${
                      isDarkMode 
                        ? 'bg-slate-950 border border-slate-800 text-white focus:border-slate-700' 
                        : 'bg-slate-50 border border-slate-250 text-slate-900 focus:border-slate-400'
                    }`}
                  />
                </div>

                {/* Grid Type & Unit */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider mb-1 text-slate-400">
                      Tipo de Recurso
                    </label>
                    <select
                      value={formTipo}
                      onChange={(e) => setFormTipo(e.target.value as any)}
                      className={`w-full text-xs font-bold rounded-xl p-3 outline-none transition cursor-pointer ${
                        isDarkMode 
                          ? 'bg-slate-950 border border-slate-800 text-white' 
                          : 'bg-slate-50 border border-slate-250 text-slate-900'
                      }`}
                    >
                      <option value="insumo">🧪 Mezcla / Base</option>
                      <option value="topping">🍬 Topping</option>
                      <option value="vaso">🥤 Vaso</option>
                      <option value="tapa">🛸 Tapa</option>
                      <option value="pitillo">🎋 Pitillo</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider mb-1 text-slate-400">
                      Unidad de Existencia
                    </label>
                    <select
                      value={formUnidad}
                      onChange={(e) => setFormUnidad(e.target.value as any)}
                      className={`w-full text-xs font-bold rounded-xl p-3 outline-none transition cursor-pointer ${
                        isDarkMode 
                          ? 'bg-slate-950 border border-slate-800 text-white' 
                          : 'bg-slate-50 border border-slate-250 text-slate-900'
                      }`}
                    >
                      <option value="ml">Mililitros (ml)</option>
                      <option value="unidades">Unidades (uds)</option>
                    </select>
                  </div>
                </div>

                {/* Stock values & Minimum alerts threshold */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider mb-1 text-slate-400">
                      Existencia Actual ({formUnidad})
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      placeholder="Ej. 500"
                      value={formCantidadActual}
                      onChange={(e) => setFormCantidadActual(e.target.value === '' ? '' : Number(e.target.value))}
                      className={`w-full text-xs font-bold rounded-xl p-3 outline-none transition ${
                        isDarkMode 
                          ? 'bg-slate-950 border border-slate-800 text-white focus:border-slate-700' 
                          : 'bg-slate-50 border border-slate-250 text-slate-900 focus:border-slate-400'
                      }`}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black uppercase tracking-wider mb-1 text-slate-400">
                      Alerta Umbral Mínimo
                    </label>
                    <input
                      type="number"
                      required
                      min="0"
                      placeholder="Ej. 100"
                      value={formCantidadMinima}
                      onChange={(e) => setFormCantidadMinima(e.target.value === '' ? '' : Number(e.target.value))}
                      className={`w-full text-xs font-bold rounded-xl p-3 outline-none transition ${
                        isDarkMode 
                          ? 'bg-slate-950 border border-slate-800 text-white focus:border-slate-700' 
                          : 'bg-slate-50 border border-slate-250 text-slate-900 focus:border-slate-400'
                      }`}
                    />
                  </div>
                </div>

                {/* Footer buttons */}
                <div className="flex gap-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (audioEnabled) playAlertChime('click');
                      setShowInsumoModal(false);
                    }}
                    className={`flex-1 font-black text-xs uppercase tracking-wider py-3.5 rounded-xl border transition cursor-pointer ${
                      isDarkMode 
                        ? 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300' 
                        : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                    }`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-sky-500 hover:bg-sky-600 text-white font-black text-xs uppercase tracking-wider py-3.5 rounded-xl transition cursor-pointer shadow-md shadow-sky-500/10"
                  >
                    Guardar Parámetros
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DIÁLOGO DE CONFIRMACIÓN DE ELIMINACIÓN DE INVENTARIO */}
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
                  ¿Estás seguro de que deseas eliminar permanentemente <span className="font-bold text-slate-200">"{deleteConfirm.nombre}"</span>? Esto afectará las recetas registradas en el POS y se registrará en la auditoría.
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
                    onClick={executeDeleteInsumo}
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
