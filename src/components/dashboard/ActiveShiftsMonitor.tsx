/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion } from 'motion/react';
import { Clock, UserCheck, Activity } from 'lucide-react';
import { Turno } from '../../types';

interface ActiveShiftsMonitorProps {
  activeShifts: Turno[];
  shiftSalesMap: Record<string, number>;
  isDarkMode: boolean;
}

export function ActiveShiftsMonitor({ activeShifts, shiftSalesMap, isDarkMode }: ActiveShiftsMonitorProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.1 }}
      className={`border rounded-3xl p-6 shadow-xl transition-colors duration-300 ${
        isDarkMode 
          ? 'bg-slate-900/95 border-slate-800' 
          : 'bg-white border-slate-200 shadow-sm text-slate-900'
      }`}
      id="admin_active_shifts_component"
    >
      <h3 className={`text-xs font-black uppercase tracking-widest mb-4 flex items-center gap-2 border-b pb-3 ${
        isDarkMode ? 'text-slate-400 border-slate-850' : 'text-slate-500 border-slate-100'
      }`}>
        <Clock className="w-4 h-4 text-emerald-500 animate-pulse" />
        Turnos Activos en Tiempo Real ({activeShifts.length})
      </h3>

      {activeShifts.length === 0 ? (
        <div className={`py-6 text-center text-slate-500 text-xs rounded-2xl border flex flex-col items-center justify-center gap-2 ${
          isDarkMode 
            ? 'bg-slate-950/40 border-slate-850' 
            : 'bg-slate-50 border-slate-200/60'
        }`}>
          <Clock className="w-8 h-8 text-slate-400 mb-1" />
          <span>No hay empleados en turnos activos en este momento.</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {activeShifts.map((shift) => {
            const startTime = new Date(shift.fecha_inicio).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const shiftSalesSum = shiftSalesMap[shift.id] || 0;
            return (
              <motion.div
                key={shift.id}
                whileHover={{ scale: 1.01 }}
                className={`border rounded-2xl p-4 flex flex-col justify-between shadow-lg relative overflow-hidden group transition-all duration-300 ${
                  isDarkMode 
                    ? 'bg-slate-950/60 border-slate-850 text-white' 
                    : 'bg-slate-50/80 border-slate-200 text-slate-900'
                }`}
              >
                {/* Micro hover pulse glow */}
                <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-xl group-hover:bg-emerald-500/10 transition-all duration-300 -mr-6 -mt-6" />

                <div className="flex justify-between items-start relative z-10">
                  <div className="space-y-1">
                    <div className="text-xs font-black uppercase tracking-tight flex items-center gap-2">
                      <UserCheck className="w-4.5 h-4.5 text-emerald-500" />
                      <span className={isDarkMode ? 'text-white' : 'text-slate-800'}>{shift.empleado_nombre}</span>
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      Iniciado a las {startTime}
                    </div>
                  </div>
                  <span className="bg-emerald-500/15 text-emerald-600 border border-emerald-500/20 text-[9px] font-black uppercase px-2.5 py-0.5 rounded-full animate-pulse flex items-center gap-1">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" />
                    ACTIVO
                  </span>
                </div>

                <div className={`mt-5 pt-3.5 border-t flex justify-between items-center relative z-10 ${
                  isDarkMode ? 'border-slate-900/80' : 'border-slate-200/80'
                }`}>
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider flex items-center gap-1">
                    <Activity className="w-3.5 h-3.5" /> Ventas Turno:
                  </span>
                  <span className="text-base font-black text-emerald-600 font-mono">${shiftSalesSum.toLocaleString()}</span>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
