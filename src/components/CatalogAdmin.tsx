/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { db } from '../db';
import { Sabor, Tamano, Topping, Producto, Categoria } from '../types';
import { addToSyncQueue, runSynchronization } from '../services/syncService';
import { 
  ArrowLeft, Plus, Edit2, Check, X, Sliders, DollarSign, Milk, Maximize2, 
  Sparkles, Save, Search, Filter, HelpCircle, CupSoda, Trash2, 
  AlertCircle, ShieldAlert, Layers, ChevronRight, Grid, List, RefreshCw, Sun, Moon, Volume2
} from 'lucide-react';
import { playAlertChime } from './dashboard/utils/sound';

interface CatalogAdminProps {
  onGoBack: () => void;
}

type TabType = 'sabores' | 'tamanos' | 'toppings' | 'precios';

interface ToastAlert {
  id: string;
  type: 'success' | 'info' | 'warning' | 'error';
  message: string;
}

export default function CatalogAdmin({ onGoBack }: CatalogAdminProps) {
  const [activeTab, setActiveTab] = useState<TabType>('sabores');
  
  // Theme state synced with DashboardAdmin
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('admin_theme_mode');
    return saved !== 'light';
  });

  // Sound capability
  const [audioEnabled] = useState<boolean>(() => {
    return localStorage.getItem('admin_audio_enabled') !== 'false';
  });

  // Database Arrays
  const [sabores, setSabores] = useState<Sabor[]>([]);
  const [tamanos, setTamanos] = useState<Tamano[]>([]);
  const [toppings, setToppings] = useState<Topping[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);

  // Search and Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('todos');
  const [inventoryFilter, setInventoryFilter] = useState('todos');
  const [statusFilter, setStatusFilter] = useState('todos');
  const [sortByPrice, setSortByPrice] = useState<'default' | 'asc' | 'desc'>('default');

  // Toasts list
  const [toasts, setToasts] = useState<ToastAlert[]>([]);

  // Modals / forms states
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ item: any; type: 'sabor' | 'tamano' | 'topping' | 'producto'; displayName: string } | null>(null);

  // Sabor form state
  const [saborNombre, setSaborNombre] = useState('');
  const [saborCategoria, setSaborCategoria] = useState('');
  const [saborRequireInv, setSaborRequireInv] = useState(true);

  // Tamaño form state
  const [tamanoNombre, setTamanoNombre] = useState('');
  const [tamanoVolumen, setTamanoVolumen] = useState<number | ''>('');

  // Topping form state
  const [toppingNombre, setToppingNombre] = useState('');
  const [toppingPrecio, setToppingPrecio] = useState<number | ''>('');

  // Producto (Precio) form state
  const [precioSaborId, setPrecioSaborId] = useState('');
  const [precioTamanoId, setPrecioTamanoId] = useState('');
  const [precioBase, setPrecioBase] = useState<number | ''>('');

  // Fetch catalog data on mount
  useEffect(() => {
    loadData();
  }, []);

  // Reset filters when switching tabs
  useEffect(() => {
    setSearchQuery('');
    setCategoryFilter('todos');
    setInventoryFilter('todos');
    setStatusFilter('todos');
    setSortByPrice('default');
  }, [activeTab]);

  const loadData = async () => {
    const s = await db.sabores.toArray();
    const t = await db.tamanos.toArray();
    const top = await db.toppings.toArray();
    const prod = await db.productos.toArray();
    const cat = await db.categorias.toArray();

    // Sort alphabetically by default
    setSabores(s.sort((a, b) => a.nombre.localeCompare(b.nombre)));
    setTamanos(t.sort((a, b) => b.volumen_ml - a.volumen_ml)); // larger first
    setToppings(top.sort((a, b) => a.nombre.localeCompare(b.nombre)));
    setProductos(prod);
    setCategorias(cat);

    if (cat.length > 0 && !saborCategoria) {
      setSaborCategoria(cat[0].id);
    }
  };

  const addToast = useCallback((type: ToastAlert['type'], message: string) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    
    if (audioEnabled) {
      if (type === 'success') playAlertChime('success');
      else if (type === 'warning') playAlertChime('warning');
    }

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, [audioEnabled]);

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const handleOpenAdd = () => {
    if (audioEnabled) playAlertChime('click');
    setEditingId(null);
    if (activeTab === 'sabores') {
      setSaborNombre('');
      setSaborRequireInv(true);
      if (categorias.length > 0) setSaborCategoria(categorias[0].id);
    } else if (activeTab === 'tamanos') {
      setTamanoNombre('');
      setTamanoVolumen('');
    } else if (activeTab === 'toppings') {
      setToppingNombre('');
      setToppingPrecio('');
    } else if (activeTab === 'precios') {
      if (sabores.length > 0) setPrecioSaborId(sabores[0].id);
      if (tamanos.length > 0) setPrecioTamanoId(tamanos[0].id);
      setPrecioBase('');
    }
    setShowModal(true);
  };

  const handleOpenEdit = (item: any) => {
    if (audioEnabled) playAlertChime('click');
    setEditingId(item.id);
    if (activeTab === 'sabores') {
      const s = item as Sabor;
      setSaborNombre(s.nombre);
      setSaborCategoria(s.categoria_id);
      setSaborRequireInv(s.require_inventario);
    } else if (activeTab === 'tamanos') {
      const t = item as Tamano;
      setTamanoNombre(t.nombre);
      setTamanoVolumen(t.volumen_ml);
    } else if (activeTab === 'toppings') {
      const top = item as Topping;
      setToppingNombre(top.nombre);
      setToppingPrecio(top.precio);
    } else if (activeTab === 'precios') {
      const p = item as Producto;
      setPrecioSaborId(p.sabor_id);
      setPrecioTamanoId(p.tamano_id);
      setPrecioBase(p.precio_base);
    }
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const adminUser = await db.users.where('rol').equals('Admin').first();
    const userNombre = adminUser?.nombre || 'Administrador';

    try {
      if (activeTab === 'sabores') {
        if (!saborNombre.trim()) {
          addToast('warning', 'Por favor ingresa un nombre para el sabor.');
          return;
        }

        if (editingId) {
          // Edit Sabor
          const existing = await db.sabores.get(editingId);
          if (existing) {
            const updated: Sabor = {
              ...existing,
              nombre: saborNombre.trim(),
              categoria_id: saborCategoria,
              require_inventario: saborRequireInv
            };
            await db.sabores.put(updated);
            addToSyncQueue('sabor', updated);
            
            // Audit action
            await db.auditoria.add({
              id: `aud-${Date.now()}`,
              usuario_id: adminUser?.id || 'admin',
              usuario_nombre: userNombre,
              tabla: 'sabores',
              accion: 'UPDATE',
              datos_anteriores: JSON.stringify(existing),
              datos_nuevos: JSON.stringify(updated),
              fecha: new Date().toISOString()
            });

            addToast('success', `Sabor "${saborNombre}" modificado correctamente.`);
          }
        } else {
          // Add Sabor
          const newId = `sab-${Date.now()}`;
          const newSabor: Sabor = {
            id: newId,
            nombre: saborNombre.trim(),
            categoria_id: saborCategoria,
            require_inventario: saborRequireInv,
            estado: 'Activo'
          };
          await db.sabores.put(newSabor);
          addToSyncQueue('sabor', newSabor);

          // Auto-generate pricing products for all active sizes
          let generatedCount = 0;
          for (const tam of tamanos) {
            if (tam.estado === 'Activo') {
              const prodId = `${newId}-${tam.id}`;
              const priceFactor = tam.id.includes('8oz') ? 1.0 : tam.id.includes('12oz') ? 1.4 : 1.8;
              const baseVal = saborCategoria === 'cat-con-alc' ? 8000 : 4500;
              const autoPrice = Math.round((baseVal * priceFactor) / 100) * 100; // round to 100s
              
              const pObj = {
                id: prodId,
                sabor_id: newId,
                tamano_id: tam.id,
                precio_base: autoPrice,
                estado: 'Activo' as const
              };
              await db.productos.put(pObj);
              addToSyncQueue('producto', pObj);

              // Auto-create standard recipe logic
              const rObj = {
                id: `rec-${prodId}`,
                producto_id: prodId,
                mezcla_ml: tam.volumen_ml,
                vasos: 1,
                tapas: 1,
                pitillos: 1
              };
              await db.recetas.put(rObj);
              addToSyncQueue('receta', rObj);
              generatedCount++;
            }
          }

          // Audit
          await db.auditoria.add({
            id: `aud-${Date.now()}`,
            usuario_id: adminUser?.id || 'admin',
            usuario_nombre: userNombre,
            tabla: 'sabores',
            accion: 'INSERT',
            datos_nuevos: JSON.stringify(newSabor),
            fecha: new Date().toISOString()
          });

          addToast('success', `Sabor "${saborNombre}" registrado. Se generaron ${generatedCount} combinaciones de precio.`);
        }
      } else if (activeTab === 'tamanos') {
        if (!tamanoNombre.trim() || tamanoVolumen === '') {
          addToast('warning', 'Ingresa nombre y cubicaje válidos para el vaso.');
          return;
        }

        if (editingId) {
          const existing = await db.tamanos.get(editingId);
          if (existing) {
            const updated: Tamano = {
              ...existing,
              nombre: tamanoNombre.trim(),
              volumen_ml: Number(tamanoVolumen)
            };
            await db.tamanos.put(updated);
            addToSyncQueue('tamano', updated);

            await db.auditoria.add({
              id: `aud-${Date.now()}`,
              usuario_id: adminUser?.id || 'admin',
              usuario_nombre: userNombre,
              tabla: 'tamanos',
              accion: 'UPDATE',
              datos_anteriores: JSON.stringify(existing),
              datos_nuevos: JSON.stringify(updated),
              fecha: new Date().toISOString()
            });

            addToast('success', `Vaso "${tamanoNombre}" actualizado.`);
          }
        } else {
          // Add Tamano
          const newId = `tam-${Date.now()}`;
          const newTam: Tamano = {
            id: newId,
            nombre: tamanoNombre.trim(),
            volumen_ml: Number(tamanoVolumen),
            estado: 'Activo'
          };
          await db.tamanos.put(newTam);
          addToSyncQueue('tamano', newTam);

          // Auto-generate pricing configurations for all active flavors
          let pricingCount = 0;
          for (const sab of sabores) {
            if (sab.estado === 'Activo') {
              const prodId = `${sab.id}-${newId}`;
              const isAlcohol = sab.categoria_id === 'cat-con-alc';
              const baseVal = isAlcohol ? 8000 : 4500;
              const ratio = Number(tamanoVolumen) / 350; // ratio based on 350ml standard
              const finalPrice = Math.round((baseVal * ratio) / 100) * 100;

              const pObj = {
                id: prodId,
                sabor_id: sab.id,
                tamano_id: newId,
                precio_base: finalPrice,
                estado: 'Activo' as const
              };
              await db.productos.put(pObj);
              addToSyncQueue('producto', pObj);

              const rObj = {
                id: `rec-${prodId}`,
                producto_id: prodId,
                mezcla_ml: Number(tamanoVolumen),
                vasos: 1,
                tapas: 1,
                pitillos: 1
              };
              await db.recetas.put(rObj);
              addToSyncQueue('receta', rObj);
              pricingCount++;
            }
          }

          await db.auditoria.add({
            id: `aud-${Date.now()}`,
            usuario_id: adminUser?.id || 'admin',
            usuario_nombre: userNombre,
            tabla: 'tamanos',
            accion: 'INSERT',
            datos_nuevos: JSON.stringify(newTam),
            fecha: new Date().toISOString()
          });

          addToast('success', `Nuevo vaso "${tamanoNombre}" registrado con ${pricingCount} precios base.`);
        }
      } else if (activeTab === 'toppings') {
        if (!toppingNombre.trim() || toppingPrecio === '' || Number(toppingPrecio) < 0) {
          addToast('warning', 'Ingresa nombre y precio válidos.');
          return;
        }

        if (editingId) {
          const existing = await db.toppings.get(editingId);
          if (existing) {
            const updated: Topping = {
              ...existing,
              nombre: toppingNombre.trim(),
              precio: Number(toppingPrecio)
            };
            await db.toppings.put(updated);
            addToSyncQueue('topping', updated);

            await db.auditoria.add({
              id: `aud-${Date.now()}`,
              usuario_id: adminUser?.id || 'admin',
              usuario_nombre: userNombre,
              tabla: 'toppings',
              accion: 'UPDATE',
              datos_anteriores: JSON.stringify(existing),
              datos_nuevos: JSON.stringify(updated),
              fecha: new Date().toISOString()
            });

            addToast('success', `Topping "${toppingNombre}" modificado a $${Number(toppingPrecio).toLocaleString()}.`);
          }
        } else {
          const newTop: Topping = {
            id: `top-${Date.now()}`,
            nombre: toppingNombre.trim(),
            precio: Number(toppingPrecio),
            estado: 'Activo'
          };
          await db.toppings.put(newTop);
          addToSyncQueue('topping', newTop);

          await db.auditoria.add({
            id: `aud-${Date.now()}`,
            usuario_id: adminUser?.id || 'admin',
            usuario_nombre: userNombre,
            tabla: 'toppings',
            accion: 'INSERT',
            datos_nuevos: JSON.stringify(newTop),
            fecha: new Date().toISOString()
          });

          addToast('success', `Topping "${toppingNombre}" agregado al menú de adicionales.`);
        }
      } else if (activeTab === 'precios') {
        if (!precioSaborId || !precioTamanoId || precioBase === '' || Number(precioBase) < 0) {
          addToast('warning', 'Verifica los campos del formulario.');
          return;
        }

        const prodId = `${precioSaborId}-${precioTamanoId}`;
        const existing = await db.productos.get(prodId);

        const sabObj = sabores.find(s => s.id === precioSaborId);
        const tamObj = tamanos.find(t => t.id === precioTamanoId);
        const oldPrice = existing ? existing.precio_base : 0;

        const newProd: Producto = {
          id: prodId,
          sabor_id: precioSaborId,
          tamano_id: precioTamanoId,
          precio_base: Number(precioBase),
          estado: existing ? existing.estado : 'Activo'
        };

        await db.productos.put(newProd);
        addToSyncQueue('producto', newProd);

        // Register Price History for analytics
        await db.precio_historial.add({
          id: `hp-${Date.now()}`,
          producto_id: prodId,
          sabor_nombre: sabObj?.nombre || 'Desconocido',
          tamano_nombre: tamObj?.nombre || 'Desconocido',
          precio_anterior: oldPrice,
          precio_nuevo: Number(precioBase),
          fecha: new Date().toISOString(),
          usuario_nombre: userNombre
        });

        // Audit log
        await db.auditoria.add({
          id: `aud-${Date.now()}`,
          usuario_id: adminUser?.id || 'admin',
          usuario_nombre: userNombre,
          tabla: 'productos',
          accion: 'UPDATE',
          datos_anteriores: existing ? JSON.stringify(existing) : undefined,
          datos_nuevos: JSON.stringify(newProd),
          fecha: new Date().toISOString()
        });

        addToast('success', `Tarifa de "${sabObj?.nombre} (${tamObj?.nombre})" fijada en $${Number(precioBase).toLocaleString()}.`);
      }

      setShowModal(false);
      loadData();
      runSynchronization();
    } catch (error) {
      console.error(error);
      addToast('error', 'Ocurrió un error al intentar guardar los cambios.');
    }
  };

  const handleToggleStatus = async (item: any, type: 'sabor' | 'tamano' | 'topping' | 'producto') => {
    if (audioEnabled) playAlertChime('click');
    const adminUser = await db.users.where('rol').equals('Admin').first();
    const userNombre = adminUser?.nombre || 'Administrador';
    const nextStatus = item.estado === 'Activo' ? 'Inactivo' : 'Activo';

    item.estado = nextStatus;

    if (type === 'sabor') {
      await db.sabores.put(item);
      addToSyncQueue('sabor', item);
    } else if (type === 'tamano') {
      await db.tamanos.put(item);
      addToSyncQueue('tamano', item);
    } else if (type === 'topping') {
      await db.toppings.put(item);
      addToSyncQueue('topping', item);
    } else if (type === 'producto') {
      await db.productos.put(item);
      addToSyncQueue('producto', item);
    }

    await db.auditoria.add({
      id: `aud-${Date.now()}`,
      usuario_id: adminUser?.id || 'admin',
      usuario_nombre: userNombre,
      tabla: type === 'sabor' ? 'sabores' : type === 'tamano' ? 'tamanos' : type === 'topping' ? 'toppings' : 'productos',
      accion: 'UPDATE',
      datos_nuevos: JSON.stringify(item),
      fecha: new Date().toISOString()
    });

    addToast('success', `El estado de "${item.nombre || 'Combinación'}" se cambió a ${nextStatus}.`);
    loadData();
    runSynchronization();
  };

  const handleDeleteItem = (item: any, type: 'sabor' | 'tamano' | 'topping' | 'producto') => {
    if (audioEnabled) playAlertChime('click');
    
    let displayName = item.nombre || 'Combinación';
    if (type === 'producto') {
      const sabObj = sabores.find((s) => s.id === item.sabor_id);
      const tamObj = tamanos.find((t) => t.id === item.tamano_id);
      displayName = `${sabObj?.nombre || 'Sabor'} (${tamObj?.nombre || 'Tamaño'})`;
    }

    setDeleteConfirm({ item, type, displayName });
  };

  const executeDelete = async () => {
    if (!deleteConfirm) return;
    const { item, type, displayName } = deleteConfirm;
    setDeleteConfirm(null);

    try {
      const adminUser = await db.users.where('rol').equals('Admin').first();
      const userNombre = adminUser?.nombre || 'Administrador';

      if (type === 'sabor') {
        const linkedProducts = await db.productos.where('sabor_id').equals(item.id).toArray();
        for (const p of linkedProducts) {
          await db.productos.delete(p.id);
          addToSyncQueue('producto_eliminar', { id: p.id });
          await db.recetas.where('producto_id').equals(p.id).delete();
        }
        await db.sabores.delete(item.id);
        addToSyncQueue('sabor_eliminar', { id: item.id });
      } else if (type === 'tamano') {
        const linkedProducts = await db.productos.where('tamano_id').equals(item.id).toArray();
        for (const p of linkedProducts) {
          await db.productos.delete(p.id);
          addToSyncQueue('producto_eliminar', { id: p.id });
          await db.recetas.where('producto_id').equals(p.id).delete();
        }
        await db.tamanos.delete(item.id);
        addToSyncQueue('tamano_eliminar', { id: item.id });
      } else if (type === 'topping') {
        await db.toppings.delete(item.id);
        addToSyncQueue('topping_eliminar', { id: item.id });
      } else if (type === 'producto') {
        await db.productos.delete(item.id);
        addToSyncQueue('producto_eliminar', { id: item.id });
        await db.recetas.where('producto_id').equals(item.id).delete();
      }

      await db.auditoria.add({
        id: `aud-${Date.now()}`,
        usuario_id: adminUser?.id || 'admin',
        usuario_nombre: userNombre,
        tabla: type === 'sabor' ? 'sabores' : type === 'tamano' ? 'tamanos' : type === 'topping' ? 'toppings' : 'productos',
        accion: 'DELETE',
        datos_anteriores: JSON.stringify(item),
        fecha: new Date().toISOString()
      });

      addToast('success', `"${displayName}" eliminado correctamente.`);
      loadData();
      runSynchronization();
    } catch (error) {
      console.error(error);
      addToast('error', 'Ocurrió un error al intentar eliminar el elemento.');
    }
  };

  // Memoized filters for maximum responsive speed during queries
  const filteredSabores = useMemo(() => {
    return sabores.filter((s) => {
      const matchSearch = s.nombre.toLowerCase().includes(searchQuery.toLowerCase());
      const matchCategory = categoryFilter === 'todos' || s.categoria_id === categoryFilter;
      const matchInventory = inventoryFilter === 'todos' || 
        (inventoryFilter === 'receta' && s.require_inventario) ||
        (inventoryFilter === 'noreceta' && !s.require_inventario);
      const matchStatus = statusFilter === 'todos' || s.estado.toLowerCase() === statusFilter.toLowerCase();
      return matchSearch && matchCategory && matchInventory && matchStatus;
    });
  }, [sabores, searchQuery, categoryFilter, inventoryFilter, statusFilter]);

  const filteredTamanos = useMemo(() => {
    return tamanos.filter((t) => {
      const matchSearch = t.nombre.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = statusFilter === 'todos' || t.estado.toLowerCase() === statusFilter.toLowerCase();
      return matchSearch && matchStatus;
    });
  }, [tamanos, searchQuery, statusFilter]);

  const filteredToppings = useMemo(() => {
    const matched = toppings.filter((t) => {
      const matchSearch = t.nombre.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = statusFilter === 'todos' || t.estado.toLowerCase() === statusFilter.toLowerCase();
      return matchSearch && matchStatus;
    });

    if (sortByPrice === 'asc') {
      return [...matched].sort((a, b) => a.precio - b.precio);
    } else if (sortByPrice === 'desc') {
      return [...matched].sort((a, b) => b.precio - a.precio);
    }
    return matched;
  }, [toppings, searchQuery, statusFilter, sortByPrice]);

  const filteredPrecios = useMemo(() => {
    return productos.filter((prod) => {
      const sabor = sabores.find((s) => s.id === prod.sabor_id);
      const tamano = tamanos.find((t) => t.id === prod.tamano_id);
      
      const flavorName = sabor?.nombre || '';
      const sizeName = tamano?.nombre || '';
      const combinationName = `${flavorName} ${sizeName}`.toLowerCase();
      
      const matchSearch = searchQuery.trim() === '' || 
        combinationName.includes(searchQuery.toLowerCase()) ||
        prod.id.toLowerCase().includes(searchQuery.toLowerCase());
        
      const matchCategory = categoryFilter === 'todos' || (sabor && sabor.categoria_id === categoryFilter);
      const matchSize = statusFilter === 'todos' || prod.tamano_id === statusFilter; // reuse status filter variable for size selection in precios
      
      return matchSearch && matchCategory && matchSize;
    });
  }, [productos, sabores, tamanos, searchQuery, categoryFilter, statusFilter]);

  // General statistics strip
  const statsSummary = useMemo(() => {
    const activeFlavors = sabores.filter(s => s.estado === 'Activo').length;
    const activeCups = tamanos.filter(t => t.estado === 'Activo').length;
    const activeTops = toppings.filter(t => t.estado === 'Activo').length;
    const pricedCombinations = productos.filter(p => p.estado === 'Activo').length;

    return {
      activeFlavors,
      activeCups,
      activeTops,
      pricedCombinations
    };
  }, [sabores, tamanos, toppings, productos]);

  return (
    <div className={`min-h-screen transition-colors duration-500 relative pb-12 select-none ${
      isDarkMode ? 'bg-[#030712] text-slate-100' : 'bg-slate-50 text-slate-800'
    }`} id="catalog_admin_wrapper">
      
      {/* Floating Animated Toasts Panel */}
      <div className="fixed top-5 right-5 z-50 flex flex-col gap-2 w-full max-w-sm" id="catalog_toast_container">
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
                {toast.type === 'success' && <Check className="w-4 h-4 shrink-0" />}
                {toast.type === 'warning' && <AlertCircle className="w-4 h-4 shrink-0" />}
                {toast.type === 'error' && <ShieldAlert className="w-4 h-4 shrink-0" />}
                {toast.type === 'info' && <HelpCircle className="w-4 h-4 shrink-0" />}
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

      <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6" id="catalog_admin_container">
        
        {/* HEADER BAR */}
        <div className={`border rounded-3xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-colors duration-300 shadow-xl ${
          isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white border-slate-200'
        }`} id="catalog_header_panel">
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
                <Sliders className="w-5 h-5 text-sky-500" />
                <h1 className={`text-lg font-black uppercase tracking-tight ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>
                  Catálogo y Tarifas
                </h1>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-medium">
                Consola técnica de sabores, cubicaje de vasos, menú de toppings y tarifario activo.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handleOpenAdd}
              className="flex-1 sm:flex-initial bg-sky-500 hover:bg-sky-600 text-white font-black text-xs uppercase tracking-wider py-3.5 px-5 rounded-2xl flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-sky-500/10 hover:shadow-sky-500/20 border border-sky-400/20"
            >
              <Plus className="w-4 h-4" />
              <span>
                {activeTab === 'sabores' && 'Nuevo Sabor'}
                {activeTab === 'tamanos' && 'Nuevo Vaso'}
                {activeTab === 'toppings' && 'Nuevo Topping'}
                {activeTab === 'precios' && 'Fijar Tarifa'}
              </span>
            </button>
          </div>
        </div>

        {/* ENTERPRISE INTELLIGENCE STRIP */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" id="catalog_intelligence_strip">
          
          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500 shrink-0">
              <Milk className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Sabores Activos</div>
              <div className="text-lg font-black font-mono mt-0.5">{statsSummary.activeFlavors}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 shrink-0">
              <CupSoda className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Formatos de Vaso</div>
              <div className="text-lg font-black font-mono mt-0.5">{statsSummary.activeCups}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-400 shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Toppings Menú</div>
              <div className="text-lg font-black font-mono mt-0.5">{statsSummary.activeTops}</div>
            </div>
          </div>

          <div className={`border rounded-2xl p-4 flex items-center gap-3.5 transition shadow-sm ${
            isDarkMode ? 'bg-slate-900/65 border-slate-850/80' : 'bg-white border-slate-200'
          }`}>
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-500 shrink-0">
              <DollarSign className="w-5 h-5" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Tarifas Listadas</div>
              <div className="text-lg font-black font-mono mt-0.5">{statsSummary.pricedCombinations}</div>
            </div>
          </div>

        </div>

        {/* CORE NAV TABS */}
        <div className="flex border-b border-transparent md:border-slate-800/20 gap-1.5 p-1 flex-wrap overflow-x-auto" id="catalog_navigation_tabs">
          {(['sabores', 'tamanos', 'toppings', 'precios'] as TabType[]).map((tab) => (
            <button
              key={tab}
              onClick={() => {
                if (audioEnabled) playAlertChime('click');
                setActiveTab(tab);
              }}
              className={`px-5 py-3 rounded-2xl font-black text-[10px] uppercase tracking-wider transition duration-300 text-center cursor-pointer ${
                activeTab === tab
                  ? isDarkMode 
                    ? 'bg-slate-900 border border-slate-800 text-sky-400 shadow-lg'
                    : 'bg-white border border-slate-250 text-sky-600 shadow-md'
                  : 'text-slate-400 hover:text-sky-500'
              }`}
            >
              {tab === 'sabores' && '🍦 Sabores'}
              {tab === 'tamanos' && '🥤 Vasos (Tamaños)'}
              {tab === 'toppings' && '🍬 Toppings'}
              {tab === 'precios' && '💵 Precios y Productos'}
            </button>
          ))}
        </div>

        {/* SEARCH AND FILTER CONSOLE */}
        <div className={`border rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-center justify-between transition shadow-sm ${
          isDarkMode ? 'bg-slate-900/40 border-slate-850' : 'bg-slate-100/60 border-slate-200'
        }`} id="catalog_filters_panel">
          
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder={`Buscar en ${activeTab === 'sabores' ? 'sabores' : activeTab === 'tamanos' ? 'vasos' : activeTab === 'toppings' ? 'toppings' : 'productos'}...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full text-xs font-semibold rounded-xl pl-10 pr-3 py-2.5 outline-none transition uppercase ${
                isDarkMode 
                  ? 'bg-slate-950 border border-slate-850 text-slate-300 focus:border-slate-700' 
                  : 'bg-white border border-slate-200 text-slate-700 focus:border-slate-300'
              }`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
            
            {/* Filters specific to Sabores Tab */}
            {activeTab === 'sabores' && (
              <>
                <div className="flex items-center gap-1.5 bg-slate-900/10 px-2">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                      isDarkMode 
                        ? 'bg-slate-950 border border-slate-850 text-slate-300 hover:border-slate-700' 
                        : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <option value="todos">Categorías (Todas)</option>
                    {categorias.map(c => (
                      <option key={c.id} value={c.id}>{c.nombre}</option>
                    ))}
                  </select>
                </div>

                <select
                  value={inventoryFilter}
                  onChange={(e) => setInventoryFilter(e.target.value)}
                  className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                    isDarkMode 
                      ? 'bg-slate-950 border border-slate-850 text-slate-300 hover:border-slate-700' 
                      : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <option value="todos">Fórmula (Todas)</option>
                  <option value="receta">Descuenta Stock</option>
                  <option value="noreceta">Sin Receta</option>
                </select>
              </>
            )}

            {/* Price sort specific to Toppings Tab */}
            {activeTab === 'toppings' && (
              <select
                value={sortByPrice}
                onChange={(e) => setSortByPrice(e.target.value as any)}
                className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                  isDarkMode 
                    ? 'bg-slate-950 border border-slate-850 text-slate-300 hover:border-slate-700' 
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <option value="default">Orden Alfabético</option>
                <option value="asc">Precio: Bajo a Alto</option>
                <option value="desc">Precio: Alto a Bajo</option>
              </select>
            )}

            {/* Filter by Category specific to Precios Tab */}
            {activeTab === 'precios' && (
              <>
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                    isDarkMode 
                      ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  <option value="todos">Filtrar Categoría (Todas)</option>
                  {categorias.map(c => (
                    <option key={c.id} value={c.id}>{c.nombre}</option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                    isDarkMode 
                      ? 'bg-slate-950 border border-slate-850 text-slate-300' 
                      : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  <option value="todos">Filtrar Tamaño (Todos)</option>
                  {tamanos.map(t => (
                    <option key={t.id} value={t.id}>{t.nombre}</option>
                  ))}
                </select>
              </>
            )}

            {/* General Status Selector (Active/Inactive) */}
            {activeTab !== 'precios' && (
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={`text-[10px] font-black uppercase rounded-xl px-2.5 py-2.5 outline-none cursor-pointer transition ${
                  isDarkMode 
                    ? 'bg-slate-950 border border-slate-850 text-slate-300 hover:border-slate-700' 
                    : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300'
                }`}
              >
                <option value="todos">Estado (Todos)</option>
                <option value="activo">Activos</option>
                <option value="inactivo">Inactivos</option>
              </select>
            )}

          </div>
        </div>

        {/* TAB VIEWS */}
        <div id="catalog_views_container">
          <AnimatePresence mode="wait">
            
            {/* VIEW 1: Sabores */}
            {activeTab === 'sabores' && (
              <motion.div
                key="sabores-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className={`border rounded-3xl p-6 shadow-xl transition ${
                  isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                {filteredSabores.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
                    <Milk className="w-10 h-10 text-slate-400" />
                    <span className="text-xs">No se encontraron sabores con los criterios de búsqueda especificados.</span>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className={`border-b text-slate-500 uppercase font-black tracking-wider text-[10px] ${
                          isDarkMode ? 'border-slate-800' : 'border-slate-100'
                        }`}>
                          <th className="pb-4">Sabor del Granizado</th>
                          <th className="pb-4">Categoría</th>
                          <th className="pb-4">Control Logístico (Receta)</th>
                          <th className="pb-4 text-center">Menú POS</th>
                          <th className="pb-4 text-right">Editar</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDarkMode ? 'divide-slate-850' : 'divide-slate-100'}`}>
                        {filteredSabores.map((sab) => {
                          const catName = categorias.find(c => c.id === sab.categoria_id)?.nombre || sab.categoria_id;
                          return (
                            <motion.tr 
                              key={sab.id} 
                              layoutId={sab.id}
                              className={`transition-colors duration-200 ${
                                isDarkMode ? 'hover:bg-slate-950/30' : 'hover:bg-slate-50/50'
                              }`}
                            >
                              <td className="py-4 font-black flex items-center gap-3">
                                <div className="w-9 h-9 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-500 font-bold shadow-sm">
                                  <Milk className="w-4.5 h-4.5" />
                                </div>
                                <div>
                                  <span className={`text-sm font-black ${isDarkMode ? 'text-white' : 'text-slate-950'}`}>{sab.nombre}</span>
                                  <div className="text-[9px] text-slate-500 font-mono mt-0.5">{sab.id}</div>
                                </div>
                              </td>
                              <td className="py-4">
                                <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                                  sab.categoria_id === 'cat-con-alc' 
                                    ? 'bg-rose-500/10 text-rose-500 border-rose-500/20' 
                                    : 'bg-emerald-500/10 text-emerald-600 border-emerald-500/20'
                                }`}>
                                  {catName}
                                </span>
                              </td>
                              <td className={`py-4 font-semibold text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                                {sab.require_inventario ? (
                                  <span className="flex items-center gap-1.5 text-sky-500 font-bold">
                                    <Check className="w-3.5 h-3.5" /> Descuenta insumos (mezcla, vaso, pitillo)
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1.5 text-slate-400">
                                    <X className="w-3.5 h-3.5" /> No descuenta materias primas
                                  </span>
                                )}
                              </td>
                              <td className="py-4 text-center">
                                <button
                                  onClick={() => handleToggleStatus(sab, 'sabor')}
                                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border transition cursor-pointer ${
                                    sab.estado === 'Activo'
                                      ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                      : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                                  }`}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${sab.estado === 'Activo' ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'}`}></span>
                                  {sab.estado}
                                </button>
                              </td>
                              <td className="py-4 text-right">
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    onClick={() => handleOpenEdit(sab)}
                                    className={`p-2 rounded-xl border transition cursor-pointer ${
                                      isDarkMode 
                                        ? 'bg-slate-950 hover:bg-slate-800 border-slate-850 text-slate-400 hover:text-white' 
                                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 shadow-sm'
                                    }`}
                                    title="Editar Sabor"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteItem(sab, 'sabor')}
                                    className={`p-2 rounded-xl border transition cursor-pointer ${
                                      isDarkMode 
                                        ? 'bg-slate-950 hover:bg-red-950/40 border-slate-850 hover:border-red-900/50 text-slate-400 hover:text-red-400' 
                                        : 'bg-white hover:bg-red-50 border-slate-200 text-slate-600 hover:text-red-500 shadow-sm'
                                    }`}
                                    title="Eliminar Sabor"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </motion.tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </motion.div>
            )}

            {/* VIEW 2: Vasos (Tamaños) */}
            {activeTab === 'tamanos' && (
              <motion.div
                key="tamanos-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                {filteredTamanos.length === 0 ? (
                  <div className={`border rounded-3xl p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3 ${
                    isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}>
                    <CupSoda className="w-10 h-10 text-slate-400" />
                    <span className="text-xs">No hay vasos registrados.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6" id="cups_visual_grid">
                    {filteredTamanos.map((tam) => {
                      // Calculate dynamic liquid heights inside SVG based on size volume
                      const maxCapacity = 1000; // max reference ml
                      const volumeRatio = Math.min(1.0, Math.max(0.3, tam.volumen_ml / maxCapacity));
                      const liquidPercentage = Math.round(volumeRatio * 100);

                      return (
                        <motion.div
                          key={tam.id}
                          whileHover={{ y: -3, scale: 1.01 }}
                          className={`border rounded-3xl p-5 flex flex-col justify-between shadow-lg relative overflow-hidden transition-all duration-300 ${
                            isDarkMode 
                              ? 'bg-slate-900/90 border-slate-800 hover:border-slate-700 text-white' 
                              : 'bg-white border-slate-200 hover:border-slate-300 text-slate-900'
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <div className="space-y-1">
                              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Formato Vaso</span>
                              <h4 className={`text-base font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{tam.nombre}</h4>
                              <div className="text-xs font-black text-sky-500 font-mono">{tam.volumen_ml} mL de capacidad</div>
                            </div>

                            <button
                              onClick={() => handleToggleStatus(tam, 'tamano')}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border transition cursor-pointer ${
                                tam.estado === 'Activo'
                                  ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                  : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                              }`}
                            >
                              {tam.estado}
                            </button>
                          </div>

                          {/* Dynamic High-Craft Liquid Cup Visualization */}
                          <div className="my-8 flex items-center justify-center">
                            <div className="relative w-24 h-28 flex items-end justify-center group">
                              
                              {/* Glowing background behind cup */}
                              <div className="absolute inset-0 bg-sky-500/5 rounded-full blur-xl group-hover:bg-sky-500/10 transition duration-300" />
                              
                              {/* Cup container SVG outline */}
                              <svg className="w-20 h-28 drop-shadow-md overflow-hidden relative z-10" viewBox="0 0 100 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                                {/* Cup border back glass */}
                                <path d="M15 10 L25 110 L75 110 L85 10" stroke={isDarkMode ? "#334155" : "#cbd5e1"} strokeWidth="4" strokeLinecap="round" />
                                
                                {/* Dynamic Mixture wave fill */}
                                <rect 
                                  x="18" 
                                  y={110 - (90 * volumeRatio)} 
                                  width="64" 
                                  height={90 * volumeRatio} 
                                  rx="2"
                                  fill="url(#granizadoGradient)" 
                                  className="transition-all duration-700 ease-out"
                                />

                                {/* Subtle liquid reflection overlay */}
                                <path d="M22 20 L28 105" stroke="white" strokeWidth="1.5" strokeLinecap="round" opacity="0.15" />

                                <defs>
                                  <linearGradient id="granizadoGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#06b6d4" /> {/* Cyan */}
                                    <stop offset="50%" stopColor="#3b82f6" /> {/* Blue */}
                                    <stop offset="100%" stopColor="#8b5cf6" /> {/* Violet */}
                                  </linearGradient>
                                </defs>
                              </svg>

                              {/* Measurement tick marks */}
                              <div className="absolute right-1 bottom-3 flex flex-col justify-between h-20 text-[8px] font-bold font-mono text-slate-500/70 z-20">
                                <span>Max</span>
                                <span>50%</span>
                                <span>Min</span>
                              </div>
                            </div>
                          </div>

                          <div className={`pt-4 border-t flex justify-between items-center ${
                            isDarkMode ? 'border-slate-850' : 'border-slate-100'
                          }`}>
                            <span className="text-[9px] text-slate-400 font-bold uppercase">Medida física</span>
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => handleOpenEdit(tam)}
                                className={`flex items-center gap-1.5 px-3 py-2 text-[10px] font-black uppercase tracking-wider rounded-xl border transition cursor-pointer ${
                                  isDarkMode 
                                    ? 'bg-slate-950 hover:bg-slate-800 border-slate-850 text-slate-300' 
                                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-700 shadow-sm'
                                }`}
                              >
                                <Edit2 className="w-3 h-3" />
                                <span>Editar</span>
                              </button>
                              <button
                                onClick={() => handleDeleteItem(tam, 'tamano')}
                                className={`flex items-center gap-1.5 px-3 py-2 text-[10px] font-black uppercase tracking-wider rounded-xl border transition cursor-pointer ${
                                  isDarkMode 
                                    ? 'bg-slate-950 hover:bg-red-950/40 border-slate-850 hover:border-red-900/50 text-slate-400 hover:text-red-400' 
                                    : 'bg-slate-50 hover:bg-red-50 border-slate-200 hover:border-red-200 text-slate-600 hover:text-red-500 shadow-sm'
                                }`}
                                title="Eliminar Vaso"
                              >
                                <Trash2 className="w-3 h-3" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            )}

            {/* VIEW 3: Toppings */}
            {activeTab === 'toppings' && (
              <motion.div
                key="toppings-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="space-y-4"
              >
                {filteredToppings.length === 0 ? (
                  <div className={`border rounded-3xl p-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3 ${
                    isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                  }`}>
                    <Sparkles className="w-10 h-10 text-slate-400" />
                    <span className="text-xs">No se encontraron toppings adicionales.</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" id="toppings_cards_grid">
                    {filteredToppings.map((top) => (
                      <motion.div
                        key={top.id}
                        whileHover={{ y: -2 }}
                        className={`border rounded-2xl p-4 flex flex-col justify-between shadow-sm relative overflow-hidden group transition ${
                          isDarkMode 
                            ? 'bg-slate-900 border-slate-850 hover:border-slate-750' 
                            : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center text-violet-500">
                              <Sparkles className="w-4 h-4" />
                            </div>
                            <div>
                              <h4 className={`text-xs font-black ${isDarkMode ? 'text-white' : 'text-slate-900'}`}>{top.nombre}</h4>
                              <span className="text-[9px] text-slate-500 font-mono">ID: {top.id.substring(0, 8)}</span>
                            </div>
                          </div>

                          <button
                            onClick={() => handleToggleStatus(top, 'topping')}
                            className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider border transition ${
                              top.estado === 'Activo'
                                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                            }`}
                          >
                            {top.estado}
                          </button>
                        </div>

                        <div className={`mt-5 pt-3.5 border-t flex justify-between items-center ${
                          isDarkMode ? 'border-slate-850' : 'border-slate-100'
                        }`}>
                          <span className="text-base font-black text-emerald-500 font-mono">${top.precio.toLocaleString()}</span>
                          <div className="flex gap-1.5">
                            <button
                              onClick={() => handleOpenEdit(top)}
                              className={`p-1.5 rounded-lg border transition ${
                                isDarkMode 
                                  ? 'bg-slate-950 hover:bg-slate-800 border-slate-850 text-slate-400 hover:text-white' 
                                  : 'bg-white hover:bg-slate-100 border-slate-200 text-slate-600 shadow-sm'
                              }`}
                              title="Editar Topping"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleDeleteItem(top, 'topping')}
                              className={`p-1.5 rounded-lg border transition ${
                                isDarkMode 
                                  ? 'bg-slate-950 hover:bg-red-950/40 border-slate-850 hover:border-red-900/50 text-slate-400 hover:text-red-400' 
                                  : 'bg-white hover:bg-red-50 border-slate-200 text-slate-600 hover:text-red-500 shadow-sm'
                              }`}
                              title="Eliminar Topping"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* VIEW 4: Precios y Tarifas */}
            {activeTab === 'precios' && (
              <motion.div
                key="precios-tab"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className={`border rounded-3xl p-6 shadow-xl transition ${
                  isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
                }`}
              >
                {filteredPrecios.length === 0 ? (
                  <div className="py-12 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
                    <DollarSign className="w-10 h-10 text-slate-400" />
                    <span className="text-xs">No hay tarifas registradas con los filtros indicados.</span>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className={`border-b text-slate-500 uppercase font-black tracking-wider text-[10px] ${
                          isDarkMode ? 'border-slate-800' : 'border-slate-100'
                        }`}>
                          <th className="pb-4">Sabor Base</th>
                          <th className="pb-4">Tamaño Copa/Vaso</th>
                          <th className="pb-4 text-right">Precio de Venta Base</th>
                          <th className="pb-4 text-center">Menú Venta</th>
                          <th className="pb-4 text-right">Fijar Tarifa</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${isDarkMode ? 'divide-slate-850' : 'divide-slate-100'}`}>
                        {filteredPrecios.map((prod) => {
                          const sab = sabores.find(s => s.id === prod.sabor_id);
                          const tam = tamanos.find(t => t.id === prod.tamano_id);
                          const sabName = sab?.nombre || prod.sabor_id;
                          const tamName = tam?.nombre || prod.tamano_id;
                          return (
                            <motion.tr 
                              key={prod.id} 
                              layout
                              className={`transition-colors duration-200 ${
                                isDarkMode ? 'hover:bg-slate-950/30' : 'hover:bg-slate-50/50'
                              }`}
                            >
                              <td className="py-4 font-black">
                                <span className={isDarkMode ? 'text-white' : 'text-slate-900'}>{sabName}</span>
                                {sab?.categoria_id === 'cat-con-alc' && (
                                  <span className="ml-2 bg-rose-500/15 text-rose-500 text-[8px] font-black uppercase px-1.5 py-0.5 rounded border border-rose-500/20">Alc.</span>
                                )}
                              </td>
                              <td className="py-4 font-bold text-sky-500">
                                {tamName} {tam?.volumen_ml && <span className="text-[10px] font-medium text-slate-400 font-mono">({tam.volumen_ml} ml)</span>}
                              </td>
                              <td className="py-4 text-right font-mono font-black text-emerald-500 text-sm">
                                ${prod.precio_base.toLocaleString()}
                              </td>
                              <td className="py-4 text-center">
                                <button
                                  onClick={() => handleToggleStatus(prod, 'producto')}
                                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border transition cursor-pointer ${
                                    prod.estado === 'Activo'
                                      ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20'
                                      : 'bg-rose-500/10 text-rose-500 border-rose-500/20'
                                  }`}
                                >
                                  {prod.estado}
                                </button>
                              </td>
                              <td className="py-4 text-right">
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    onClick={() => handleOpenEdit(prod)}
                                    className={`p-2 rounded-xl border transition cursor-pointer ${
                                      isDarkMode 
                                        ? 'bg-slate-950 hover:bg-slate-800 border-slate-850 text-slate-400 hover:text-white' 
                                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 shadow-sm'
                                    }`}
                                    title="Establecer tarifa"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteItem(prod, 'producto')}
                                    className={`p-2 rounded-xl border transition cursor-pointer ${
                                      isDarkMode 
                                        ? 'bg-slate-950 hover:bg-red-950/40 border-slate-850 hover:border-red-900/50 text-slate-400 hover:text-red-400' 
                                        : 'bg-white hover:bg-red-50 border-slate-200 text-slate-600 hover:text-red-500 shadow-sm'
                                    }`}
                                    title="Eliminar Combinación"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </motion.tr>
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

      {/* MODAL WINDOW FOR CRUD */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', damping: 25, stiffness: 220 }}
              className={`border rounded-3xl w-full max-w-md p-6 shadow-2xl relative select-none ${
                isDarkMode ? 'bg-slate-900 border-slate-850 text-white' : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex justify-between items-center mb-5 border-b pb-3 border-slate-800/10">
                <h3 className="text-sm font-black uppercase tracking-wider flex items-center gap-2">
                  <Sliders className="w-5 h-5 text-sky-500" />
                  <span>
                    {editingId ? 'Editar registro' : 'Agregar nuevo'}
                  </span>
                </h3>
                <button 
                  onClick={() => setShowModal(false)} 
                  className="text-slate-400 hover:text-red-500 transition p-1 rounded-full cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-4">
                
                {/* Sabor input form */}
                {activeTab === 'sabores' && (
                  <>
                    <div className="space-y-1">
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Nombre del Sabor
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Kiwi Silvestre, Frutos del Bosque"
                        value={saborNombre}
                        onChange={(e) => setSaborNombre(e.target.value)}
                        className={`w-full text-xs rounded-xl p-3 outline-none focus:border-sky-500 transition ${
                          isDarkMode 
                            ? 'bg-slate-950 border border-slate-850 text-white' 
                            : 'bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white'
                        }`}
                        required
                        autoFocus
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Categoría Granizado
                      </label>
                      <select
                        value={saborCategoria}
                        onChange={(e) => setSaborCategoria(e.target.value)}
                        className={`w-full text-xs rounded-xl p-3 outline-none cursor-pointer ${
                          isDarkMode 
                            ? 'bg-slate-950 border border-slate-850 text-white' 
                            : 'bg-slate-50 border border-slate-200 text-slate-900'
                        }`}
                      >
                        {categorias.map(c => (
                          <option key={c.id} value={c.id}>{c.nombre}</option>
                        ))}
                      </select>
                    </div>

                    <div className={`p-4 rounded-2xl border transition ${
                      isDarkMode ? 'bg-slate-950 border-slate-850' : 'bg-slate-50 border-slate-200'
                    }`}>
                      <label className="flex items-center gap-3 text-xs text-slate-400 font-bold cursor-pointer">
                        <input
                          type="checkbox"
                          checked={saborRequireInv}
                          onChange={(e) => setSaborRequireInv(e.target.checked)}
                          className="w-4.5 h-4.5 rounded border-slate-300 text-sky-500 bg-slate-900 focus:ring-0 cursor-pointer"
                        />
                        <span className={isDarkMode ? 'text-slate-200' : 'text-slate-800'}>
                          ¿Requiere receta y descuenta stock?
                        </span>
                      </label>
                      <p className="text-[10px] text-slate-500 mt-2.5 leading-relaxed">
                        Al activarse, el software de caja (POS) descontará automáticamente {tamanoVolumen || 'ml'} ml de la mezcla y 1 vaso físico por cada venta.
                      </p>
                    </div>
                  </>
                )}

                {/* Tamaño input form */}
                {activeTab === 'tamanos' && (
                  <>
                    <div className="space-y-1">
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Denominación del Vaso (Formato)
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Mega 16oz, Infantil 6oz"
                        value={tamanoNombre}
                        onChange={(e) => setTamanoNombre(e.target.value)}
                        className={`w-full text-xs rounded-xl p-3 outline-none focus:border-sky-500 transition ${
                          isDarkMode 
                            ? 'bg-slate-950 border border-slate-850 text-white' 
                            : 'bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white'
                        }`}
                        required
                        autoFocus
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Cubicaje en Mililitros (mL)
                      </label>
                      <input
                        type="number"
                        min="1"
                        placeholder="Ej. 480"
                        value={tamanoVolumen}
                        onChange={(e) => setTamanoVolumen(e.target.value === '' ? '' : Number(e.target.value))}
                        className={`w-full text-xs rounded-xl p-3 outline-none focus:border-sky-500 transition ${
                          isDarkMode 
                            ? 'bg-slate-950 border border-slate-850 text-white' 
                            : 'bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white'
                        }`}
                        required
                      />
                      <p className="text-[10px] text-slate-500 mt-1">
                        Utilizado para calcular las mermas exactas en el tanque de mezcla líquida.
                      </p>
                    </div>
                  </>
                )}

                {/* Topping input form */}
                {activeTab === 'toppings' && (
                  <>
                    <div className="space-y-1">
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Nombre del Adicional (Topping)
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. Gomitas de Oso, Lecherita"
                        value={toppingNombre}
                        onChange={(e) => setToppingNombre(e.target.value)}
                        className={`w-full text-xs rounded-xl p-3 outline-none focus:border-sky-500 transition ${
                          isDarkMode 
                            ? 'bg-slate-950 border border-slate-850 text-white' 
                            : 'bg-slate-50 border border-slate-200 text-slate-900 focus:bg-white'
                        }`}
                        required
                        autoFocus
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Precio de Venta Base ($ COP)
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="Ej. 1000"
                        value={toppingPrecio}
                        onChange={(e) => setToppingPrecio(e.target.value === '' ? '' : Number(e.target.value))}
                        className={`w-full text-xs font-bold font-mono rounded-xl p-3 outline-none focus:border-sky-500 transition ${
                          isDarkMode 
                            ? 'bg-slate-950 border border-slate-850 text-emerald-400' 
                            : 'bg-slate-50 border border-slate-200 text-emerald-600 focus:bg-white'
                        }`}
                        required
                      />
                    </div>
                  </>
                )}

                {/* Precios (Productos) input form */}
                {activeTab === 'precios' && (
                  <>
                    <div className="space-y-1">
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Sabor Base
                      </label>
                      <select
                        value={precioSaborId}
                        onChange={(e) => setPrecioSaborId(e.target.value)}
                        disabled={editingId !== null}
                        className={`w-full text-xs rounded-xl p-3 outline-none disabled:opacity-55 ${
                          isDarkMode 
                            ? 'bg-slate-950 border border-slate-850 text-white' 
                            : 'bg-slate-50 border border-slate-200 text-slate-900'
                        }`}
                      >
                        {sabores.map(s => (
                          <option key={s.id} value={s.id}>{s.nombre}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Formato Vaso
                      </label>
                      <select
                        value={precioTamanoId}
                        onChange={(e) => setPrecioTamanoId(e.target.value)}
                        disabled={editingId !== null}
                        className={`w-full text-xs rounded-xl p-3 outline-none disabled:opacity-55 ${
                          isDarkMode 
                            ? 'bg-slate-950 border border-slate-850 text-white' 
                            : 'bg-slate-50 border border-slate-200 text-slate-900'
                        }`}
                      >
                        {tamanos.map(t => (
                          <option key={t.id} value={t.id}>{t.nombre}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="block text-[9px] font-black text-slate-400 uppercase tracking-widest">
                        Precio de Venta Base ($ COP)
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="Ej. 5000"
                        value={precioBase}
                        onChange={(e) => setPrecioBase(e.target.value === '' ? '' : Number(e.target.value))}
                        className={`w-full text-sm font-black font-mono rounded-xl p-3 outline-none focus:border-sky-500 transition ${
                          isDarkMode 
                            ? 'bg-slate-950 border border-slate-850 text-emerald-400' 
                            : 'bg-slate-50 border border-slate-200 text-emerald-600 focus:bg-white'
                        }`}
                        required
                        autoFocus
                      />
                    </div>
                  </>
                )}

                <div className="flex gap-3 pt-5 border-t border-slate-800/10 mt-6">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className={`flex-1 py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-wider border transition cursor-pointer ${
                      isDarkMode 
                        ? 'bg-slate-950 border-slate-850 text-slate-400 hover:text-white' 
                        : 'bg-slate-50 border-slate-250 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="flex-1 bg-sky-500 hover:bg-sky-600 text-white py-3.5 rounded-2xl text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shadow-lg shadow-sky-500/10 border border-sky-400/20"
                  >
                    <Save className="w-4 h-4" />
                    <span>Guardar Cambios</span>
                  </button>
                </div>

              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DIÁLOGO DE CONFIRMACIÓN DE ELIMINACIÓN PERSONALIZADO */}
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
                  ¿Estás seguro de que deseas eliminar permanentemente <span className="font-bold text-slate-200">"{deleteConfirm.displayName}"</span>? Esta acción se registrará en la auditoría técnica.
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
