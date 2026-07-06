/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { db, populateSeedData } from './db';
import { User, Turno } from './types';
import LoginView from './components/LoginView';
import DashboardEmpleado from './components/DashboardEmpleado';
const DashboardAdmin = React.lazy(() => import('./components/dashboard/DashboardAdmin'));
import POSView from './components/POSView';
import InventoryAdmin from './components/InventoryAdmin';
import PromotionsAdmin from './components/PromotionsAdmin';
import CombosAdmin from './components/CombosAdmin';
import AuditAdmin from './components/AuditAdmin';
import ReportsView from './components/ReportsView';
import EmployeesAdmin from './components/EmployeesAdmin';
import SuppliersAdmin from './components/SuppliersAdmin';
import ApiDocsView from './components/ApiDocsView';
import TestsRunnerView from './components/TestsRunnerView';
import CatalogAdmin from './components/CatalogAdmin';
import { runSynchronization, addToSyncQueue } from './services/syncService';
import { SunDim, ShieldCheck, RefreshCw } from 'lucide-react';
import { useSyncStatus } from './hooks/useSyncStatus';
import { clearAuthToken } from './services/apiClient';
import { startRealtimeSync, stopRealtimeSync } from './services/supabaseClient';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeShift, setActiveShift] = useState<Turno | null>(null);
  const [currentView, setCurrentView] = useState<'login' | 'dashboard_empleado' | 'dashboard_admin' | 'pos' | 'inventory' | 'promotions' | 'combos' | 'auditoria' | 'reports' | 'employees' | 'suppliers' | 'api_docs' | 'tests_runner' | 'catalog'>('login');
  const [dbSeeded, setDbSeeded] = useState(false);

  const { isOnline, pendingCount, syncing, triggerSync } = useSyncStatus();

  useEffect(() => {
    const handleUnauthorized = () => {
      setCurrentUser(null);
      setActiveShift(null);
      clearAuthToken();
      localStorage.removeItem('granizados_user');
      localStorage.removeItem('granizados_shift_id');
      stopRealtimeSync();
      setCurrentView('login');
    };
    window.addEventListener('auth_unauthorized', handleUnauthorized);

    // 1. Seed IndexedDB with master catalog and stock lists
    populateSeedData().then(() => {
      setDbSeeded(true);
      // Attempt first sync
      if (navigator.onLine) {
        runSynchronization();
      }
    });

    // 2. Check for active session inside localStorage
    const savedUser = localStorage.getItem('granizados_user');
    const savedShiftId = localStorage.getItem('granizados_shift_id');

    if (savedUser) {
      const parsedUser = JSON.parse(savedUser) as User;
      setCurrentUser(parsedUser);
      startRealtimeSync(parsedUser);

      if (parsedUser.rol === 'Admin') {
        setCurrentView('dashboard_admin');
      } else {
        if (savedShiftId) {
          db.turnos.get(savedShiftId).then((shift) => {
            if (shift && shift.estado === 'Abierto') {
              setActiveShift(shift);
              setCurrentView('dashboard_empleado');
            } else {
              setCurrentView('login');
            }
          });
        } else {
          setCurrentView('login');
        }
      }
    }

    return () => {
      window.removeEventListener('auth_unauthorized', handleUnauthorized);
    };
  }, []);

  // Automatically find or create an open shift when entering the POS view
  useEffect(() => {
    if (currentView === 'pos' && currentUser && !activeShift) {
      const ensureShift = async () => {
        try {
          // Look for any existing open shift in IndexedDB
          const openShift = await db.turnos.where('estado').equals('Abierto').first();
          if (openShift) {
            setActiveShift(openShift);
            localStorage.setItem('granizados_shift_id', openShift.id);
          } else {
            // Create a default active shift automatically for the operator
            const newShift: Turno = {
              id: `trn-${Date.now()}`,
              empleado_id: currentUser.id,
              empleado_nombre: currentUser.nombre,
              fecha_inicio: new Date().toISOString(),
              estado: 'Abierto',
              total_efectivo: 0,
              total_nequi: 0,
              total_transferencias: 0,
              total_otros: 0,
              total_vendido: 0,
              created_at: new Date().toISOString()
            };
            await db.turnos.add(newShift);
            addToSyncQueue('turno_abrir', newShift);
            await db.auditoria.add({
              id: `aud-${Date.now()}`,
              usuario_id: currentUser.id,
              usuario_nombre: currentUser.nombre,
              tabla: 'turnos',
              accion: 'INICIO_TURNO',
              datos_nuevos: JSON.stringify(newShift),
              fecha: new Date().toISOString()
            });
            setActiveShift(newShift);
            localStorage.setItem('granizados_shift_id', newShift.id);
            runSynchronization().catch(err => console.error("Auto sync after shift open:", err));
          }
        } catch (error) {
          console.error("Error setting up active shift:", error);
        }
      };
      ensureShift();
    }
  }, [currentView, currentUser, activeShift]);

  const handleLoginSuccess = async (user: User, shift: Turno | null) => {
    setCurrentUser(user);
    localStorage.setItem('granizados_user', JSON.stringify(user));
    startRealtimeSync(user);

    if (user.rol === 'Admin') {
      setCurrentView('dashboard_admin');
    } else {
      if (shift) {
        setActiveShift(shift);
        localStorage.setItem('granizados_shift_id', shift.id);
        setCurrentView('dashboard_empleado');
      } else {
        // No active shift, we need to open one!
        // We'll create a default active shift automatically to speed up POS entry in under 10s!
        const defaultShift: Turno = {
          id: `trn-${Date.now()}`,
          empleado_id: user.id,
          empleado_nombre: user.nombre,
          fecha_inicio: new Date().toISOString(),
          estado: 'Abierto',
          total_efectivo: 0,
          total_nequi: 0,
          total_transferencias: 0,
          total_otros: 0,
          total_vendido: 0,
          created_at: new Date().toISOString()
        };

        await db.turnos.add(defaultShift);
        addToSyncQueue('turno_abrir', defaultShift);
        
        // Audit log
        await db.auditoria.add({
          id: `aud-${Date.now()}`,
          usuario_id: user.id,
          usuario_nombre: user.nombre,
          tabla: 'turnos',
          accion: 'INICIO_TURNO',
          datos_nuevos: JSON.stringify(defaultShift),
          fecha: new Date().toISOString()
        });

        setActiveShift(defaultShift);
        localStorage.setItem('granizados_shift_id', defaultShift.id);
        setCurrentView('dashboard_empleado');
        runSynchronization().catch(err => console.error("Auto sync after shift open:", err));
      }
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setActiveShift(null);
    clearAuthToken();
    localStorage.removeItem('granizados_user');
    localStorage.removeItem('granizados_shift_id');
    stopRealtimeSync();
    setCurrentView('login');
  };

  const handleShiftClosed = () => {
    setActiveShift(null);
    localStorage.removeItem('granizados_shift_id');
    setCurrentView('login');
  };

  if (!dbSeeded) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 gap-3" id="loading_app_container">
        <SunDim className="w-10 h-10 text-sky-400 animate-spin" />
        <span className="text-xs font-bold uppercase tracking-widest text-slate-500">Iniciando Base de Datos Local...</span>
      </div>
    );
  }

  // Render routing dynamically
  const renderContent = () => {
    switch (currentView) {
      case 'login':
        return <LoginView onLoginSuccess={handleLoginSuccess} />;

      case 'dashboard_empleado':
        if (!currentUser || !activeShift) return <LoginView onLoginSuccess={handleLoginSuccess} />;
        return (
          <DashboardEmpleado
            user={currentUser}
            activeShift={activeShift}
            onLogout={handleLogout}
            onGoToPOS={() => setCurrentView('pos')}
            onShiftClosed={handleShiftClosed}
          />
        );

      case 'dashboard_admin':
        if (!currentUser) return <LoginView onLoginSuccess={handleLoginSuccess} />;
        return (
          <React.Suspense fallback={
            <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6 text-center text-slate-500 uppercase text-xs font-black tracking-widest">
              Cargando Módulo de Administración...
            </div>
          }>
            <DashboardAdmin
              user={currentUser}
              onLogout={handleLogout}
              onNavigate={(view) => setCurrentView(view)}
            />
          </React.Suspense>
        );

      case 'pos':
        if (!currentUser) return <LoginView onLoginSuccess={handleLoginSuccess} />;
        if (!activeShift) {
          return (
            <div className="min-h-screen bg-[#030712] flex flex-col items-center justify-center text-slate-400 gap-3" id="pos_initializing_loader">
              <SunDim className="w-10 h-10 text-sky-400 animate-spin" />
              <span className="text-xs font-black uppercase tracking-widest text-slate-500">Iniciando Terminal de Ventas (POS)...</span>
            </div>
          );
        }
        return (
          <POSView
            user={currentUser}
            activeShift={activeShift}
            onGoBack={() => {
              if (currentUser.rol === 'Admin') {
                setCurrentView('dashboard_admin');
              } else {
                setCurrentView('dashboard_empleado');
              }
            }}
            onSaleCompleted={() => {
              if (currentUser.rol === 'Admin') {
                setCurrentView('dashboard_admin');
              } else {
                setCurrentView('dashboard_empleado');
              }
            }}
          />
        );

      case 'inventory':
        return (
          <InventoryAdmin
            onGoBack={() => {
              if (currentUser?.rol === 'Admin') {
                setCurrentView('dashboard_admin');
              } else {
                setCurrentView('dashboard_empleado');
              }
            }}
          />
        );

      case 'promotions':
        return (
          <PromotionsAdmin
            onGoBack={() => setCurrentView('dashboard_admin')}
          />
        );

      case 'combos':
        return (
          <CombosAdmin
            onGoBack={() => setCurrentView('dashboard_admin')}
          />
        );

      case 'auditoria':
        return (
          <AuditAdmin
            onGoBack={() => setCurrentView('dashboard_admin')}
          />
        );

      case 'reports':
        return (
          <ReportsView
            onGoBack={() => setCurrentView('dashboard_admin')}
          />
        );

      case 'employees':
        return (
          <EmployeesAdmin
            onGoBack={() => setCurrentView('dashboard_admin')}
          />
        );

      case 'suppliers':
        return (
          <SuppliersAdmin
            onGoBack={() => setCurrentView('dashboard_admin')}
          />
        );

      case 'api_docs':
        return (
          <ApiDocsView
            onGoBack={() => setCurrentView('dashboard_admin')}
          />
        );

      case 'tests_runner':
        return (
          <TestsRunnerView
            onGoBack={() => setCurrentView('dashboard_admin')}
          />
        );

      case 'catalog':
        return (
          <CatalogAdmin
            onGoBack={() => setCurrentView('dashboard_admin')}
          />
        );

      default:
        return <LoginView onLoginSuccess={handleLoginSuccess} />;
    }
  };

  return (
    <>
      {renderContent()}
      {currentUser && (
        <div className="fixed bottom-4 right-4 z-50 flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-full px-4 py-2 shadow-2xl text-xs font-semibold select-none">
          <div className="flex items-center gap-1.5">
            {isOnline ? (
              <>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="text-emerald-400">En línea</span>
              </>
            ) : (
              <>
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse"></span>
                <span className="text-rose-400">Sin conexión</span>
              </>
            )}
          </div>
          {pendingCount > 0 && (
            <>
              <span className="text-slate-700">|</span>
              <div className="flex items-center gap-2">
                <span className="text-amber-400 font-bold">{pendingCount} pendientes</span>
                {isOnline && (
                  <button
                    onClick={triggerSync}
                    disabled={syncing}
                    title="Sincronizar ahora"
                    className="text-sky-400 hover:text-sky-300 p-1 rounded-full transition hover:bg-slate-800"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
