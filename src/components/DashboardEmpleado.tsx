/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../db';
import { Turno, User, Desperdicio, Cortesia, Venta } from '../types';
import { addToSyncQueue, runSynchronization, getSyncQueue } from '../services/syncService';
import { 
  LogOut, Sliders, RefreshCw, Radio, CheckCircle, ShoppingBag, 
  DollarSign, Award, Clock, Trash2, Gift, TrendingUp, BarChart3, 
  Receipt, Eye, Flame, AlertCircle, BookOpen, User as UserIcon,
  Sparkles, Smile, Coffee, ChevronRight, X, Heart, Settings,
  Sun, Moon
} from 'lucide-react';
import CortesiaModal from './CortesiaModal';
import DesperdicioModal from './DesperdicioModal';
import CerrarTurnoModal from './CerrarTurnoModal';
import NeonLogo from './NeonLogo';
import { playAlertChime } from './dashboard/utils/sound';

interface DashboardEmpleadoProps {
  user: User;
  activeShift: Turno;
  onLogout: () => void;
  onGoToPOS: () => void;
  onShiftClosed: () => void;
}

type SubTabType = 'overview' | 'sales' | 'logs';

// Smart rotating operational tip of the shift
const COACHING_TIPS = [
  "💡 Tip de Venta: ¡Ofrece adiciones activamente! Ofrecer Lecherita o Gomitas de Oso incrementa el ticket promedio hasta un 25%.",
  "🧊 Tip de Calidad: Mantén la tapa de la máquina de granizado siempre cerrada para conservar la textura ideal de la mezcla.",
  "🧤 Tip de Higiene: Desinfecta la espátula y las cucharas de toppings al cambiar de sección o cada 2 horas.",
  "🎯 Tip de Servicio: Pregunta siempre al cliente si prefiere su granizado 'Local' o 'Para llevar' antes de verter el jarabe.",
  "🍧 Tip de Presentación: Sirve la adición de toppings en espiral alrededor del granizado para una apariencia súper instagrameable."
];

