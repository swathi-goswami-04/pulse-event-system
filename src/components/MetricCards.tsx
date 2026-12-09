'use client';

import React from 'react';
import { Activity, Clock, ShieldAlert, Layers, Gauge } from 'lucide-react';
import { ClusterMetrics } from '@/lib/engine/types';

interface MetricCardsProps {
  metrics: ClusterMetrics | undefined;
  activeNodesCount: number;
  totalNodesCount: number;
  totalPartitions: number;
}

export const MetricCards: React.FC<MetricCardsProps> = ({
  metrics,
  activeNodesCount,
  totalNodesCount,
  totalPartitions,
}) => {
  const eps = metrics?.eventsPerSec ?? 0;
  const total = metrics?.totalEvents ?? 0;
  const p99 = metrics?.p99LatencyMs ?? 0;
  const avgLat = metrics?.avgLatencyMs ?? 0;
  const dlq = metrics?.dlqCount ?? 0;
  const history = metrics?.history ?? [];

  // Generate simple SVG sparkline path
  const maxHistoryEps = Math.max(1, ...history.map((h) => h.eps));
  const points = history
    .map((h, idx) => {
      const x = (idx / Math.max(1, history.length - 1)) * 100;
      const y = 30 - (h.eps / maxHistoryEps) * 26;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {/* 1. Throughput */}
      <div className="relative overflow-hidden rounded-xl border border-[#1c2538] bg-[#0c101c] p-4 shadow-lg transition-all hover:border-cyan-500/40">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Throughput</span>
          <Gauge className="h-4 w-4 text-cyan-400" />
        </div>
        <div className="mt-2 flex items-baseline space-x-2">
          <span className="font-mono text-3xl font-extrabold text-white tracking-tight">{eps}</span>
          <span className="font-mono text-xs text-cyan-400 font-medium">EPS (Events/s)</span>
        </div>
        {/* Sparkline */}
        <div className="mt-3 h-8 w-full">
          {history.length > 1 ? (
            <svg className="h-full w-full overflow-visible" viewBox="0 0 100 30" preserveAspectRatio="none">
              <polyline
                fill="none"
                stroke="#00F0FF"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
            </svg>
          ) : (
            <div className="h-full flex items-center justify-center text-[10px] text-slate-600 font-mono">
              Gathering stream rate...
            </div>
          )}
        </div>
      </div>

      {/* 2. Latency */}
      <div className="relative overflow-hidden rounded-xl border border-[#1c2538] bg-[#0c101c] p-4 shadow-lg transition-all hover:border-emerald-500/40">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Latency (p99 / Avg)</span>
          <Clock className="h-4 w-4 text-emerald-400" />
        </div>
        <div className="mt-2 flex items-baseline space-x-2">
          <span className="font-mono text-3xl font-extrabold text-emerald-400 tracking-tight">{p99}</span>
          <span className="font-mono text-xs text-slate-400 font-medium">ms</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-slate-400 font-mono">
          <span>Avg: <strong className="text-slate-200">{avgLat} ms</strong></span>
          <span className="rounded bg-emerald-950/60 px-1.5 py-0.5 text-[10px] text-emerald-400 border border-emerald-800/40">
            Real-time
          </span>
        </div>
      </div>

      {/* 3. Total Events Ingested */}
      <div className="relative overflow-hidden rounded-xl border border-[#1c2538] bg-[#0c101c] p-4 shadow-lg transition-all hover:border-violet-500/40">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Total Committed</span>
          <Activity className="h-4 w-4 text-violet-400" />
        </div>
        <div className="mt-2 flex items-baseline space-x-2">
          <span className="font-mono text-3xl font-extrabold text-white tracking-tight">
            {total.toLocaleString()}
          </span>
          <span className="font-mono text-xs text-violet-400 font-medium">events</span>
        </div>
        <div className="mt-3 text-xs text-slate-400 font-mono">
          Continuous commit log offset
        </div>
      </div>

      {/* 4. Active Nodes & Partitions */}
      <div className="relative overflow-hidden rounded-xl border border-[#1c2538] bg-[#0c101c] p-4 shadow-lg transition-all hover:border-blue-500/40">
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Fabric Nodes</span>
          <Layers className="h-4 w-4 text-blue-400" />
        </div>
        <div className="mt-2 flex items-baseline space-x-2">
          <span className="font-mono text-3xl font-extrabold text-white tracking-tight">
            {activeNodesCount}
            <span className="text-lg text-slate-500 font-normal">/{totalNodesCount}</span>
          </span>
          <span className="font-mono text-xs text-emerald-400 font-medium">healthy</span>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-slate-400 font-mono">
          <span>Partitions: <strong className="text-slate-200">{totalPartitions}</strong></span>
          <span className="text-[10px] text-cyan-400">Rebalanced</span>
        </div>
      </div>

      {/* 5. Dead-Letter Queue (DLQ) */}
      <div className={`relative overflow-hidden rounded-xl border p-4 shadow-lg transition-all ${
        dlq > 0
          ? 'border-rose-600/50 bg-rose-950/20 hover:border-rose-500'
          : 'border-[#1c2538] bg-[#0c101c] hover:border-slate-700'
      }`}>
        <div className="flex items-center justify-between text-slate-400">
          <span className="text-xs font-semibold uppercase tracking-wider">Dead-Letter Queue</span>
          <ShieldAlert className={`h-4 w-4 ${dlq > 0 ? 'text-rose-400 animate-pulse' : 'text-slate-500'}`} />
        </div>
        <div className="mt-2 flex items-baseline space-x-2">
          <span className={`font-mono text-3xl font-extrabold tracking-tight ${dlq > 0 ? 'text-rose-400' : 'text-slate-300'}`}>
            {dlq}
          </span>
          <span className="font-mono text-xs text-slate-400 font-medium">poison pills</span>
        </div>
        <div className="mt-3 text-xs text-slate-400 font-mono flex items-center justify-between">
          <span>{dlq > 0 ? 'Action required' : 'Clean pipeline'}</span>
          {dlq > 0 && (
            <span className="rounded bg-rose-900/60 px-1.5 py-0.5 text-[10px] text-rose-300 font-bold border border-rose-700/50">
              QUARANTINED
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
