'use client';

import React, { useState } from 'react';
import { StreamRule, RuleAction } from '@/lib/engine/types';
import { Sliders, Plus, Check, ShieldAlert, Sparkles, Filter, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react';

interface PipelineManagerProps {
  rules: StreamRule[];
  onRefresh: () => void;
}

export const PipelineManager: React.FC<PipelineManagerProps> = ({ rules, onRefresh }) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [name, setName] = useState('');
  const [sourceTopic, setSourceTopic] = useState('orders.checkout');
  const [action, setAction] = useState<RuleAction>('ALERT');
  const [targetTopic, setTargetTopic] = useState('alerts.custom');
  const [condition, setCondition] = useState('payload.amount && Number(payload.amount) > 500');
  const [loading, setLoading] = useState(false);

  const handleToggle = async (ruleId: string, currentEnabled: boolean) => {
    try {
      await fetch('/api/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle', ruleId, enabled: !currentEnabled }),
      });
      onRefresh();
    } catch (e) {
      // Ignore
    }
  };

  const handleDelete = async (ruleId: string) => {
    try {
      await fetch('/api/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', ruleId }),
      });
      onRefresh();
    } catch (e) {
      // Ignore
    }
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch('/api/pipeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'add',
          rule: {
            name,
            sourceTopic,
            action,
            targetTopic: action === 'ALERT' ? targetTopic : undefined,
            condition,
            enabled: true,
          },
        }),
      });
      setShowCreateModal(false);
      setName('');
      onRefresh();
    } catch (err) {
      // Error
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-xl border border-[#1c2538] bg-[#0c101c] p-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center space-x-2">
            <Sliders className="h-4 w-4 text-cyan-400" />
            <span>Streaming Pipeline & Real-Time Processor Rules</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Active stream processors apply inline transformations, PII sanitization, anomaly alerting, and conditional routing before events commit to partition logs.
          </p>
        </div>

        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center space-x-1.5 rounded-lg bg-cyan-500/20 border border-cyan-500/40 px-3.5 py-1.5 text-xs font-mono font-bold text-cyan-300 hover:bg-cyan-500/30 transition"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>New Stream Rule</span>
        </button>
      </div>

      {/* Rules List */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {rules.map((rule) => {
          const isAlert = rule.action === 'ALERT';
          const isTransform = rule.action === 'TRANSFORM';
          const isFilter = rule.action === 'FILTER';

          return (
            <div
              key={rule.id}
              className={`rounded-xl border p-4 transition-all ${
                rule.enabled
                  ? 'border-[#1c2538] bg-[#0c101c] hover:border-[#2a3854]'
                  : 'border-slate-800/60 bg-[#090c14] opacity-60'
              }`}
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center space-x-2">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                        isAlert
                          ? 'bg-rose-950/80 text-rose-300 border-rose-800/60'
                          : isTransform
                          ? 'bg-violet-950/80 text-violet-300 border-violet-800/60'
                          : 'bg-amber-950/80 text-amber-300 border-amber-800/60'
                      }`}
                    >
                      {rule.action}
                    </span>
                    <span className="font-semibold text-white text-sm">{rule.name}</span>
                  </div>
                  <div className="mt-1 text-xs text-slate-400 font-mono">
                    Source: <strong className="text-cyan-400">{rule.sourceTopic}</strong>
                    {rule.targetTopic && (
                      <span>
                        {' '}
                        &rarr; Route to <strong className="text-rose-400">{rule.targetTopic}</strong>
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleToggle(rule.id, rule.enabled)}
                    className="text-slate-400 hover:text-white transition"
                    title={rule.enabled ? 'Disable Rule' : 'Enable Rule'}
                  >
                    {rule.enabled ? (
                      <ToggleRight className="h-6 w-6 text-cyan-400" />
                    ) : (
                      <ToggleLeft className="h-6 w-6 text-slate-600" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(rule.id)}
                    className="text-slate-500 hover:text-rose-400 transition"
                    title="Delete Rule"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Code expression */}
              <div className="mt-3 rounded bg-[#080b12] p-2.5 border border-[#162035] text-xs font-mono text-cyan-300 overflow-x-auto">
                <span className="text-slate-500">// Condition:</span> {rule.condition}
              </div>

              {rule.transformScript && (
                <div className="mt-2 rounded bg-[#080b12] p-2.5 border border-[#162035] text-xs font-mono text-violet-300 max-h-24 overflow-y-auto">
                  <span className="text-slate-500">// Transform Logic:</span>
                  <pre className="whitespace-pre-wrap">{rule.transformScript.trim()}</pre>
                </div>
              )}

              {/* Stats Footer */}
              <div className="mt-3 flex items-center justify-between border-t border-[#172032] pt-2.5 text-xs font-mono text-slate-400">
                <span>Invocations: <strong className="text-slate-200">{rule.invocations.toLocaleString()}</strong></span>
                <span>Matches: <strong className="text-emerald-400">{rule.matches.toLocaleString()}</strong></span>
                <span>Status: <strong className={rule.enabled ? 'text-cyan-400' : 'text-slate-500'}>{rule.enabled ? 'ACTIVE' : 'DISABLED'}</strong></span>
              </div>
            </div>
          );
        })}
      </div>

      {/* New Rule Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleCreateRule}
            className="w-full max-w-lg rounded-xl border border-[#2a3854] bg-[#0c101c] p-6 shadow-2xl space-y-4"
          >
            <h3 className="font-mono text-base font-bold text-white">Create New Streaming Rule</h3>

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Rule Name</label>
              <input
                type="text"
                required
                placeholder="e.g. VIP Customer Alert"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#1c2538] bg-[#080b12] px-3 py-2 text-xs font-mono text-white focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">Source Topic</label>
                <select
                  value={sourceTopic}
                  onChange={(e) => setSourceTopic(e.target.value)}
                  className="w-full rounded-lg border border-[#1c2538] bg-[#080b12] px-3 py-2 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="orders.checkout">orders.checkout</option>
                  <option value="payments.crypto">payments.crypto</option>
                  <option value="iot.sensors">iot.sensors</option>
                  <option value="security.audit">security.audit</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">Action</label>
                <select
                  value={action}
                  onChange={(e) => setAction(e.target.value as RuleAction)}
                  className="w-full rounded-lg border border-[#1c2538] bg-[#080b12] px-3 py-2 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="ALERT">ALERT & Route</option>
                  <option value="FILTER">FILTER (Drop)</option>
                  <option value="TRANSFORM">TRANSFORM</option>
                  <option value="ENRICH">ENRICH</option>
                </select>
              </div>
            </div>

            {action === 'ALERT' && (
              <div>
                <label className="block text-xs font-mono text-slate-400 mb-1">Target Alert Topic</label>
                <input
                  type="text"
                  value={targetTopic}
                  onChange={(e) => setTargetTopic(e.target.value)}
                  className="w-full rounded-lg border border-[#1c2538] bg-[#080b12] px-3 py-2 text-xs font-mono text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Condition Expression (JS boolean)</label>
              <input
                type="text"
                required
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                placeholder="payload.amount > 500"
                className="w-full rounded-lg border border-[#1c2538] bg-[#080b12] px-3 py-2 text-xs font-mono text-cyan-300 focus:border-cyan-500 focus:outline-none"
              />
              <span className="text-[11px] text-slate-500">Evaluates against <code>payload</code> and <code>headers</code>.</span>
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg border border-[#233148] bg-[#121929] px-4 py-2 text-xs font-mono text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-mono font-bold text-slate-950 hover:bg-cyan-400 transition"
              >
                {loading ? 'Creating...' : 'Deploy Rule'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
