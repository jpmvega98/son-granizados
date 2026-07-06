/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect } from 'react';

type NavigationTarget = 'pos' | 'inventory' | 'promotions' | 'combos' | 'auditoria' | 'reports' | 'employees' | 'suppliers' | 'api_docs' | 'tests_runner' | 'catalog';

/**
 * Custom hook to register keyboard shortcuts for the admin console.
 */
export function useKeyboardShortcuts(
  onNavigate: (view: NavigationTarget) => void,
  onSync: () => void
) {
  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      // Ignore if user is inside an input/textarea
      const activeEl = document.activeElement;
      if (activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA')) {
        return;
      }

      // Sync Shortcut
      if (e.key.toLowerCase() === 's' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onSync();
        return;
      }

      // View shortcuts
      const viewMap: Record<string, NavigationTarget> = {
        '1': 'pos',
        '2': 'inventory',
        '3': 'promotions',
        '4': 'combos',
        '5': 'catalog',
        '6': 'reports',
        '7': 'auditoria',
        '8': 'employees',
        '9': 'suppliers',
      };

      const targetView = viewMap[e.key];
      if (targetView) {
        e.preventDefault();
        onNavigate(targetView);
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [onNavigate, onSync]);
}
