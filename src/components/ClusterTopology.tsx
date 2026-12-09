'use client';

import React, { useState } from 'react';
import { BrokerNode } from '@/lib/engine/types';
import { Crown, Cpu, HardDrive, RefreshCw, Skull, Sparkles, CheckCircle2, AlertTriangle, ShieldCheck } from 'lucide-react';

interface ClusterTopologyProps {
  nodes: BrokerNode[];
  onRefresh: () => void;
}

export const ClusterTopology: React.FC<ClusterTopologyProps> = ({ nodes, onRefresh }) => {
  const [loadingNode, setLoadingNode] = useState<string | null>(null);
  const [lastActionLog, setLastActionLog] = useState<string | null>(null);

  const handleKillNode = async (nodeId: string) => {
    setLoadingNode(nodeId);
    try {
      const res = await fetch('/api/cluster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'killNode', nodeId }),
      });
      const data = await res.json();
      setLastActionLog(data.message || `Node ${nodeId} terminated.`);
      onRefresh();
    } catch (e: any) {
      setLastActionLog(`Error: ${e.message}`);
    } finally {
      setLoadingNode(null);
    }
  };

  const handleReviveNode = async (nodeId: string) => {
    setLoadingNode(nodeId);
    try {
      const res = await fetch('/api/cluster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reviveNode', nodeId }),
      });
      const data = await res.json();
      setLastActionLog(data.message || `Node ${nodeId} revived.`);
      onRefresh();
    } catch (e: any) {
      setLastActionLog(`Error: ${e.message}`);
    } finally {
      setLoadingNode(null);
    }
  };

  const handleRebalance = async () => {
    try {
      const res = await fetch('/api/cluster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'rebalance' }),
      });
      const data = await res.json();
      setLastActionLog(data.message || 'Partitions rebalanced.');
      onRefresh();
    } catch (e: any) {
      setLastActionLog(`Error: ${e.message}`);
    }
  };

  const leaderNode = nodes.find((n) => n.role === 'LEADER' && n.status === 'HEALTHY');
  const healthyCount = nodes.filter((n) => n.status === 'HEALTHY').length;

  return (
    <div className="space-y-6">
      {/* Cluster Banner / Action Bar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-xl border border-[#1c2538] bg-[#0c101c] p-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center space-x-2">
            <span>Cluster Fabric & Fault Tolerance</span>
            <span className="rounded bg-cyan-950 px-2 py-0.5 text-xs text-cyan-400 font-mono border border-cyan-800/40">
              Quorum: {healthyCount}/{nodes.length}
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Leader election & automated partition failover. Kill any worker or leader node to test dynamic rebalancing in real time.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={handleRebalance}
            className="flex items-center space-x-1.5 rounded-lg border border-[#26354f] bg-[#121929] px-3 py-1.5 text-xs font-mono font-medium text-slate-200 hover:bg-[#19243b] transition"
          >
            <RefreshCw className="h-3.5 w-3.5 text-cyan-400" />
            <span>Force Rebalance</span>
          </button>
        </div>
      </div>

      {/* Action Notification Log */}
      {lastActionLog && (
        <div className="flex items-center space-x-2 rounded-lg border border-cyan-500/30 bg-cyan-950/20 px-4 py-2.5 text-xs font-mono text-cyan-300 animate-fadeIn">
          <ShieldCheck className="h-4 w-4 text-cyan-400 shrink-0" />
          <span>{lastActionLog}</span>
        </div>
      )}

      {/* Nodes Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {nodes.map((node) => {
          const isHealthy = node.status === 'HEALTHY';
          const isLeader = node.role === 'LEADER';
          const isLoading = loadingNode === node.id;

          return (
            <div
              key={node.id}
              className={`relative flex flex-col justify-between rounded-xl border p-4 transition-all ${
                !isHealthy
                  ? 'border-rose-900/60 bg-rose-950/10 opacity-75'
                  : isLeader
                  ? 'border-amber-500/40 bg-[#0d1322] shadow-[0_0_20px_rgba(245,158,11,0.08)]'
                  : 'border-[#1c2538] bg-[#0c101c] hover:border-[#2a3854]'
              }`}
            >
              {/* Card Top */}
              <div>
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-2">
                    <span
                      className={`relative flex h-2.5 w-2.5 rounded-full ${
                        isHealthy ? 'bg-emerald-400' : 'bg-rose-500'
                      }`}
                    >
                      {isHealthy && (
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                      )}
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-200">{node.id}</span>
                  </div>

                  {/* Role Badge */}
                  {isLeader ? (
                    <span className="flex items-center space-x-1 rounded bg-amber-950/80 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-800/60">
                      <Crown className="h-3 w-3 text-amber-400" />
                      <span>LEADER</span>
                    </span>
                  ) : (
                    <span className="rounded bg-slate-800/70 px-2 py-0.5 text-[10px] font-medium text-slate-400 border border-slate-700/50">
                      FOLLOWER
                    </span>
                  )}
                </div>

                <div className="mt-3">
                  <div className="text-sm font-semibold text-white">{node.name}</div>
                  <div className="text-[11px] font-mono text-slate-400">{node.host}:{node.port}</div>
                </div>

                {/* Hardware Metrics */}
                <div className="mt-4 space-y-2 border-t border-[#1a2335] pt-3 text-xs font-mono">
                  <div>
                    <div className="flex justify-between text-slate-400 text-[11px]">
                      <span className="flex items-center space-x-1">
                        <Cpu className="h-3 w-3 text-cyan-400" />
                        <span>CPU Load</span>
                      </span>
                      <span className="text-slate-200">{isHealthy ? `${node.cpuUsage}%` : '0%'}</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all duration-500 ${
                          node.cpuUsage > 80 ? 'bg-rose-500' : node.cpuUsage > 50 ? 'bg-amber-400' : 'bg-cyan-400'
                        }`}
                        style={{ width: `${isHealthy ? node.cpuUsage : 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-slate-400 text-[11px]">
                    <span className="flex items-center space-x-1">
                      <HardDrive className="h-3 w-3 text-violet-400" />
                      <span>Memory</span>
                    </span>
                    <span className="text-slate-200">{isHealthy ? `${node.memoryMb} MB` : '0 MB'}</span>
                  </div>

                  <div className="flex items-center justify-between text-slate-400 text-[11px]">
                    <span>Events Handled</span>
                    <span className="font-bold text-slate-100">{node.eventsHandled.toLocaleString()}</span>
                  </div>
                </div>

                {/* Assigned Partitions */}
                <div className="mt-4 border-t border-[#1a2335] pt-3">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Assigned Partitions ({node.assignedPartitions.length})
                  </div>
                  <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto pr-1">
                    {node.assignedPartitions.length > 0 ? (
                      node.assignedPartitions.map((p, idx) => (
                        <span
                          key={idx}
                          className="rounded bg-[#131b2e] px-1.5 py-0.5 font-mono text-[10px] text-cyan-300 border border-cyan-900/40"
                        >
                          {p.topic.split('.')[0]}[p{p.partitionId}]
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-slate-500 italic">No active partitions</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Card Footer: Chaos Action Button */}
              <div className="mt-5 border-t border-[#1a2335] pt-3">
                {isHealthy ? (
                  <button
                    onClick={() => handleKillNode(node.id)}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center space-x-1.5 rounded-lg border border-rose-800/40 bg-rose-950/30 px-3 py-1.5 text-xs font-mono font-medium text-rose-300 hover:bg-rose-900/40 hover:text-white transition disabled:opacity-50"
                  >
                    <Skull className="h-3.5 w-3.5 text-rose-400" />
                    <span>{isLoading ? 'Injecting Fault...' : '⚡ Crash Node'}</span>
                  </button>
                ) : (
                  <button
                    onClick={() => handleReviveNode(node.id)}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center space-x-1.5 rounded-lg border border-emerald-800/40 bg-emerald-950/40 px-3 py-1.5 text-xs font-mono font-medium text-emerald-300 hover:bg-emerald-900/40 hover:text-white transition disabled:opacity-50"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{isLoading ? 'Booting Node...' : '✨ Revive Node'}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Cluster Resilience Details Card */}
      <div className="rounded-xl border border-[#1c2538] bg-[#0c101c] p-4 text-xs text-slate-400 space-y-2">
        <h3 className="font-semibold text-slate-200 flex items-center space-x-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>Distributed Resilience Protocol in Action</span>
        </h3>
        <p>
          Pulse uses an atomic commit log and dynamic partition reallocation. When a node experiences hardware failure or network partition (simulated via <em>Crash Node</em>), surviving healthy nodes detect missed heartbeats, trigger an automatic consensus vote to reassign orphaned partitions, and continue streaming zero-loss traffic.
        </p>
      </div>
    </div>
  );
};
