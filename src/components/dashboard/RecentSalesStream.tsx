/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Activity, Search, Filter, ShoppingBag, ChevronLeft, ChevronRight, Hash } from 'lucide-react';
import { Venta } from '../../types';

interface RecentSalesStreamProps {
  recentSales: Venta[];
  isDarkMode: boolean;
}

const ITEMS_PER_PAGE = 5;

export function RecentSalesStream({ recentSales, isDarkMode }: RecentSalesStreamProps) {
  const [paymentFilter, setPaymentFilter] = useState<string>('todos');
  const [orderFilter, setOrderFilter] = useState<string>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Filter and search transactions with memoized query search
  const filteredSales = useMemo(() => {
    setCurrentPage(1); // Reset page on filter change
    return recentSales.filter((sale) => {
      const matchPayment = paymentFilter === 'todos' || sale.metodo_pago.toLowerCase() === paymentFilter.toLowerCase();
      const matchOrder = orderFilter === 'todos' || sale.tipo_pedido.toLowerCase() === orderFilter.toLowerCase();
      
      const itemDesc = sale.items.map(item => `${item.sabor_nombre} ${item.tamano_nombre}`).join(' ').toLowerCase();
      const matchSearch = searchQuery.trim() === '' || 
        sale.id.toLowerCase().includes(searchQuery.toLowerCase()) || 
        sale.metodo_pago.toLowerCase().includes(searchQuery.toLowerCase()) || 
        sale.tipo_pedido.toLowerCase().includes(searchQuery.toLowerCase()) || 
        itemDesc.includes(searchQuery.toLowerCase());

      return matchPayment && matchOrder && matchSearch;
    });
  }, [recentSales, paymentFilter, orderFilter, searchQuery]);

  // Virtualized viewport slicing (rendering only the active visible index range to keep DOM small)
  const totalPages = Math.ceil(filteredSales.length / ITEMS_PER_PAGE) || 1;
  const paginatedSales = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredSales.slice(startIndex, startIndex + ITEMS_PER_PAGE);
  }, [filteredSales, currentPage]);

  const handlePrevPage = () => {
    setCurrentPage(prev => Math.max(1, prev - 1));
  };

  const handleNextPage = () => {
    setCurrentPage(prev => Math.min(totalPages, prev + 1));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.2 }}
      className={`border rounded-3xl p-6 shadow-xl transition-colors duration-300 ${
        isDarkMode 
          ? 'bg-slate-900/95 border-slate-800' 
          : 'bg-white border-slate-200 shadow-sm text-slate-900'
      }`}
      id="admin_recent_sales_component"
    >
      <div className={`flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b pb-4 mb-4 ${
        isDarkMode ? 'border-slate-850' : 'border-slate-100'
      }`}>
        <h3 className={`text-xs font-black uppercase tracking-widest flex items-center gap-2 ${
          isDarkMode ? 'text-slate-400' : 'text-slate-500'
        }`}>
          <Activity className="w-4 h-4 text-sky-500" />
          Flujo Reciente de Ventas
        </h3>

        {/* Filters and search box */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Search box */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar venta..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`text-[10px] font-bold uppercase rounded-xl pl-8 pr-3 py-1.5 outline-none transition w-36 sm:w-44 ${
                isDarkMode 
                  ? 'bg-slate-950 border border-slate-800/80 text-slate-300 focus:border-slate-700' 
                  : 'bg-slate-50 border border-slate-200 text-slate-700 focus:border-slate-300'
              }`}
            />
          </div>

          {/* Order Filter */}
          <select
            value={orderFilter}
            onChange={(e) => setOrderFilter(e.target.value)}
            className={`text-[10px] font-bold uppercase rounded-xl px-2.5 py-1.5 outline-none cursor-pointer transition ${
              isDarkMode 
                ? 'bg-slate-950 border border-slate-800/80 text-slate-300 hover:border-slate-700' 
                : 'bg-slate-50 border border-slate-200 text-slate-700 hover:border-slate-300'
            }`}
          >
            <option value="todos">Pedidos (Todos)</option>
            <option value="local">Local</option>
            <option value="para llevar">Llevar</option>
            <option value="domicilio">Domicilio</option>
          </select>

          {/* Payment Method Filter */}
          <select
            value={paymentFilter}
            onChange={(e) => setPaymentFilter(e.target.value)}
            className={`text-[10px] font-bold uppercase rounded-xl px-2.5 py-1.5 outline-none cursor-pointer transition ${
              isDarkMode 
                ? 'bg-slate-950 border border-slate-800/80 text-slate-300 hover:border-slate-700' 
                : 'bg-slate-50 border border-slate-200 text-slate-700 hover:border-slate-300'
            }`}
          >
            <option value="todos">Pagos (Todos)</option>
            <option value="efectivo">Efectivo</option>
            <option value="nequi">Nequi</option>
            <option value="transferencia">Transf.</option>
          </select>
        </div>
      </div>

      {paginatedSales.length === 0 ? (
        <div className={`py-12 text-center text-slate-500 text-xs rounded-2xl border flex flex-col items-center justify-center gap-2 ${
          isDarkMode 
            ? 'bg-slate-950/40 border-slate-850' 
            : 'bg-slate-50 border-slate-200/60'
        }`}>
          <ShoppingBag className="w-8 h-8 text-slate-400" />
          <span>No hay transacciones registradas que coincidan con los filtros.</span>
        </div>
      ) : (
        <div className="space-y-2.5 min-h-[300px]" id="recent_sales_list_view">
          <AnimatePresence mode="popLayout">
            {paginatedSales.map((sale) => {
              const saleTime = new Date(sale.fecha).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              const dateStr = new Date(sale.fecha).toLocaleDateString([], { month: 'short', day: 'numeric' });
              
              return (
                <motion.div
                  key={sale.id}
                  layout
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 10 }}
                  transition={{ duration: 0.18 }}
                  className={`border rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 transition shadow-sm relative overflow-hidden group ${
                    isDarkMode 
                      ? 'bg-slate-950/40 hover:bg-slate-950/80 border-slate-850' 
                      : 'bg-slate-50 hover:bg-slate-100/70 border-slate-200/80'
                  }`}
                >
                  <div className="space-y-1.5 w-full sm:w-2/3">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-xs font-black ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>
                        {saleTime} <span className="text-slate-500 font-normal ml-0.5">({dateStr})</span>
                      </span>
                      <span className="text-slate-400 font-light text-[9px]">•</span>
                      <span className={`border text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                        sale.tipo_pedido.toLowerCase() === 'local'
                          ? 'bg-sky-500/10 text-sky-600 border-sky-500/20'
                          : sale.tipo_pedido.toLowerCase() === 'para llevar'
                          ? 'bg-amber-500/10 text-amber-600 border-amber-500/20'
                          : 'bg-indigo-500/10 text-indigo-600 border-indigo-500/20'
                      }`}>
                        {sale.tipo_pedido}
                      </span>
                      <span className="text-slate-400 font-light text-[9px]">•</span>
                      <span className={`text-[10px] font-semibold border px-2 py-0.5 rounded-md ${
                        isDarkMode 
                          ? 'text-slate-400 bg-slate-900 border-slate-800' 
                          : 'text-slate-600 bg-white border-slate-200 shadow-sm'
                      }`}>
                        {sale.items.length} {sale.items.length === 1 ? 'producto' : 'productos'}
                      </span>
                    </div>
                    
                    <div className={`text-[11px] max-w-md truncate transition-colors ${
                      isDarkMode ? 'text-slate-400 group-hover:text-slate-300' : 'text-slate-600 group-hover:text-slate-800'
                    }`}>
                      {sale.items.map(item => `${item.cantidad}x ${item.sabor_nombre} (${item.tamano_nombre})`).join(', ')}
                    </div>
                  </div>
                  
                  <div className={`flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end border-t sm:border-t-0 pt-2 sm:pt-0 ${
                    isDarkMode ? 'border-slate-850' : 'border-slate-200/60'
                  }`}>
                    <div className="text-left sm:text-right">
                      <div className="text-[10px] text-slate-500 font-bold uppercase">{sale.metodo_pago}</div>
                      <div className={`text-sm font-black font-mono mt-0.5 ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>${sale.total_final.toLocaleString()}</div>
                    </div>
                    <span className="w-1 h-7 bg-sky-500/20 rounded-full hidden sm:block" />
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className={`border-t pt-4 mt-4 flex items-center justify-between text-xs ${
          isDarkMode ? 'border-slate-850' : 'border-slate-100'
        }`} id="sales_stream_pagination">
          <span className="text-slate-500 font-bold">
            Página <strong className={isDarkMode ? 'text-slate-300' : 'text-slate-800'}>{currentPage}</strong> de {totalPages} ({filteredSales.length} ventas)
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={handlePrevPage}
              disabled={currentPage === 1}
              className={`p-1.5 rounded-xl border transition cursor-pointer disabled:opacity-30 ${
                isDarkMode 
                  ? 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white' 
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900'
              }`}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={handleNextPage}
              disabled={currentPage === totalPages}
              className={`p-1.5 rounded-xl border transition cursor-pointer disabled:opacity-30 ${
                isDarkMode 
                  ? 'bg-slate-950 border-slate-800 hover:border-slate-700 text-slate-400 hover:text-white' 
                  : 'bg-white border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900'
              }`}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}