export default function DashboardEmpleado({
  user,
  activeShift,
  onLogout,
  onGoToPOS,
  onShiftClosed
}: DashboardEmpleadoProps) {
  const [shiftStats, setShiftStats] = useState<Turno>(activeShift);
  const [activeSubTab, setActiveSubTab] = useState<SubTabType>('overview');

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('theme_mode');
    return saved !== 'light';
  });

  const toggleTheme = () => {
    setIsDarkMode(prev => {
      const next = !prev;
      localStorage.setItem('theme_mode', next ? 'dark' : 'light');
      playAlertChime('click');
      return next;
    });
  };
  
  // Modals
  const [showCerrarTurno, setShowCerrarTurno] = useState(false);
  const [showDesperdicio, setShowDesperdicio] = useState(false);
  const [showCortesia, setShowCortesia] = useState(false);
  
  // Details Modal
  const [selectedVenta, setSelectedVenta] = useState<Venta | null>(null);
  const [simulatedPrinting, setSimulatedPrinting] = useState(false);

  // Lists of shift events
  const [ventasShift, setVentasShift] = useState<Venta[]>([]);
  const [wastesShift, setWastesShift] = useState<Desperdicio[]>([]);
  const [giftsShift, setGiftsShift] = useState<Cortesia[]>([]);

  // Gamification & Custom Goals
  const [shiftGoal, setShiftGoal] = useState<number>(() => {
    const saved = localStorage.getItem(`shift_goal_${activeShift.id}`);
    return saved ? Number(saved) : 150000; // default 150K COP goal
  });
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInputValue, setGoalInputValue] = useState(shiftGoal.toString());

  // Connection and synchronization state
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncing, setSyncing] = useState(false);
  const [syncPendingCount, setSyncPendingCount] = useState(getSyncQueue().length);
  const [serverPendingCount, setServerPendingCount] = useState(0);
  const [supabaseConfigured, setSupabaseConfigured] = useState<boolean>(true);

  const fetchServerSyncStatus = async () => {
    if (navigator.onLine) {
      try {
        const { apiFetch } = await import('../services/apiClient');
        const res = await apiFetch('/api/v1/sync-status');
        if (res.ok) {
          const data = await res.json();
          setServerPendingCount(data.unsynced_count || 0);
          if (data.supabase_configured !== undefined) {
            setSupabaseConfigured(data.supabase_configured);
          }
        }
      } catch (err) {
        console.error("Error fetching sync status in employee dashboard:", err);
      }
    } else {
      setServerPendingCount(0);
    }
  };

  // Database listings for form dropdowns
  const [inventarioInsumos, setInventarioInsumos] = useState<any[]>([]);
  const [sabores, setSabores] = useState<any[]>([]);

  // Random Tip index
  const currentTip = useMemo(() => {
    const dayOfYear = new Date().getDate();
    return COACHING_TIPS[dayOfYear % COACHING_TIPS.length];
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      triggerAutoSync();
    };
    const handleOffline = () => setIsOnline(false);
    const handleSyncQueueUpdated = () => setSyncPendingCount(getSyncQueue().length);
    const handleDbUpdate = () => {
      loadShiftStats();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('sync_queue_updated', handleSyncQueueUpdated);
    window.addEventListener('dexie_db_updated', handleDbUpdate);

    loadShiftStats();
    loadFormDropdowns();
    fetchServerSyncStatus();

    // Check server sync status periodically
    const intervalId = setInterval(() => {
      fetchServerSyncStatus();
    }, 15000);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('sync_queue_updated', handleSyncQueueUpdated);
      window.removeEventListener('dexie_db_updated', handleDbUpdate);
      clearInterval(intervalId);
    };
  }, [activeShift.id]);

  const loadShiftStats = async () => {
    const updatedShift = await db.turnos.get(activeShift.id);
    if (updatedShift) {
      setShiftStats(updatedShift);
    }

    // Load recent sales in this shift
    const sales = await db.ventas.where('turno_id').equals(activeShift.id).toArray();
    setVentasShift(sales.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()));

    // Load waste registered in this shift
    const wastes = await db.desperdicios.where('turno_id').equals(activeShift.id).toArray();
    setWastesShift(wastes.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()));

    // Load courtesies in this shift
    const gifts = await db.cortesias.where('turno_id').equals(activeShift.id).toArray();
    setGiftsShift(gifts.sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime()));
  };

  const loadFormDropdowns = async () => {
    const inv = await db.inventario.toArray();
    setInventarioInsumos(inv);
    const sab = await db.sabores.toArray();
    setSabores(sab);
  };

  const triggerAutoSync = async () => {
    if (navigator.onLine) {
      setSyncing(true);
      try {
        await runSynchronization();
        await fetchServerSyncStatus();
        await loadShiftStats();
        playAlertChime('success');
      } catch (err) {
        console.error("Auto sync error in employee dashboard:", err);
      } finally {
        setSyncing(false);
      }
    }
  };

  const changeSubTab = (tab: SubTabType) => {
    playAlertChime('click');
    setActiveSubTab(tab);
  };

  const saveGoalValue = () => {
    const num = Number(goalInputValue);
    if (!isNaN(num) && num > 0) {
      setShiftGoal(num);
      localStorage.setItem(`shift_goal_${activeShift.id}`, num.toString());
      setEditingGoal(false);
      playAlertChime('success');
    } else {
      playAlertChime('warning');
    }
  };

  const handleCreateDesperdicio = async (
    despInsumoId: string,
    despCantidad: number,
    despMotivo: string,
    despObservacion: string
  ) => {
    const item = inventarioInsumos.find(i => i.id === despInsumoId);
    if (!item) return;

    const wasteRecord: Desperdicio = {
      id: `wst-${Date.now()}`,
      insumo_id: despInsumoId,
      nombre: item.nombre,
      cantidad: despCantidad,
      unidad: item.unidad,
      motivo: despMotivo,
      observacion: despObservacion,
      turno_id: activeShift.id,
      usuario_nombre: user.nombre,
      fecha: new Date().toISOString()
    };

    await db.desperdicios.add(wasteRecord);

    await db.inventario.where('id').equals(despInsumoId).modify((invItem) => {
      invItem.cantidad_actual = Math.max(0, invItem.cantidad_actual - despCantidad);
      invItem.ultima_actualizacion = new Date().toISOString();
    });

    addToSyncQueue('desperdicio', wasteRecord);

    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: user.id,
      usuario_nombre: user.nombre,
      tabla: 'desperdicios',
      accion: 'INSERT',
      datos_nuevos: JSON.stringify(wasteRecord),
      fecha: new Date().toISOString(),
      turno_id: activeShift.id
    });

    setShowDesperdicio(false);
    loadShiftStats();
    triggerAutoSync();
    playAlertChime('success');
  };

  const handleCreateCortesia = async (
    cortSaborId: string,
    cortTamanoId: string,
    cortCantidad: number,
    cortMotivo: string
  ) => {
    const sabor = sabores.find(s => s.id === cortSaborId);
    if (!sabor) return;

    const productAndSizeName = `${sabor.nombre} [${cortTamanoId.replace('tam-', '')}]`;

    const courtesyRecord: Cortesia = {
      id: `crt-${Date.now()}`,
      producto_id: `${cortSaborId}-${cortTamanoId}`,
      nombre: productAndSizeName,
      cantidad: cortCantidad,
      motivo: cortMotivo,
      turno_id: activeShift.id,
      usuario_nombre: user.nombre,
      fecha: new Date().toISOString()
    };

    await db.cortesias.add(courtesyRecord);

    const mlNeeded = cortTamanoId === 'tam-8oz' ? 236 : cortTamanoId === 'tam-12oz' ? 354 : 473;
    const mixMap: { [id: string]: string } = {
      'sab-mango': 'inv-mezcla-mango',
      'sab-fresa': 'inv-mezcla-fresa',
      'sab-maracuya': 'inv-mezcla-maracuya',
      'sab-blueberry': 'inv-mezcla-blueberry',
      'sab-oreo': 'inv-mezcla-oreo',
      'sab-margarita': 'inv-mezcla-margarita',
      'sab-mojito': 'inv-mezcla-mojito'
    };

    const mixId = mixMap[cortSaborId];
    if (mixId) {
      await db.inventario.where('id').equals(mixId).modify((item) => {
        item.cantidad_actual = Math.max(0, item.cantidad_actual - (mlNeeded * cortCantidad));
        item.ultima_actualizacion = new Date().toISOString();
      });
    }

    const vasoId = cortTamanoId === 'tam-8oz' ? 'inv-vaso-8oz' : cortTamanoId === 'tam-12oz' ? 'inv-vaso-12oz' : 'inv-vaso-16oz';
    await db.inventario.where('id').equals(vasoId).modify((item) => {
      item.cantidad_actual = Math.max(0, item.cantidad_actual - cortCantidad);
    });
    await db.inventario.where('id').equals('inv-tapas').modify((item) => {
      item.cantidad_actual = Math.max(0, item.cantidad_actual - cortCantidad);
    });
    await db.inventario.where('id').equals('inv-pitillos').modify((item) => {
      item.cantidad_actual = Math.max(0, item.cantidad_actual - cortCantidad);
    });

    addToSyncQueue('cortesia', courtesyRecord);

    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: user.id,
      usuario_nombre: user.nombre,
      tabla: 'cortesias',
      accion: 'INSERT',
      datos_nuevos: JSON.stringify(courtesyRecord),
      fecha: new Date().toISOString(),
      turno_id: activeShift.id
    });

    setShowCortesia(false);
    loadShiftStats();
    triggerAutoSync();
    playAlertChime('success');
  };

  const handleCloseShiftSubmit = async (
    cierreEfectivo: number,
    cierreNequi: number,
    cierreTransferencias: number,
    cierreOtros: number
  ) => {
    const closedShiftData = {
      ...shiftStats,
      estado: 'Cerrado' as const,
      fecha_cierre: new Date().toISOString(),
      total_efectivo: cierreEfectivo,
      total_nequi: cierreNequi,
      total_transferencias: cierreTransferencias,
      total_otros: cierreOtros,
      total_vendido: Number(shiftStats.total_vendido)
    };

    await db.turnos.put(closedShiftData);
    addToSyncQueue('turno_cerrar', closedShiftData);

    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: user.id,
      usuario_nombre: user.nombre,
      tabla: 'turnos',
      accion: 'FIN_TURNO',
      datos_nuevos: JSON.stringify(closedShiftData),
      fecha: new Date().toISOString(),
      turno_id: activeShift.id
    });

    setShowCerrarTurno(false);
    playAlertChime('success');
    try {
      await runSynchronization();
    } catch (err) {
      console.error("Sync error during shift close:", err);
    }
    onShiftClosed();
  };

  const simulateReceiptPrint = () => {
    setSimulatedPrinting(true);
    playAlertChime('click');
    setTimeout(() => {
      setSimulatedPrinting(false);
      playAlertChime('success');
    }, 1800);
  };

  // --- DERIVED METRICS FOR EMPLOYEE OVERVIEW ---
  const employeeMetrics = useMemo(() => {
    const totalVendido = Number(shiftStats.total_vendido) || 0;
    const goalPercentage = Math.round((totalVendido / shiftGoal) * 100);
    const totalTransactions = ventasShift.length;
    const averageTicket = totalTransactions > 0 ? Math.round(totalVendido / totalTransactions) : 0;

    // Calculate ml volume sold
    let totalMlSold = 0;
    let itemsWithToppingsCount = 0;
    let totalItemsCount = 0;

    ventasShift.forEach((v) => {
      v.items.forEach((item) => {
        const qty = item.cantidad || 0;
        totalItemsCount += qty;

        // Size based volumes
        const nameUpper = item.tamano_nombre.toLowerCase();
        if (nameUpper.includes('8oz') || nameUpper.includes('pequeño')) totalMlSold += 236 * qty;
        else if (nameUpper.includes('12oz') || nameUpper.includes('mediano')) totalMlSold += 354 * qty;
        else if (nameUpper.includes('16oz') || nameUpper.includes('grande')) totalMlSold += 473 * qty;
        else totalMlSold += 350 * qty; // average estimate

        if (item.toppings && item.toppings.length > 0) {
          itemsWithToppingsCount += qty;
        }
      });
    });

    const attachmentRate = totalItemsCount > 0 ? Math.round((itemsWithToppingsCount / totalItemsCount) * 100) : 0;

    return {
      totalVendido,
      goalPercentage,
      totalTransactions,
      averageTicket,
      totalMlSold: (totalMlSold / 1000).toFixed(2), // convert to liters
      attachmentRate
    };
  }, [shiftStats.total_vendido, shiftGoal, ventasShift]);

  return (
    <div className={`min-h-screen pb-16 select-none transition-colors duration-300 ${isDarkMode ? 'bg-[#030712] text-slate-100' : 'bg-slate-50 text-slate-800'}`} id="dashboard_empleado_root">
      <div className="max-w-5xl mx-auto p-4 md:p-6 lg:p-8 space-y-6" id="dashboard_empleado_container">
        
        {/* Visual Identity Header */}
        <div className="flex justify-center mb-1 animate-pulse">
          <NeonLogo size="xs" />
        </div>

        {/* STATUS TOP PANEL */}
        <div className={`flex flex-col lg:flex-row justify-between items-start lg:items-center border rounded-3xl p-6 shadow-2xl gap-5 relative overflow-hidden transition-all duration-350 ${isDarkMode ? 'bg-gradient-to-br from-slate-900 to-slate-950 border-slate-800/80' : 'bg-white border-slate-200/90 shadow-slate-100'}`} id="emp_status_bar">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-gradient-to-b from-sky-400 via-sky-500 to-indigo-500" />
          
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </div>
              <h2 className={`text-xl font-black uppercase tracking-tight flex items-center gap-2 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                Consola de Cajero: <span className="text-transparent bg-clip-text bg-gradient-to-r from-sky-400 to-indigo-400">{user.nombre}</span>
              </h2>
              <span className={`border text-[9px] font-extrabold uppercase tracking-widest px-3 py-1 rounded-full ${isDarkMode ? 'bg-indigo-500/10 text-indigo-300 border-indigo-500/20' : 'bg-indigo-50 text-indigo-700 border-indigo-200'}`}>{user.rol}</span>
            </div>
            <p className={`text-xs font-medium flex items-center gap-2 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              <Clock className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>
                Turno iniciado hoy a las <strong className={isDarkMode ? 'text-slate-200' : 'text-slate-800'}>{new Date(activeShift.fecha_inicio).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</strong> <span className="opacity-60">({new Date(activeShift.fecha_inicio).toLocaleDateString()})</span>
              </span>
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full lg:w-auto justify-between lg:justify-end">
            <div className={`flex items-center justify-between sm:justify-start gap-3 px-4 py-2 rounded-2xl border text-xs font-bold transition-all duration-300 ${isDarkMode ? 'bg-slate-950/60 border-slate-850 text-slate-300' : 'bg-slate-50 border-slate-200/80 text-slate-600 shadow-inner'}`}>
              <div className="flex items-center gap-2">
                <div className="relative flex h-2 w-2">
                  {isOnline && <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>}
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${isOnline ? 'bg-emerald-400' : 'bg-rose-500'}`}></span>
                </div>
                <span>
                  {isOnline ? <span className="text-emerald-400 font-extrabold">CONECTADO</span> : <span className="text-rose-400 font-extrabold">DESCONECTADO</span>}
                </span>
              </div>
              {(syncPendingCount > 0 || serverPendingCount > 0) && (
                <span className="text-amber-400 font-black border-l border-slate-850 pl-2.5 animate-pulse">
                  {syncPendingCount + serverPendingCount} {supabaseConfigured ? 'pendientes' : 'locales'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={toggleTheme}
                className={`flex-1 sm:flex-initial p-3 border rounded-2xl transition-all duration-300 cursor-pointer flex items-center justify-center ${isDarkMode ? 'bg-slate-950 border-slate-850 text-slate-400 hover:text-white hover:border-slate-700 hover:shadow-lg hover:shadow-slate-950/40' : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-950 hover:border-slate-300 shadow-sm'}`}
                title={isDarkMode ? 'Cambiar a Modo Claro (Día)' : 'Cambiar a Modo Oscuro (Noche)'}
              >
                {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-500" />}
              </button>

              <button
                onClick={triggerAutoSync}
                disabled={syncing || !isOnline}
                className={`flex-1 sm:flex-initial p-3 border rounded-2xl transition-all duration-300 disabled:opacity-35 cursor-pointer flex items-center justify-center ${isDarkMode ? 'bg-slate-950 border-slate-850 text-slate-400 hover:text-white hover:border-slate-700 hover:shadow-lg hover:shadow-slate-950/40' : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-950 hover:border-slate-300 shadow-sm'}`}
                title="Sincronizar base de datos con servidor"
              >
                <RefreshCw className={`w-4 h-4 text-sky-400 ${syncing ? 'animate-spin' : 'hover:scale-110'}`} />
              </button>

              <button
                onClick={() => {
                  playAlertChime('click');
                  onLogout();
                }}
                className="flex items-center justify-center gap-1.5 bg-gradient-to-r from-rose-950/20 to-red-950/20 text-rose-400 hover:text-rose-300 border border-red-500/15 hover:border-red-500/40 px-4 py-3 rounded-2xl transition duration-300 text-[11px] font-black uppercase cursor-pointer shadow-sm shadow-red-950/10"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Salir</span>
              </button>
            </div>
          </div>
        </div>

        {/* ROTATING COACHING ADVICE BAR */}
        <div className={`border rounded-2xl p-4 flex items-start gap-3.5 shadow-lg transition-all duration-300 ${isDarkMode ? 'bg-slate-950/40 border-slate-800/40' : 'bg-white border-slate-100 shadow-slate-100'}`}>
          <div className={`p-2 rounded-xl shrink-0 ${isDarkMode ? 'bg-sky-950/30 text-sky-400' : 'bg-sky-50 text-sky-600'}`}>
            <Sparkles className="w-4 h-4 animate-pulse" />
          </div>
          <div className="space-y-0.5 flex-1">
            <span className="text-[9px] uppercase tracking-widest font-black text-sky-500 block mb-0.5">Tip del Turno</span>
            <p className={`text-xs leading-relaxed font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
              {currentTip}
            </p>
          </div>
        </div>

        {/* WARNING BANNER FOR MISSING SUPABASE CREDENTIALS IN LOCAL RUN */}
        {!supabaseConfigured && (
          <div className="bg-amber-500/5 border border-amber-500/25 rounded-2xl p-5 flex items-start gap-4 shadow-xl">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 shrink-0 mt-0.5">
              <Radio className="w-5 h-5 animate-pulse" />
            </div>
            <div className="flex-1 space-y-2">
              <div>
                <h3 className="text-sm font-black text-amber-400 uppercase tracking-widest">
                  Servidor Local: Sincronización en la Nube Inactiva
                </h3>
                <p className={`text-xs mt-1 leading-relaxed font-medium ${isDarkMode ? 'text-slate-300/90' : 'text-slate-600'}`}>
                  Estás ejecutando el proyecto en tu entorno local, pero no has configurado tus credenciales de Supabase en el archivo <code className="text-white bg-slate-950 px-1.5 py-0.5 rounded font-mono font-bold">.env</code>. Las ventas y turnos que registres se guardarán de forma local en SQLite, pero no se sincronizarán con la base de datos central en la nube.
                </p>
              </div>
              <div className="border-t border-amber-500/15 pt-2">
                <p className={`text-xs font-semibold ${isDarkMode ? 'text-sky-300' : 'text-sky-600'}`}>
                  💡 <strong>Solución:</strong> Crea un archivo llamado <code className="text-white bg-slate-950 px-1.5 py-0.5 rounded font-mono font-bold">.env</code> en la raíz del proyecto local con el siguiente contenido (puedes ver tus credenciales en el archivo correspondiente de tu despliegue original):
                </p>
                <pre className="text-[10px] text-slate-300 font-mono bg-slate-950/80 p-3 rounded-xl border border-slate-800 mt-2 leading-relaxed font-bold overflow-x-auto">
                  SUPABASE_URL=tu_url_de_supabase_aqui<br />
                  SUPABASE_ANON_KEY=tu_anon_key_de_supabase_aqui
                </pre>
              </div>
            </div>
          </div>
        )}

        {/* INTERACTIVE NAVIGATION SUB-TABS */}
        <div className={`flex border rounded-2xl p-1 gap-1 shadow-md transition-all duration-300 ${isDarkMode ? 'border-slate-850 bg-slate-900/40' : 'border-slate-200 bg-slate-100'}`}>
          {(['overview', 'sales', 'logs'] as SubTabType[]).map((tab) => (
            <button
              key={tab}
              onClick={() => changeSubTab(tab)}
              className={`flex-1 py-3 rounded-xl font-black text-[10px] uppercase tracking-widest transition duration-300 cursor-pointer flex items-center justify-center gap-2 ${
                activeSubTab === tab
                  ? isDarkMode ? 'bg-slate-950 border border-slate-800 text-sky-400 shadow-md' : 'bg-white border border-slate-200 text-sky-600 shadow-md'
                  : isDarkMode ? 'text-slate-400 hover:text-sky-500 hover:bg-slate-950/20' : 'text-slate-500 hover:text-sky-600 hover:bg-slate-200/50'
              }`}
            >
              {tab === 'overview' && (
                <>
                  <Sliders className="w-3.5 h-3.5" />
                  <span>Resumen de Turno</span>
                </>
              )}
              {tab === 'sales' && (
                <>
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Ventas ({ventasShift.length})</span>
                </>
              )}
              {tab === 'logs' && (
                <>
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Novedades ({wastesShift.length + giftsShift.length})</span>
                </>
              )}
            </button>
          ))}
        </div>

        {/* CORE VIEWS VIEWPORT */}
        <AnimatePresence mode="wait">
          
          {/* TAB 1: OVERVIEW COMPREHENSIVE VIEW */}
          {activeSubTab === 'overview' && (
            <motion.div
              key="overview-tab"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="grid grid-cols-1 md:grid-cols-12 gap-6"
            >
              {/* Left Side: Goal tracker and Quick Actions */}
              <div className="md:col-span-8 space-y-6">
                
                {/* Gamified Shift Goal Meter */}
                <div className={`border rounded-3xl p-6 relative overflow-hidden shadow-lg flex flex-col justify-between transition-all duration-300 ${isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'}`}>
                  <div className="absolute right-0 top-0 w-32 h-32 bg-sky-500/5 rounded-full blur-3xl" />
                  
                  <div>
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <span className={`text-[10px] font-bold uppercase tracking-widest flex items-center gap-1.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                          <Flame className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                          Desempeño y Meta de Ventas
                        </span>
                        <h3 className={`text-2xl font-black font-mono mt-1 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                          ${employeeMetrics.totalVendido.toLocaleString()}{' '}
                          <span className="text-xs text-slate-500 font-sans font-black uppercase">COP</span>
                        </h3>
                      </div>

                      {/* Goal edit controls */}
                      {editingGoal ? (
                        <div className="flex items-center gap-1.5">
                          <input 
                            type="text"
                            value={goalInputValue}
                            onChange={(e) => setGoalInputValue(e.target.value)}
                            className={`border rounded-xl px-2.5 py-1.5 text-xs text-center font-mono w-24 font-bold focus:outline-none focus:border-sky-500 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-sky-400' : 'bg-slate-50 border-slate-200 text-sky-600'}`}
                            placeholder="Goal"
                          />
                          <button 
                            onClick={saveGoalValue}
                            className="p-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl hover:bg-emerald-500/20 transition cursor-pointer"
                          >
                            <CheckCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <div className="text-right">
                            <span className="text-[8px] text-slate-500 block font-black uppercase">Meta del Turno</span>
                            <span className="font-mono text-xs font-bold text-sky-400">${shiftGoal.toLocaleString()}</span>
                          </div>
                          <button 
                            onClick={() => {
                              playAlertChime('click');
                              setEditingGoal(true);
                            }}
                            className={`p-1.5 border rounded-lg transition cursor-pointer ${isDarkMode ? 'bg-slate-950 hover:bg-slate-850 border-slate-850 text-slate-400 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-500 hover:text-slate-900'}`}
                          >
                            <Settings className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Progress slider bar */}
                    <div className={`w-full h-3 rounded-full overflow-hidden border relative ${isDarkMode ? 'bg-slate-950 border-slate-850/60' : 'bg-slate-100 border-slate-200'}`}>
                      <div 
                        className="h-full rounded-full transition-all duration-1000 bg-gradient-to-r from-sky-500 via-sky-400 to-indigo-500"
                        style={{ width: `${Math.min(100, employeeMetrics.goalPercentage)}%` }}
                      />
                    </div>

                    <div className={`flex justify-between items-center text-[10px] font-bold mt-2 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                      <span>Progreso Actual</span>
                      <span className={`font-mono ${employeeMetrics.goalPercentage >= 100 ? 'text-emerald-400' : 'text-sky-400'}`}>
                        {employeeMetrics.goalPercentage >= 100 ? '🎯 ¡Meta Completada! ' : ''}{employeeMetrics.goalPercentage}%
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mt-6">
                    <div className={`p-3.5 rounded-2xl border transition-all duration-300 ${isDarkMode ? 'bg-slate-950 border-slate-850/80 text-slate-200' : 'bg-slate-50 border-slate-150 text-slate-700'}`}>
                      <span className="text-[9px] text-slate-500 block font-black uppercase">Tickets Atendidos</span>
                      <strong className={`text-base font-black font-mono ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{employeeMetrics.totalTransactions}</strong>
                    </div>
                    <div className={`p-3.5 rounded-2xl border transition-all duration-300 ${isDarkMode ? 'bg-slate-950 border-slate-850/80 text-slate-200' : 'bg-slate-50 border-slate-150 text-slate-700'}`}>
                      <span className="text-[9px] text-slate-500 block font-black uppercase">Ticket Promedio</span>
                      <strong className="text-base font-black font-mono text-emerald-400">${employeeMetrics.averageTicket.toLocaleString()}</strong>
                    </div>
                  </div>

                  {/* Gigantic Entry POS Link Button */}
                  <button
                    onClick={() => {
                      playAlertChime('click');
                      onGoToPOS();
                    }}
                    className="w-full bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-400 hover:to-indigo-500 text-white font-black py-4.5 px-6 rounded-2xl transition shadow-lg shadow-sky-500/15 flex items-center justify-center gap-3 mt-6 text-sm tracking-wider uppercase cursor-pointer hover:scale-[1.01] active:scale-[0.99]"
                    id="btn_pos_entry"
                  >
                    <ShoppingBag className="w-4.5 h-4.5" />
                    IR AL PUNTO DE VENTA (POS)
                  </button>

                </div>

                {/* Cash Drawer breakdown detail list */}
                <div className={`border rounded-3xl p-5 shadow-md transition-all duration-300 ${isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-white border-slate-200'}`}>
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-850 pb-2.5 mb-4 flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-sky-400" />
                    Desglose de Caja de Ventas Recibidas
                  </h3>
                  
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5" id="shift_cash_breakdown">
                    <div className={`p-3 border rounded-xl transition-all duration-300 ${isDarkMode ? 'bg-slate-950/60 border-slate-850/60 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                      <span className="text-[8px] text-slate-500 block font-black uppercase">Efectivo</span>
                      <strong className="font-mono text-xs">${Number(shiftStats.total_efectivo).toLocaleString()}</strong>
                    </div>
                    <div className={`p-3 border rounded-xl transition-all duration-300 ${isDarkMode ? 'bg-slate-950/60 border-slate-850/60 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                      <span className="text-[8px] text-slate-500 block font-black uppercase">Nequi</span>
                      <strong className="font-mono text-xs">${Number(shiftStats.total_nequi).toLocaleString()}</strong>
                    </div>
                    <div className={`p-3 border rounded-xl transition-all duration-300 ${isDarkMode ? 'bg-slate-950/60 border-slate-850/60 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                      <span className="text-[8px] text-slate-500 block font-black uppercase">Transferencia</span>
                      <strong className="font-mono text-xs">${Number(shiftStats.total_transferencias).toLocaleString()}</strong>
                    </div>
                    <div className={`p-3 border rounded-xl transition-all duration-300 ${isDarkMode ? 'bg-slate-950/60 border-slate-850/60 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                      <span className="text-[8px] text-slate-500 block font-black uppercase">Otros Medios</span>
                      <strong className="font-mono text-xs">${Number(shiftStats.total_otros).toLocaleString()}</strong>
                    </div>
                  </div>
                </div>

              </div>

              {/* Right Side: Shift KPI list and Action Menu */}
              <div className="md:col-span-4 space-y-6">
                
                {/* Advanced Operational KPIs */}
                <div className={`border rounded-3xl p-5 shadow-lg space-y-4 transition-all duration-300 ${isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 text-slate-800'}`}>
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-850 pb-2 flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-sky-400" />
                    Métricas de Operación
                  </h3>

                  <div className="space-y-3.5">
                    <div className="flex justify-between items-center text-xs">
                      <span className={`${isDarkMode ? 'text-slate-400' : 'text-slate-500'} flex items-center gap-1.5`}>
                        <Flame className="w-3.5 h-3.5 text-amber-500" />
                        Granizado Dispensado:
                      </span>
                      <strong className={`font-mono ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{employeeMetrics.totalMlSold} Litros</strong>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className={`${isDarkMode ? 'text-slate-400' : 'text-slate-500'} flex items-center gap-1.5`}>
                        <Sparkles className="w-3.5 h-3.5 text-pink-400" />
                        Tasa de Toppings:
                      </span>
                      <strong className={`font-mono ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{employeeMetrics.attachmentRate}% de vasos</strong>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className={`${isDarkMode ? 'text-slate-400' : 'text-slate-500'} flex items-center gap-1.5`}>
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                        Registros de Merma:
                      </span>
                      <strong className="font-mono text-red-400">{wastesShift.length} registros</strong>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className={`${isDarkMode ? 'text-slate-400' : 'text-slate-500'} flex items-center gap-1.5`}>
                        <Gift className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                        Obsequios de Cortesía:
                      </span>
                      <strong className="font-mono text-amber-400">{giftsShift.length} vasos</strong>
                    </div>
                  </div>
                </div>

                {/* Quick Actions Panel */}
                <div className={`border rounded-3xl p-5 shadow-lg space-y-3 transition-all duration-300 ${isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200 text-slate-800'}`} id="quick_actions_card">
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-850 pb-2 flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-sky-400" />
                    Acciones de Operación
                  </h3>

                  <div className="space-y-2.5" id="quick_action_buttons">
                    <button
                      onClick={() => {
                        playAlertChime('click');
                        setShowCortesia(true);
                      }}
                      className={`w-full border font-bold p-3.5 rounded-xl flex items-center gap-3 transition text-xs cursor-pointer ${isDarkMode ? 'bg-slate-950 hover:bg-slate-850 border-slate-850 text-white hover:border-slate-700' : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 hover:border-slate-300'}`}
                    >
                      <span className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">🎁</span>
                      <div className="text-left">
                        <span className={`block font-black uppercase text-[10px] ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>Registrar Cortesía</span>
                        <span className="text-[8px] text-slate-500 block font-semibold">Regalos a clientes o promo</span>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        playAlertChime('click');
                        setShowDesperdicio(true);
                      }}
                      className={`w-full border font-bold p-3.5 rounded-xl flex items-center gap-3 transition text-xs cursor-pointer ${isDarkMode ? 'bg-slate-950 hover:bg-slate-850 border-slate-850 text-white hover:border-slate-700' : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-800 hover:border-slate-300'}`}
                    >
                      <span className="w-8 h-8 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center">🗑️</span>
                      <div className="text-left">
                        <span className={`block font-black uppercase text-[10px] ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>Registrar Desperdicio</span>
                        <span className="text-[8px] text-slate-500 block font-semibold">Reportar mermas o derretimiento</span>
                      </div>
                    </button>

                    <button
                      onClick={() => {
                        playAlertChime('warning');
                        setShowCerrarTurno(true);
                      }}
                      className={`w-full border font-bold p-3.5 rounded-xl flex items-center gap-3 transition text-xs cursor-pointer ${isDarkMode ? 'bg-red-955/10 hover:bg-red-955/20 border-red-500/20 hover:border-red-500/35 text-red-400' : 'bg-red-50 hover:bg-red-100 border-red-200 text-red-600'}`}
                    >
                      <span className="w-8 h-8 rounded-lg bg-red-500/10 text-red-400 flex items-center justify-center">🔒</span>
                      <div className="text-left">
                        <span className="block font-black uppercase text-[10px]">Cerrar Turno de Trabajo</span>
                        <span className={`text-[8px] block font-semibold ${isDarkMode ? 'text-slate-400/70' : 'text-slate-500'}`}>Arqueo y cuadre de caja final</span>
                      </div>
                    </button>
                  </div>
                </div>

              </div>

            </motion.div>
          )}

          {/* TAB 2: DETAILED SALES HISTORY */}
          {activeSubTab === 'sales' && (
            <motion.div
              key="sales-tab"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className={`border rounded-3xl p-5 shadow-lg space-y-4 transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}
            >
              <div className={`flex justify-between items-center pb-2.5 border-b ${isDarkMode ? 'border-slate-850' : 'border-slate-100'}`}>
                <div className="space-y-0.5">
                  <h3 className={`text-xs font-black uppercase tracking-wider flex items-center gap-2 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                    <Receipt className="w-4 h-4 text-sky-400" />
                    Ventas Realizadas en este Turno
                  </h3>
                  <p className="text-[10px] text-slate-400 font-semibold">Consulta, detalla o simula el tiquete de tus pedidos completados.</p>
                </div>
                <span className="font-mono text-[10px] font-black text-sky-400 bg-sky-500/10 px-2.5 py-1 rounded-lg">
                  {ventasShift.length} pedidos
                </span>
              </div>

              {ventasShift.length === 0 ? (
                <div className="py-20 text-center text-xs text-slate-500 italic space-y-2">
                  <ShoppingBag className="w-8 h-8 mx-auto text-slate-650" />
                  <p>Aún no has procesado ninguna venta en este turno.</p>
                  <button 
                    onClick={onGoToPOS}
                    className="text-[10px] text-sky-400 hover:underline font-black uppercase mt-1 inline-block"
                  >
                    Ir al POS e iniciar venta →
                  </button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className={`border-b text-slate-500 font-bold uppercase tracking-wider text-[10px] ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
                        <th className="py-3 px-2">Hora</th>
                        <th className="py-3 px-2">Pedido / Sabores</th>
                        <th className="py-3 px-2 text-center">Método</th>
                        <th className="py-3 px-2 text-right">Monto Final</th>
                        <th className="py-3 px-2 text-center">Tiquete</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${isDarkMode ? 'divide-slate-850/60' : 'divide-slate-150'}`}>
                      {ventasShift.map((v) => {
                        const dateStr = new Date(v.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                        // Aggregate items display
                        const itemsStr = v.items.map(it => `${it.sabor_nombre} ${it.tamano_nombre} x${it.cantidad}`).join(', ');
                        return (
                          <tr key={v.id} className="hover:bg-sky-500/5 transition duration-150">
                            <td className="py-3.5 px-2 font-mono text-slate-400 text-[11px]">
                              <div className="flex items-center gap-1.5">
                                <span 
                                  className={`w-2 h-2 rounded-full inline-block shrink-0 ${
                                    v.synced 
                                      ? 'bg-emerald-500 shadow-sm shadow-emerald-500/40' 
                                      : 'bg-amber-500 shadow-sm shadow-amber-500/40 animate-pulse'
                                  }`}
                                  title={v.synced ? 'Sincronizado en Supabase Cloud' : 'Guardado localmente en Dexie (pendiente de sincronización)'}
                                />
                                <span>{dateStr}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-2">
                              <span className={`font-bold block text-ellipsis overflow-hidden max-w-[280px] whitespace-nowrap ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{itemsStr}</span>
                              <span className="text-[10px] text-slate-500">Mesa/Pedido: {v.tipo_pedido}</span>
                            </td>
                            <td className="py-3.5 px-2 text-center">
                              <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                v.metodo_pago === 'Efectivo' 
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' 
                                  : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/10'
                              }`}>
                                {v.metodo_pago}
                              </span>
                            </td>
                            <td className="py-3.5 px-2 text-right font-black font-mono text-emerald-400">
                              ${v.total_final.toLocaleString()}
                            </td>
                            <td className="py-3.5 px-2 text-center">
                              <button
                                onClick={() => {
                                  playAlertChime('click');
                                  setSelectedVenta(v);
                                }}
                                className={`p-1.5 border rounded-lg transition inline-flex items-center gap-1 text-[10px] font-black uppercase cursor-pointer ${isDarkMode ? 'bg-slate-950 hover:bg-slate-850 border-slate-850 hover:border-slate-700 text-sky-400' : 'bg-slate-50 hover:bg-slate-100 border-slate-200 hover:border-slate-300 text-sky-600'}`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Detalle</span>
                              </button>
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

          {/* TAB 3: REGISTERED EVENTS AND WASTES LOGS */}
          {activeSubTab === 'logs' && (
            <motion.div
              key="logs-tab"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-6"
            >
              {/* Left Column: Registered wastes */}
              <div className={`border rounded-3xl p-5 shadow-md space-y-4 transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-2 text-red-400 pb-2 border-b border-slate-850">
                  <Trash2 className="w-4 h-4" />
                  Mermas de Insumos ({wastesShift.length})
                </h3>

                {wastesShift.length === 0 ? (
                  <p className="py-12 text-center text-xs text-slate-500 italic">No has registrado mermas en este turno.</p>
                ) : (
                  <div className="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                    {wastesShift.map((w) => (
                      <div key={w.id} className={`p-3 border rounded-2xl flex justify-between items-center gap-3 transition-all duration-300 ${isDarkMode ? 'bg-slate-950/40 border-slate-850/80' : 'bg-slate-50 border-slate-150'}`}>
                        <div className="truncate">
                          <strong className={`text-xs block ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{w.nombre}</strong>
                          <span className="text-[10px] text-slate-500">Motivo: {w.motivo} {w.observacion && `(${w.observacion})`}</span>
                        </div>
                        <span className="font-mono text-xs font-black text-red-400 bg-red-500/10 px-2 py-1 rounded-lg shrink-0">
                          -{w.cantidad} {w.unidad}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right Column: Cortesias registered */}
              <div className={`border rounded-3xl p-5 shadow-md space-y-4 transition-all duration-300 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'}`}>
                <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-2 text-amber-500 pb-2 border-b border-slate-850">
                  <Gift className="w-4 h-4" />
                  Vasos de Cortesía ({giftsShift.length})
                </h3>

                {giftsShift.length === 0 ? (
                  <p className="py-12 text-center text-xs text-slate-500 italic">No has obsequiado cortesías en este turno.</p>
                ) : (
                  <div className="space-y-2.5 max-h-[350px] overflow-y-auto pr-1">
                    {giftsShift.map((g) => (
                      <div key={g.id} className={`p-3 border rounded-2xl flex justify-between items-center gap-3 transition-all duration-300 ${isDarkMode ? 'bg-slate-950/40 border-slate-850/80' : 'bg-slate-50 border-slate-150'}`}>
                        <div className="truncate">
                          <strong className={`text-xs block ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{g.nombre}</strong>
                          <span className="text-[10px] text-slate-500">Beneficiario/Motivo: {g.motivo}</span>
                        </div>
                        <span className="font-mono text-xs font-black text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-lg shrink-0">
                          x{g.cantidad} vasos
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

        </AnimatePresence>

      </div>

      {/* --- INLINE INTERACTIVE DIGITAL RECEIPT VIEWER DIALOG --- */}
      <AnimatePresence>
        {selectedVenta && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-sm" id="receipt_viewer_modal">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-900 border border-slate-800 w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl"
            >
              {/* Receipt Header Banner */}
              <div className="bg-gradient-to-r from-sky-500 to-indigo-600 p-4 flex justify-between items-center">
                <span className="text-xs font-black uppercase tracking-widest text-white flex items-center gap-2">
                  <Receipt className="w-4 h-4" />
                  Tiquete Digital
                </span>
                <button 
                  onClick={() => {
                    playAlertChime('click');
                    setSelectedVenta(null);
                  }}
                  className="p-1 hover:bg-white/10 text-white rounded-lg transition cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Receipt paper simulator */}
              <div className="p-5 space-y-4">
                
                {/* Simulated print outline logo */}
                <div className="text-center space-y-1 py-1 border-b border-dashed border-slate-800">
                  <strong className="text-xs font-black uppercase tracking-widest text-sky-400">NEON SLUSHIES PARLOR</strong>
                  <span className="text-[9px] text-slate-500 block font-mono">ID de Venta: {selectedVenta.id}</span>
                  <span className="text-[9px] text-slate-500 block font-mono">Fecha: {new Date(selectedVenta.fecha).toLocaleString()}</span>
                </div>

                {/* Items loop */}
                <div className="space-y-3 font-mono text-[11px]">
                  {selectedVenta.items.map((it, idx) => (
                    <div key={idx} className="space-y-1 py-1 border-b border-slate-850/50">
                      <div className="flex justify-between items-start font-bold">
                        <span className="text-slate-300">{it.sabor_nombre} [{it.tamano_nombre.replace('tam-', '')}] x{it.cantidad}</span>
                        <span className="text-slate-200">${it.subtotal.toLocaleString()}</span>
                      </div>
                      
                      {/* Toppings loop if exist */}
                      {it.toppings && it.toppings.length > 0 && (
                        <div className="pl-3.5 space-y-0.5 text-[10px] text-slate-500">
                          {it.toppings.map((top, topIdx) => (
                            <div key={topIdx} className="flex justify-between">
                              <span>+ {top.nombre} x{top.cantidad}</span>
                              <span>${(top.precio * top.cantidad).toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Totals table */}
                <div className="space-y-1.5 font-mono text-[11px] pt-2">
                  <div className="flex justify-between text-slate-500">
                    <span>Monto Original:</span>
                    <span>${selectedVenta.total_original.toLocaleString()}</span>
                  </div>
                  {selectedVenta.descuento_aplicado > 0 && (
                    <div className="flex justify-between text-rose-400">
                      <span>Descuento Aplicado:</span>
                      <span>-${selectedVenta.descuento_aplicado.toLocaleString()}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-xs font-black text-emerald-400 border-t border-dashed border-slate-800 pt-2 text-[13px]">
                    <span>TOTAL PAGADO:</span>
                    <span>${selectedVenta.total_final.toLocaleString()}</span>
                  </div>
                </div>

                <div className="text-[10px] text-center text-slate-500 font-bold border-t border-slate-850/80 pt-3">
                  <span>Método: {selectedVenta.metodo_pago} | Cajero: {selectedVenta.empleado_nombre}</span>
                </div>

                {/* Simulation action button */}
                <button
                  onClick={simulateReceiptPrint}
                  disabled={simulatedPrinting}
                  className={`w-full font-black py-3 px-4 rounded-xl text-xs transition duration-300 flex items-center justify-center gap-2 cursor-pointer ${
                    simulatedPrinting
                      ? 'bg-slate-950 border border-slate-800 text-sky-400'
                      : 'bg-sky-500 hover:bg-sky-600 text-white shadow-md'
                  }`}
                >
                  <RefreshCw className={`w-4 h-4 ${simulatedPrinting ? 'animate-spin' : ''}`} />
                  <span>{simulatedPrinting ? 'Imprimiendo Tiquete Térmico...' : 'Imprimir Tiquete de Caja (Simulación)'}</span>
                </button>

              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* --- EXTERNAL CONTEXT MODALS --- */}
      <CortesiaModal
        isOpen={showCortesia}
        onClose={() => {
          playAlertChime('click');
          setShowCortesia(false);
        }}
        onSubmit={handleCreateCortesia}
        sabores={sabores}
        isDarkMode={isDarkMode}
      />

      <DesperdicioModal
        isOpen={showDesperdicio}
        onClose={() => {
          playAlertChime('click');
          setShowDesperdicio(false);
        }}
        onSubmit={handleCreateDesperdicio}
        inventarioInsumos={inventarioInsumos}
        isDarkMode={isDarkMode}
      />

      <CerrarTurnoModal
        isOpen={showCerrarTurno}
        onClose={() => {
          playAlertChime('click');
          setShowCerrarTurno(false);
        }}
        onSubmit={handleCloseShiftSubmit}
        shiftStats={shiftStats}
        isDarkMode={isDarkMode}
      />
    </div>
  );
}

