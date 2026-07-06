/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../db';
import { addToSyncQueue, runSynchronization } from '../services/syncService';
import { Proveedor, Compra } from '../types';
import { 
  ArrowLeft, Plus, Search, Edit2, Trash2, Phone, BookOpen, Save, X, 
  ShieldAlert, Sparkles, PhoneCall, Calendar, Receipt, DollarSign,
  Grid, List, CheckCircle2, AlertTriangle, HelpCircle, Volume2, VolumeX,
  Sun, Moon, Users, ShoppingCart, TrendingUp, Info, ChevronRight
} from 'lucide-react';
import { playAlertChime } from './dashboard/utils/sound';

interface SuppliersAdminProps {
  onGoBack: () => void;
}

type TabViewType = 'directorio' | 'analisis';

interface ToastAlert {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

export default function SuppliersAdmin({ onGoBack }: SuppliersAdminProps) {
  // Navigation & view states
  const [activeTab, setActiveTab] = useState<TabViewType>('directorio');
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
  const [suppliers, setSuppliers] = useState<Proveedor[]>([]);
  const [compras, setCompras] = useState<Compra[]>([]);

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<'alphabetical' | 'purchases_desc' | 'recent_added'>('alphabetical');

  // Modals visibility toggles
  const [showModal, setShowModal] = useState(false);

  // Dynamic Toasts List
  const [toasts, setToasts] = useState<ToastAlert[]>([]);
  const [deleteConfirm, setDeleteConfirm] = useState<Proveedor | null>(null);

  // Add/Edit Proveedor Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formNombre, setFormNombre] = useState('');
  const [formTelefono, setFormTelefono] = useState('');
  const [formObservaciones, setFormObservaciones] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    const list = await db.proveedores.toArray();
    const comps = await db.compras.toArray();

    setSuppliers(list);
    setCompras(comps);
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

  const handleOpenAdd = () => {
    if (audioEnabled) playAlertChime('click');
    setEditingId(null);
    setFormNombre('');
    setFormTelefono('');
    setFormObservaciones('');
    setValidationError(null);
    setShowModal(true);
  };

  const handleOpenEdit = (prov: Proveedor) => {
    if (audioEnabled) playAlertChime('click');
    setEditingId(prov.id);
    setFormNombre(prov.nombre);
    setFormTelefono(prov.telefono);
    setFormObservaciones(prov.observaciones || '');
    setValidationError(null);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formNombre.trim() || !formTelefono.trim()) {
      setValidationError('Por favor ingresa todos los campos requeridos (Nombre y Teléfono).');
      if (audioEnabled) playAlertChime('warning');
      return;
    }

    setValidationError(null);
    const adminUser = await db.users.where('rol').equals('Admin').first();
    const userNombre = adminUser?.nombre || 'Administrador';

    try {
      if (editingId) {
        // Edit Mode
        const existing = await db.proveedores.get(editingId);
        if (existing) {
          const updated: Proveedor = {
            ...existing,
            nombre: formNombre.trim(),
            telefono: formTelefono.trim(),
            observaciones: formObservaciones.trim()
          };

          await db.proveedores.put(updated);
          addToSyncQueue('proveedor', updated);

          // Audit log
          await db.auditoria.add({
            id: `aud-${Date.now()}`,
            usuario_id: adminUser?.id || 'admin',
            usuario_nombre: userNombre,
            tabla: 'proveedores',
            accion: 'UPDATE',
            datos_anteriores: JSON.stringify(existing),
            datos_nuevos: JSON.stringify(updated),
            fecha: new Date().toISOString()
          });

          addToast('success', `Proveedor "${formNombre}" actualizado correctamente.`);
        }
      } else {
        // Create Mode
        const newId = `prov-${Date.now()}`;
        const newProv: Proveedor = {
          id: newId,
          nombre: formNombre.trim(),
          telefono: formTelefono.trim(),
          observaciones: formObservaciones.trim(),
          created_at: new Date().toISOString()
        };

        await db.proveedores.put(newProv);
        addToSyncQueue('proveedor', newProv);

        // Audit log
        await db.auditoria.add({
          id: `aud-${Date.now()}`,
          usuario_id: adminUser?.id || 'admin',
          usuario_nombre: userNombre,
          tabla: 'proveedores',
          accion: 'INSERT',
          datos_nuevos: JSON.stringify(newProv),
          fecha: new Date().toISOString()
        });

        addToast('success', `Proveedor "${formNombre}" registrado exitosamente.`);
      }

      setShowModal(false);
      loadAllData();
      runSynchronization().catch(err => console.error("Auto-sync providers after save:", err));
    } catch (error) {
      console.error(error);
      addToast('error', 'Ocurrió un error al intentar guardar el proveedor.');
    }
  };

