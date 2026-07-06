import { useState, useEffect } from 'react';
import { getSyncQueue, runSynchronization } from '../services/syncService';
import { apiFetch, getAuthToken } from '../services/apiClient';

export function useSyncStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [serverPendingCount, setServerPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const updateOnlineStatus = () => {
      setIsOnline(navigator.onLine);
    };

    const updatePendingCount = async () => {
      const queue = getSyncQueue();
      setPendingCount(queue.length);

      if (navigator.onLine && getAuthToken()) {
        try {
          const res = await apiFetch('/api/v1/sync-status');
          if (res.ok) {
            const data = await res.json();
            setServerPendingCount(data.unsynced_count || 0);
          }
        } catch (e) {
          // ignore
        }
      } else {
        setServerPendingCount(0);
      }
    };

    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    window.addEventListener('sync_queue_updated', updatePendingCount);

    // Initial count
    updatePendingCount();

    // Regular interval to check localstorage/online
    const interval = setInterval(() => {
      updateOnlineStatus();
      updatePendingCount();
    }, 5000);

    return () => {
      window.removeEventListener('online', updateOnlineStatus);
      window.removeEventListener('offline', updateOnlineStatus);
      window.removeEventListener('sync_queue_updated', updatePendingCount);
      clearInterval(interval);
    };
  }, []);

  const triggerSync = async () => {
    if (!navigator.onLine) return { success: false, error: 'Sin conexión a Internet' };
    setSyncing(true);
    try {
      const res = await runSynchronization();
      const queue = getSyncQueue();
      setPendingCount(queue.length);
      
      // Update server count too
      if (getAuthToken()) {
        const statusRes = await apiFetch('/api/v1/sync-status');
        if (statusRes.ok) {
          const statusData = await statusRes.json();
          setServerPendingCount(statusData.unsynced_count || 0);
        }
      }
      
      return res;
    } catch (err: any) {
      return { success: false, error: err.message || 'Error en sincronización' };
    } finally {
      setSyncing(false);
    }
  };

  return { isOnline, pendingCount: pendingCount + serverPendingCount, syncing, triggerSync };
}

