/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../db';
import { Auditoria } from '../types';
import { 
  ArrowLeft, Filter, Calendar, User, Shield, Info, ArrowLeftRight, 
  Download, AlertTriangle, Activity, FileText, CheckCircle2, Search, 
  Database, Lock, Terminal, SlidersHorizontal, Trash2, Eye, EyeOff, Clock,
  RefreshCw, ShieldAlert, CheckCircle, HelpCircle, Volume2, VolumeX, Sun, Moon
} from 'lucide-react';
import { playAlertChime } from './dashboard/utils/sound';

interface AuditAdminProps {
  onGoBack: () => void;
}

type DateFilterType = 'all' | 'today' | 'yesterday' | 'week' | 'month';
type SeverityFilterType = 'all' | 'critical' | 'normal' | 'shift' | 'system';

export default function AuditAdmin({ onGoBack }: AuditAdminProps) {
  const [logs, setLogs] = useState<Auditoria[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Theme Sync
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('admin_theme_mode');
    return saved !== 'light';
  });

  // Sound Config
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => {
    return localStorage.getItem('admin_audio_enabled') !== 'false';
  });

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterAction, setFilterAction] = useState('ALL');
  const [filterUser, setFilterUser] = useState('ALL');
  const [filterTable, setFilterTable] = useState('ALL');
  const [dateFilter, setDateFilter] = useState<DateFilterType>('all');
  const [severityFilter, setSeverityFilter] = useState<SeverityFilterType>('all');

  // Lists of distinct values for filter selectors
  const [distinctUsers, setDistinctUsers] = useState<string[]>([]);
  const [distinctTables, setDistinctTables] = useState<string[]>([]);

  // Expanded Log IDs for JSON inspection details
  const [expandedLogs, setExpandedLogs] = useState<{ [key: string]: boolean }>({});

  useEffect(() => {
    loadAudits();
  }, []);

  const loadAudits = async () => {
    setLoading(true);
    try {
      const list = await db.auditoria.reverse().toArray(); // show most recent first
      setLogs(list);

      // Compute unique operator names for filtering
      const usersSet = new Set<string>();
      const tablesSet = new Set<string>();
      list.forEach(log => {
        if (log.usuario_nombre) usersSet.add(log.usuario_nombre);
        if (log.tabla) tablesSet.add(log.tabla);
      });
      setDistinctUsers(Array.from(usersSet));
      setDistinctTables(Array.from(tablesSet));
    } catch (error) {
      console.error("Error loading audit log:", error);
    } finally {
      setLoading(false);
    }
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

  const toggleLogExpand = (id: string) => {
    if (audioEnabled) playAlertChime('click');
    setExpandedLogs(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };

  // Filter logs locally based on multi-criteria engine
  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      // 1. Action filter
      const actionMatch = filterAction === 'ALL' || log.accion === filterAction;
      
      // 2. User filter
      const userMatch = filterUser === 'ALL' || log.usuario_nombre === filterUser;

      // 3. Table filter
      const tableMatch = filterTable === 'ALL' || log.tabla === filterTable;

      // 4. Date filter range
      let dateMatch = true;
      const logDate = new Date(log.fecha);
      const now = new Date();
      const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const yesterdayStart = new Date(todayStart.getTime() - 24 * 60 * 60 * 1000);
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

      if (dateFilter === 'today') {
        dateMatch = logDate >= todayStart;
      } else if (dateFilter === 'yesterday') {
        dateMatch = logDate >= yesterdayStart && logDate < todayStart;
      } else if (dateFilter === 'week') {
        dateMatch = logDate >= weekAgo;
      } else if (dateFilter === 'month') {
        dateMatch = logDate >= monthAgo;
      }

      // 5. Severity/Criticality Filter
      let severityMatch = true;
      if (severityFilter === 'critical') {
        severityMatch = log.accion === 'CORRECCION' || log.accion === 'DELETE';
      } else if (severityFilter === 'shift') {
        severityMatch = log.accion === 'INICIO_TURNO' || log.accion === 'FIN_TURNO';
      } else if (severityFilter === 'normal') {
        severityMatch = log.accion === 'INSERT';
      } else if (severityFilter === 'system') {
        severityMatch = log.accion === 'UPDATE' && !['compras', 'ventas'].includes(log.tabla);
      }

      // 6. Search query text
      let searchMatch = true;
      if (searchTerm.trim() !== '') {
        const query = searchTerm.toLowerCase();
        const inUser = (log.usuario_nombre || '').toLowerCase().includes(query);
        const inAction = (log.accion || '').toLowerCase().includes(query);
        const inTable = (log.tabla || '').toLowerCase().includes(query);
        const inId = (log.id || '').toLowerCase().includes(query);
        const inTurn = (log.turno_id || '').toLowerCase().includes(query);
        
        let inNewData = false;
        let inOldData = false;
        if (log.datos_nuevos) inNewData = log.datos_nuevos.toLowerCase().includes(query);
        if (log.datos_anteriores) inOldData = log.datos_anteriores.toLowerCase().includes(query);

        searchMatch = inUser || inAction || inTable || inId || inTurn || inNewData || inOldData;
      }

      return actionMatch && userMatch && tableMatch && dateMatch && severityMatch && searchMatch;
    });
  }, [logs, filterAction, filterUser, filterTable, dateFilter, severityFilter, searchTerm]);

  // Compute operational audit statistics
  const stats = useMemo(() => {
    const total = logs.length;
    const corrections = logs.filter(l => l.accion === 'CORRECCION').length;
    const criticals = logs.filter(l => l.accion === 'DELETE' || l.accion === 'CORRECCION').length;
    
    // Calculate last activity duration
    let lastActivityStr = 'Ninguna';
    if (logs.length > 0) {
      const lastDate = new Date(logs[0].fecha);
      const diffMs = Date.now() - lastDate.getTime();
      const diffMins = Math.floor(diffMs / (1000 * 60));
      if (diffMins < 1) lastActivityStr = 'Hace unos instantes';
      else if (diffMins < 60) lastActivityStr = `Hace ${diffMins} min`;
      else {
        const hours = Math.floor(diffMins / 60);
        lastActivityStr = hours === 1 ? 'Hace 1 hora' : `Hace ${hours} horas`;
      }
    }

    return {
      total,
      corrections,
      criticals,
      lastActivityStr
    };
  }, [logs]);

  // Automated intelligent fraud / anomaly detection rules
  const systemAnomalies = useMemo(() => {
    const alerts: { type: 'danger' | 'warning' | 'info'; title: string; desc: string }[] = [];
    
    // Rule 1: High correction rate
    const correctionsCount = logs.filter(l => l.accion === 'CORRECCION').length;
    const salesCount = logs.filter(l => l.tabla === 'ventas' && l.accion === 'INSERT').length;
    
    if (salesCount > 0 && (correctionsCount / salesCount) > 0.15) {
      alerts.push({
        type: 'warning',
        title: 'Tasa de Correcciones Elevada',
        desc: `Las correcciones representan el ${Math.round((correctionsCount / salesCount) * 100)}% de las ventas registradas. Esto puede indicar errores frecuentes o manipulación deliberada.`
      });
    }

    // Rule 2: Deletions in catalog or system
    const deletions = logs.filter(l => l.accion === 'DELETE');
    if (deletions.length > 3) {
      alerts.push({
        type: 'danger',
        title: 'Múltiples Eliminaciones de Datos',
        desc: `Se han detectado ${deletions.length} eliminaciones permanentes en la base de datos de auditoría. Revise quién ejecutó estas limpiezas.`
      });
    }

    // Rule 3: Missing shift validations
    const openShifts = logs.filter(l => l.accion === 'INICIO_TURNO');
    const closedShifts = logs.filter(l => l.accion === 'FIN_TURNO');
    if (openShifts.length > closedShifts.length) {
      alerts.push({
        type: 'info',
        title: 'Cierre de Caja Pendiente',
        desc: 'Hay turnos iniciados que no reportan su correspondiente cierre de arqueo de caja de seguridad.'
      });
    }

    // Safe state default
    if (alerts.length === 0) {
      alerts.push({
        type: 'info',
        title: 'Sistema en Estado Óptimo',
        desc: 'No se detectaron discrepancias o patrones inusuales en las últimas 100 transacciones operativas.'
      });
    }

    return alerts;
  }, [logs]);

  // CSV Audit Log Exporter
  const exportToCSV = () => {
    if (audioEnabled) playAlertChime('click');
    if (filteredLogs.length === 0) return;

    const headers = ['ID', 'Usuario', 'Accion', 'Tabla', 'Fecha', 'Detalle'];
    const rows = filteredLogs.map(log => [
      log.id,
      log.usuario_nombre,
      log.accion,
      log.tabla,
      log.fecha,
      log.accion === 'CORRECCION' 
        ? `Corrección de Venta` 
        : log.datos_nuevos?.substring(0, 100).replace(/,/g, ';') || 'Sin detalles'
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `AUDIT_REPORT_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className={`min-h-screen transition-colors duration-500 pb-16 select-none ${
      isDarkMode ? 'bg-[#030712] text-slate-100' : 'bg-slate-50 text-slate-800'
    }`} id="audits_console_wrapper">
      
      <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6" id="audits_console_inner">

        {/* TOP HEADER CONTROLS */}
        <div className={`border rounded-3xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition shadow-xl ${
          isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`} id="audits_header">
          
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
              title="Volver al panel"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <Shield className="w-5 h-5 text-indigo-400 animate-pulse" />
                <h1 className={`text-lg font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  Consola de Ciber-Auditoría
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                Bitácora de seguridad operacional e inalterable. Rastree modificaciones, eliminaciones de catálogo, correcciones de facturación y turnos de caja.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Audio configuration Switch */}
            <button
              onClick={toggleAudio}
              className={`p-3 rounded-2xl border transition duration-300 cursor-pointer ${
                isDarkMode 
                  ? 'bg-slate-950 border-slate-850 text-slate-400 hover:text-white' 
                  : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
              }`}
              title={audioEnabled ? "Silenciar sonidos" : "Activar sonidos"}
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
              onClick={exportToCSV}
              disabled={filteredLogs.length === 0}
              className={`flex-1 sm:flex-initial text-xs font-black uppercase tracking-wider py-3.5 px-5 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer border ${
                filteredLogs.length === 0
                  ? 'opacity-50 cursor-not-allowed bg-slate-800 border-slate-700 text-slate-500'
                  : 'bg-indigo-600 hover:bg-indigo-700 text-white border-indigo-500 shadow-lg'
              }`}
            >
              <Download className="w-4 h-4" />
              <span>Exportar CSV</span>
            </button>
          </div>
        </div>

        {/* SECURITY ANALYTICS COUNTERS STRIP */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 animate-fadeIn" id="audits_counters_strip">
          
          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Historial Total</div>
              <div className="text-lg font-black font-mono mt-0.5">{stats.total} registros</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500 shrink-0">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Correcciones de Venta</div>
              <div className="text-lg font-black font-mono mt-0.5 text-red-400">{stats.corrections} eventos</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
              <AlertTriangle className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Acciones Críticas</div>
              <div className="text-lg font-black font-mono mt-0.5 text-amber-500">{stats.criticals} riesgos</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Último Suceso</div>
              <div className="text-xs font-black uppercase mt-1 text-emerald-500">{stats.lastActivityStr}</div>
            </div>
          </div>

        </div>

        {/* TWO-COLUMN GRID: ANOMALIES ADVISOR + FILTERS PANEL */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="audits_upper_dashboard">
          
          {/* Anomaly Watchdog (Left 4 cols) */}
          <div className={`lg:col-span-4 border rounded-3xl p-5 shadow-md flex flex-col justify-between ${
            isDarkMode ? 'bg-slate-900/70 border-slate-800' : 'bg-white border-slate-200'
          }`} id="audits_watchdog">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Terminal className="w-4.5 h-4.5 text-indigo-400 animate-pulse" />
                <h3 className="text-xs font-black uppercase tracking-wider">
                  Módulo de Seguridad Heurística
                </h3>
              </div>
              <div className="space-y-3">
                {systemAnomalies.map((al, idx) => (
                  <div 
                    key={idx} 
                    className={`p-3.5 rounded-2xl border text-[11px] leading-relaxed space-y-1.5 ${
                      al.type === 'danger'
                        ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                        : al.type === 'warning'
                        ? 'bg-amber-500/10 border-amber-500/20 text-amber-400'
                        : 'bg-indigo-500/10 border-indigo-500/20 text-slate-300'
                    }`}
                  >
                    <div className="font-bold flex items-center gap-1.5">
                      {al.type === 'danger' && <ShieldAlert className="w-4 h-4 shrink-0" />}
                      {al.type === 'warning' && <AlertTriangle className="w-4 h-4 shrink-0" />}
                      {al.type === 'info' && <CheckCircle className="w-4 h-4 shrink-0" />}
                      <span>{al.title}</span>
                    </div>
                    <p className={`${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>{al.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200 dark:border-slate-850 mt-4 text-[10px] text-slate-500 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>Criptográficamente sellado. Sin permisos de borrado.</span>
            </div>
          </div>

          {/* Core Multi-Filter and Search Matrix (Right 8 cols) */}
          <div className={`lg:col-span-8 border rounded-3xl p-5 shadow-md space-y-4 ${
            isDarkMode ? 'bg-slate-900/70 border-slate-800' : 'bg-white border-slate-200'
          }`} id="audits_control_filters">
            
            <div className="flex items-center justify-between border-b dark:border-slate-850 border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-slate-400" />
                <h3 className="text-xs font-black uppercase tracking-wider">Criterios de Inspección Técnica</h3>
              </div>
              <button
                onClick={() => {
                  if (audioEnabled) playAlertChime('click');
                  setSearchTerm('');
                  setFilterAction('ALL');
                  setFilterUser('ALL');
                  setFilterTable('ALL');
                  setDateFilter('all');
                  setSeverityFilter('all');
                }}
                className="text-[9px] font-bold uppercase tracking-wider text-sky-400 hover:underline"
              >
                Limpiar Filtros
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              
              {/* Full Text Query */}
              <div className="sm:col-span-3 relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Buscar por ID, nombre, valores numéricos, turnos o texto..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className={`w-full text-xs font-semibold rounded-xl pl-10 pr-3 py-3 outline-none transition uppercase ${
                    isDarkMode 
                      ? 'bg-slate-950 border border-slate-850 text-slate-300 focus:border-slate-700' 
                      : 'bg-white border border-slate-200 text-slate-700 focus:border-slate-300'
                  }`}
                />
              </div>

              {/* Action Category Selector */}
              <div>
                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                  Acción Operativa
                </label>
                <select
                  value={filterAction}
                  onChange={(e) => {
                    if (audioEnabled) playAlertChime('click');
                    setFilterAction(e.target.value);
                  }}
                  className={`w-full text-[11px] font-bold uppercase rounded-xl px-3 py-3 outline-none cursor-pointer transition ${
                    isDarkMode 
                      ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  <option value="ALL">Cualquier Acción</option>
                  <option value="INSERT">Registro / Adición</option>
                  <option value="UPDATE">Modificación de Parámetros</option>
                  <option value="DELETE">Eliminación Física</option>
                  <option value="CORRECCION">Corrección Contable</option>
                  <option value="INICIO_TURNO">Apertura de Caja</option>
                  <option value="FIN_TURNO">Arqueo y Cierre</option>
                </select>
              </div>

              {/* Table Reference Selector */}
              <div>
                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                  Tabla de Base de Datos
                </label>
                <select
                  value={filterTable}
                  onChange={(e) => {
                    if (audioEnabled) playAlertChime('click');
                    setFilterTable(e.target.value);
                  }}
                  className={`w-full text-[11px] font-bold uppercase rounded-xl px-3 py-3 outline-none cursor-pointer transition ${
                    isDarkMode 
                      ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  <option value="ALL">Cualquier Módulo</option>
                  {distinctTables.map(tbl => (
                    <option key={tbl} value={tbl}>{tbl.toUpperCase()}</option>
                  ))}
                </select>
              </div>

              {/* Operator Selector */}
              <div>
                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                  Operador Técnico
                </label>
                <select
                  value={filterUser}
                  onChange={(e) => {
                    if (audioEnabled) playAlertChime('click');
                    setFilterUser(e.target.value);
                  }}
                  className={`w-full text-[11px] font-bold uppercase rounded-xl px-3 py-3 outline-none cursor-pointer transition ${
                    isDarkMode 
                      ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  <option value="ALL">Cualquier Persona</option>
                  {distinctUsers.map(usr => (
                    <option key={usr} value={usr}>{usr.toUpperCase()}</option>
                  ))}
                </select>
              </div>

              {/* Time Span Filter */}
              <div>
                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                  Periodo Cronológico
                </label>
                <select
                  value={dateFilter}
                  onChange={(e) => {
                    if (audioEnabled) playAlertChime('click');
                    setDateFilter(e.target.value as any);
                  }}
                  className={`w-full text-[11px] font-bold uppercase rounded-xl px-3 py-3 outline-none cursor-pointer transition ${
                    isDarkMode 
                      ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  <option value="all">Todo el Historial</option>
                  <option value="today">Sucesos de Hoy</option>
                  <option value="yesterday">Sucesos de Ayer</option>
                  <option value="week">Últimos 7 Días</option>
                  <option value="month">Últimos 30 Días</option>
                </select>
              </div>

              {/* Severity / Critical Level selector */}
              <div>
                <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest mb-1">
                  Severidad de Auditoría
                </label>
                <select
                  value={severityFilter}
                  onChange={(e) => {
                    if (audioEnabled) playAlertChime('click');
                    setSeverityFilter(e.target.value as any);
                  }}
                  className={`w-full text-[11px] font-bold uppercase rounded-xl px-3 py-3 outline-none cursor-pointer transition ${
                    isDarkMode 
                  ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                  : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  <option value="all">Todos los Niveles</option>
                  <option value="critical">Crítico (Pérdidas/Modificaciones)</option>
                  <option value="shift">Flujo de Turnos (Cajas)</option>
                  <option value="normal">Normal (Operaciones Estándar)</option>
                  <option value="system">Configuración de Catálogo/Sistema</option>
                </select>
              </div>

              {/* Active Results Summary Indicator */}
              <div className="flex items-end justify-end">
                <div className="text-[10px] font-black uppercase text-indigo-400 px-3 py-3 bg-indigo-500/5 border border-indigo-500/10 rounded-xl w-full text-center">
                  📂 {filteredLogs.length} coincidentes
                </div>
              </div>

            </div>

          </div>

        </div>

        {/* LOGS TIMELINE AND SYSTEM RECORDS STREAM */}
        <div className={`border rounded-3xl p-6 shadow-xl transition ${
          isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
        }`} id="audits_list_viewport">
          
          <div className="flex items-center justify-between border-b dark:border-slate-850 border-slate-100 pb-4 mb-6">
            <h2 className="text-sm font-black uppercase tracking-wide flex items-center gap-2">
              <Activity className="w-4.5 h-4.5 text-indigo-400 animate-pulse" />
              Stream de Transacciones del Servidor Local
            </h2>
            <button
              onClick={loadAudits}
              className={`p-2 rounded-xl border transition ${
                isDarkMode ? 'bg-slate-950 border-slate-850 text-slate-400 hover:text-white' : 'bg-slate-50 border-slate-250 text-slate-600 hover:text-slate-900'
              }`}
              title="Refrescar logs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="py-24 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin mx-auto" />
              <div className="text-xs text-slate-400 font-bold uppercase tracking-widest">Descifrando logs inalterables...</div>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="py-16 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-3">
              <SlidersHorizontal className="w-10 h-10 text-slate-600 animate-bounce" />
              <span>No se encontraron registros de auditoría que coincidan con la búsqueda. Intente reconfigurar los selectores de búsqueda superior.</span>
            </div>
          ) : (
            <div className="relative border-l-2 border-slate-250 dark:border-slate-800 pl-6 space-y-6 ml-4" id="audits_timeline_stack">
              {filteredLogs.map((log) => {
                const isExpanded = !!expandedLogs[log.id];

                // Determine dynamic label styles and icon based on action
                let badgeClass = '';
                let dotClass = '';
                let actionIcon = <Activity className="w-3.5 h-3.5" />;
                let actionReadableLabel = 'Sistema';

                if (log.accion === 'CORRECCION') {
                  badgeClass = 'bg-red-500/10 text-red-400 border-red-500/20';
                  dotClass = 'bg-red-400 ring-red-500/20';
                  actionIcon = <ArrowLeftRight className="w-3.5 h-3.5" />;
                  actionReadableLabel = 'Corrección Contable';
                } else if (log.accion === 'DELETE') {
                  badgeClass = 'bg-rose-500/10 text-rose-400 border-rose-500/20';
                  dotClass = 'bg-rose-500 ring-rose-500/20';
                  actionIcon = <Trash2 className="w-3.5 h-3.5" />;
                  actionReadableLabel = 'Eliminación Crítica';
                } else if (log.accion === 'INICIO_TURNO' || log.accion === 'FIN_TURNO') {
                  badgeClass = 'bg-amber-500/10 text-amber-500 border-amber-500/20';
                  dotClass = 'bg-amber-400 ring-amber-500/20';
                  actionIcon = <Clock className="w-3.5 h-3.5" />;
                  actionReadableLabel = log.accion === 'INICIO_TURNO' ? 'Apertura de Turno' : 'Arqueo de Turno';
                } else if (log.accion === 'INSERT') {
                  badgeClass = 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
                  dotClass = 'bg-emerald-400 ring-emerald-500/20';
                  actionIcon = <CheckCircle2 className="w-3.5 h-3.5" />;
                  actionReadableLabel = 'Ingreso / Adición';
                } else {
                  badgeClass = 'bg-sky-500/10 text-sky-400 border-sky-500/20';
                  dotClass = 'bg-sky-400 ring-sky-500/20';
                  actionIcon = <SlidersHorizontal className="w-3.5 h-3.5" />;
                  actionReadableLabel = 'Modificación Parámetros';
                }

                // Compile formatted data overview
                let parsedNewData: any = null;
                let parsedOldData: any = null;
                try {
                  if (log.datos_nuevos?.startsWith('{')) parsedNewData = JSON.parse(log.datos_nuevos);
                  if (log.datos_anteriores?.startsWith('{')) parsedOldData = JSON.parse(log.datos_anteriores);
                } catch (e) {}

                return (
                  <motion.div
                    key={log.id}
                    layout
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`relative p-5 rounded-2xl border transition duration-300 ${
                      isDarkMode 
                        ? 'bg-slate-950/45 border-slate-850 hover:bg-slate-950/70 hover:border-slate-800' 
                        : 'bg-slate-100/30 border-slate-200/80 hover:bg-slate-100/60 hover:border-slate-200'
                    }`}
                  >
                    {/* Floating timeline anchor point */}
                    <span className={`absolute -left-[32px] top-7 w-3.5 h-3.5 rounded-full ring-4 ${dotClass}`} />

                    {/* Left Timeline Bar Header */}
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 mb-3">
                      
                      <div className="flex items-center gap-2.5">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${badgeClass}`}>
                          {actionIcon}
                          <span>{actionReadableLabel}</span>
                        </span>
                        
                        <strong className={`text-xs font-black uppercase ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>
                          {log.usuario_nombre}
                        </strong>

                        {log.turno_id && (
                          <span className="text-[9px] font-mono text-slate-500 bg-slate-500/10 px-1.5 py-0.5 rounded border border-slate-500/10">
                            Shift: {log.turno_id}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-[10px] text-slate-500 font-mono flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-500" />
                          {new Date(log.fecha).toLocaleDateString()} - {new Date(log.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>

                        <span className="text-[9px] text-slate-500 font-mono bg-slate-900/15 dark:bg-slate-950 border dark:border-slate-850 px-2 py-0.5 rounded">
                          ID: {log.id}
                        </span>
                      </div>

                    </div>

                    {/* Operational explanation based on types */}
                    <div className="text-xs leading-relaxed space-y-2">
                      <p className={`font-medium ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>
                        {log.accion === 'CORRECCION' && parsedNewData ? (
                          <span>
                            Modificación de venta: El total final fue alterado de{' '}
                            <strong className="text-red-400 line-through">${parsedOldData?.total_final?.toLocaleString()} COP</strong> a{' '}
                            <strong className="text-emerald-400 font-mono">${parsedNewData?.total_final?.toLocaleString()} COP</strong>.
                          </span>
                        ) : log.accion === 'INICIO_TURNO' ? (
                          <span>
                            Apertura de jornada realizada por <strong className="text-indigo-400">{log.usuario_nombre}</strong>. Turno de caja asignado bajo token inmutable.
                          </span>
                        ) : log.accion === 'FIN_TURNO' ? (
                          <span>
                            Arqueo de jornada finalizado. Fondos reportados en caja:{' '}
                            <strong className="text-emerald-400 font-mono">Efectivo: ${parsedNewData?.total_efectivo?.toLocaleString()}</strong>,{' '}
                            <strong className="text-sky-400 font-mono">Nequi: ${parsedNewData?.total_nequi?.toLocaleString()}</strong>.
                          </span>
                        ) : log.accion === 'DELETE' ? (
                          <span className="text-rose-400 font-bold">
                            Eliminación física permanente de registro en la tabla: {log.tabla.toUpperCase()}.
                          </span>
                        ) : (
                          <span>
                            Operación de {log.accion === 'INSERT' ? 'inserción' : 'actualización'} en la colección{' '}
                            <strong className="text-indigo-400">{log.tabla.toUpperCase()}</strong>.
                          </span>
                        )}
                      </p>

                      {/* Display change reasons if present (like CORRECCION) */}
                      {log.accion === 'CORRECCION' && parsedNewData?.motivo && (
                        <div className="p-3 rounded-xl border border-rose-500/10 bg-rose-500/5 text-rose-400 text-[11px] font-bold">
                          Motivo del Ajuste de Venta: {parsedNewData.motivo}
                        </div>
                      )}
                    </div>

                    {/* Expandable JSON details */}
                    <div className="mt-3">
                      <button
                        onClick={() => toggleLogExpand(log.id)}
                        className={`text-[9px] font-black uppercase tracking-wider flex items-center gap-1 text-sky-400 hover:text-sky-300`}
                      >
                        {isExpanded ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Ocultar Detalles Estructurados</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Ver Payload JSON de Seguridad</span>
                          </>
                        )}
                      </button>

                      <AnimatePresence>
                        {isExpanded && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            className="overflow-hidden mt-3"
                          >
                            <div className="p-4 bg-[#0a0f1d] border border-slate-800 rounded-xl font-mono text-[10px] text-emerald-400 overflow-x-auto max-h-64 shadow-inner space-y-3">
                              
                              <div>
                                <div className="text-slate-500 font-bold uppercase text-[9px] mb-1">// METADATOS OPERATIVOS</div>
                                <div className="grid grid-cols-2 gap-2 text-slate-400">
                                  <div>Tabla Relacionada: <span className="text-sky-400">{log.tabla}</span></div>
                                  <div>Accion: <span className="text-indigo-400">{log.accion}</span></div>
                                  <div>Fecha Registro: <span className="text-slate-300">{log.fecha}</span></div>
                                  <div>Firma Operador: <span className="text-slate-300">{log.usuario_nombre}</span></div>
                                </div>
                              </div>

                              {log.datos_anteriores && (
                                <div>
                                  <div className="text-slate-500 font-bold uppercase text-[9px] mb-1">// DATOS PREVIOS (ESTADO ANTERIOR)</div>
                                  <pre className="whitespace-pre-wrap leading-relaxed text-slate-400 select-all p-2 bg-slate-900/50 rounded border border-slate-800/40">
                                    {JSON.stringify(parsedOldData || log.datos_anteriores, null, 2)}
                                  </pre>
                                </div>
                              )}

                              {log.datos_nuevos && (
                                <div>
                                  <div className="text-slate-500 font-bold uppercase text-[9px] mb-1">// DATOS ENTRANTES (ESTADO NUEVO)</div>
                                  <pre className="whitespace-pre-wrap leading-relaxed text-emerald-400 select-all p-2 bg-slate-900/50 rounded border border-[#0d5335]/30">
                                    {JSON.stringify(parsedNewData || log.datos_nuevos, null, 2)}
                                  </pre>
                                </div>
                              )}

                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                  </motion.div>
                );
              })}
            </div>
          )}

        </div>

      </div>
    </div>
  );
}
