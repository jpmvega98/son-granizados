/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback } from 'react';
import { runSynchronization } from '../../../services/syncService';

/**
 * Hook to handle Dexie local sync to API
 */
export function useSync(isOnline: boolean, onSyncComplete?: () => void) {
  const [syncing, setSyncing] = useState(false);

  const triggerSync = useCallback(async () => {
    if (isOnline) {
      setSyncing(true);
      try {
        await runSynchronization();
      } catch (err) {
        console.error("Sync error:", err);
      } finally {
        setSyncing(false);
        if (onSyncComplete) {
          onSyncComplete();
        }
      }
    }
  }, [isOnline, onSyncComplete]);

  return { syncing, triggerSync };
}
