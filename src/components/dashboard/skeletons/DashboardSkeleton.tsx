/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';

export function DashboardSkeleton() {
  return (
    <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8 space-y-6 animate-pulse select-none text-slate-100" id="admin_dashboard_skeleton">
      {/* Visual Identity Logo Skeleton */}
      <div className="flex justify-center -mb-2">
        <div className="w-24 h-6 bg-slate-800 rounded-full" />
      </div>

      {/* Top Banner Skeleton */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center bg-slate-900/60 border border-slate-800/80 rounded-3xl p-6 gap-6">
        <div className="space-y-2 w-full md:w-1/2">
          <div className="flex items-center gap-3">
            <div className="w-48 h-7 bg-slate-800 rounded-xl" />
            <div className="w-24 h-5 bg-slate-800/50 rounded-full" />
          </div>
          <div className="w-64 h-4 bg-slate-800/50 rounded-lg" />
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="w-32 h-8 bg-slate-800/60 rounded-xl" />
          <div className="w-24 h-8 bg-slate-800/60 rounded-xl" />
          <div className="w-28 h-8 bg-slate-800/60 rounded-xl" />
        </div>
      </div>

      {/* Stats Bento Grid Skeleton */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="h-32 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5" />
        <div className="h-32 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5 md:col-span-2" />
        <div className="h-32 bg-slate-900/60 border border-slate-800/80 rounded-2xl p-5" />
      </div>

      {/* Main Grid Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <div className="h-44 bg-slate-900/60 border border-slate-800/80 rounded-3xl p-6" />
          <div className="h-48 bg-slate-900/60 border border-slate-800/80 rounded-3xl p-6" />
          <div className="h-56 bg-slate-900/60 border border-slate-800/80 rounded-3xl p-6" />
        </div>
        <div className="lg:col-span-4">
          <div className="h-96 bg-slate-900/60 border border-slate-800/80 rounded-3xl p-6" />
        </div>
      </div>
    </div>
  );
}
