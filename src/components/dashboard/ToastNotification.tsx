/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle, AlertTriangle, AlertCircle, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  message: string;
}

interface ToastNotificationProps {
  toasts: ToastMessage[];
  onClose: (id: string) => void;
}

export function ToastNotification({ toasts, onClose }: ToastNotificationProps) {
  const icons = {
    success: <CheckCircle className="w-5 h-5 text-emerald-400" />,
    warning: <AlertTriangle className="w-5 h-5 text-amber-400" />,
    error: <AlertCircle className="w-5 h-5 text-red-400" />,
    info: <Info className="w-5 h-5 text-sky-400" />,
  };

  const borders = {
    success: 'border-emerald-500/20 bg-emerald-950/85',
    warning: 'border-amber-500/20 bg-amber-950/85',
    error: 'border-red-500/20 bg-red-950/85',
    info: 'border-sky-500/20 bg-slate-950/85',
  };

  return (
    <div className="fixed top-5 right-5 z-[9999] pointer-events-none space-y-3 w-full max-w-sm px-4" id="toast_notification_center">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: -20, scale: 0.9, x: 50 }}
            animate={{ opacity: 1, y: 0, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.85, x: 80, transition: { duration: 0.2 } }}
            className={`pointer-events-auto flex items-start gap-3 border backdrop-blur-xl rounded-2xl p-4 shadow-2xl ${borders[toast.type]} text-white`}
          >
            <div className="mt-0.5">{icons[toast.type]}</div>
            <div className="flex-1 space-y-1">
              <span className="text-xs font-black uppercase tracking-wider text-slate-400">
                {toast.type === 'success' ? 'Sincronizado' : toast.type === 'warning' ? 'Alerta' : toast.type === 'error' ? 'Error' : 'Notificación'}
              </span>
              <p className="text-xs font-bold leading-relaxed text-slate-100">{toast.message}</p>
            </div>
            <button
              onClick={() => onClose(toast.id)}
              className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