  const handleDelete = (prov: Proveedor) => {
    const associatedPurchases = compras.filter(c => c.proveedor_id === prov.id);
    if (associatedPurchases.length > 0) {
      addToast('warning', `No se puede eliminar a "${prov.nombre}" porque tiene ${associatedPurchases.length} abastecimientos registrados.`);
      return;
    }

    if (audioEnabled) playAlertChime('click');
    setDeleteConfirm(prov);
  };

  const executeDelete = async () => {
    if (!deleteConfirm) return;
    const prov = deleteConfirm;
    setDeleteConfirm(null);

    if (audioEnabled) playAlertChime('warning');
    const adminUser = await db.users.where('rol').equals('Admin').first();
    const userNombre = adminUser?.nombre || 'Administrador';

    await db.proveedores.delete(prov.id);
    addToSyncQueue('proveedor_eliminar', { id: prov.id });

    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: adminUser?.id || 'admin',
      usuario_nombre: userNombre,
      tabla: 'proveedores',
      accion: 'DELETE',
      datos_anteriores: JSON.stringify(prov),
      fecha: new Date().toISOString()
    });

    addToast('success', `Proveedor "${prov.nombre}" eliminado del directorio.`);
    loadAllData();
    runSynchronization().catch(err => console.error("Auto-sync providers after delete:", err));
  };

  // Cross-reference data between providers and actual invoice purchases
  const supplierBusinessStats = useMemo(() => {
    return suppliers.map(prov => {
      const provPurchases = compras.filter(c => c.proveedor_id === prov.id);
      const totalInvoiced = provPurchases.reduce((sum, c) => sum + c.total, 0);
      const invoiceCount = provPurchases.length;
      
      let lastDeliveryDate = 'Sin registros';
      if (provPurchases.length > 0) {
        const sorted = [...provPurchases].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());
        lastDeliveryDate = new Date(sorted[0].fecha).toLocaleDateString();
      }

      return {
        ...prov,
        totalInvoiced,
        invoiceCount,
        lastDeliveryDate
      };
    });
  }, [suppliers, compras]);

  // Filtering and sorting calculations
  const filteredAndSortedSuppliers = useMemo(() => {
    let result = supplierBusinessStats.filter((prov) => {
      const query = searchTerm.toLowerCase();
      const matchName = prov.nombre.toLowerCase().includes(query);
      const matchPhone = prov.telefono.includes(query);
      const matchObs = prov.observaciones ? prov.observaciones.toLowerCase().includes(query) : false;

      return matchName || matchPhone || matchObs;
    });

    if (sortBy === 'alphabetical') {
      result.sort((a, b) => a.nombre.localeCompare(b.nombre));
    } else if (sortBy === 'purchases_desc') {
      result.sort((a, b) => b.totalInvoiced - a.totalInvoiced);
    } else if (sortBy === 'recent_added') {
      result.sort((a, b) => {
        const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return dateB - dateA;
      });
    }

    return result;
  }, [supplierBusinessStats, searchTerm, sortBy]);

  // Analytical indicators for display boxes
  const analyticSummary = useMemo(() => {
    const totalCount = suppliers.length;
    const totalOutlay = compras.reduce((sum, c) => sum + c.total, 0);
    const activeProvidersCount = supplierBusinessStats.filter(s => s.invoiceCount > 0).length;
    
    // Find the leading supplier by invoice value
    let topSupplierName = 'Ninguno';
    let maxSpent = 0;
    supplierBusinessStats.forEach(s => {
      if (s.totalInvoiced > maxSpent) {
        maxSpent = s.totalInvoiced;
        topSupplierName = s.nombre;
      }
    });

    return {
      totalCount,
      totalOutlay,
      activeProvidersCount,
      topSupplierName,
      maxSpent
    };
  }, [suppliers, compras, supplierBusinessStats]);

  // Dynamic background colors for supplier avatar initials
  const getAvatarStyles = (name: string) => {
    const colors = [
      'bg-sky-500/10 text-sky-500 border-sky-500/20',
      'bg-emerald-500/10 text-emerald-500 border-emerald-500/20',
      'bg-indigo-500/10 text-indigo-500 border-indigo-500/20',
      'bg-purple-500/10 text-purple-500 border-purple-500/20',
      'bg-amber-500/10 text-amber-500 border-amber-500/20',
      'bg-rose-500/10 text-rose-500 border-rose-500/20'
    ];
    const index = name.charCodeAt(0) % colors.length;
    return colors[index];
  };

  return (
    <div className={`min-h-screen transition-colors duration-500 relative pb-16 select-none ${
      isDarkMode ? 'bg-[#030712] text-slate-100' : 'bg-slate-50 text-slate-800'
    }`} id="suppliers_admin_wrapper">
      
      {/* Floating Interactive Toast Alert Panel */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 w-full max-w-sm" id="suppliers_toast_container">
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

      <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6" id="suppliers_admin_container">
        
        {/* UPPER CONTROL PANEL BAR */}
        <div className={`border rounded-3xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-colors duration-300 shadow-xl ${
          isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`} id="suppliers_header_panel">
          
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
                <Users className="w-5 h-5 text-sky-500" />
                <h1 className={`text-lg font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  Directorio de Proveedores
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                Gestión comercial de distribuidores, bitácora de volumen de facturas, datos de contacto y observaciones de entrega.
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
              title={audioEnabled ? "Silenciar alarmas" : "Activar sonidos de retroalimentación"}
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
              onClick={handleOpenAdd}
              className="flex-1 sm:flex-initial bg-sky-500 hover:bg-sky-600 text-white font-black text-xs uppercase tracking-wider py-3.5 px-5 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-sky-500/10 hover:shadow-sky-500/20 border border-sky-400/20"
            >
              <Plus className="w-4.5 h-4.5" />
              <span>Registrar Proveedor</span>
            </button>
          </div>
        </div>

        {/* LOGISTICS DATA ANALYTICS STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" id="suppliers_intelligence_dashboard">
          
          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500 shrink-0">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Proveedores en Directorio</div>
              <div className="text-lg font-black font-mono mt-0.5">{analyticSummary.totalCount}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Asociados Activos</div>
              <div className="text-lg font-black font-mono mt-0.5">{analyticSummary.activeProvidersCount}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 shrink-0">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Principal Proveedor</div>
              <div className="text-xs font-black truncate max-w-[150px] mt-1.5" title={analyticSummary.topSupplierName}>
                {analyticSummary.topSupplierName}
              </div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Flujo Total Abastecido</div>
              <div className="text-lg font-black font-mono mt-0.5">${analyticSummary.totalOutlay.toLocaleString()}</div>
            </div>
          </div>

        </div>

        {/* INTERFACE DISPLAY MODES & MULTI-VARIABLE FILTERS */}
        <div className={`border rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-center justify-between transition shadow-sm ${
          isDarkMode ? 'bg-slate-900/40 border-slate-850' : 'bg-slate-100/60 border-slate-200'
        }`} id="suppliers_sorting_panel">
          
          {/* Quick Search */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar por nombre, observaciones..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className={`w-full text-xs font-semibold rounded-xl pl-10 pr-3 py-2.5 outline-none transition uppercase ${
                isDarkMode 
                  ? 'bg-slate-950 border border-slate-850 text-slate-300 focus:border-slate-700' 
                  : 'bg-white border border-slate-200 text-slate-700 focus:border-slate-300'
              }`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto justify-end">
            
            {/* Sorting mechanism */}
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
              <option value="purchases_desc">Mayor Volumen Facturado ($)</option>
              <option value="recent_added">Agregados Recientemente</option>
            </select>

            {/* Grid vs Table displays selectors */}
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
        </div>

        {/* DIRECTORY DISPLAY PANEL */}
        <div id="suppliers_directory_layout">
          <AnimatePresence mode="wait">
            {filteredAndSortedSuppliers.length === 0 ? (
              <motion.div
                key="empty-suppliers"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className={`border rounded-3xl p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3 ${
                  isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                <Users className="w-12 h-12 text-slate-400" />
                <span className="text-xs">No se encontraron proveedores registrados con los criterios de búsqueda.</span>
              </motion.div>
            ) : viewMode === 'grid' ? (
              
              // GRID DISPLAY VIEW
              <motion.div
                key="grid-suppliers"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                id="suppliers_cards_grid"
              >
                {filteredAndSortedSuppliers.map((prov) => {
                  const initialLetter = prov.nombre.charAt(0).toUpperCase();
                  const avatarStyles = getAvatarStyles(prov.nombre);

                  return (
                    <motion.div
                      key={prov.id}
                      whileHover={{ y: -3, scale: 1.015 }}
                      className={`border rounded-3xl p-5 shadow-lg flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                        isDarkMode 
                          ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700 text-white' 
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
                      }`}
                    >
                      {/* Top Supplier identification metadata */}
                      <div className="flex justify-between items-start gap-3">
                        <div className="flex items-center gap-3">
                          <div className={`w-11 h-11 rounded-2xl border flex items-center justify-center font-black text-sm shadow-inner ${avatarStyles}`}>
                            {initialLetter}
                          </div>
                          <div>
                            <h4 className="text-sm font-black tracking-tight">{prov.nombre}</h4>
                            <span className="text-[9px] text-slate-400 font-mono tracking-wider">{prov.id}</span>
                          </div>
                        </div>

                        <span className="text-[9px] font-black uppercase tracking-wider px-2 py-1 rounded-lg bg-sky-500/10 text-sky-500 border border-sky-500/20">
                          {prov.invoiceCount > 0 ? 'Activo' : 'Inactivo'}
                        </span>
                      </div>

                      {/* Financial/Business activity strip metrics */}
                      <div className="my-5 grid grid-cols-2 gap-3.5 bg-slate-950/20 dark:bg-slate-950/40 p-3 rounded-2xl border dark:border-slate-850">
                        <div>
                          <div className="text-[8px] text-slate-400 font-bold uppercase tracking-wider">Facturado Central</div>
                          <div className="text-xs font-black text-emerald-500 font-mono mt-0.5">
                            ${prov.totalInvoiced.toLocaleString()}
                          </div>
                        </div>
                        <div>
                          <div className="text-[8px] text-slate-400 font-bold uppercase tracking-wider">Abastecimientos</div>
                          <div className="text-xs font-black font-mono mt-0.5">
                            {prov.invoiceCount} invoices
                          </div>
                        </div>
                      </div>

                      {/* Detail fields & contact logs */}
                      <div className="space-y-3.5 mb-5 text-xs">
                        <div className="flex items-center gap-2.5">
                          <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="font-semibold tracking-wide">{prov.telefono}</span>
                          <a
                            href={`tel:${prov.telefono}`}
                            className="p-1 rounded-lg bg-sky-500/15 text-sky-400 border border-sky-500/20 hover:bg-sky-500 hover:text-white transition cursor-pointer"
                            title="Llamar proveedor"
                          >
                            <PhoneCall className="w-3 h-3" />
                          </a>
                        </div>

                        {prov.observaciones && (
                          <div className="flex gap-2.5 bg-slate-900/10 dark:bg-slate-950/50 border dark:border-slate-850 p-2.5 rounded-xl text-slate-400 leading-relaxed">
                            <BookOpen className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            <span className="text-[11px] font-medium">{prov.observaciones}</span>
                          </div>
                        )}

                        <div className="flex justify-between items-center text-[10px] text-slate-400 font-medium">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-500" />
                            Última entrega:
                          </span>
                          <span className="font-mono font-bold text-slate-300">{prov.lastDeliveryDate}</span>
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className={`pt-4 border-t flex justify-between items-center ${
                        isDarkMode ? 'border-slate-850' : 'border-slate-100'
                      }`}>
                        <span className="text-[8px] text-slate-500 font-bold uppercase font-mono">
                          REG: {prov.created_at ? new Date(prov.created_at).toLocaleDateString() : 'N/A'}
                        </span>

                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => handleOpenEdit(prov)}
                            className={`px-3 py-1.5 border rounded-xl text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                              isDarkMode 
                                ? 'bg-slate-950 hover:bg-slate-800 border-slate-850 text-slate-300 hover:text-white' 
                                : 'bg-white hover:bg-slate-50 border-slate-250 text-slate-600 hover:text-slate-900 shadow-sm'
                            }`}
                          >
                            <Edit2 className="w-3.5 h-3.5 inline mr-1" />
                            Editar
                          </button>
                          <button
                            onClick={() => handleDelete(prov)}
                            className={`px-3 py-1.5 border rounded-xl text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                              isDarkMode 
                                ? 'bg-slate-950 hover:bg-red-950/20 border-slate-850 text-slate-400 hover:text-red-400' 
                                : 'bg-white hover:bg-red-50 border-slate-250 text-slate-600 hover:text-red-600 shadow-sm'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5 inline mr-1" />
                            Eliminar
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            ) : (
              
              // TABLE / LIST DISPLAY SPREADSHEET VIEW
              <motion.div
                key="table-suppliers"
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
                        <th className="pb-4">Proveedor</th>
                        <th className="pb-4">Teléfono de Contacto</th>
                        <th className="pb-4">Facturas Registradas</th>
                        <th className="pb-4">Monto Compras ($)</th>
                        <th className="pb-4">Último Despacho</th>
                        <th className="pb-4 text-right">Controles</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-850' : 'divide-slate-100'}`}>
                      {filteredAndSortedSuppliers.map((prov) => {
                        const avatarStyles = getAvatarStyles(prov.nombre);
                        return (
                          <tr 
                            key={prov.id} 
                            className={`transition-colors duration-200 ${
                              isDarkMode ? 'hover:bg-slate-950/30' : 'hover:bg-slate-50/50'
                            }`}
                          >
                            <td className="py-4 font-black flex items-center gap-3">
                              <div className={`w-9 h-9 rounded-xl border flex items-center justify-center font-black text-xs shadow-inner shrink-0 ${avatarStyles}`}>
                                {prov.nombre.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <span className={`text-sm font-black ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>{prov.nombre}</span>
                                <div className="text-[9px] text-slate-400 font-mono mt-0.5">{prov.id}</div>
                              </div>
                            </td>
                            <td className="py-4">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold">{prov.telefono}</span>
                                <a
                                  href={`tel:${prov.telefono}`}
                                  className="p-1 rounded-md bg-sky-500/10 text-sky-400 border border-sky-500/20"
                                >
                                  <PhoneCall className="w-2.5 h-2.5" />
                                </a>
                              </div>
                            </td>
                            <td className="py-4 font-mono font-bold">
                              {prov.invoiceCount} invoices
                            </td>
                            <td className="py-4 font-bold text-emerald-500 font-mono">
                              ${prov.totalInvoiced.toLocaleString()}
                            </td>
                            <td className="py-4 font-bold text-slate-400">
                              {prov.lastDeliveryDate}
                            </td>
                            <td className="py-4 text-right">
                              <div className="flex gap-1.5 justify-end">
                                <button
                                  onClick={() => handleOpenEdit(prov)}
                                  className={`p-2 rounded-xl border transition cursor-pointer ${
                                    isDarkMode 
                                      ? 'bg-slate-950 hover:bg-slate-800 border-slate-850 text-slate-400 hover:text-white' 
                                      : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 shadow-sm'
                                  }`}
                                  title="Editar"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDelete(prov)}
                                  className={`p-2 rounded-xl border transition cursor-pointer ${
                                    isDarkMode 
                                      ? 'bg-slate-950 hover:bg-red-950/20 border-slate-850 text-slate-400 hover:text-red-400' 
                                      : 'bg-white hover:bg-red-550 border-slate-200 text-slate-600 hover:text-red-600 shadow-sm'
                                  }`}
                                  title="Eliminar"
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

      {/* COMPREHENSIVE REGISTRATION/EDIT FORM MODAL */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 z-50 animate-fadeIn" id="suppliers_form_modal">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className={`border w-full max-w-md rounded-3xl p-6 shadow-2xl transition-colors duration-300 relative overflow-hidden ${
                isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-250'
              }`}
            >
              
              {/* Glowing header accent line */}
              <div className="absolute top-0 left-0 right-0 h-[3px] bg-gradient-to-r from-sky-400 via-sky-500 to-indigo-500" />

              <div className="flex justify-between items-center mb-4">
                <h3 className="text-sm font-black text-sky-500 flex items-center gap-2.5 uppercase tracking-wide">
                  <Sparkles className="w-5 h-5 text-sky-500" />
                  {editingId ? 'Actualizar Proveedor' : 'Registrar Nuevo Proveedor'}
                </h3>
                <button
                  onClick={() => {
                    if (audioEnabled) playAlertChime('click');
                    setShowModal(false);
                  }}
                  className={`p-1.5 rounded-xl border transition ${
                    isDarkMode 
                      ? 'border-slate-800 text-slate-400 hover:text-white hover:bg-slate-800' 
                      : 'border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-4">
                {validationError && (
                  <div className="bg-rose-500/15 border border-rose-500/20 text-rose-400 p-3.5 rounded-2xl text-xs flex items-center gap-2 animate-fadeIn font-bold">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{validationError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                    Razón Social o Nombre Comercial
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Tapas y Vasos de Colombia S.A.S"
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    className={`w-full text-xs font-semibold rounded-xl px-4 py-3 outline-none transition uppercase ${
                      isDarkMode 
                        ? 'bg-slate-950 border border-slate-850 text-white focus:border-slate-700' 
                        : 'bg-white border border-slate-200 text-slate-800 focus:border-slate-300'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                    Teléfono Móvil o de Oficina
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. +57 301 234 5678"
                    value={formTelefono}
                    onChange={(e) => setFormTelefono(e.target.value)}
                    className={`w-full text-xs font-semibold rounded-xl px-4 py-3 outline-none transition ${
                      isDarkMode 
                        ? 'bg-slate-950 border border-slate-850 text-white focus:border-slate-700' 
                        : 'bg-white border border-slate-200 text-slate-800 focus:border-slate-300'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1.5">
                    Observaciones y Términos Logísticos
                  </label>
                  <textarea
                    placeholder="Ej. Despacha mermas los martes. Métodos de pago aceptados, crédito a 30 días, etc."
                    value={formObservaciones}
                    onChange={(e) => setFormObservaciones(e.target.value)}
                    className={`w-full text-xs font-semibold rounded-xl px-4 py-3 outline-none transition h-24 resize-none ${
                      isDarkMode 
                        ? 'bg-slate-950 border border-slate-850 text-white focus:border-slate-700' 
                        : 'bg-white border border-slate-200 text-slate-800 focus:border-slate-300'
                    }`}
                  />
                </div>

                <div className="flex gap-3 pt-4 border-t border-slate-800/60">
                  <button
                    type="button"
                    onClick={() => {
                      if (audioEnabled) playAlertChime('click');
                      setShowModal(false);
                    }}
                    className={`flex-1 py-3 border rounded-2xl text-xs font-black uppercase tracking-wider cursor-pointer transition ${
                      isDarkMode 
                        ? 'bg-slate-950 border-slate-800 hover:bg-slate-850 text-slate-300' 
                        : 'bg-slate-50 border-slate-250 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-sky-500 hover:bg-sky-600 text-white py-3 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-sky-500/15 border border-sky-400/20"
                  >
                    <Save className="w-4.5 h-4.5" />
                    <span>Guardar</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DIÁLOGO DE CONFIRMACIÓN DE ELIMINACIÓN DE PROVEEDOR */}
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
                  ¿Estás seguro de que deseas eliminar permanentemente a <span className="font-bold text-slate-200">"{deleteConfirm.nombre}"</span>? Esta acción se registrará en la auditoría técnica.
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
                    onClick={executeDelete}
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
