/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sliders, PlayCircle, Layers, Sparkles, Zap, Shield, 
  BarChart2, Users, Truck, BookOpen, Terminal, ArrowRight,
  Database, Trash2, AlertTriangle
} from 'lucide-react';
import { clearLocalDatabase } from '../../db';

type NavigationTarget = 'pos' | 'inventory' | 'promotions' | 'combos' | 'auditoria' | 'reports' | 'employees' | 'suppliers' | 'api_docs' | 'tests_runner' | 'catalog';

interface ActionsMenuProps {
  onNavigate: (view: NavigationTarget) => void;
  isDarkMode: boolean;
}

export function ActionsMenu({ onNavigate, isDarkMode }: ActionsMenuProps) {
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  return (
    <div className={`border rounded-3xl p-6 shadow-2xl space-y-5 transition-colors duration-300 ${
      isDarkMode 
        ? 'bg-slate-900/95 border-slate-800' 
        : 'bg-white border-slate-200 shadow-sm text-slate-900'
    }`} id="admin_actions_panel_component">
      <h3 className={`text-xs font-black uppercase tracking-widest mb-4 flex items-center gap-2 border-b pb-3 ${
        isDarkMode ? 'text-slate-400 border-slate-850' : 'text-slate-500 border-slate-100'
      }`}>
        <Sliders className="w-4 h-4 text-sky-500 animate-pulse" />
        Consola de Acciones y Control
      </h3>

      {/* Categorized Admin Shortcuts */}
      <div className="space-y-5" id="admin_categories_list">
        {/* Category 1: Ventas y POS */}
        <div className="space-y-2">
          <h4 className="text-[10px] font-black text-sky-500 uppercase tracking-widest flex items-center gap-1.5 px-1">
            <PlayCircle className="w-3.5 h-3.5" /> Ventas e Interfaces
          </h4>
          <div className="space-y-1.5">
            {/* POS */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('pos')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/20 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                    <PlayCircle className="w-4 h-4 text-emerald-500 group-hover:text-inherit" />
                  </div>
                  <span>Simular Caja (POS)</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-900/10 px-1.5 py-0.5 rounded border border-slate-800/20">[1]</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>
              
              {/* Premium Hover Tooltip */}
              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Acceso a terminal de facturación
              </div>
            </div>

            {/* Catalog */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('catalog')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-pink-500/10 rounded-xl flex items-center justify-center border border-pink-500/20 group-hover:bg-pink-500 group-hover:text-white transition-colors">
                    <Sliders className="w-4 h-4 text-pink-500 group-hover:text-inherit" />
                  </div>
                  <span>Catálogo de Sabores y Vasos</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-900/10 px-1.5 py-0.5 rounded border border-slate-800/20">[5]</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>

              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Editar recetas y precios base
              </div>
            </div>
          </div>
        </div>

        {/* Category 2: Logística e Inventarios */}
        <div className="space-y-2">
          <h4 className="text-[10px] font-black text-amber-500 uppercase tracking-widest flex items-center gap-1.5 px-1">
            <Layers className="w-3.5 h-3.5" /> Abastecimiento e Inventario
          </h4>
          <div className="space-y-1.5">
            {/* Inventory */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('inventory')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-sky-500/10 rounded-xl flex items-center justify-center border border-sky-500/20 group-hover:bg-sky-500 group-hover:text-white transition-colors">
                    <Layers className="w-4 h-4 text-sky-500 group-hover:text-inherit" />
                  </div>
                  <span>Gestionar Inventario Insumos</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-900/10 px-1.5 py-0.5 rounded border border-slate-800/20">[2]</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>

              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Ver existencias, mermas y reabastecer
              </div>
            </div>

            {/* Suppliers */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('suppliers')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-amber-500/10 rounded-xl flex items-center justify-center border border-amber-500/20 group-hover:bg-amber-500 group-hover:text-white transition-colors">
                    <Truck className="w-4 h-4 text-amber-500 group-hover:text-inherit" />
                  </div>
                  <span>Directorio de Proveedores</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-900/10 px-1.5 py-0.5 rounded border border-slate-800/20">[9]</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>

              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Directorio y compras de pulpa/vasos
              </div>
            </div>
          </div>
        </div>

        {/* Category 3: Ofertas y Campañas */}
        <div className="space-y-2">
          <h4 className="text-[10px] font-black text-violet-500 uppercase tracking-widest flex items-center gap-1.5 px-1">
            <Sparkles className="w-3.5 h-3.5" /> Ofertas y Promociones
          </h4>
          <div className="space-y-1.5">
            {/* Promotions */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('promotions')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-amber-500/10 rounded-xl flex items-center justify-center border border-amber-500/20 group-hover:bg-amber-500 group-hover:text-white transition-colors">
                    <Sparkles className="w-4 h-4 text-amber-500 group-hover:text-inherit" />
                  </div>
                  <span>Administrar Promociones</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-900/10 px-1.5 py-0.5 rounded border border-slate-800/20">[3]</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>

              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Configurar 2x1 y descuentos fijos
              </div>
            </div>

            {/* Combos */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('combos')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-violet-500/10 rounded-xl flex items-center justify-center border border-violet-500/20 group-hover:bg-violet-500 group-hover:text-white transition-colors">
                    <Zap className="w-4 h-4 text-violet-500 group-hover:text-inherit" />
                  </div>
                  <span>Gestionar Combos de Ventas</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-900/10 px-1.5 py-0.5 rounded border border-slate-800/20">[4]</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>

              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Crear paquetes de productos
              </div>
            </div>
          </div>
        </div>

        {/* Category 4: Inteligencia y Auditoría */}
        <div className="space-y-2">
          <h4 className="text-[10px] font-black text-rose-500 uppercase tracking-widest flex items-center gap-1.5 px-1">
            <Shield className="w-3.5 h-3.5" /> Auditoría e Inteligencia
          </h4>
          <div className="space-y-1.5">
            {/* Reports */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('reports')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-sky-500/10 rounded-xl flex items-center justify-center border border-sky-500/20 group-hover:bg-sky-500 group-hover:text-white transition-colors">
                    <BarChart2 className="w-4 h-4 text-sky-500 group-hover:text-inherit" />
                  </div>
                  <span>Reportes y Estadísticas</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-900/10 px-1.5 py-0.5 rounded border border-slate-800/20">[6]</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>

              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Análisis financiero, IVA e ingresos
              </div>
            </div>

            {/* Audit */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('auditoria')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-indigo-500/10 rounded-xl flex items-center justify-center border border-indigo-500/20 group-hover:bg-indigo-500 group-hover:text-white transition-colors">
                    <Shield className="w-4 h-4 text-indigo-500 group-hover:text-inherit" />
                  </div>
                  <span>Auditoría de Logs</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-900/10 px-1.5 py-0.5 rounded border border-slate-800/20">[7]</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>

              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Log de acciones de empleados y cierres
              </div>
            </div>

            {/* Employees */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('employees')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-emerald-500/10 rounded-xl flex items-center justify-center border border-emerald-500/20 group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                    <Users className="w-4 h-4 text-emerald-500 group-hover:text-inherit" />
                  </div>
                  <span>Gestión de Empleados</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[9px] font-bold text-slate-500 bg-slate-900/10 px-1.5 py-0.5 rounded border border-slate-800/20">[8]</span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>

              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Control de nómina y roles de cajero
              </div>
            </div>

            {/* QA Runner */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('tests_runner')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-violet-500/10 rounded-xl flex items-center justify-center border border-violet-500/20 group-hover:bg-violet-500 group-hover:text-white transition-colors">
                    <Terminal className="w-4 h-4 text-violet-500 group-hover:text-inherit" />
                  </div>
                  <span>Ejecutar Pruebas de QA</span>
                </div>
                <div className="flex items-center gap-2">
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>

              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Probar resiliencia de bases de datos
              </div>
            </div>

            {/* API Docs */}
            <div className="relative group/tooltip">
              <motion.button
                whileHover={{ scale: 1.01, x: 2 }}
                onClick={() => onNavigate('api_docs')}
                className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                  isDarkMode 
                    ? 'bg-slate-950 hover:bg-slate-850 border-slate-800/80 hover:border-slate-700 text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200/80 hover:border-slate-300 text-slate-800'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 bg-sky-500/10 rounded-xl flex items-center justify-center border border-sky-500/20 group-hover:bg-sky-500 group-hover:text-white transition-colors">
                    <BookOpen className="w-4 h-4 text-sky-500 group-hover:text-inherit" />
                  </div>
                  <span>Documentación de API</span>
                </div>
                <div className="flex items-center gap-2">
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-600 transition-transform group-hover:translate-x-1" />
                </div>
              </motion.button>

              <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                Especificación técnica offline-first
              </div>
            </div>

            {/* Category 5: Configuración y Datos */}
            <div className="space-y-2 mt-4 pt-4 border-t border-slate-800/50">
              <h4 className="text-[10px] font-black text-rose-500 uppercase tracking-widest flex items-center gap-1.5 px-1">
                <Database className="w-3.5 h-3.5" /> Datos y Configuración
              </h4>
              <div className="space-y-1.5">
                <div className="relative group/tooltip">
                  <motion.button
                    whileHover={{ scale: 1.01, x: 2 }}
                    onClick={() => setIsResetModalOpen(true)}
                    className={`w-full border font-black p-3 rounded-2xl flex items-center justify-between transition-all duration-300 text-xs cursor-pointer group shadow-sm ${
                      isDarkMode 
                        ? 'bg-slate-950 hover:bg-red-950/20 border-slate-800/80 hover:border-red-900/50 text-white' 
                        : 'bg-slate-50 hover:bg-red-50 border-slate-200/80 hover:border-red-200 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 bg-red-500/10 rounded-xl flex items-center justify-center border border-red-500/20 group-hover:bg-red-500 group-hover:text-white transition-colors">
                        <Trash2 className="w-4 h-4 text-red-500 group-hover:text-inherit" />
                      </div>
                      <span className="group-hover:text-red-400 transition-colors">Restablecer Base de Datos</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-red-500 transition-transform group-hover:translate-x-1" />
                    </div>
                  </motion.button>

                  <div className="absolute right-2 -top-10 scale-95 bg-slate-950 text-white border border-slate-800 text-[10px] font-bold uppercase py-1.5 px-3 rounded-xl opacity-0 pointer-events-none group-hover/tooltip:opacity-100 group-hover/tooltip:scale-100 transition-all duration-200 shadow-xl z-50 whitespace-nowrap">
                    Limpiar datos locales y elegir modo de inicio
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>

      {/* Reset Database Modal */}
      <AnimatePresence>
        {isResetModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className={`w-full max-w-lg border rounded-3xl p-6 shadow-2xl space-y-6 ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-slate-100' : 'bg-white border-slate-200 text-slate-800'
              }`}
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-6 h-6 text-red-500 animate-bounce" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-black uppercase tracking-wider">¿Restablecer Base de Datos Local?</h3>
                  <p className="text-xs text-slate-400">
                    Esto borrará por completo todos los registros locales de ventas, turnos, inventario, recetas, promociones, combos y proveedores guardados en tu navegador.
                  </p>
                </div>
              </div>

              <div className="bg-red-950/20 border border-red-500/20 rounded-2xl p-4 text-xs space-y-2 text-slate-300">
                <p className="font-bold text-red-400">⚠️ ¡Atención!</p>
                <p>
                  Si has borrado los datos en la nube (Supabase) y quieres empezar a registrar tu propio catálogo (sabores, precios, recetas) uno por uno desde cero, elige la **Opción de Base de Datos Vacía**.
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                {/* Option 1: Start completely clean */}
                <button
                  disabled={isResetting}
                  onClick={async () => {
                    setIsResetting(true);
                    try {
                      await clearLocalDatabase(true); // true = skip_seeding
                      window.location.reload();
                    } catch (err) {
                      console.error(err);
                      setIsResetting(false);
                    }
                  }}
                  className="w-full bg-red-600 hover:bg-red-700 text-white font-bold p-3.5 rounded-2xl transition text-xs flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                  {isResetting ? 'Restableciendo...' : 'Comenzar desde Cero (Base de Datos Vacía)'}
                </button>

                {/* Option 2: Re-seed with Demo Data */}
                <button
                  disabled={isResetting}
                  onClick={async () => {
                    setIsResetting(true);
                    try {
                      await clearLocalDatabase(false); // false = don't skip_seeding
                      window.location.reload();
                    } catch (err) {
                      console.error(err);
                      setIsResetting(false);
                    }
                  }}
                  className={`w-full font-bold p-3.5 rounded-2xl transition text-xs flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-50 border ${
                    isDarkMode 
                      ? 'bg-slate-950 hover:bg-slate-800 border-slate-800 text-slate-300' 
                      : 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-700'
                  }`}
                >
                  <Database className="w-4 h-4 text-sky-400" />
                  {isResetting ? 'Restableciendo...' : 'Restablecer con Datos de Demostración (Mango, Fresa, etc.)'}
                </button>

                {/* Cancel Button */}
                <button
                  disabled={isResetting}
                  onClick={() => setIsResetModalOpen(false)}
                  className={`w-full font-bold p-3.5 rounded-2xl transition text-xs flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] disabled:opacity-50 ${
                    isDarkMode 
                      ? 'bg-slate-850 hover:bg-slate-800 text-slate-400 hover:text-slate-200' 
                      : 'bg-slate-200/50 hover:bg-slate-200 text-slate-500 hover:text-slate-700'
                  }`}
                >
                  Cancelar
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
