/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { ErrorInfo, ReactNode } from 'react';
import { AlertOctagon, RotateCcw } from 'lucide-react';

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends (React.Component as any) {
  props: Props;
  state: State;

  constructor(props: Props) {
    super(props);
    this.props = props;
    this.state = {
      hasError: false,
      error: null,
    };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error inside DashboardAdmin:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="max-w-md mx-auto my-12 p-8 bg-slate-900 border border-red-500/20 rounded-3xl text-center space-y-6 shadow-2xl select-none" id="admin_error_boundary">
          <div className="w-16 h-16 mx-auto rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center">
            <AlertOctagon className="w-8 h-8 text-red-500" />
          </div>
          <div className="space-y-2">
            <h3 className="text-lg font-black text-white uppercase tracking-tight">Ocurrió un error en la consola</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              La base de datos local o la interfaz experimentó una excepción inesperada:
            </p>
            <div className="bg-slate-950 p-3 rounded-xl border border-slate-850/80 text-[10px] font-mono text-red-400 break-all text-left max-h-24 overflow-y-auto">
              {this.state.error?.message || 'Error desconocido'}
            </div>
          </div>
          <button
            onClick={this.handleReload}
            className="w-full bg-slate-950 hover:bg-slate-850 border border-slate-800 text-slate-300 hover:text-white py-3 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Recargar Consola Admin
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
