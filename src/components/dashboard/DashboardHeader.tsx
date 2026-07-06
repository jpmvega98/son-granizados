/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { Shield, Activity, RefreshCw, LogOut, Sun, Moon, Volume2, VolumeX } from 'lucide-react';
import { User } from '../../types';
import NeonLogo from '../NeonLogo';

interface DashboardHeaderProps {
  user: User;
  isOnline: boolean;
  syncing: boolean;
  syncQueueCount: number;
  onSync: () => void;
  onLogout: () => void;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
}

export function DashboardHeader({
  user,
  isOnline,
  syncing,
  syncQueueCount,
  onSync,
  onLogout,
  isDarkMode,
  onToggleTheme,
  audioEnabled,
  onToggleAudio,
}: DashboardHeaderProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      className="space-y-4"
      id="dashboard_header_component"
    >
      {/* Breadcrumb Indicator */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2 text-[10px] uppercase font-black text-slate-500 tracking-widest">
          <span>Consola</span>
          <span>/</span>
          <span className="text-sky-400">Administración</span>
          <span>/</span>
          <span className={`transition-colors duration-300 ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>Resumen General</span>
        </div>

        {/* Dynamic Controls Row (Theme & Sound) */}
        <div className="flex items-center gap-2.5">
          {/* Audio Alert Toggle */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={onToggleAudio}
            className={`p-1.5 rounded-xl border transition-all duration-300 cursor-pointer flex items-center justify-center ${
              isDarkMode 
                ? 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700' 
                : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300 shadow-sm'
            }`}
            title={audioEnabled ? 'Desactivar Alertas Sonoras' : 'Activar Alertas Sonoras'}
          >
            {audioEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-500 animate-pulse" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-400" />
            )}
          </motion.button>

          {/* Theme Toggle Button */}
          <motion.button
            whileTap={{ scale: 0.9 }}
            onClick={onToggleTheme}
            className={`relative w-12 h-6 rounded-full transition-all duration-300 cursor-pointer border ${
              isDarkMode 
                ? 'bg-slate-900 border-slate-800' 
                : 'bg-slate-200 border-slate-300'
            }`}
            title={isDarkMode ? 'Cambiar a Modo Claro' : 'Cambiar a Modo Oscuro'}
          >
            <motion.div
              layout
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              className={`absolute top-0.5 w-4.5 h-4.5 rounded-full flex items-center justify-center shadow-md ${
                isDarkMode 
                  ? 'left-0.5 bg-sky-500 text-white' 
                  : 'left-6.5 bg-amber-500 text-slate-900'
              }`}
            >
              {isDarkMode ? (
                <Moon className="w-2.5 h-2.5" />
              ) : (
                <Sun className="w-2.5 h-2.5 text-white" />
              )}
            </motion.div>
          </motion.button>
        </div>
      </div>

      {/* Profile & Controls Banner */}
      <div className={`flex flex-col md:flex-row justify-between items-start md:items-center rounded-3xl p-6 gap-6 shadow-2xl relative overflow-hidden group transition-all duration-500 border ${
        isDarkMode 
          ? 'bg-slate-900/85 backdrop-blur-md border-slate-800/80 text-white' 
          : 'bg-white/95 backdrop-blur-md border-slate-200 text-slate-900'
      }`}>
        {/* Decorative background glow */}
        <div className={`absolute -top-24 -left-24 w-48 h-48 rounded-full blur-3xl group-hover:opacity-100 transition-opacity duration-500 ${
          isDarkMode ? 'bg-sky-500/10' : 'bg-sky-400/5'
        }`} />
        
        <div className="flex items-center gap-4 relative z-10">
          {/* Logo integrated INSIDE the panel as requested */}
          <NeonLogo size="xs" className="-my-8 -mx-6 shrink-0 hidden md:block max-w-[110px]" />
          
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl md:text-2xl font-black uppercase tracking-tight flex items-center gap-2">
                <span>Panel Operativo</span>
                <span className="text-sky-500 font-light">•</span>
                <span className={isDarkMode ? 'text-slate-300 font-bold' : 'text-slate-700 font-bold'}>{user.nombre}</span>
              </h2>
              <span className={`text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full flex items-center gap-1.5 shadow-sm border ${
                isDarkMode 
                  ? 'bg-sky-500/10 text-sky-400 border-sky-500/20' 
                  : 'bg-sky-50 text-sky-600 border-sky-100'
              }`}>
                <Shield className="w-3 h-3" /> Admin General
              </span>
            </div>
            <p className={`text-xs mt-1.5 flex items-center gap-1.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              <Activity className="w-3.5 h-3.5 text-sky-500" />
              Auditoría en tiempo real de ventas, inventarios y mermas operativas.
            </p>
          </div>
        </div>

        {/* Sync Controls & Actions */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto justify-start md:justify-end relative z-10">
          <div className={`flex items-center gap-2.5 px-3 py-2 rounded-2xl border text-xs font-semibold shadow-inner transition-colors duration-300 ${
            isDarkMode 
              ? 'bg-slate-950/80 border-slate-850 text-slate-300' 
              : 'bg-slate-50 border-slate-200/60 text-slate-600'
          }`}>
            <span className={`w-2.5 h-2.5 rounded-full ${isOnline ? 'bg-emerald-500 animate-pulse shadow-lg shadow-emerald-500/50' : 'bg-red-500 shadow-lg shadow-red-500/50'}`} />
            <span>{isOnline ? 'Red en Línea' : 'Sin Conexión (Offline)'}</span>
          </div>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onSync}
            disabled={syncing || !isOnline}
            className={`p-2.5 rounded-2xl transition-all duration-300 disabled:opacity-30 cursor-pointer flex items-center gap-2 text-xs font-bold shadow-lg border ${
              isDarkMode 
                ? 'bg-slate-950 hover:bg-slate-900 border-slate-800 hover:border-slate-750 text-slate-300 hover:text-white' 
                : 'bg-white hover:bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900'
            }`}
            title="Sincronizar base de datos local con la nube"
          >
            <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin text-sky-500' : 'text-slate-500'}`} />
            <span className="hidden sm:inline">Sincronizar</span>
            {syncQueueCount > 0 && (
              <span className="bg-amber-500 text-slate-950 text-[10px] font-black px-1.5 py-0.5 rounded-md">
                {syncQueueCount}
              </span>
            )}
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={onLogout}
            className="bg-red-500/10 hover:bg-red-500 border border-red-500/20 text-red-400 hover:text-white px-4 py-2.5 rounded-2xl transition-all duration-300 text-xs font-black uppercase tracking-wider cursor-pointer shadow-lg flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Cerrar Sesión</span>
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
