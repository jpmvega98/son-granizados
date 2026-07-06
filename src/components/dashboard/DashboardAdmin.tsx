/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { DashboardAdminProps } from './types';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useDashboardData } from './hooks/useDashboardData';
import { useSync } from './hooks/useSync';
import { pullOperationalDataFromServer } from '../../services/syncService';
import { useAutoRefresh } from './hooks/useAutoRefresh';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';

import { DashboardHeader } from './DashboardHeader';
import { StatsBentoGrid } from './StatsBentoGrid';
import { AlertsBoard } from './AlertsBoard';
import { ActiveShiftsMonitor } from './ActiveShiftsMonitor';
import { RecentSalesStream } from './RecentSalesStream';
import { ActionsMenu } from './ActionsMenu';
import { DashboardSkeleton } from './skeletons/DashboardSkeleton';

import { ErrorBoundary } from './ErrorBoundary';
import { BackgroundParticles } from './BackgroundParticles';
import { ToastNotification, ToastMessage } from './ToastNotification';
import { playAlertChime } from './utils/sound';

export default function DashboardAdmin({ user, onLogout, onNavigate }: DashboardAdminProps) {
  const isOnline = useOnlineStatus();
  const { data, loading, refresh } = useDashboardData();
  const { syncing, triggerSync } = useSync(isOnline, refresh);

  // 1. Dark/Light theme state (Default to True for Dark Theme)
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('admin_theme_mode');
    return saved !== 'light'; // default to dark if not light
  });

  const handleToggleTheme = useCallback(() => {
    setIsDarkMode((prev) => {
      const newVal = !prev;
      localStorage.setItem('admin_theme_mode', newVal ? 'dark' : 'light');
      playAlertChime('click');
      return newVal;
    });
  }, []);

  // 2. Audio enablement state (Default to True)
  const [audioEnabled, setAudioEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem('admin_audio_enabled');
    return saved !== 'false'; // default to true if not false
  });

  const handleToggleAudio = useCallback(() => {
    setAudioEnabled((prev) => {
      const newVal = !prev;
      localStorage.setItem('admin_audio_enabled', newVal ? 'true' : 'false');
      // Play instant toggle chime feedback
      if (newVal) {
        setTimeout(() => playAlertChime('success'), 50);
      }
      return newVal;
    });
  }, []);

  // 3. Toasts state
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((type: ToastMessage['type'], message: string) => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    
    // Automatically dismiss after 4 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // 4. Listen to synchronization lifecycle to trigger gorgeous toasts and chimes
  const prevSyncing = useRef(syncing);
  useEffect(() => {
    if (syncing && !prevSyncing.current) {
      addToast('info', 'Iniciando sincronización de registros con la nube...');
    } else if (!syncing && prevSyncing.current) {
      addToast('success', '¡Registros locales sincronizados con éxito con la nube!');
      if (audioEnabled) {
        playAlertChime('success');
      }
    }
    prevSyncing.current = syncing;
  }, [syncing, addToast, audioEnabled]);

  // Automatically pull fresh data from cloud server on mount (admin entry)
  const hasSyncedOnMount = useRef(false);
  useEffect(() => {
    if (isOnline && !hasSyncedOnMount.current) {
      hasSyncedOnMount.current = true;
      
      const doInitialPull = async () => {
        try {
          await pullOperationalDataFromServer();
        } catch (err) {
          console.error("Initial operational data pull failed:", err);
        } finally {
          // Force refresh of the dashboard statistics from Dexie
          refresh();
          // Trigger the standard synchronization queue processor
          triggerSync();
        }
      };

      doInitialPull();
    }
  }, [isOnline, triggerSync, refresh]);

  // Auto-refresh metrics silently every 30 seconds
  useAutoRefresh(refresh, 30000);

  // Keyboard shortcuts (1-9 navigation, 's' to trigger sync)
  useKeyboardShortcuts(onNavigate, triggerSync);

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <ErrorBoundary>
      {/* Visual background wrapping container */}
      <div className={`min-h-screen transition-colors duration-500 relative pb-12 ${
        isDarkMode ? 'bg-[#030712] text-slate-100' : 'bg-slate-50 text-slate-800'
      }`} id="admin_dashboard_root">
        
        {/* Animated fluid particles & grids */}
        <BackgroundParticles isDarkMode={isDarkMode} />

        {/* Floating notifications panel */}
        <ToastNotification toasts={toasts} onClose={removeToast} />

        {/* Core application body wrapper */}
        <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6 select-none" id="admin_dashboard_container">
          {/* Dynamic Header Panel */}
          <DashboardHeader
            user={user}
            isOnline={isOnline}
            syncing={syncing}
            syncQueueCount={data.syncQueueCount}
            onSync={triggerSync}
            onLogout={onLogout}
            isDarkMode={isDarkMode}
            onToggleTheme={handleToggleTheme}
            audioEnabled={audioEnabled}
            onToggleAudio={handleToggleAudio}
          />

          {/* Bento Grid containing main metrics & Recharts sales analytics */}
          <StatsBentoGrid stats={data} isDarkMode={isDarkMode} />

          {/* Main Grid: Split info stream on left, interactive menu on right */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6" id="admin_main_grid">
            {/* Left layout column: Alerts, shifts, and recent transaction stream */}
            <div className="lg:col-span-8 space-y-6">
              <AlertsBoard
                inventoryAlerts={data.inventoryAlerts}
                syncQueueCount={data.syncQueueCount}
                unsyncedCount={data.unsyncedCount}
                isOnline={isOnline}
                onNavigate={onNavigate}
                onSync={triggerSync}
                isDarkMode={isDarkMode}
                audioEnabled={audioEnabled}
              />

              <ActiveShiftsMonitor
                activeShifts={data.activeShifts}
                shiftSalesMap={data.shiftSalesMap}
                isDarkMode={isDarkMode}
              />

              <RecentSalesStream 
                recentSales={data.recentSales} 
                isDarkMode={isDarkMode}
              />
            </div>

            {/* Right layout column: Actions and options menu */}
            <div className="lg:col-span-4 space-y-6">
              <ActionsMenu onNavigate={onNavigate} isDarkMode={isDarkMode} />
            </div>
          </div>
        </div>
      </div>
    </ErrorBoundary>
  );
}
