/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { AlertTriangle, ShieldCheck, RefreshCw } from 'lucide-react';
import { InventarioItem } from '../../types';
import { playAlertChime } from './utils/sound';

interface AlertsBoardProps {
  inventoryAlerts: InventarioItem[];
  syncQueueCount: number;
  unsyncedCount?: number;
  isOnline: boolean;
  onNavigate: (view: 'inventory') => void;
  onSync: () => void;
  isDarkMode: boolean;
  audioEnabled: boolean;
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 15 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 100 } },
};

export function AlertsBoard({
  inventoryAlerts,
  syncQueueCount,
  unsyncedCount,
  isOnline,
  onNavigate,
  onSync,
  isDarkMode,
  audioEnabled,
}: AlertsBoardProps) {
  const hasAlerts = inventoryAlerts.length > 0 || syncQueueCount > 0 || (unsyncedCount !== undefined && unsyncedCount > 0);
  const previousAlertCount = useRef(0);

  // Play a soft warning chime when alerts increase or populate
  useEffect(() => {
    const currentCount = inventoryAlerts.length + (syncQueueCount > 0 ? 1 : 0) + ((unsyncedCount !== undefined && unsyncedCount > 0) ? 1 : 0);
    if (audioEnabled && currentCount > previousAlertCount.current) {
      playAlertChime('warning');
    }
    previousAlertCount.current = currentCount;
  }, [inventoryAlerts.length, syncQueueCount, unsyncedCount, audioEnabled]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      className={`border rounded-3xl p-6 shadow-xl transition-colors duration-300 ${
        isDarkMode 
          ? 'bg-slate-900/95 border-slate-800' 
          : 'bg-white border-slate-200 shadow-sm text-slate-900'
      }`}
      id="admin_alerts_board_component"
    >
      <h3 className={`text-xs font-black uppercase tracking-widest mb-4 flex items-center gap-2 border-b pb-3 ${
        isDarkMode ? 'text-slate-400 border-slate-850' : 'text-slate-500 border-slate-100'
      }`}>
        <AlertTriangle className="w-4 h-4 text-amber-500 animate-pulse" />
        Notificaciones y Alertas Críticas
      </h3>

      {!hasAlerts ? (
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className={`py-6 text-center text-slate-500 text-xs flex flex-col items-center justify-center gap-2.5 rounded-2xl border ${
            isDarkMode 
              ? 'bg-slate-950/40 border-slate-850' 
              : 'bg-slate-50 border-slate-200/60'
          }`}
        >
          <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <span>Todos los insumos operan en niveles normales. No hay alertas pendientes.</span>
        </motion.div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="space-y-3"
          id="admin_alerts_list"
        >
          {/* Sync queue alert */}
          {syncQueueCount > 0 && (
            <motion.div
              variants={itemVariants}
              className="bg-amber-500/5 border border-amber-500/20 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center text-xs gap-4 shadow-sm"
            >
              <div className="flex items-center gap-3">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span>
                </span>
                <span className={isDarkMode ? 'text-slate-300' : 'text-slate-700'}>
                  Hay <strong className="text-amber-500 font-black">{syncQueueCount} registros locales</strong> pendientes de subir a la nube.
                </span>
              </div>
              <button
                onClick={onSync}
                disabled={!isOnline}
                className="w-full sm:w-auto bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-white border border-amber-500/20 text-[10px] font-black uppercase px-4 py-2.5 rounded-xl transition-all duration-300 cursor-pointer shadow-md flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sincronizar Ahora
              </button>
            </motion.div>
          )}

          {/* Unsynced records health check alert */}
          {unsyncedCount !== undefined && unsyncedCount > 0 && (
            <motion.div
              variants={itemVariants}
              className={`border rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center text-xs gap-4 shadow-sm ${
                unsyncedCount > 1000
                  ? 'bg-red-500/10 border-red-500/30 text-red-600'
                  : 'bg-amber-500/5 border-amber-500/20 text-amber-600'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="relative flex h-3 w-3">
                  <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
                    unsyncedCount > 1000 ? 'bg-red-400' : 'bg-amber-400'
                  }`}></span>
                  <span className={`relative inline-flex rounded-full h-3 w-3 ${
                    unsyncedCount > 1000 ? 'bg-red-500' : 'bg-amber-500'
                  }`}></span>
                </span>
                <span className={isDarkMode ? 'text-slate-300' : 'text-slate-700'}>
                  {unsyncedCount > 1000 ? (
                    <span>
                      <strong className="text-red-500 font-black font-mono">¡ALERTA CRÍTICA! {unsyncedCount.toLocaleString()} registros pendientes de sincronizar</strong> en la base de datos de la nube.
                    </span>
                  ) : (
                    <span>
                      Hay <strong className="text-amber-500 font-black font-mono">{unsyncedCount.toLocaleString()} registros pendientes de sincronizar</strong> con la base de datos de la nube.
                    </span>
                  )}
                </span>
              </div>
              <button
                onClick={onSync}
                disabled={!isOnline}
                className={`w-full sm:w-auto text-[10px] font-black uppercase px-4 py-2.5 rounded-xl transition-all duration-300 cursor-pointer shadow-md flex items-center justify-center gap-1.5 border ${
                  unsyncedCount > 1000
                    ? 'bg-red-500 text-white border-red-500/20 hover:bg-red-600'
                    : 'bg-amber-500/10 text-amber-500 border-amber-500/20 hover:bg-amber-500 hover:text-white'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sincronizar
              </button>
            </motion.div>
          )}

          {/* Stock inventory alerts */}
          {inventoryAlerts.map((item) => {
            const isCritical = item.cantidad_actual === 0 || item.cantidad_actual <= item.cantidad_minima / 2;
            const percentage = Math.min(100, Math.round((item.cantidad_actual / (item.cantidad_minima || 1)) * 100));

            return (
              <motion.div
                variants={itemVariants}
                key={item.id}
                className={`border rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center text-xs gap-4 transition shadow-sm ${
                  isCritical
                    ? 'bg-red-500/5 border-red-500/20 text-red-700'
                    : 'bg-amber-500/5 border-amber-500/20 text-amber-700'
                }`}
              >
                <div className="space-y-2 w-full sm:w-2/3">
                  <div className="font-black flex items-center gap-2 flex-wrap">
                    <span className={`text-sm font-bold ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{item.nombre}</span>
                    <span className={`text-[9px] px-2.5 py-0.5 rounded-full font-black uppercase tracking-wider border ${
                      isCritical
                        ? 'bg-red-500/10 text-red-500 border-red-500/20'
                        : 'bg-amber-500/10 text-amber-500 border-amber-500/20'
                    }`}>
                      {isCritical ? 'ALERTA CRÍTICA' : 'STOCK INSUFICIENTE'}
                    </span>
                  </div>
                  
                  {/* Stock Progress Bar */}
                  <div className="space-y-1">
                    <div className={`w-full h-1.5 rounded-full overflow-hidden border ${isDarkMode ? 'bg-slate-950/80 border-slate-800/40' : 'bg-slate-200 border-slate-300/40'}`}>
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          isCritical ? 'bg-red-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    <div className="text-[10px] text-slate-400 flex justify-between">
                      <span>Existencia: <strong className={isDarkMode ? 'text-white font-mono' : 'text-slate-800 font-mono'}>{item.cantidad_actual.toLocaleString()}</strong> / {item.cantidad_minima} {item.unidad}</span>
                      <span className="font-mono">{percentage}% del mínimo</span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => onNavigate('inventory')}
                  className={`w-full sm:w-auto font-black text-[10px] uppercase tracking-widest px-4 py-2.5 rounded-xl transition duration-300 cursor-pointer text-center border ${
                    isDarkMode 
                      ? 'bg-slate-950 hover:bg-slate-900 border-slate-800 text-slate-300 hover:text-white' 
                      : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Abastecer
                </button>
              </motion.div>
            );
          })}
        </motion.div>
      )}
    </motion.div>
  );
}
