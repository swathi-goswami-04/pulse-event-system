'use client';

import React, { useState, useMemo } from 'react';
import { PulseEvent } from '@/lib/engine/types';
import { Search, Pause, Play, Trash2, Eye, Copy, Check, Filter, ArrowUpRight } from 'lucide-react';

interface LiveEventFeedProps {
  events: PulseEvent[];
  isPaused: boolean;
  onTogglePause: () => void;
  onClearEvents: () => void;
}

export const LiveEventFeed: React.FC<LiveEventFeedProps> = ({
  events,
  isPaused,
  onTogglePause,
  onClearEvents,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTopic, setSelectedTopic] = useState('ALL');
  const [selectedStatus, setSelectedStatus] = useState('ALL');
  const [inspectEvent, setInspectEvent] = useState<PulseEvent | null>(null);
  const [copied, setCopied] = useState(false);

  // Extract unique topics
  const topics = useMemo(() => {
    const set = new Set<string>();
    events.forEach((e) => set.add(e.topic));
    return Array.from(set);
  }, [events]);

  // Filter events
  const filteredEvents = useMemo(() => {
    return events.filter((e) => {
      if (selectedTopic !== 'ALL' && e.topic !== selectedTopic) return false;
      if (selectedStatus !== 'ALL' && e.status !== selectedStatus) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const matchesKey = e.key?.toLowerCase().includes(q);
        const matchesPayload = JSON.stringify(e.payload).toLowerCase().includes(q);
        const matchesId = e.id.toLowerCase().includes(q);
        if (!matchesKey && !matchesPayload && !matchesId) return false;
      }
      return true;
    });
  }, [events, selectedTopic, selectedStatus, searchQuery]);

  const handleCopyJson = () => {
    if (!inspectEvent) return;
    navigator.clipboard.writeText(JSON.stringify(inspectEvent, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-4">
      {/* Feed Controls Header */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 rounded-xl border border-[#1c2538] bg-[#0c101c] p-3.5">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search events by ID, key, customer email, sensor..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-lg border border-[#1c2538] bg-[#080b12] py-1.5 pl-9 pr-3 text-xs font-mono text-slate-200 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        {/* Filters and Actions */}
        <div className="flex items-center space-x-2 overflow-x-auto">
          {/* Topic filter */}
          <select
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            className="rounded-lg border border-[#1c2538] bg-[#080b12] px-2.5 py-1.5 text-xs font-mono text-slate-300 focus:border-cyan-500 focus:outline-none"
          >
            <option value="ALL">All Topics ({events.length})</option>
            {topics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {/* Status filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="rounded-lg border border-[#1c2538] bg-[#080b12] px-2.5 py-1.5 text-xs font-mono text-slate-300 focus:border-cyan-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="PROCESSED">PROCESSED</option>
            <option value="FILTERED">FILTERED</option>
            <option value="FAILED">FAILED / DLQ</option>
          </select>

          {/* Pause / Resume */}
          <button
            onClick={onTogglePause}
            className={`flex items-center space-x-1.5 rounded-lg border px-3 py-1.5 text-xs font-mono font-medium transition ${
              isPaused
                ? 'border-amber-500/50 bg-amber-950/40 text-amber-300 hover:bg-amber-900/40'
                : 'border-[#1c2538] bg-[#0e1422] text-slate-300 hover:bg-[#151e33]'
            }`}
          >
            {isPaused ? <Play className="h-3.5 w-3.5 fill-current" /> : <Pause className="h-3.5 w-3.5" />}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>

          {/* Clear */}
          <button
            onClick={onClearEvents}
            className="flex items-center space-x-1 rounded-lg border border-[#1c2538] bg-[#0e1422] px-2.5 py-1.5 text-xs font-mono text-slate-400 hover:text-rose-400 hover:border-rose-900 transition"
            title="Clear buffer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Events Table */}
      <div className="overflow-hidden rounded-xl border border-[#1c2538] bg-[#0c101c] shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="border-b border-[#1c2538] bg-[#090d16] text-slate-400 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="px-4 py-3">Time</th>
                <th className="px-4 py-3">Topic / Partition</th>
                <th className="px-4 py-3">Offset</th>
                <th className="px-4 py-3">Key</th>
                <th className="px-4 py-3">Payload Preview</th>
                <th className="px-4 py-3">Latency</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#151d2d]">
              {filteredEvents.length > 0 ? (
                filteredEvents.slice(0, 100).map((event) => {
                  const date = new Date(event.timestamp);
                  const timeString = date.toLocaleTimeString('en-US', {
                    hour12: false,
                    minute: '2-digit',
                    second: '2-digit',
                  }) + `.${String(date.getMilliseconds()).padStart(3, '0')}`;

                  const isFailed = event.status === 'FAILED' || event.status === 'DLQ';
                  const isFiltered = event.status === 'FILTERED';

                  return (
                    <tr
                      key={event.id}
                      className="hover:bg-[#121828] transition-colors cursor-pointer group"
                      onClick={() => setInspectEvent(event)}
                    >
                      {/* Timestamp */}
                      <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">{timeString}</td>

                      {/* Topic & Partition */}
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <span className="font-semibold text-cyan-300">{event.topic}</span>
                        <span className="ml-1.5 rounded bg-[#162035] px-1.5 py-0.5 text-[10px] text-slate-300 border border-slate-700/50">
                          p{event.partition}
                        </span>
                      </td>

                      {/* Offset */}
                      <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">#{event.offset}</td>

                      {/* Key */}
                      <td className="px-4 py-2.5 text-slate-300 whitespace-nowrap font-medium">
                        {event.key || <span className="text-slate-600">-</span>}
                      </td>

                      {/* Payload Preview */}
                      <td className="px-4 py-2.5 text-slate-400 max-w-xs truncate">
                        {JSON.stringify(event.payload)}
                      </td>

                      {/* Latency */}
                      <td className="px-4 py-2.5 text-emerald-400 whitespace-nowrap">
                        {event.latencyMs ? `${event.latencyMs}ms` : '<1ms'}
                      </td>

                      {/* Status Badge */}
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        {isFailed ? (
                          <span className="rounded bg-rose-950/80 px-2 py-0.5 text-[10px] font-bold text-rose-300 border border-rose-800/60">
                            DLQ / FAILED
                          </span>
                        ) : isFiltered ? (
                          <span className="rounded bg-amber-950/80 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-800/60">
                            FILTERED
                          </span>
                        ) : (
                          <span className="rounded bg-emerald-950/80 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-800/60">
                            PROCESSED
                          </span>
                        )}
                      </td>

                      {/* Inspect */}
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectEvent(event);
                          }}
                          className="inline-flex items-center space-x-1 rounded bg-[#162238] px-2 py-1 text-[11px] text-cyan-300 hover:bg-cyan-900/40 border border-cyan-800/30 transition"
                        >
                          <Eye className="h-3 w-3" />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-500 font-mono text-xs">
                    No matching events in stream buffer. Click "Simulate Traffic" or send an event via Ingest Studio.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* JSON Inspector Modal */}
      {inspectEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-2xl rounded-xl border border-[#2a3854] bg-[#0c101c] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#1c2538] pb-3">
              <div>
                <h3 className="font-mono text-base font-bold text-white flex items-center space-x-2">
                  <span>Event Inspector</span>
                  <span className="text-xs text-cyan-400 font-normal">({inspectEvent.id})</span>
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Committed to <strong className="text-slate-200">{inspectEvent.topic}</strong> (Partition {inspectEvent.partition}, Offset {inspectEvent.offset})
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={handleCopyJson}
                  className="flex items-center space-x-1 rounded-lg border border-[#233148] bg-[#121929] px-2.5 py-1.5 text-xs font-mono text-slate-300 hover:bg-[#1a253d] transition"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copied ? 'Copied!' : 'Copy JSON'}</span>
                </button>
                <button
                  onClick={() => setInspectEvent(null)}
                  className="rounded-lg border border-[#233148] bg-[#121929] px-2.5 py-1.5 text-xs font-mono text-slate-400 hover:text-white"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Event Details Grid */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
              <div className="rounded-lg bg-[#080b12] p-2 border border-[#162035]">
                <div className="text-slate-500 text-[10px]">TIMESTAMP</div>
                <div className="text-slate-200 font-medium">{new Date(inspectEvent.timestamp).toISOString()}</div>
              </div>
              <div className="rounded-lg bg-[#080b12] p-2 border border-[#162035]">
                <div className="text-slate-500 text-[10px]">NODE ID</div>
                <div className="text-cyan-400 font-medium">{inspectEvent.nodeId || 'unknown'}</div>
              </div>
              <div className="rounded-lg bg-[#080b12] p-2 border border-[#162035]">
                <div className="text-slate-500 text-[10px]">LATENCY</div>
                <div className="text-emerald-400 font-medium">{inspectEvent.latencyMs || 1} ms</div>
              </div>
              <div className="rounded-lg bg-[#080b12] p-2 border border-[#162035]">
                <div className="text-slate-500 text-[10px]">PRODUCER</div>
                <div className="text-slate-200 font-medium">{inspectEvent.producerId || 'api'}</div>
              </div>
            </div>

            {/* JSON Viewer */}
            <div className="mt-4">
              <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                Payload JSON
              </div>
              <pre className="max-h-80 overflow-y-auto rounded-lg border border-[#1a2335] bg-[#07090e] p-4 text-xs font-mono text-cyan-300 selection:bg-cyan-900">
                {JSON.stringify(inspectEvent.payload, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
