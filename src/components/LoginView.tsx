/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { db } from '../db';
import { User, Turno } from '../types';
import { LogIn, Key, Mail, ShieldAlert, SunDim } from 'lucide-react';
import { apiFetch, setAuthToken } from '../services/apiClient';
import NeonLogo from './NeonLogo';

interface LoginViewProps {
  onLoginSuccess: (user: User, shift: Turno | null) => void;
}

export default function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeShifts, setActiveShifts] = useState<Turno[]>([]);
  const [selectedShiftToContinue, setSelectedShiftToContinue] = useState<string | null>(null);

  useEffect(() => {
    // Load active open shifts to show if there is one open
    db.turnos.where('estado').equals('Abierto').toArray().then((shifts) => {
      setActiveShifts(shifts);
    });
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Por favor ingrese correo y contraseña.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // If online, attempt to login via real backend API
      if (navigator.onLine) {
        try {
          const res = await fetch('/api/v1/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: email.trim().toLowerCase(), password })
          });
          if (res.ok) {
            const data = await res.json();
            if (data.success && data.user) {
              if (data.token) {
                setAuthToken(data.token);
              }
              await db.users.put(data.user);
              
              // Download and store seed data on first login!
              try {
                const seedRes = await apiFetch('/api/v1/seed-data');
                if (seedRes.ok) {
                  const seedData = await seedRes.json();
                  
                  // Clear skip_seeding so we actually import the seeds
                  localStorage.removeItem('skip_seeding');

                  // Store seedData keys to Dexie
                  if (seedData.users && Array.isArray(seedData.users)) {
                    await db.users.bulkPut(seedData.users);
                  }
                  if (seedData.empleados && Array.isArray(seedData.empleados)) {
                    await db.empleados.bulkPut(seedData.empleados);
                  }
                  if (seedData.categorias && Array.isArray(seedData.categorias)) {
                    await db.categorias.bulkPut(seedData.categorias);
                  }
                  if (seedData.sabores && Array.isArray(seedData.sabores)) {
                    await db.sabores.bulkPut(seedData.sabores);
                  }
                  if (seedData.tamanos && Array.isArray(seedData.tamanos)) {
                    await db.tamanos.bulkPut(seedData.tamanos);
                  }
                  if (seedData.toppings && Array.isArray(seedData.toppings)) {
                    await db.toppings.bulkPut(seedData.toppings);
                  }
                  if (seedData.productos && Array.isArray(seedData.productos)) {
                    await db.productos.bulkPut(seedData.productos);
                  }
                  if (seedData.recetas && Array.isArray(seedData.recetas)) {
                    await db.recetas.bulkPut(seedData.recetas);
                  }
                  if (seedData.inventario && Array.isArray(seedData.inventario)) {
                    await db.inventario.bulkPut(seedData.inventario);
                  }
                  if (seedData.combos && Array.isArray(seedData.combos)) {
                    await db.combos.bulkPut(seedData.combos);
                  }
                  if (seedData.promociones && Array.isArray(seedData.promociones)) {
                    await db.promociones.bulkPut(seedData.promociones);
                  }
                  if (seedData.proveedores && Array.isArray(seedData.proveedores)) {
                    await db.proveedores.bulkPut(seedData.proveedores);
                  }
                  if (seedData.auditoria && Array.isArray(seedData.auditoria)) {
                    await db.auditoria.bulkPut(seedData.auditoria);
                  }
                  if (seedData.precio_historial && Array.isArray(seedData.precio_historial)) {
                    await db.precio_historial.bulkPut(seedData.precio_historial);
                  }

                  // Also warm up cache timers so we don't refetch catalog/live immediately
                  const now = Date.now();
                  localStorage.setItem('granizados_cache_catalog_time', String(now));
                  localStorage.setItem('granizados_cache_live_time', String(now));
                }
              } catch (seedErr) {
                console.error('Failed to download seed data on login:', seedErr);
              }
              
              // Load active shift from backend if any
              let activeShift = null;
              try {
                const shiftRes = await apiFetch(`/api/v1/turno/activo/${data.user.id}`);
                if (shiftRes.ok) {
                  activeShift = await shiftRes.json();
                  if (activeShift) {
                    await db.turnos.put(activeShift);
                  }
                }
              } catch (e) {
                console.warn('Could not fetch active shift from backend', e);
              }

              if (!activeShift) {
                activeShift = await db.turnos.where('empleado_id').equals(data.user.id).and(t => t.estado === 'Abierto').first();
              }

              onLoginSuccess(data.user, activeShift || null);
              return;
            }
          } else {
            const errData = await res.json();
            setError(errData.message || 'Credenciales inválidas.');
            setLoading(false);
            return;
          }
        } catch (apiErr) {
          console.warn('Real API login failed, attempting local fallback', apiErr);
        }
      }

      // Offline fallback & database login check
      const user = await db.users
        .where('email')
        .equals(email.trim().toLowerCase())
        .first();

      if (!user) {
        // Simple client side credentials fallback
        if (email === 'admin@granizados.com' && password === 'admin123') {
          const defaultAdmin: User = { id: 'usr-admin', email: 'admin@granizados.com', nombre: 'Administrador Principal', rol: 'Admin', estado: 'Activo', created_at: new Date().toISOString() };
          await db.users.put(defaultAdmin);
          onLoginSuccess(defaultAdmin, null);
          return;
        } else if (email === 'juan@granizados.com' && password === 'juan123') {
          const defaultEmp: User = { id: 'usr-juan', email: 'juan@granizados.com', nombre: 'Juan Pérez', rol: 'Empleado', estado: 'Activo', created_at: new Date().toISOString() };
          await db.users.put(defaultEmp);
          
          // Check shift
          const activeShift = await db.turnos.where('empleado_id').equals('usr-juan').and(t => t.estado === 'Abierto').first();
          onLoginSuccess(defaultEmp, activeShift || null);
          return;
        }

        setError('Usuario no registrado localmente o credenciales incorrectas.');
        setLoading(false);
        return;
      }

      // Check passwords (for demo, simple matching: 'admin123' for admin, 'juan123' for juan, 'maria123' for maria)
      const expectedPass = user.id === 'usr-admin' ? 'admin123' : user.id === 'usr-juan' ? 'juan123' : 'maria123';
      if (password !== expectedPass) {
        setError('Contraseña incorrecta.');
        setLoading(false);
        return;
      }

      if (user.estado === 'Inactivo') {
        setError('Este usuario está inactivo.');
        setLoading(false);
        return;
      }

      // Login success: search for active shift
      const userShift = await db.turnos
        .where('empleado_id')
        .equals(user.id)
        .and((t) => t.estado === 'Abierto')
        .first();

      onLoginSuccess(user, userShift || null);
    } catch (err) {
      setError('Error al iniciar sesión.');
    } finally {
      setLoading(false);
    }
  };

  const handleContinueShift = async (shift: Turno) => {
    const user = await db.users.where('id').equals(shift.empleado_id).first();
    if (user) {
      onLoginSuccess(user, shift);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 py-12" id="login_container">
      {/* Decorative Brand Header */}
      <div className="flex flex-col items-center mb-4 text-center" id="brand_header">
        <NeonLogo size="xl" className="mb-2 scale-90 sm:scale-100" />
        <h1 className="text-2xl font-black text-slate-200 tracking-tight uppercase">
          Son Granizados
        </h1>
        <p className="text-xs text-slate-400 mt-1 max-w-xs">
          Punto de Venta Offline-First y Gestión de Inventarios
        </p>
      </div>

      <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-8" id="login_card">
        <h2 className="text-xl font-bold text-white mb-6 flex items-center gap-2">
          <LogIn className="w-5 h-5 text-sky-400" />
          Ingresar al Sistema
        </h2>

        {error && (
          <div className="bg-red-950/50 border border-red-500/50 text-red-200 text-xs rounded-lg p-3 mb-4 flex items-start gap-2" id="login_error">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Usuario (Correo)
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="email"
                placeholder="ejemplo@granizados.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 rounded-xl py-3 pl-10 pr-4 text-white text-sm outline-none transition"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1">
              Contraseña
            </label>
            <div className="relative">
              <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 focus:border-sky-500 focus:ring-1 focus:ring-sky-500 rounded-xl py-3 pl-10 pr-4 text-white text-sm outline-none transition"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-sky-500 hover:bg-sky-600 text-white font-bold py-3 px-4 rounded-xl transition shadow-lg shadow-sky-500/20 active:scale-[0.98] disabled:opacity-50 text-sm mt-2 cursor-pointer flex justify-center items-center gap-2"
            id="btn_submit_login"
          >
            {loading ? 'Iniciando...' : 'Entrar'}
          </button>
        </form>

        {/* Demo Users Tip */}
        <div className="mt-6 pt-4 border-t border-slate-800/80 text-center">
          <p className="text-[11px] text-slate-500">
            Demos: <strong className="text-slate-400">admin@granizados.com</strong> (pass: admin123) / <strong className="text-slate-400">juan@granizados.com</strong> (pass: juan123)
          </p>
        </div>
      </div>

      {/* Turnos abiertos detectados */}
      {activeShifts.length > 0 && (
        <div className="w-full max-w-md bg-amber-950/20 border border-amber-500/30 rounded-2xl p-6 mt-6 shadow-xl" id="active_shifts_card">
          <h3 className="text-amber-400 font-bold text-sm flex items-center gap-2 mb-3">
            <SunDim className="w-5 h-5 text-amber-500 animate-spin-slow" />
            Turnos Abiertos Detectados
          </h3>
          <p className="text-xs text-slate-300 mb-4">
            Hay sesiones de trabajo que no se han cerrado. Selecciona una para continuar operando:
          </p>
          <div className="space-y-2">
            {activeShifts.map((shift) => (
              <button
                key={shift.id}
                onClick={() => handleContinueShift(shift)}
                className="w-full bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-amber-500/50 text-left p-3 rounded-xl flex justify-between items-center transition cursor-pointer text-xs"
              >
                <div>
                  <div className="text-slate-200 font-bold">{shift.empleado_nombre}</div>
                  <div className="text-slate-400 mt-0.5">Inicio: {new Date(shift.fecha_inicio).toLocaleTimeString()}</div>
                </div>
                <span className="bg-amber-500/20 text-amber-400 font-bold px-3 py-1 rounded-full text-[10px] uppercase tracking-wider">
                  Continuar Turno
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
