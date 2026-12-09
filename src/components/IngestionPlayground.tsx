'use client';

import React, { useState } from 'react';
import { Send, Copy, Check, Terminal, Zap, Code2, AlertTriangle } from 'lucide-react';

export const IngestionPlayground: React.FC = () => {
  const [topic, setTopic] = useState('orders.checkout');
  const [key, setKey] = useState('usr_1042');
  const [payloadText, setPayloadText] = useState(
    JSON.stringify(
      {
        orderId: 'ORD-98214',
        userId: 'usr_1042',
        customerEmail: 'alex.doe@example.com',
        creditCard: '4111222233334589',
        amount: 349.99,
        currency: 'USD',
        items: ['Cloud GPU Node', 'NVMe Storage 2TB'],
      },
      null,
      2
    )
  );

  const [loading, setLoading] = useState(false);
  const [lastResponse, setLastResponse] = useState<any>(null);
  const [copiedCurl, setCopiedCurl] = useState(false);

  // Preset loaders
  const loadPreset = (preset: 'order' | 'crypto' | 'iot' | 'poison') => {
    switch (preset) {
      case 'order':
        setTopic('orders.checkout');
        setKey(`usr_${Math.floor(Math.random() * 500)}`);
        setPayloadText(
          JSON.stringify(
            {
              orderId: `ORD-${Math.floor(Math.random() * 80000) + 10000}`,
              customerEmail: 'elena.rodriguez@company.com',
              creditCard: '4532789123456789',
              amount: 890.0,
              items: ['Edge Gateway Device', 'Antenna Kit'],
            },
            null,
            2
          )
        );
        break;

      case 'crypto':
        setTopic('payments.crypto');
        setKey(`wallet_0x${Math.random().toString(16).substring(2, 8)}`);
        setPayloadText(
          JSON.stringify(
            {
              txHash: `0x${Math.random().toString(16).substring(2, 24)}`,
              amount: 15400.0, // Triggers fraud alert rule (> 10000)
              asset: 'ETH',
              sender: '0x3F5CE5FBFe3E9af3971dD833D26bA9b5C936f0bE',
              recipient: '0xD551234Ae421e3BCBA99A0Da6d736074f22192FF',
            },
            null,
            2
          )
        );
        break;

      case 'iot':
        setTopic('iot.sensors');
        setKey(`sensor-${Math.floor(Math.random() * 50)}`);
        setPayloadText(
          JSON.stringify(
            {
              sensorId: 'sensor-99-turbine',
              temperature: 92.4, // Triggers IoT threshold alert (> 85)
              humidity: 48,
              vibrationIndex: 8.7,
              facility: 'plant-texas-02',
            },
            null,
            2
          )
        );
        break;

      case 'poison':
        setTopic('orders.checkout');
        setKey(`poison-${Date.now()}`);
        setPayloadText(
          JSON.stringify(
            {
              forceFailure: true,
              corruptedData: 'CRITICAL_SCHEMA_VALIDATION_FAILURE: Malformed Byte Stream',
              trace: 'Illegal byte sequence at line 0',
            },
            null,
            2
          )
        );
        break;
    }
  };

  const handleSend = async () => {
    setLoading(true);
    try {
      const parsedPayload = JSON.parse(payloadText);
      const res = await fetch('/api/events/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          key: key || undefined,
          payload: parsedPayload,
          headers: { 'x-source': 'ingest-studio', 'x-timestamp': Date.now().toString() },
          producerId: 'studio-console',
        }),
      });

      const data = await res.json();
      setLastResponse({
        status: res.status,
        ok: res.ok,
        data,
      });
    } catch (e: any) {
      setLastResponse({
        status: 'CLIENT_ERROR',
        ok: false,
        data: { error: e.message },
      });
    } finally {
      setLoading(false);
    }
  };

  const curlCommand = `curl -X POST http://localhost:3000/api/events/ingest \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify({ topic, key, payload: JSON.parse(payloadText || '{}') })}'`;

  const copyCurl = () => {
    navigator.clipboard.writeText(curlCommand);
    setCopiedCurl(true);
    setTimeout(() => setCopiedCurl(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 rounded-xl border border-[#1c2538] bg-[#0c101c] p-4">
        <div>
          <h2 className="text-base font-bold text-white flex items-center space-x-2">
            <Zap className="h-4 w-4 text-cyan-400" />
            <span>Ingestion Studio & REST API Console</span>
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Test ingestion directly via HTTP. Events are routed to broker partition logs, processed by live streaming rules, and propagated to the SSE feed.
          </p>
        </div>

        {/* Preset buttons */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => loadPreset('order')}
            className="rounded-lg border border-[#233148] bg-[#121929] px-2.5 py-1.5 text-xs font-mono text-slate-200 hover:bg-[#1a253d] transition"
          >
            Orders Preset
          </button>
          <button
            onClick={() => loadPreset('crypto')}
            className="rounded-lg border border-amber-800/40 bg-amber-950/30 px-2.5 py-1.5 text-xs font-mono text-amber-300 hover:bg-amber-900/40 transition"
          >
            Crypto Whale Preset
          </button>
          <button
            onClick={() => loadPreset('iot')}
            className="rounded-lg border border-emerald-800/40 bg-emerald-950/30 px-2.5 py-1.5 text-xs font-mono text-emerald-300 hover:bg-emerald-900/40 transition"
          >
            IoT Temp Spike
          </button>
          <button
            onClick={() => loadPreset('poison')}
            className="rounded-lg border border-rose-800/40 bg-rose-950/30 px-2.5 py-1.5 text-xs font-mono text-rose-300 hover:bg-rose-900/40 transition"
          >
            Poison Pill (DLQ)
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Request Builder */}
        <div className="space-y-4 rounded-xl border border-[#1c2538] bg-[#0c101c] p-5 shadow-lg">
          <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center space-x-2">
            <Code2 className="h-4 w-4 text-cyan-400" />
            <span>Event Ingestion Payload</span>
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Target Topic</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-lg border border-[#1c2538] bg-[#080b12] px-3 py-2 text-xs font-mono text-cyan-300 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-mono text-slate-400 mb-1">Partition Key (Optional)</label>
              <input
                type="text"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="Hashing key (e.g. user_id)"
                className="w-full rounded-lg border border-[#1c2538] bg-[#080b12] px-3 py-2 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono text-slate-400 mb-1">Payload JSON</label>
            <textarea
              rows={12}
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              className="w-full rounded-lg border border-[#1c2538] bg-[#080b12] p-3 text-xs font-mono text-cyan-300 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <button
            onClick={handleSend}
            disabled={loading}
            className="w-full flex items-center justify-center space-x-2 rounded-lg bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2.5 font-mono text-xs font-bold text-slate-950 hover:brightness-110 transition disabled:opacity-50 shadow-md shadow-cyan-500/20"
          >
            <Send className="h-4 w-4" />
            <span>{loading ? 'Committing Event...' : 'POST /api/events/ingest'}</span>
          </button>
        </div>

        {/* Response & cURL */}
        <div className="space-y-4">
          {/* Response Box */}
          <div className="rounded-xl border border-[#1c2538] bg-[#0c101c] p-5 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
                Live Ingestion Response
              </h3>
              {lastResponse && (
                <span
                  className={`rounded px-2 py-0.5 font-mono text-xs font-bold border ${
                    lastResponse.status === 201
                      ? 'bg-emerald-950/80 text-emerald-300 border-emerald-800/60'
                      : 'bg-rose-950/80 text-rose-300 border-rose-800/60'
                  }`}
                >
                  HTTP {lastResponse.status}
                </span>
              )}
            </div>

            <pre className="max-h-60 overflow-y-auto rounded-lg border border-[#1a2335] bg-[#07090e] p-4 text-xs font-mono text-slate-300">
              {lastResponse ? (
                JSON.stringify(lastResponse.data, null, 2)
              ) : (
                <span className="text-slate-600">// No event dispatched yet. Click "POST /api/events/ingest"</span>
              )}
            </pre>
          </div>

          {/* cURL Box */}
          <div className="rounded-xl border border-[#1c2538] bg-[#0c101c] p-5 shadow-lg">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-2 font-mono text-xs font-bold text-slate-400 uppercase tracking-wider">
                <Terminal className="h-4 w-4 text-cyan-400" />
                <span>cURL Snippet</span>
              </div>
              <button
                onClick={copyCurl}
                className="flex items-center space-x-1 rounded-lg border border-[#233148] bg-[#121929] px-2.5 py-1 text-xs font-mono text-slate-300 hover:bg-[#1a253d] transition"
              >
                {copiedCurl ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCurl ? 'Copied' : 'Copy cURL'}</span>
              </button>
            </div>

            <pre className="overflow-x-auto rounded-lg border border-[#1a2335] bg-[#07090e] p-3 text-[11px] font-mono text-slate-400">
              {curlCommand}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
};
