'use client';

import React from 'react';
import { Activity, Play, Square, Shield, Zap, Server, Sliders } from 'lucide-react';
import { ClusterState } from '@/lib/engine/types';

interface NavbarProps {
  state: ClusterState | null;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onToggleSimulator: () => void;
  simulatorLoading: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  state,
  activeTab,
  setActiveTab,
  onToggleSimulator,
  simulatorLoading,
}) => {
  const isSimActive = state?.isSimulatorActive ?? false;
  const eps = state?.metrics?.eventsPerSec ?? 0;
  const activeNodes = state?.nodes?.filter((n) => n.status === 'HEALTHY').length ?? 0;
  const totalNodes = state?.nodes?.length ?? 4;
  const dlqCount = state?.dlq?.length ?? 0;

  const navTabs = [
    { id: 'overview', label: 'Overview & HUD', icon: Activity },
    { id: 'topology', label: 'Cluster Topology & Chaos', icon: Server },
    { id: 'stream', label: 'Live Stream', icon: Zap },
    { id: 'pipeline', label: 'Stream Pipelines', icon: Sliders },
    { id: 'dlq', label: `DLQ (${dlqCount})`, icon: Shield, highlight: dlqCount > 0 },
    { id: 'playground', label: 'Ingest Studio', icon: Zap },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-[#1c2538] bg-[#07090e]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
        {/* Brand */}
        <div className="flex items-center space-x-3">
          <div className="relative flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-500/40">
            <Activity className="h-5 w-5 text-cyan-400 animate-pulse" />
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-500"></span>
            </span>
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <span className="font-mono text-lg font-extrabold tracking-wider text-white">PULSE</span>
              <span className="rounded bg-cyan-950/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-400 border border-cyan-800/60">
                DISTRIBUTED BROKER
              </span>
            </div>
            <p className="text-[11px] text-slate-400">Real-Time Stream Processing & Resilient Fabric</p>
          </div>
        </div>

        {/* Status Indicators */}
        <div className="hidden lg:flex items-center space-x-4">
          <div className="flex items-center space-x-2 rounded-md bg-[#0e1422] px-3 py-1.5 border border-[#1c2538]">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-xs font-mono text-slate-300">
              Cluster: <strong className="text-emerald-400">{activeNodes}/{totalNodes} Nodes</strong>
            </span>
          </div>

          <div className="flex items-center space-x-2 rounded-md bg-[#0e1422] px-3 py-1.5 border border-[#1c2538]">
            <Zap className="h-3.5 w-3.5 text-cyan-400" />
            <span className="text-xs font-mono text-slate-300">
              Rate: <strong className="text-cyan-400">{eps} EPS</strong>
            </span>
          </div>

          {dlqCount > 0 && (
            <div className="flex items-center space-x-1.5 rounded-md bg-rose-950/40 px-2.5 py-1.5 border border-rose-800/50 text-rose-300 text-xs font-mono animate-pulse">
              <Shield className="h-3.5 w-3.5 text-rose-400" />
              <span>{dlqCount} Quarantined</span>
            </div>
          )}
        </div>

        {/* Quick Simulator CTA */}
        <div className="flex items-center space-x-3">
          <button
            onClick={onToggleSimulator}
            disabled={simulatorLoading}
            className={`flex items-center space-x-2 rounded-lg px-3.5 py-1.5 font-mono text-xs font-semibold transition-all shadow-sm ${
              isSimActive
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30'
                : 'bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold hover:brightness-110 shadow-cyan-500/20'
            }`}
          >
            {isSimActive ? (
              <>
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>Pause Traffic</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Simulate Traffic</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Tabs Bar */}
      <div className="border-t border-[#151c2c] bg-[#090d16] px-4">
        <div className="mx-auto flex max-w-7xl space-x-1 overflow-x-auto py-1">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 rounded-md px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#162035] text-cyan-300 border border-cyan-500/30 font-semibold'
                    : 'text-slate-400 hover:bg-[#0e1422] hover:text-slate-200'
                } ${tab.highlight && !isActive ? 'text-rose-400' : ''}`}
              >
                <Icon className={`h-3.5 w-3.5 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </header>
  );
};
