'use client';

import React, { useEffect, useState, useRef } from 'react';
import { ClusterState, PulseEvent } from '@/lib/engine/types';
import { Navbar } from '@/components/Navbar';
import { MetricCards } from '@/components/MetricCards';
import { ClusterTopology } from '@/components/ClusterTopology';
import { LiveEventFeed } from '@/components/LiveEventFeed';
import { PipelineManager } from '@/components/PipelineManager';
import { DlqWorkbench } from '@/components/DlqWorkbench';
import { IngestionPlayground } from '@/components/IngestionPlayground';
import { SimulationScenario } from '@/lib/engine/simulator';
import { Activity, Flame, ShieldAlert, Cpu, Layers, Sliders, Play, Square, RefreshCw, Zap } from 'lucide-react';

export default function Home() {
  const [clusterState, setClusterState] = useState<ClusterState | null>(null);
  const [events, setEvents] = useState<PulseEvent[]>([]);
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [simulatorLoading, setSimulatorLoading] = useState<boolean>(false);
  const [selectedScenario, setSelectedScenario] = useState<SimulationScenario>('steady_stream');
  const [simulatorRate, setSimulatorRate] = useState<number>(10);
  const [sseConnected, setSseConnected] = useState<boolean>(false);

  const eventSourceRef = useRef<EventSource | null>(null);
  const isPausedRef = useRef<boolean>(isPaused);
  isPausedRef.current = isPaused;

  // Initialize SSE connection
  useEffect(() => {
    const connectSse = () => {
      const eventSource = new EventSource('/api/events/stream');
      eventSourceRef.current = eventSource;

      eventSource.onopen = () => {
        setSseConnected(true);
      };

      eventSource.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);

          if (data.type === 'SNAPSHOT') {
            setClusterState(data.state);
            setEvents(data.recentEvents || []);
            if (data.state.simulatorScenario) {
              setSelectedScenario(data.state.simulatorScenario as SimulationScenario);
            }
            if (data.state.simulatorRate) {
              setSimulatorRate(data.state.simulatorRate);
            }
          } else if (data.type === 'EVENT') {
            if (!isPausedRef.current) {
              setEvents((prev) => [data.event, ...prev.slice(0, 150)]);
            }
          } else if (data.type === 'METRICS_PULSE') {
            setClusterState((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                metrics: data.metrics,
                nodes: data.nodes,
                isSimulatorActive: data.isSimulatorActive,
                simulatorScenario: data.simulatorScenario,
                simulatorRate: data.simulatorRate,
              };
            });
          }
        } catch (err) {
          // Parse error
        }
      };

      eventSource.onerror = () => {
        setSseConnected(false);
        eventSource.close();
        setTimeout(connectSse, 3000);
      };
    };

    connectSse();

    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
      }
    };
  }, []);

  const fetchFullState = async () => {
    try {
      const [clusterRes, dlqRes, pipelineRes] = await Promise.all([
        fetch('/api/cluster'),
        fetch('/api/dlq'),
        fetch('/api/pipeline'),
      ]);
      const clusterData = await clusterRes.json();
      const dlqData = await dlqRes.json();
      const pipelineData = await pipelineRes.json();

      setClusterState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          nodes: clusterData.nodes || prev.nodes,
          dlq: dlqData.records || prev.dlq,
          rules: pipelineData.rules || prev.rules,
        };
      });
    } catch (e) {
      // Ignore
    }
  };

  // Toggle Traffic Simulator
  const handleToggleSimulator = async () => {
    setSimulatorLoading(true);
    try {
      const isCurrentlyActive = clusterState?.isSimulatorActive ?? false;
      const action = isCurrentlyActive ? 'stop' : 'start';

      const res = await fetch('/api/simulator', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          scenario: selectedScenario,
          rate: simulatorRate,
        }),
      });

      const data = await res.json();
      setClusterState((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          isSimulatorActive: data.active,
        };
      });
    } catch (err) {
      // Error
    } finally {
      setSimulatorLoading(false);
    }
  };

  const activeNodesCount = clusterState?.nodes?.filter((n) => n.status === 'HEALTHY').length ?? 0;
  const totalNodesCount = clusterState?.nodes?.length ?? 4;
  const totalPartitions =
    clusterState?.topics ? Object.values(clusterState.topics).reduce((acc, t) => acc + t.partitionsCount, 0) : 16;

  return (
    <div className="min-h-screen bg-[#07090e] text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <Navbar
        state={clusterState}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onToggleSimulator={handleToggleSimulator}
        simulatorLoading={simulatorLoading}
      />

      {/* Main Container */}
      <main className="mx-auto flex-1 w-full max-w-7xl px-4 py-6 space-y-6">
        {/* Simulator Control Banner */}
        <div className="rounded-xl border border-[#1c2538] bg-[#0c101c] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                clusterState?.isSimulatorActive
                  ? 'bg-cyan-950/80 border-cyan-500/40 text-cyan-400'
                  : 'bg-[#141b2a] border-[#223048] text-slate-400'
              }`}
            >
              <Flame className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <h3 className="font-mono text-xs font-bold text-white uppercase tracking-wider flex items-center space-x-2">
                <span>Traffic Simulator & Scenario Injector</span>
                <span
                  className={`rounded px-1.5 py-0.2 text-[10px] font-bold ${
                    clusterState?.isSimulatorActive
                      ? 'bg-cyan-950 text-cyan-400 border border-cyan-800'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {clusterState?.isSimulatorActive ? 'BROADCASTING' : 'IDLE'}
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Generate high-throughput simulated workloads, edge spikes, or poison pills across topics.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Scenario Selector */}
            <select
              value={selectedScenario}
              onChange={(e) => setSelectedScenario(e.target.value as SimulationScenario)}
              className="rounded-lg border border-[#1c2538] bg-[#080b12] px-3 py-1.5 text-xs font-mono text-cyan-300 focus:border-cyan-500 focus:outline-none"
            >
              <option value="steady_stream">Preset: Steady Distributed Stream</option>
              <option value="ecommerce_peak">Preset: Black Friday Peak (with 5% Poison Pills)</option>
              <option value="iot_fleet">Preset: IoT Fleet Telemetry Surge</option>
              <option value="cyber_threat">Preset: Cyber Threat & Brute-force Anomaly</option>
            </select>

            {/* Rate Selector */}
            <div className="flex items-center space-x-2 rounded-lg border border-[#1c2538] bg-[#080b12] px-3 py-1.5 text-xs font-mono text-slate-300">
              <span className="text-slate-500">Rate:</span>
              <input
                type="range"
                min="1"
                max="50"
                value={simulatorRate}
                onChange={(e) => setSimulatorRate(Number(e.target.value))}
                className="w-20 accent-cyan-400 cursor-pointer"
              />
              <span className="font-bold text-cyan-400">{simulatorRate} EPS</span>
            </div>

            {/* Start/Stop Button */}
            <button
              onClick={handleToggleSimulator}
              disabled={simulatorLoading}
              className={`flex items-center space-x-1.5 rounded-lg px-3.5 py-1.5 font-mono text-xs font-bold transition shadow-sm ${
                clusterState?.isSimulatorActive
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 hover:bg-rose-500/30'
                  : 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
              }`}
            >
              {clusterState?.isSimulatorActive ? (
                <>
                  <Square className="h-3 w-3 fill-current" />
                  <span>Halt</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3 fill-current" />
                  <span>Start Traffic</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Global Key Metrics HUD */}
        <MetricCards
          metrics={clusterState?.metrics}
          activeNodesCount={activeNodesCount}
          totalNodesCount={totalNodesCount}
          totalPartitions={totalPartitions}
        />

        {/* Tab View Selection */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Quick Summary Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left 2 Cols: Recent Live Stream Table */}
              <div className="lg:col-span-2 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <Zap className="h-4 w-4 text-cyan-400" />
                    <span>Real-Time Ingestion Stream (Recent 150)</span>
                  </h3>
                  <button
                    onClick={() => setActiveTab('stream')}
                    className="text-xs font-mono text-cyan-400 hover:underline"
                  >
                    Open Full Inspector &rarr;
                  </button>
                </div>
                <LiveEventFeed
                  events={events}
                  isPaused={isPaused}
                  onTogglePause={() => setIsPaused(!isPaused)}
                  onClearEvents={() => setEvents([])}
                />
              </div>

              {/* Right 1 Col: Cluster Quick Status */}
              <div className="space-y-6">
                <div className="rounded-xl border border-[#1c2538] bg-[#0c101c] p-4 space-y-4">
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                    <span>Cluster Node Health</span>
                    <button
                      onClick={() => setActiveTab('topology')}
                      className="text-cyan-400 hover:underline text-[11px] normal-case"
                    >
                      Topology Map &rarr;
                    </button>
                  </h3>
                  <div className="space-y-2.5">
                    {clusterState?.nodes?.map((node) => (
                      <div
                        key={node.id}
                        className="flex items-center justify-between rounded-lg bg-[#080b12] p-2.5 border border-[#162035] text-xs font-mono"
                      >
                        <div className="flex items-center space-x-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              node.status === 'HEALTHY' ? 'bg-emerald-400 animate-pulse' : 'bg-rose-500'
                            }`}
                          />
                          <span className="font-bold text-slate-200">{node.id}</span>
                          {node.role === 'LEADER' && (
                            <span className="rounded bg-amber-950/80 px-1 py-0.2 text-[9px] font-bold text-amber-300 border border-amber-800/40">
                              LEADER
                            </span>
                          )}
                        </div>
                        <span className="text-slate-400">
                          {node.status === 'HEALTHY' ? `${node.cpuUsage}% CPU` : 'DEAD'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Topics Breakdown */}
                <div className="rounded-xl border border-[#1c2538] bg-[#0c101c] p-4 space-y-3">
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
                    Active Topics
                  </h3>
                  <div className="space-y-2">
                    {clusterState?.topics &&
                      Object.values(clusterState.topics).map((t) => (
                        <div
                          key={t.name}
                          className="flex items-center justify-between text-xs font-mono border-b border-[#162035] pb-1.5 last:border-0"
                        >
                          <span className="text-cyan-300 font-semibold">{t.name}</span>
                          <span className="text-slate-400">{t.partitionsCount} partitions</span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'topology' && (
          <ClusterTopology nodes={clusterState?.nodes || []} onRefresh={fetchFullState} />
        )}

        {activeTab === 'stream' && (
          <LiveEventFeed
            events={events}
            isPaused={isPaused}
            onTogglePause={() => setIsPaused(!isPaused)}
            onClearEvents={() => setEvents([])}
          />
        )}

        {activeTab === 'pipeline' && (
          <PipelineManager rules={clusterState?.rules || []} onRefresh={fetchFullState} />
        )}

        {activeTab === 'dlq' && (
          <DlqWorkbench records={clusterState?.dlq || []} onRefresh={fetchFullState} />
        )}

        {activeTab === 'playground' && <IngestionPlayground />}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-[#151d2d] bg-[#06080d] py-4 text-center text-xs font-mono text-slate-500">
        <div className="flex items-center justify-center space-x-4">
          <span>Pulse Distributed Stream Broker v1.0.0</span>
          <span>&bull;</span>
          <span className="flex items-center space-x-1.5">
            <span className={`h-2 w-2 rounded-full ${sseConnected ? 'bg-emerald-400' : 'bg-rose-500'}`} />
            <span>{sseConnected ? 'SSE Live Feed Active' : 'Connecting to SSE...'}</span>
          </span>
          <span>&bull;</span>
          <span>Node.js / Next.js App Router</span>
        </div>
      </footer>
    </div>
  );
}
