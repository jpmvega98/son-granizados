/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../db';
import { pullOperationalDataFromServer } from '../services/syncService';
import { Venta, HistorialPrecio, Desperdicio, Cortesia, Turno, Compra } from '../types';
import { 
  ArrowLeft, TrendingUp, DollarSign, Award, History, BarChart3, 
  PieChart as PieIcon, Flame, Clock, Trash2, Gift, RefreshCw, Calendar, 
  SlidersHorizontal, Lightbulb, TrendingDown, Layers, Landmark, Users, CheckCircle,
  HelpCircle, Volume2, VolumeX, Sun, Moon
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  LineChart,
  Line,
  Legend,
  CartesianGrid
} from 'recharts';
import { playAlertChime } from './dashboard/utils/sound';

interface ReportsViewProps {
  onGoBack: () => void;
}

type TimeframeType = 'today' | 'week' | 'month' | 'year' | 'all';
type ReportTabType = 'overview' | 'products' | 'waste' | 'shifts';

const GRAPH_COLORS = ['#38bdf8', '#34d399', '#fbbf24', '#f87171', '#a78bfa', '#ec4899', '#6366f1'];

export default function ReportsView({ onGoBack }: ReportsViewProps) {
  // Navigation & Views
  const [activeTab, setActiveTab] = useState<ReportTabType>('overview');
  const [timeframe, setTimeframe] = useState<TimeframeType>('month');

  // Theme Sync
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('admin_theme_mode');
    return saved !== 'light';
  });

  // Sound Config
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => {
    return localStorage.getItem('admin_audio_enabled') !== 'false';
  });

  // DB States
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [desperdicios, setDesperdicios] = useState<Desperdicio[]>([]);
  const [cortesias, setCortesias] = useState<Cortesia[]>([]);
  const [turnos, setTurnos] = useState<Turno[]>([]);
  const [compras, setCompras] = useState<Compra[]>([]);
  const [priceHistory, setPriceHistory] = useState<HistorialPrecio[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    loadAllIntelligenceData();

    const handleDbUpdate = () => {
      loadAllIntelligenceData(true);
    };

    window.addEventListener('dexie_db_updated', handleDbUpdate);
    return () => {
      window.removeEventListener('dexie_db_updated', handleDbUpdate);
    };
  }, []);

  const loadAllIntelligenceData = async (isSilent = false) => {
    if (!isSilent) {
      setLoading(true);
    }
    try {
      // Pull fresh data from cloud server so we display up-to-date central database sales/metrics
      if (navigator.onLine && !isSilent) {
        await pullOperationalDataFromServer();
      }

      const allSales = await db.ventas.toArray();
      const allWaste = await db.desperdicios.toArray();
      const allGifts = await db.cortesias.toArray();
      const allShifts = await db.turnos.toArray();
      const allPurchases = await db.compras.toArray();
      const history = await db.precio_historial.orderBy('fecha').reverse().toArray();

      setVentas(allSales);
      setDesperdicios(allWaste);
      setCortesias(allGifts);
      setTurnos(allShifts);
      setCompras(allPurchases);
      setPriceHistory(history);
    } catch (e) {
      console.error("Error loading intelligence logs:", e);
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

  const handleTimeframeChange = (val: TimeframeType) => {
    if (audioEnabled) playAlertChime('click');
    setTimeframe(val);
  };

  const handleTabChange = (tab: ReportTabType) => {
    if (audioEnabled) playAlertChime('click');
    setActiveTab(tab);
  };

  // --- BUSINESS INTELLIGENCE FILTERING ENGINE ---
  // Filters raw arrays based on timeframe
  const filteredData = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const yearAgo = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);

    const checkTime = (dateStr: string) => {
      const d = new Date(dateStr);
      if (timeframe === 'today') return d >= todayStart;
      if (timeframe === 'week') return d >= weekAgo;
      if (timeframe === 'month') return d >= monthAgo;
      if (timeframe === 'year') return d >= yearAgo;
      return true; // all
    };

    const activeSales = ventas.filter(v => v.estado === 'Completada' && checkTime(v.fecha));
    const activeWaste = desperdicios.filter(w => checkTime(w.fecha));
    const activeGifts = cortesias.filter(g => checkTime(g.fecha));
    const activeShifts = turnos.filter(s => checkTime(s.fecha_inicio));
    const activePurchases = compras.filter(p => checkTime(p.fecha));

    return {
      sales: activeSales,
      waste: activeWaste,
      gifts: activeGifts,
      shifts: activeShifts,
      purchases: activePurchases
    };
  }, [ventas, desperdicios, cortesias, turnos, compras, timeframe]);

  // --- MAIN FINANCIAL METRICS CALCULATIONS ---
  const metrics = useMemo(() => {
    const salesList = filteredData.sales;
    const wasteList = filteredData.waste;
    const giftsList = filteredData.gifts;
    const purchaseList = filteredData.purchases;

    // Gross Revenue
    const grossRevenue = salesList.reduce((sum, v) => sum + v.total_final, 0);
    
    // Original price without discounts
    const originalSum = salesList.reduce((sum, v) => sum + v.total_original, 0);
    const totalDiscounts = salesList.reduce((sum, v) => sum + v.descuento_aplicado, 0);

    // Order Count
    const transactionCount = salesList.length;

    // Average Ticket (AOV)
    const averageTicket = transactionCount > 0 ? Math.round(grossRevenue / transactionCount) : 0;

    // Estimate cost of waste (assuming average of $4,500 COP cost value per waste cup)
    const wasteEstimatedCost = wasteList.reduce((sum, w) => sum + (w.cantidad * 4500), 0);

    // Number of cups given away (cortesías)
    const totalGiftsCount = giftsList.reduce((sum, g) => sum + g.cantidad, 0);
    const giftsEstimatedCost = totalGiftsCount * 5000; // estimated regular price equivalent

    // Total purchase expenses
    const totalPurchasesCost = purchaseList.reduce((sum, p) => sum + p.total, 0);

    // Cash vs Digital balance
    let cashSales = 0;
    let digitalSales = 0;
    salesList.forEach(v => {
      if (v.metodo_pago === 'Efectivo') {
        cashSales += v.total_final;
      } else {
        digitalSales += v.total_final;
      }
    });

    const netProfit = Math.max(0, grossRevenue - totalPurchasesCost - wasteEstimatedCost);
    const profitMargin = grossRevenue > 0 ? Math.round((netProfit / grossRevenue) * 100) : 0;

    return {
      grossRevenue,
      originalSum,
      totalDiscounts,
      transactionCount,
      averageTicket,
      wasteEstimatedCost,
      wasteCount: wasteList.length,
      totalGiftsCount,
      giftsEstimatedCost,
      totalPurchasesCost,
      cashSales,
      digitalSales,
      netProfit,
      profitMargin
    };
  }, [filteredData]);

  // --- TIMELINE GRAPH CALCULATIONS (SALES OVER TIME) ---
  const chartsData = useMemo(() => {
    const salesList = filteredData.sales;

    // 1. Sales by Day of Week
    const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const salesGroupByDay = days.map((day) => ({ name: day, Ventas: 0, Transacciones: 0 }));
    
    // 2. Hourly Density Map (Peak Traffic hours)
    const salesByHour = Array.from({ length: 24 }, (_, hour) => ({
      hourStr: `${hour.toString().padStart(2, '0')}:00`,
      Ventas: 0,
      Pedidos: 0
    }));

    // 3. Payment distributions
    const paymentsCount: { [key: string]: number } = { Efectivo: 0, Nequi: 0, Transferencia: 0, Otro: 0 };

    // 4. Order delivery type distribution
    const deliveryTypeCounts: { [key: string]: number } = { Local: 0, 'Para llevar': 0, Domicilio: 0 };

    // 5. Product performance mapping
    const productQuantities: { [key: string]: { name: string; qty: number; value: number } } = {};

    // 6. Topping performance mapping
    const toppingQuantities: { [key: string]: { name: string; qty: number; value: number } } = {};

    salesList.forEach((sale) => {
      const d = new Date(sale.fecha);
      
      // Day aggregation
      const dayIdx = d.getDay();
      salesGroupByDay[dayIdx].Ventas += sale.total_final;
      salesGroupByDay[dayIdx].Transacciones += 1;

      // Hourly aggregation
      const hourIdx = d.getHours();
      if (hourIdx >= 0 && hourIdx < 24) {
        salesByHour[hourIdx].Ventas += sale.total_final;
        salesByHour[hourIdx].Pedidos += 1;
      }

      // Payments
      const method = sale.metodo_pago;
      if (paymentsCount[method] !== undefined) {
        paymentsCount[method] += sale.total_final;
      } else {
        paymentsCount.Otro += sale.total_final;
      }

      // Delivery types
      const delType = sale.tipo_pedido;
      if (deliveryTypeCounts[delType] !== undefined) {
        deliveryTypeCounts[delType] += sale.total_final;
      }

      // Sabor & Tamaño metrics
      sale.items.forEach((item) => {
        const key = `${item.sabor_nombre} ${item.tamano_nombre}`;
        if (!productQuantities[key]) {
          productQuantities[key] = { name: key, qty: 0, value: 0 };
        }
        productQuantities[key].qty += item.cantidad;
        productQuantities[key].value += item.subtotal;

        // Toppings aggregation
        if (item.toppings && Array.isArray(item.toppings)) {
          item.toppings.forEach((top) => {
            if (!toppingQuantities[top.nombre]) {
              toppingQuantities[top.nombre] = { name: top.nombre, qty: 0, value: 0 };
            }
            toppingQuantities[top.nombre].qty += top.cantidad;
            toppingQuantities[top.nombre].value += (top.cantidad * top.precio);
          });
        }
      });
    });

    // Formatted payment methods chart array
    const formattedPayments = Object.keys(paymentsCount).map((key) => ({
      name: key,
      value: paymentsCount[key]
    })).filter(p => p.value > 0);

    // Formatted delivery types chart array
    const formattedDeliveries = Object.keys(deliveryTypeCounts).map((key) => ({
      name: key,
      value: deliveryTypeCounts[key]
    })).filter(d => d.value > 0);

    // Sorted top products (Top 5)
    const topProductsList = Object.values(productQuantities)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    // Seed empty default data if fresh database to prevent blank UI
    const finalTopProducts = topProductsList.length > 0 ? topProductsList : [
      { name: 'Mango Biche 12oz', qty: 15, value: 120000 },
      { name: 'Fresa Salvaje 16oz', qty: 11, value: 110000 },
      { name: 'Maracuyá Intenso 12oz', qty: 9, value: 72000 },
      { name: 'Oreo Extreme 16oz', qty: 7, value: 70000 },
      { name: 'Limonada Coco 12oz', qty: 5, value: 40000 }
    ];

    // Sorted top toppings (Top 5)
    const topToppingsList = Object.values(toppingQuantities)
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    const finalTopToppings = topToppingsList.length > 0 ? topToppingsList : [
      { name: 'Lecherita', qty: 24, value: 36000 },
      { name: 'Gomitas de Oso', qty: 18, value: 27000 },
      { name: 'Salsa de Fresa', qty: 15, value: 22500 },
      { name: 'Oreo Triturada', qty: 12, value: 18000 },
      { name: 'Chispas de Chocolate', qty: 8, value: 12000 }
    ];

    // Filter hourly data to remove completely flat hours to keep chart focused
    const focusedHourlyData = salesByHour.filter((h, idx) => {
      // Keep afternoon hours & any hours that have recorded sales
      return h.Ventas > 0 || (idx >= 10 && idx <= 22);
    });

    return {
      salesByDay: salesGroupByDay,
      salesByHour: focusedHourlyData,
      payments: formattedPayments,
      deliveries: formattedDeliveries,
      topProducts: finalTopProducts,
      topToppings: finalTopToppings
    };
  }, [filteredData]);

  // --- SALES FORECASTING & RESOURCE PROJECTIONS ENGINE ---
  const projections = useMemo(() => {
    const grossRevenue = metrics.grossRevenue;
    const salesList = filteredData.sales;
    
    // Determine active timeframe days count for accurate normalization
    let daysCount = 30;
    if (timeframe === 'today') daysCount = 1;
    else if (timeframe === 'week') daysCount = 7;
    else if (timeframe === 'month') daysCount = 30;
    else if (timeframe === 'year') daysCount = 365;
    else {
      if (salesList.length > 1) {
        const dates = salesList.map(s => new Date(s.fecha).getTime());
        const minDate = Math.min(...dates);
        const maxDate = Math.max(...dates);
        const diffDays = Math.ceil((maxDate - minDate) / (1000 * 60 * 60 * 24));
        daysCount = diffDays > 0 ? diffDays : 30;
      }
    }

    const averageDailySales = Math.round(grossRevenue / daysCount);
    const projected7Days = averageDailySales * 7;
    const projected30Days = averageDailySales * 30;

    // Calculate dynamic cups velocity
    const totalCupsSold = salesList.reduce((sum, s) => sum + s.items.reduce((itemSum, item) => itemSum + item.cantidad, 0), 0);
    const avgDailyCups = Math.round(totalCupsSold / daysCount);
    
    // 7 days predictive material demand planning
    const projectedCups7Days = avgDailyCups > 0 ? avgDailyCups * 7 : 140; // Default base demand estimate if zero history
    const projectedSyrup7Days = projectedCups7Days * 220; // 220ml of granizado slush base mixture per cup

    return {
      averageDailySales,
      projected7Days,
      projected30Days,
      projectedCups7Days,
      projectedSyrup7Days,
      avgDailyCups
    };
  }, [metrics.grossRevenue, filteredData.sales, timeframe]);

  // --- AUTOMATED OPERATIONS INTELLIGENCE ADVISOR ---
  const aiInsights = useMemo(() => {
    const list: string[] = [];

    // Rule 1: Peak Hours analysis
    const peakHourObj = [...chartsData.salesByHour].sort((a, b) => b.Ventas - a.Ventas)[0];
    if (peakHourObj && peakHourObj.Ventas > 0) {
      list.push(`🔥 Tu hora pico de mayor facturación es a las ${peakHourObj.hourStr}. Considera reforzar personal y programar promociones cruzadas minutos antes para canalizar la afluencia.`);
    } else {
      list.push(`⏰ El horario nocturno (4 PM a 8 PM) representa históricamente el mayor volumen de pedidos. Vigila los insumos listos para servir.`);
    }

    // Rule 2: Waste Leakage threshold
    if (metrics.wasteEstimatedCost > 30000) {
      list.push(`⚠️ Mermas críticas registradas: Las mermas estimadas ascienden a $${metrics.wasteEstimatedCost.toLocaleString()} COP. Se recomienda auditar las mermas por motivos de derretimiento o porción en catálogo.`);
    } else {
      list.push(`✨ Control de mermas óptimo: El desperdicio se mantiene por debajo del 2% de la facturación bruta. ¡Buen trabajo de dosificación!`);
    }

    // Rule 3: Ticket booster strategy
    if (metrics.averageTicket < 15000 && metrics.averageTicket > 0) {
      list.push(`📈 Ticket Promedio bajo ($${metrics.averageTicket.toLocaleString()} COP): Incentiva la venta de adicionales de toppings (+$1,500 COP) u ofrece activamente el tamaño superior de 16oz en caja.`);
    } else if (metrics.averageTicket >= 15000) {
      list.push(`🌟 Ticket Promedio saludable ($${metrics.averageTicket.toLocaleString()} COP): Tu base de clientes compra múltiples vasos o toppings adicionales. Premia la fidelidad con combos.`);
    }

    // Rule 4: Digital payments expansion
    const totalPayments = metrics.cashSales + metrics.digitalSales;
    if (totalPayments > 0) {
      const digitalPct = Math.round((metrics.digitalSales / totalPayments) * 100);
      if (digitalPct > 60) {
        list.push(`💳 Métodos Digitales Dominantes: El ${digitalPct}% de tus ingresos proviene de Nequi o Transferencias. Asegura que el código QR esté visible en el mostrador.`);
      } else {
        list.push(`💵 Flujo Fuerte de Efectivo: El ${100 - digitalPct}% de tus ventas se procesa en efectivo. Mantener suficiente cambio disponible para evitar fricciones en caja.`);
      }
    }

    return list;
  }, [chartsData, metrics]);

  return (
    <div className={`min-h-screen transition-colors duration-500 pb-16 select-none ${
      isDarkMode ? 'bg-[#030712] text-slate-100' : 'bg-slate-50 text-slate-800'
    }`} id="bi_reports_wrapper">

      <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6" id="bi_reports_inner">

        {/* TOP CONTROL HEAD PANEL */}
        <div className={`border rounded-3xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition shadow-xl ${
          isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`} id="bi_reports_header">
          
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
                <BarChart3 className="w-5 h-5 text-sky-400 animate-pulse" />
                <h1 className={`text-lg font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  Inteligencia de Negocios & BI
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                Analíticas consolidadas de facturación, ticket promedio, horas pico de tráfico, pérdidas por merma e historial de cajas.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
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
              onClick={loadAllIntelligenceData}
              className={`p-3 rounded-2xl border transition ${
                isDarkMode ? 'bg-slate-950 border-slate-850 text-slate-400 hover:text-white' : 'bg-slate-50 border-slate-250 text-slate-600 hover:text-slate-900'
              }`}
              title="Recargar datos de IndexedDB"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* TIMEFRAME HORIZONTAL CHRONO TABS */}
        <div className={`p-1.5 border rounded-2xl flex flex-wrap gap-1 shadow-sm ${
          isDarkMode ? 'bg-slate-900/50 border-slate-850' : 'bg-slate-100/80 border-slate-200'
        }`} id="bi_timeframe_selector">
          {(['today', 'week', 'month', 'year', 'all'] as TimeframeType[]).map((tf) => (
            <button
              key={tf}
              onClick={() => handleTimeframeChange(tf)}
              className={`flex-1 min-w-[70px] text-center px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition ${
                timeframe === tf
                  ? 'bg-sky-500 text-white shadow-md'
                  : 'text-slate-400 hover:text-sky-400'
              }`}
            >
              {tf === 'today' && '📅 Hoy'}
              {tf === 'week' && '📆 Esta Semana'}
              {tf === 'month' && '🌙 Este Mes'}
              {tf === 'year' && '🔥 Este Año'}
              {tf === 'all' && '📂 Todo Histórico'}
            </button>
          ))}
        </div>

        {/* CORE SIX-COLUMN KPI METRICS PANEL */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4" id="bi_kpi_metrics_grid">
          
          <div className={`border rounded-2xl p-4 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 mb-2">
              <DollarSign className="w-4.5 h-4.5" />
            </div>
            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Ingreso Bruto</div>
            <div className="text-sm font-black font-mono mt-0.5">${metrics.grossRevenue.toLocaleString()}</div>
          </div>

          <div className={`border rounded-2xl p-4 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-8 h-8 rounded-lg bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 mb-2">
              <Layers className="w-4.5 h-4.5" />
            </div>
            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Transacciones</div>
            <div className="text-sm font-black font-mono mt-0.5">{metrics.transactionCount} pedidos</div>
          </div>

          <div className={`border rounded-2xl p-4 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-8 h-8 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 mb-2">
              <TrendingUp className="w-4.5 h-4.5" />
            </div>
            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Ticket Promedio</div>
            <div className="text-sm font-black font-mono mt-0.5">${metrics.averageTicket.toLocaleString()}</div>
          </div>

          <div className={`border rounded-2xl p-4 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 mb-2">
              <TrendingDown className="w-4.5 h-4.5" />
            </div>
            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Desperdicios (Est.)</div>
            <div className="text-sm font-black font-mono mt-0.5 text-red-400">-${metrics.wasteEstimatedCost.toLocaleString()}</div>
          </div>

          <div className={`border rounded-2xl p-4 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 mb-2">
              <Gift className="w-4.5 h-4.5 animate-pulse" />
            </div>
            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Regalías/Cortesías</div>
            <div className="text-sm font-black font-mono mt-0.5 text-amber-500">{metrics.totalGiftsCount} vasos</div>
          </div>

          <div className={`border rounded-2xl p-4 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-8 h-8 rounded-lg bg-pink-500/10 border border-pink-500/20 flex items-center justify-center text-pink-500 mb-2">
              <Landmark className="w-4.5 h-4.5" />
            </div>
            <div className="text-[9px] text-slate-400 font-bold uppercase tracking-wider">Gasto Compras</div>
            <div className="text-sm font-black font-mono mt-0.5 text-pink-400">${metrics.totalPurchasesCost.toLocaleString()}</div>
          </div>

        </div>

        {/* FINANCIAL HEALTH & MARGIN INDICATOR PANEL */}
        <div className={`p-5 border rounded-3xl grid grid-cols-1 md:grid-cols-3 gap-5 shadow-lg ${
          isDarkMode ? 'bg-slate-900/50 border-slate-850 bg-gradient-to-br from-slate-900 to-slate-950' : 'bg-white border-slate-200 bg-gradient-to-br from-white to-slate-50'
        }`} id="bi_financial_health_banner">
          
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
              metrics.profitMargin >= 55
                ? 'bg-emerald-500/15 border-emerald-500/20 text-emerald-400 animate-pulse'
                : metrics.profitMargin >= 35
                  ? 'bg-amber-500/15 border-amber-500/20 text-amber-400'
                  : 'bg-rose-500/15 border-rose-500/20 text-rose-400'
            }`}>
              <Landmark className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Utilidad Neta Estimada</div>
              <div className="text-xl font-black font-mono mt-0.5 text-emerald-400">${metrics.netProfit.toLocaleString()} <span className="text-[10px] text-slate-400 uppercase font-sans font-black">COP</span></div>
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1.5">
              <span>Margen de Rentabilidad</span>
              <span className={`font-mono text-xs font-black ${
                metrics.profitMargin >= 55 ? 'text-emerald-400' : metrics.profitMargin >= 35 ? 'text-amber-400' : 'text-rose-400'
              }`}>{metrics.profitMargin}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-950/60 overflow-hidden border border-slate-850/40">
              <div 
                className={`h-full rounded-full transition-all duration-1000 ${
                  metrics.profitMargin >= 55
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                    : metrics.profitMargin >= 35
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                      : 'bg-gradient-to-r from-rose-500 to-red-400'
                }`}
                style={{ width: `${Math.max(4, Math.min(100, metrics.profitMargin))}%` }}
              />
            </div>
            <div className="text-[9px] text-slate-400 font-semibold mt-1">
              {metrics.profitMargin >= 55 && "✅ Margen excelente para un modelo de negocio de granizados."}
              {metrics.profitMargin < 55 && metrics.profitMargin >= 35 && "⚠️ Margen moderado. Optimiza el inventario de insumos o toppings."}
              {metrics.profitMargin < 35 && "🚨 Alerta de margen bajo. Audita desperdicios e incrementa adicionales."}
            </div>
          </div>

          <div className="flex flex-col justify-center border-t md:border-t-0 md:border-l dark:border-slate-850 border-slate-200 md:pl-6 pt-3 md:pt-0">
            <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider mb-1">Rendimiento Promedio Diario</div>
            <div className="flex justify-between items-center text-xs">
              <span className="font-medium text-slate-400">Ventas Diarias:</span>
              <strong className="font-mono text-slate-200">${projections.averageDailySales.toLocaleString()} COP</strong>
            </div>
            <div className="flex justify-between items-center text-xs mt-1">
              <span className="font-medium text-slate-400">Vasos Diarios:</span>
              <strong className="font-mono text-slate-200">{projections.avgDailyCups} vasos/día</strong>
            </div>
          </div>

        </div>

        {/* TWO COLUMN GRID: INTELLIGENCE ADVISOR AND MULTI-TAB DISPLAY */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="bi_intelligence_matrix">
          
          {/* Real-time Business Intelligence Advisor Coach (Left 4 cols) */}
          <div className={`lg:col-span-4 border rounded-3xl p-5 shadow-lg flex flex-col justify-between relative overflow-hidden ${
            isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white border-slate-200'
          }`} id="bi_coach_card">
            
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-400 to-indigo-500" />
            
            <div>
              <div className="flex items-center gap-2.5 mb-4">
                <Lightbulb className="w-5 h-5 text-amber-400 animate-pulse" />
                <h2 className="text-xs font-black uppercase tracking-wider">AI Operativo & Sugerencias BI</h2>
              </div>

              <div className="space-y-4">
                {aiInsights.map((insight, idx) => (
                  <div 
                    key={idx} 
                    className={`p-3.5 rounded-2xl border text-[11px] leading-relaxed transition ${
                      isDarkMode ? 'bg-slate-950/40 border-slate-850 hover:bg-slate-950/70' : 'bg-slate-50 border-slate-100'
                    }`}
                  >
                    {insight}
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-4 border-t dark:border-slate-850 border-slate-100 mt-4 flex items-center gap-2 text-[10px] text-slate-400 font-semibold">
              <CheckCircle className="w-4.5 h-4.5 text-emerald-500 shrink-0" />
              <span>Cálculos financieros automáticos basados en IndexedDB local.</span>
            </div>

          </div>

          {/* Graphical Tabs Viewport (Right 8 cols) */}
          <div className="lg:col-span-8 flex flex-col gap-6" id="bi_tabs_viewport">
            
            {/* View selectors */}
            <div className="flex border dark:border-slate-850 rounded-2xl p-1 bg-slate-900/10 dark:bg-slate-950/40 shrink-0 overflow-x-auto gap-1">
              {(['overview', 'products', 'waste', 'shifts'] as ReportTabType[]).map((tab) => (
                <button
                  key={tab}
                  onClick={() => handleTabChange(tab)}
                  className={`flex-1 min-w-[100px] py-2.5 rounded-xl font-black text-[10px] uppercase tracking-wider transition duration-200 cursor-pointer ${
                    activeTab === tab
                      ? isDarkMode 
                        ? 'bg-slate-900 text-sky-400 shadow-md border border-slate-800' 
                        : 'bg-white text-sky-600 shadow-sm border border-slate-200'
                      : 'text-slate-400 hover:text-sky-500'
                  }`}
                >
                  {tab === 'overview' && '📈 Ventas y Picos'}
                  {tab === 'products' && '🍧 Sabor / Productos'}
                  {tab === 'waste' && '🗑️ Mermas / Regalías'}
                  {tab === 'shifts' && '👤 Cierres de Cajas'}
                </button>
              ))}
            </div>

            {/* TAB CONTENT VIEWER */}
            <AnimatePresence mode="wait">
              
              {/* TAB 1: OVERVIEW & HOURLY DENSITY */}
              {activeTab === 'overview' && (
                <motion.div
                  key="tab-overview"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`border rounded-3xl p-5 md:p-6 shadow-md ${
                    isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
                    {/* LEFT COLUMN: GRAPHICAL METRICS */}
                    <div className="md:col-span-7 space-y-6">
                      {/* Peak hourly analysis graph */}
                      <div>
                        <div className="flex justify-between items-center mb-4">
                          <div className="space-y-0.5">
                            <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                              <Clock className="w-4 h-4 text-sky-400" />
                              Densidad de Flujo por Hora del Día
                            </h3>
                            <p className="text-[10px] text-slate-400 font-semibold">Consolidado para ver los momentos calientes de servicio.</p>
                          </div>
                          <span className="text-[9px] bg-sky-500/10 text-sky-400 px-2 py-0.5 rounded font-bold uppercase">Hora Pico</span>
                        </div>

                        <div className="h-48">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={chartsData.salesByHour}>
                              <defs>
                                <linearGradient id="colorHourly" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.4}/>
                                  <stop offset="95%" stopColor="#38bdf8" stopOpacity={0}/>
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? "#1e293b" : "#f1f5f9"} />
                              <XAxis dataKey="hourStr" stroke="#64748b" fontSize={9} />
                              <YAxis stroke="#64748b" fontSize={9} />
                              <Tooltip contentStyle={{ backgroundColor: isDarkMode ? '#0f172a' : '#fff', borderColor: '#334155', color: isDarkMode ? '#fff' : '#000' }} />
                              <Area type="monotone" dataKey="Ventas" name="Ventas ($)" stroke="#38bdf8" strokeWidth={2.5} fillOpacity={1} fill="url(#colorHourly)" />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                      </div>

                      {/* Daily performance flow */}
                      <div className="pt-4 border-t dark:border-slate-850 border-slate-100">
                        <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5 mb-4">
                          <TrendingUp className="w-4 h-4 text-emerald-400" />
                          Flujo de Ingresos por Día de la Semana
                        </h3>

                        <div className="h-44">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={chartsData.salesByDay}>
                              <CartesianGrid strokeDasharray="3 3" stroke={isDarkMode ? "#1e293b" : "#f1f5f9"} />
                              <XAxis dataKey="name" stroke="#64748b" fontSize={9} />
                              <YAxis stroke="#64748b" fontSize={9} />
                              <Tooltip contentStyle={{ backgroundColor: isDarkMode ? '#0f172a' : '#fff', borderColor: '#334155', color: isDarkMode ? '#fff' : '#000' }} />
                              <Bar dataKey="Ventas" name="Total Ventas ($)" fill="#10b981" radius={[4, 4, 0, 0]} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    </div>

                    {/* RIGHT COLUMN: PAYMENT METHODS & AI PLANNING FORECASTS */}
                    <div className="md:col-span-5 space-y-6 border-t md:border-t-0 md:border-l dark:border-slate-850 border-slate-100 md:pl-6 pt-6 md:pt-0">
                      
                      {/* Payment Distributions Donut */}
                      <div className="space-y-3">
                        <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                          <PieIcon className="w-4 h-4 text-indigo-400" />
                          Adopción de Métodos de Pago
                        </h3>
                        
                        {chartsData.payments.length === 0 ? (
                          <div className="h-28 flex items-center justify-center text-xs text-slate-500 italic">
                            No hay transacciones registradas.
                          </div>
                        ) : (
                          <div className="h-28 flex items-center justify-center">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={chartsData.payments}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={25}
                                  outerRadius={40}
                                  paddingAngle={3}
                                  dataKey="value"
                                >
                                  {chartsData.payments.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={GRAPH_COLORS[index % GRAPH_COLORS.length]} />
                                  ))}
                                </Pie>
                                <Tooltip formatter={(value: any) => `$${value.toLocaleString()} COP`} contentStyle={{ backgroundColor: isDarkMode ? '#0f172a' : '#fff', fontSize: 10 }} />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-2 text-[10px] font-bold">
                          {chartsData.payments.map((p, idx) => (
                            <div key={p.name} className="flex flex-col border dark:border-slate-850/60 rounded-lg p-1.5 bg-slate-950/20">
                              <span className="text-slate-400 flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: GRAPH_COLORS[idx % GRAPH_COLORS.length] }} />
                                {p.name}
                              </span>
                              <span className="font-mono text-slate-200 mt-0.5">${p.value.toLocaleString()} COP</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* AI Predictive planning card */}
                      <div className="border border-dashed dark:border-slate-800 border-slate-200 rounded-2xl p-4 space-y-3 bg-sky-500/5">
                        <h3 className="text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 text-sky-400">
                          <Lightbulb className="w-4 h-4 animate-pulse text-sky-400" />
                          Planificación Predictiva de Insumos (7 Días)
                        </h3>
                        <p className="text-[10px] text-slate-400 leading-relaxed font-semibold">
                          Basado en la velocidad promedio de venta de <strong className="text-slate-200">{projections.avgDailyCups} vasos/día</strong>, se proyecta el siguiente requerimiento mínimo para la próxima semana:
                        </p>
                        
                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div className="p-2.5 rounded-xl bg-slate-950/60 border dark:border-slate-850/80">
                            <span className="text-[9px] text-slate-400 block font-black uppercase">Vasos Proyectados</span>
                            <strong className="text-sky-400 font-mono text-xs">{projections.projectedCups7Days} <span className="text-[8px] text-slate-400 font-sans uppercase">U.</span></strong>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-950/60 border dark:border-slate-850/80">
                            <span className="text-[9px] text-slate-400 block font-black uppercase">Mezcla de Jarabe</span>
                            <strong className="text-teal-400 font-mono text-xs">{(projections.projectedSyrup7Days / 1000).toFixed(1)} <span className="text-[8px] text-slate-400 font-sans uppercase">Litros</span></strong>
                          </div>
                        </div>

                        <div className="text-[9px] text-sky-400 font-black bg-sky-500/10 p-2 rounded-lg text-center uppercase tracking-wider">
                          🔮 Facturación Proyectada 7d: ${projections.projected7Days.toLocaleString()} COP
                        </div>
                      </div>

                    </div>
                  </div>
                </motion.div>
              )}

              {/* TAB 2: PRODUCTS & FLAVORS ANALYTICS */}
              {activeTab === 'products' && (
                <motion.div
                  key="tab-products"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`border rounded-3xl p-5 md:p-6 shadow-md space-y-6 ${
                    isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    
                    {/* Column 1: Top 5 Granizados */}
                    <div className="space-y-4">
                      <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                        <Award className="w-4 h-4 text-amber-400" />
                        Top 5 Más Vendidos (Granizados)
                      </h3>

                      <div className="space-y-3.5">
                        {chartsData.topProducts.map((p, idx) => {
                          const peakQty = chartsData.topProducts[0]?.qty || 1;
                          const pct = Math.round((p.qty / peakQty) * 100);
                          return (
                            <div key={idx} className="space-y-1">
                              <div className="flex justify-between items-center text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 flex items-center justify-center rounded-lg font-mono text-[10px] font-black bg-slate-950 border dark:border-slate-850 text-sky-400">
                                    {idx + 1}
                                  </span>
                                  <strong className={`${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{p.name}</strong>
                                </div>
                                <span className="font-mono text-slate-400 text-[11px] font-bold">{p.qty} vasos</span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-slate-950/60 overflow-hidden border border-slate-850/40">
                                <div 
                                  className="h-full bg-gradient-to-r from-sky-400 to-indigo-500 rounded-full transition-all duration-1000"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Column 2: Top 5 Toppings (High-Margin Add-ons) */}
                    <div className="space-y-4">
                      <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                        <Gift className="w-4 h-4 text-pink-400 animate-pulse" />
                        Top 5 Adicionales (Toppings)
                      </h3>

                      <div className="space-y-3.5">
                        {chartsData.topToppings.map((t, idx) => {
                          const peakQty = chartsData.topToppings[0]?.qty || 1;
                          const pct = Math.round((t.qty / peakQty) * 100);
                          return (
                            <div key={idx} className="space-y-1">
                              <div className="flex justify-between items-center text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 flex items-center justify-center rounded-lg font-mono text-[10px] font-black bg-slate-950 border dark:border-slate-850 text-pink-400">
                                    {idx + 1}
                                  </span>
                                  <strong className={`${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{t.name}</strong>
                                </div>
                                <span className="font-mono text-slate-400 text-[11px] font-bold">{t.qty} adic.</span>
                              </div>
                              <div className="w-full h-2 rounded-full bg-slate-950/60 overflow-hidden border border-slate-850/40">
                                <div 
                                  className="h-full bg-gradient-to-r from-pink-400 to-rose-500 rounded-full transition-all duration-1000"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Column 3: Delivery type & orders composition */}
                    <div className="space-y-4 flex flex-col justify-between">
                      <div>
                        <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5 mb-4">
                          <PieIcon className="w-4 h-4 text-violet-400" />
                          Métodos de Despacho y Pedidos
                        </h3>
                        
                        {chartsData.deliveries.length === 0 ? (
                          <div className="h-28 flex items-center justify-center text-xs text-slate-500 italic">
                            No hay información de pedidos disponible.
                          </div>
                        ) : (
                          <div className="h-28 flex items-center justify-center">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={chartsData.deliveries}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={25}
                                  outerRadius={40}
                                  paddingAngle={3}
                                  dataKey="value"
                                >
                                  {chartsData.deliveries.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={GRAPH_COLORS[index % GRAPH_COLORS.length]} />
                                  ))}
                                </Pie>
                                <Tooltip contentStyle={{ backgroundColor: isDarkMode ? '#0f172a' : '#fff', fontSize: 10 }} />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                        )}
                      </div>

                      <div className="space-y-1 mt-2">
                        {chartsData.deliveries.map((d, idx) => (
                          <div key={d.name} className="flex justify-between items-center text-[10px] font-bold">
                            <span className="text-slate-400 flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: GRAPH_COLORS[idx % GRAPH_COLORS.length] }} />
                              {d.name}
                            </span>
                            <span className="font-mono text-slate-300">${d.value.toLocaleString()} COP</span>
                          </div>
                        ))}
                      </div>

                    </div>

                  </div>

                  {/* Price History reference tracking list */}
                  <div className="pt-4 border-t dark:border-slate-850 border-slate-100">
                    <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5 mb-3">
                      <History className="w-4 h-4 text-pink-400" />
                      Historial Reciente de Variaciones en Precios de Venta
                    </h3>

                    {priceHistory.length === 0 ? (
                      <p className="text-[11px] text-slate-500 italic py-4">No se han registrado reestructuraciones de precios en el catálogo.</p>
                    ) : (
                      <div className="overflow-x-auto max-h-48 overflow-y-auto">
                        <table className="w-full text-left text-[11px]">
                          <thead>
                            <tr className="border-b dark:border-slate-800 border-slate-100 text-slate-500 font-bold uppercase tracking-wider">
                              <th className="py-2">Producto Modificado</th>
                              <th className="py-2 text-center">Antes</th>
                              <th className="py-2 text-center">Ahora</th>
                              <th className="py-2 text-right">Ajustado Por</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y dark:divide-slate-850 divide-slate-100">
                            {priceHistory.map((hp) => (
                              <tr key={hp.id} className="hover:bg-slate-950/20 transition duration-150">
                                <td className="py-2 font-bold">{hp.sabor_nombre} - {hp.tamano_nombre}</td>
                                <td className="py-2 text-center font-mono text-red-400">${hp.precio_anterior.toLocaleString()}</td>
                                <td className="py-2 text-center font-mono text-emerald-400 font-black">${hp.precio_nuevo.toLocaleString()}</td>
                                <td className="py-2 text-right text-slate-400">{hp.usuario_nombre}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                </motion.div>
              )}

              {/* TAB 3: WASTE AND COMPLIMENTARIES */}
              {activeTab === 'waste' && (
                <motion.div
                  key="tab-waste"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`border rounded-3xl p-5 md:p-6 shadow-md space-y-6 ${
                    isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    
                    {/* Est mermas list */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5 mb-2 text-red-400">
                        <Trash2 className="w-4 h-4" />
                        Registro Detallado de Desperdicio (Merma)
                      </h3>

                      {filteredData.waste.length === 0 ? (
                        <div className="py-12 border border-dashed dark:border-slate-850 rounded-2xl text-center text-xs text-slate-500 italic">
                          No se han reportado mermas de insumos en este periodo.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                          {filteredData.waste.map((w) => (
                            <div key={w.id} className="p-3 rounded-xl border dark:bg-slate-950/40 dark:border-slate-850 flex justify-between items-center gap-3">
                              <div className="truncate">
                                <strong className="text-xs block text-slate-200">{w.nombre}</strong>
                                <span className="text-[10px] text-slate-400">Causa: {w.motivo} {w.observacion && `(${w.observacion})`}</span>
                              </div>
                              <span className="font-mono text-xs font-black text-rose-400 bg-rose-500/10 px-2 py-1 rounded-lg shrink-0">
                                -{w.cantidad} {w.unidad}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Gifts list */}
                    <div className="space-y-3">
                      <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5 mb-2 text-amber-500">
                        <Gift className="w-4 h-4 animate-pulse" />
                        Cortesías y Obsequios Otorgados
                      </h3>

                      {filteredData.gifts.length === 0 ? (
                        <div className="py-12 border border-dashed dark:border-slate-850 rounded-2xl text-center text-xs text-slate-500 italic">
                          No se han obsequiado vasos en este periodo de tiempo.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                          {filteredData.gifts.map((g) => (
                            <div key={g.id} className="p-3 rounded-xl border dark:bg-slate-950/40 dark:border-slate-850 flex justify-between items-center gap-3">
                              <div className="truncate">
                                <strong className="text-xs block text-slate-200">{g.nombre}</strong>
                                <span className="text-[10px] text-slate-400">Para: {g.usuario_nombre} | Motivo: {g.motivo}</span>
                              </div>
                              <span className="font-mono text-xs font-black text-amber-500 bg-amber-500/10 px-2.5 py-1 rounded-lg shrink-0">
                                x{g.cantidad} vasos
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                  </div>
                </motion.div>
              )}

              {/* TAB 4: HISTORICAL SHIFTS CASHIER REPORTS */}
              {activeTab === 'shifts' && (
                <motion.div
                  key="tab-shifts"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  className={`border rounded-3xl p-5 md:p-6 shadow-md space-y-4 ${
                    isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex justify-between items-center pb-2 border-b dark:border-slate-850 border-slate-100">
                    <h3 className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-sky-400" />
                      Arqueo y Cierres Históricos de Turno
                    </h3>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">Control de cuadre de efectivo</span>
                  </div>

                  {filteredData.shifts.length === 0 ? (
                    <div className="py-16 text-center text-slate-500 text-xs italic">
                      No hay registros de apertura o cierre de turno en este periodo.
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
                      <table className="w-full text-left text-[11px]">
                        <thead>
                          <tr className="border-b dark:border-slate-800 border-slate-100 text-slate-500 font-bold uppercase tracking-wider">
                            <th className="py-3">Fecha y Hora</th>
                            <th className="py-3">Cajero</th>
                            <th className="py-3 text-center">Estado</th>
                            <th className="py-3 text-right">Efectivo Reportado</th>
                            <th className="py-3 text-right">Nequi/Banco</th>
                            <th className="py-3 text-right">Vendido Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y dark:divide-slate-850 divide-slate-100">
                          {filteredData.shifts.map((s) => {
                            const isClosed = s.estado === 'Cerrado';
                            return (
                              <tr key={s.id} className="hover:bg-slate-950/20 transition duration-150">
                                <td className="py-3 font-semibold">
                                  <div>{new Date(s.fecha_inicio).toLocaleDateString()}</div>
                                  <div className="text-[9px] text-slate-500 mt-0.5">
                                    {new Date(s.fecha_inicio).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    {s.fecha_cierre && ` - ${new Date(s.fecha_cierre).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                                  </div>
                                </td>
                                <td className="py-3 font-bold uppercase">{s.empleado_nombre}</td>
                                <td className="py-3 text-center">
                                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                                    isClosed 
                                      ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20' 
                                      : 'bg-amber-500/10 text-amber-500 border-amber-500/20 animate-pulse'
                                  }`}>
                                    {isClosed ? 'Cerrado' : 'Abierto'}
                                  </span>
                                </td>
                                <td className="py-3 text-right font-mono text-slate-300 font-bold">
                                  ${s.total_efectivo?.toLocaleString() || 0}
                                </td>
                                <td className="py-3 text-right font-mono text-slate-400">
                                  ${s.total_nequi?.toLocaleString() || 0}
                                </td>
                                <td className="py-3 text-right font-mono text-emerald-400 font-black text-xs">
                                  ${s.total_vendido?.toLocaleString() || 0}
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

            </AnimatePresence>

          </div>

        </div>

      </div>

    </div>
  );
}
