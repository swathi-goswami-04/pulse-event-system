'use client';

import React, { useState } from 'react';
import { DlqRecord } from '@/lib/engine/types';
import { ShieldAlert, RotateCw, Trash2, CheckCircle2, AlertOctagon, Code, ArrowRight } from 'lucide-react';

interface DlqWorkbenchProps {
  records: DlqRecord[];
  onRefresh: () => void;
}

export const DlqWorkbench: React.FC<DlqWorkbenchProps> = ({ records, onRefresh }) => {
  const [editingRecord, setEditingRecord] = useState<DlqRecord | null>(null);
  const [editedPayloadJson, setEditedPayloadJson] = useState('');
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleRedrive = async (recordId: string, payloadOverride?: any) => {
    setLoadingId(recordId);
    try {
      const res = await fetch('/api/dlq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'redrive',
          recordId,
          modifiedPayload: payloadOverride,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setStatusMsg(`Event ${recordId} successfully redriven into live stream.`);
        setEditingRecord(null);
        onRefresh();
      } else {
        setStatusMsg(`Failed to redrive: ${data.message || 'Event rejected'}`);
      }
    } catch (e: any) {
      setStatusMsg(`Error: ${e.message}`);
    } finally {
      setLoadingId(null);
    }
  };

  const handlePurge = async () => {
    if (!confirm('Are you sure you want to purge all Dead-Letter Queue records?')) return;
    try {
      await fetch('/api/dlq', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'purge' }),
      });
      setStatusMsg('DLQ purged.');
      onRefresh();
    } catch (e: any) {
      setStatusMsg(`Error: ${e.message}`);
    }
  };

  const openEditor = (rec: DlqRecord) => {
    setEditingRecord(rec);
    // Remove the forced failure flags for convenience
    const cleaned = { ...rec.originalEvent.payload };
    delete cleaned.forceFailure;
    delete cleaned.corruptedData;
    setEditedPayloadJson(JSON.stringify(cleaned, null, 2));
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-xl border border-rose-900/40 bg-rose-950/10 p-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center space-x-2">
            <ShieldAlert className="h-4 w-4 text-rose-400" />
            <span>Dead-Letter Queue (DLQ) & Quarantine Workbench</span>
            <span className="rounded bg-rose-950 px-2 py-0.5 text-xs text-rose-300 font-mono border border-rose-800/60">
              {records.length} Quarantined
            </span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Poison pills, malformed schemas, and unhandled processing exceptions are quarantined here without blocking topic partitions.
          </p>
        </div>

        {records.length > 0 && (
          <div className="flex items-center space-x-3">
            <button
              onClick={handlePurge}
              className="flex items-center space-x-1.5 rounded-lg border border-rose-800/50 bg-rose-950/40 px-3 py-1.5 text-xs font-mono text-rose-300 hover:bg-rose-900/40 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Purge All</span>
            </button>
          </div>
        )}
      </div>

      {statusMsg && (
        <div className="flex items-center space-x-2 rounded-lg border border-cyan-500/30 bg-cyan-950/20 px-4 py-2 text-xs font-mono text-cyan-300">
          <CheckCircle2 className="h-4 w-4 text-cyan-400" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* DLQ Records List */}
      {records.length > 0 ? (
        <div className="space-y-3">
          {records.map((rec) => {
            const isActing = loadingId === rec.id;
            return (
              <div
                key={rec.id}
                className="rounded-xl border border-[#1c2538] bg-[#0c101c] p-4 transition hover:border-[#2a3854]"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 border-b border-[#172032] pb-3">
                  <div className="flex items-center space-x-2">
                    <span className="rounded bg-rose-950/80 px-2 py-0.5 text-[10px] font-bold text-rose-300 border border-rose-800/60 font-mono">
                      POISON PILL
                    </span>
                    <span className="font-mono text-xs font-bold text-slate-200">{rec.id}</span>
                    <span className="text-slate-500 text-xs">&bull;</span>
                    <span className="font-mono text-xs text-cyan-300">{rec.originalEvent.topic}</span>
                    <span className="text-slate-500 text-xs font-mono">
                      (Part {rec.originalEvent.partition})
                    </span>
                  </div>

                  <div className="flex items-center space-x-2 font-mono text-xs text-slate-400">
                    <span>Quarantined: {new Date(rec.failedAt).toLocaleTimeString()}</span>
                    <span>Retries: {rec.retryCount}</span>
                  </div>
                </div>

                {/* Reason */}
                <div className="mt-3 flex items-start space-x-2 text-xs font-mono text-rose-300 bg-rose-950/20 rounded p-2.5 border border-rose-900/30">
                  <AlertOctagon className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  <div>
                    <strong>Failure Reason:</strong> {rec.reason}
                  </div>
                </div>

                {/* Stack Trace Preview */}
                {rec.stackTrace && (
                  <pre className="mt-2 rounded bg-[#080b12] p-2 text-[11px] font-mono text-slate-500 overflow-x-auto">
                    {rec.stackTrace.split('\n').slice(0, 2).join('\n')}
                  </pre>
                )}

                {/* Actions */}
                <div className="mt-4 flex items-center justify-between border-t border-[#172032] pt-3">
                  <button
                    onClick={() => openEditor(rec)}
                    className="flex items-center space-x-1.5 text-xs font-mono text-cyan-400 hover:underline"
                  >
                    <Code className="h-3.5 w-3.5" />
                    <span>Inspect & Remediate Payload</span>
                  </button>

                  <button
                    onClick={() => handleRedrive(rec.id)}
                    disabled={isActing}
                    className="flex items-center space-x-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-3 py-1.5 text-xs font-mono font-bold text-cyan-300 hover:bg-cyan-900/40 transition disabled:opacity-50"
                  >
                    <RotateCw className={`h-3.5 w-3.5 ${isActing ? 'animate-spin' : ''}`} />
                    <span>{isActing ? 'Redriving...' : 'Re-drive into Live Fabric'}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-[#1c2538] bg-[#0c101c] p-12 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-400" />
          <h3 className="mt-2 font-mono text-sm font-bold text-slate-200">Dead-Letter Queue Clean</h3>
          <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
            Zero poisoned events in quarantine. You can send a simulated corrupted payload from the Ingestion Studio to test DLQ isolation and redrive!
          </p>
        </div>
      )}

      {/* Edit & Redrive Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-xl rounded-xl border border-[#2a3854] bg-[#0c101c] p-6 shadow-2xl space-y-4">
            <h3 className="font-mono text-base font-bold text-white flex items-center space-x-2">
              <RotateCw className="h-4 w-4 text-cyan-400" />
              <span>Remediate & Redrive Event</span>
            </h3>

            <p className="text-xs text-slate-400">
              Fix or sanitize the malformed JSON payload before pushing it back into topic{' '}
              <strong className="text-cyan-300">{editingRecord.originalEvent.topic}</strong>.
            </p>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Payload JSON (Editable)</label>
              <textarea
                rows={10}
                value={editedPayloadJson}
                onChange={(e) => setEditedPayloadJson(e.target.value)}
                className="w-full rounded-lg border border-[#1c2538] bg-[#080b12] p-3 text-xs font-mono text-cyan-300 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex justify-end space-x-2">
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="rounded-lg border border-[#233148] bg-[#121929] px-4 py-2 text-xs font-mono text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    const parsed = JSON.parse(editedPayloadJson);
                    handleRedrive(editingRecord.id, parsed);
                  } catch (err) {
                    alert('Invalid JSON in payload editor');
                  }
                }}
                className="flex items-center space-x-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-mono font-bold text-slate-950 hover:bg-cyan-400 transition"
              >
                <span>Commit & Redrive</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
