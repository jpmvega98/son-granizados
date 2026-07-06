/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { TrendingUp, Sparkle, Coins, Smartphone, CreditCard, AlertTriangle, Activity } from 'lucide-react';
import { DashboardStats } from './types';

interface StatsBentoGridProps {
  stats: DashboardStats;
  isDarkMode: boolean;
}

// Simple native number formatter
function formatMoney(value: number): string {
  return '$' + value.toLocaleString();
}

/**
 * Custom Counter effect compatible with React 19.
 */
function AnimatedCounter({ endValue }: { endValue: number }) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let start = 0;
    const duration = 1200; // ms
    const startTime = performance.now();

    let animationFrameId: number;

    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Ease out quad
      const easeProgress = progress * (2 - progress);
      const current = Math.floor(easeProgress * endValue);
      
      setDisplayValue(current);

      if (progress < 1) {
        animationFrameId = requestAnimationFrame(animate);
      } else {
        setDisplayValue(endValue);
      }
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
    };
  }, [endValue]);

  return <span className="font-mono">{formatMoney(displayValue)}</span>;
}

export function StatsBentoGrid({ stats, isDarkMode }: StatsBentoGridProps) {
  const { salesToday, salesTodayBreakdown, desperdiciosCount, recentSales, orderTypeBreakdown } = stats;

  // Memoized financial calculations to satisfy 'useMemo/useCallback en cálculos financieros'
  const totals = useMemo(() => {
    const totalBreakdown = Object.values(salesTodayBreakdown).reduce((a, b) => a + b, 0) || 1;
    
    return {
      pctEfectivo: Math.round((salesTodayBreakdown.efectivo / totalBreakdown) * 100),
      pctNequi: Math.round((salesTodayBreakdown.nequi / totalBreakdown) * 100),
      pctTransferencia: Math.round((salesTodayBreakdown.transferencia / totalBreakdown) * 100),
      pctOtro: Math.round((salesTodayBreakdown.otro / totalBreakdown) * 100)
    };
  }, [salesTodayBreakdown]);

  // Memoized calculation for the Recharts graph data structure
  const chartData = useMemo(() => {
    return [...recentSales]
      .reverse()
      .map((sale) => {
        const time = new Date(sale.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return {
          name: time,
          monto: sale.total_final,
          tipo: sale.tipo_pedido
        };
      });
  }, [recentSales]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 animate-fadeIn" id="dashboard_stats_grid">
      {/* LEFT COLUMN: KPI blocks (Ventas, Canales, Mermas) - takes 2 cols on LG */}
      <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* KPI 1: Ventas Hoy with Animated Counter and Gradient Accent */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
          whileHover={{ y: -4 }}
          className={`border rounded-3xl p-6 relative overflow-hidden group shadow-xl transition-all duration-300 ${
            isDarkMode 
              ? 'bg-gradient-to-br from-slate-900 to-slate-950 border-slate-800/80 text-white' 
              : 'bg-white border-slate-200 text-slate-900 shadow-sm'
          }`}
        >
          {/* Animated cosmic flare back-glow */}
          <div className={`absolute top-0 right-0 w-36 h-36 rounded-full blur-2xl group-hover:opacity-100 transition-opacity duration-500 -mr-10 -mt-10 ${
            isDarkMode ? 'bg-sky-500/10' : 'bg-sky-500/5'
          }`} />
          
          <div className="relative z-10 flex flex-col justify-between h-full">
            <div>
              <span className="text-[10px] uppercase font-black text-slate-500 tracking-widest flex items-center gap-1.5">
                <Sparkle className="w-3.5 h-3.5 text-sky-500 animate-spin" style={{ animationDuration: '8s' }} /> Ventas de Hoy (Total)
              </span>
              <div className={`text-3xl md:text-4xl font-black mt-4 tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>
                <AnimatedCounter endValue={salesToday} />
              </div>
            </div>
            
            <p className={`text-[10px] mt-6 flex items-center gap-1.5 py-1.5 px-3 rounded-full border self-start ${
              isDarkMode 
                ? 'bg-slate-950/40 border-slate-850 text-slate-400' 
                : 'bg-slate-50 border-slate-200/80 text-slate-500'
            }`}>
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping" />
              Sincronizado y actualizado localmente
            </p>
          </div>
        </motion.div>

        {/* KPI 2: Mermas & Desperdicios */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          whileHover={{ y: -4 }}
          className={`border rounded-3xl p-6 relative overflow-hidden group shadow-xl transition-all duration-300 ${
            isDarkMode 
              ? 'bg-slate-900/90 border-slate-800/80' 
              : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <div className={`absolute top-0 right-0 w-36 h-36 rounded-full blur-2xl group-hover:opacity-100 transition-opacity duration-500 -mr-10 -mt-10 ${
            isDarkMode ? 'bg-red-500/5' : 'bg-red-500/3'
          }`} />
          
          <div className="relative z-10 flex flex-col justify-between h-full">
            <div>
              <span className="text-[10px] uppercase font-black text-slate-500 tracking-widest flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-red-500" /> Desperdicios y Bajas
              </span>
              <div className="text-3xl md:text-4xl font-black text-red-500 mt-4 tracking-tight">
                <span className="font-mono">{desperdiciosCount}</span>
                <span className="text-xs text-slate-400 ml-2 font-normal">registros</span>
              </div>
            </div>
            
            <p className={`text-[10px] mt-6 flex items-center gap-1.5 py-1.5 px-3 rounded-full border self-start ${
              isDarkMode 
                ? 'bg-slate-950/40 border-slate-850 text-slate-400' 
                : 'bg-slate-50 border-slate-200/80 text-slate-500'
            }`}>
              <span className="w-1.5 h-1.5 bg-red-400 rounded-full" />
              Requiere revisión de mermas
            </p>
          </div>
        </motion.div>

        {/* KPI 3: Canales de Pago Breakdown Progress indicators */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4, delay: 0.2 }}
          className={`border rounded-3xl p-6 md:col-span-2 shadow-xl transition-all duration-300 ${
            isDarkMode 
              ? 'bg-slate-900/90 border-slate-800/80' 
              : 'bg-white border-slate-200 shadow-sm'
          }`}
        >
          <span className="text-[10px] uppercase font-black text-slate-500 tracking-widest flex items-center gap-1.5 mb-4">
            <Coins className="w-3.5 h-3.5 text-violet-500" /> Distribución de Canales de Pago
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Efectivo */}
            <div className={`space-y-1.5 p-3 rounded-2xl border transition-all duration-300 ${
              isDarkMode 
                ? 'bg-slate-950/40 border-slate-850' 
                : 'bg-slate-50 border-slate-200/60'
            }`}>
              <div className="flex justify-between items-center text-[10px] text-slate-500 font-bold uppercase">
                <span className="flex items-center gap-1.5"><Coins className="w-3.5 h-3.5 text-emerald-500" /> Efectivo</span>
                <span className={`font-mono ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{totals.pctEfectivo}%</span>
              </div>
              <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-900' : 'bg-slate-200'}`}>
                <div className="bg-emerald-500 h-full rounded-full transition-all duration-1000" style={{ width: `${totals.pctEfectivo}%` }} />
              </div>
              <div className={`text-xs font-bold mt-1 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{formatMoney(salesTodayBreakdown.efectivo)}</div>
            </div>

            {/* Nequi */}
            <div className={`space-y-1.5 p-3 rounded-2xl border transition-all duration-300 ${
              isDarkMode 
                ? 'bg-slate-950/40 border-slate-850' 
                : 'bg-slate-50 border-slate-200/60'
            }`}>
              <div className="flex justify-between items-center text-[10px] text-slate-500 font-bold uppercase">
                <span className="flex items-center gap-1.5"><Smartphone className="w-3.5 h-3.5 text-fuchsia-500" /> Nequi</span>
                <span className={`font-mono ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{totals.pctNequi}%</span>
              </div>
              <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-900' : 'bg-slate-200'}`}>
                <div className="bg-fuchsia-500 h-full rounded-full transition-all duration-1000" style={{ width: `${totals.pctNequi}%` }} />
              </div>
              <div className={`text-xs font-bold mt-1 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{formatMoney(salesTodayBreakdown.nequi)}</div>
            </div>

            {/* Transferencia */}
            <div className={`space-y-1.5 p-3 rounded-2xl border transition-all duration-300 ${
              isDarkMode 
                ? 'bg-slate-950/40 border-slate-850' 
                : 'bg-slate-50 border-slate-200/60'
            }`}>
              <div className="flex justify-between items-center text-[10px] text-slate-500 font-bold uppercase">
                <span className="flex items-center gap-1.5"><CreditCard className="w-3.5 h-3.5 text-sky-500" /> Transferencia</span>
                <span className={`font-mono ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{totals.pctTransferencia}%</span>
              </div>
              <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-900' : 'bg-slate-200'}`}>
                <div className="bg-sky-500 h-full rounded-full transition-all duration-1000" style={{ width: `${totals.pctTransferencia}%` }} />
              </div>
              <div className={`text-xs font-bold mt-1 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{formatMoney(salesTodayBreakdown.transferencia)}</div>
            </div>

            {/* Otro */}
            <div className={`space-y-1.5 p-3 rounded-2xl border transition-all duration-300 ${
              isDarkMode 
                ? 'bg-slate-950/40 border-slate-850' 
                : 'bg-slate-50 border-slate-200/60'
            }`}>
              <div className="flex justify-between items-center text-[10px] text-slate-500 font-bold uppercase">
                <span className="flex items-center gap-1.5"><Coins className="w-3.5 h-3.5 text-slate-400" /> Otros / Tarjetas</span>
                <span className={`font-mono ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{totals.pctOtro}%</span>
              </div>
              <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-900' : 'bg-slate-200'}`}>
                <div className="bg-slate-400 h-full rounded-full transition-all duration-1000" style={{ width: `${totals.pctOtro}%` }} />
              </div>
              <div className={`text-xs font-bold mt-1 ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{formatMoney(salesTodayBreakdown.otro)}</div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* RIGHT COLUMN: Recharts Realtime Sales Chart - takes 1 col on LG */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4, delay: 0.3 }}
        className={`border rounded-3xl p-6 shadow-xl flex flex-col justify-between transition-all duration-300 ${
          isDarkMode 
            ? 'bg-slate-900/90 border-slate-800/80 text-white' 
            : 'bg-white border-slate-200 text-slate-900 shadow-sm'
        }`}
      >
        <div>
          <span className="text-[10px] uppercase font-black text-slate-500 tracking-widest flex items-center gap-1.5 mb-2">
            <Activity className="w-3.5 h-3.5 text-sky-500 animate-pulse" /> Curva de Ventas Recientes
          </span>
          <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>Fluctuación de ingresos de las últimas transacciones en caja.</p>
        </div>

        <div className="h-44 w-full mt-4" id="sales_recharts_container">
          {chartData.length === 0 ? (
            <div className={`h-full flex items-center justify-center text-xs font-bold uppercase rounded-2xl border ${
              isDarkMode 
                ? 'text-slate-600 bg-slate-950/40 border-slate-850/50' 
                : 'text-slate-400 bg-slate-50 border-slate-200'
            }`}>
              Sin datos para graficar
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                <defs>
                  <linearGradient id="montoGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0284c7" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? '#1e293b' : '#e2e8f0'} opacity={0.3} />
                <XAxis dataKey="name" stroke={isDarkMode ? '#64748b' : '#94a3b8'} fontSize={9} />
                <YAxis stroke={isDarkMode ? '#64748b' : '#94a3b8'} fontSize={9} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: isDarkMode ? 'rgba(15, 23, 42, 0.95)' : 'rgba(255, 255, 255, 0.95)',
                    border: isDarkMode ? '1px solid rgba(148, 163, 184, 0.15)' : '1px solid rgba(226, 232, 240, 0.8)',
                    borderRadius: '16px',
                    fontSize: '11px',
                    color: isDarkMode ? '#f8fafc' : '#0f172a',
                    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)',
                  }}
                  itemStyle={{ color: '#0284c7' }}
                />
                <Area
                  type="monotone"
                  dataKey="monto"
                  stroke="#0284c7"
                  strokeWidth={2}
                  fillOpacity={1}
                  fill="url(#montoGlow)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        <div className={`border-t pt-3 mt-4 flex justify-between items-center ${isDarkMode ? 'border-slate-850' : 'border-slate-200/80'}`}>
          <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Distribución de pedidos</span>
          <div className="flex gap-2 text-[10px]">
            <span className={`px-2 py-0.5 rounded-md ${isDarkMode ? 'bg-slate-950 text-slate-400' : 'bg-slate-50 text-slate-600 border border-slate-200/60'}`}>Local: <b>{orderTypeBreakdown.local}</b></span>
            <span className={`px-2 py-0.5 rounded-md ${isDarkMode ? 'bg-slate-950 text-slate-400' : 'bg-slate-50 text-slate-600 border border-slate-200/60'}`}>Llevar: <b>{orderTypeBreakdown.paraLlevar}</b></span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
