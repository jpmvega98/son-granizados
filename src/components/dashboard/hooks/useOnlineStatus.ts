/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { pullCatalogFromServer, pullOperationalDataFromServer } from '../../../services/syncService';
import { startRealtimeSync } from '../../../services/supabaseClient';

/**
 * Hook to monitor offline/online browser status
 */
export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      console.log('[Connection Status] Browser is online. Starting reconnection sync...');
      try {
        await pullCatalogFromServer();
        await pullOperationalDataFromServer();

        const savedUser = localStorage.getItem('granizados_user');
        if (savedUser) {
          const parsedUser = JSON.parse(savedUser);
          await startRealtimeSync(parsedUser);
        }
      } catch (err) {
        console.error('[Connection Status] Reconnection sync pull failed:', err);
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      console.log('[Connection Status] Browser is offline.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
