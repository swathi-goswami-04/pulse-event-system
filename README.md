# Pulse — Distributed Real-Time Event Processing System

Pulse is a high-performance distributed real-time event processing system and observability console built with **Next.js App Router**, **TypeScript**, and **Tailwind CSS**.

It provides an in-process distributed broker engine featuring partitioned append-only commit logs, monotonic offsets, consensus/leader election, dynamic partition rebalancing upon node failure, real-time stream transformation pipelines, Dead-Letter Queue (DLQ) quarantine with redrive capabilities, and live Server-Sent Events (SSE) streaming.

---

## Key Features

### 1. Distributed Event Broker
- **Partitioned Append-Only Commit Logs**: Monotonic sequential offsets and deterministic key-based partition routing.
- **Dynamic Cluster Topology**: Virtual broker nodes (`node-pulse-01` to `node-pulse-04`) with heartbeat monitoring.
- **Fault-Tolerant Rebalancing**: When a broker node crashes, surviving nodes detect missed heartbeats and automatically reallocate orphaned partitions with zero data loss.
- **Raft-Inspired Leader Election**: If the current leader node fails, an election promotes a healthy follower node automatically.

### 2. Streaming Processing Pipeline
- **Declarative Processing Rules**:
  - `High-Value Transaction Flagging`: Real-time anomaly detection routing high-value events to `fraud.alerts`.
  - `PII Sanitization`: Masks sensitive customer email and credit card numbers on ingest.
  - `IoT Temperature Spike`: Threshold trigger dispatching critical alerts to `alerts.equipment`.
- In-memory rule evaluation with live invocation and match counters.

### 3. Dead-Letter Queue (DLQ) & Quarantine Workbench
- Automatic quarantine of malformed payloads and schema violations.
- Live inspection of poison pills, error causes, and stack traces.
- One-click remediate-and-redrive into the live streaming pipeline.

### 4. Synthetic Traffic & Chaos Simulator
- Built-in multi-scenario traffic generator:
  - *Steady Distributed Stream*
  - *Black Friday Peak* (with 5% simulated poison pills for DLQ demonstration)
  - *IoT Fleet Telemetry Surge*
  - *Cyber Threat & Brute-force Anomaly*
- Adjustable rate control (1–50 EPS).

### 5. High-Fidelity Observability UI
- **HUD Metric Cards**: Live Events Per Second (EPS) gauge with sparkline, p50/p95/p99 latency percentiles, total committed events, active nodes, and DLQ counter.
- **Cluster Topology Map**: Visual node health, role badges (Leader vs Follower), CPU/Memory meters, and **⚡ Crash Node** / **✨ Revive Node** chaos controls.
- **Live Event Feed**: Real-time event stream table with search, topic filtering, status filtering, and JSON inspector modal.
- **Pipeline Rule Builder**: Studio to create, toggle, and delete streaming rules.
- **Ingestion Studio & REST Console**: Interactive API tester with cURL generation.

---

## Project Structure

```
pulse-event-system/
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── postcss.config.mjs
├── next.config.mjs
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── events/
│   │   │   │   ├── ingest/route.ts       # POST: Single event ingestion
│   │   │   │   ├── batch/route.ts        # POST: High-throughput batch ingestion
│   │   │   │   └── stream/route.ts       # GET: SSE real-time stream
│   │   │   ├── cluster/route.ts          # GET/POST: Nodes, topology & chaos actions
│   │   │   ├── pipeline/route.ts         # GET/POST: Stream processing rules
│   │   │   ├── dlq/route.ts              # GET/POST: Dead-letter queue & redrive
│   │   │   └── simulator/route.ts        # POST: Simulator start/stop & scenarios
│   │   ├── globals.css                   # Obsidian & neon dark theme styles
│   │   ├── layout.tsx                    # Root layout
│   │   └── page.tsx                      # Operations center dashboard
│   ├── components/
│   │   ├── Navbar.tsx                    # Navigation bar with live EPS & cluster status
│   │   ├── MetricCards.tsx               # Throughput sparkline & latency metrics
│   │   ├── ClusterTopology.tsx           # Distributed nodes map with chaos controls
│   │   ├── LiveEventFeed.tsx             # Real-time event stream & JSON modal
│   │   ├── PipelineManager.tsx           # Stream rule studio
│   │   ├── DlqWorkbench.tsx              # Dead-letter queue inspector & redrive
│   │   └── IngestionPlayground.tsx       # REST API console & cURL generator
│   └── lib/
│       └── engine/
│           ├── types.ts                  # Domain models & TypeScript interfaces
│           ├── partition.ts              # Partition commit logs & hash router
│           ├── cluster.ts                # Cluster manager, failover & rebalancing
│           ├── pipeline.ts               # Streaming rules & inline processors
│           ├── dlq.ts                    # Dead-letter queue quarantine
│           ├── metrics.ts                # Rolling percentiles & EPS window
│           ├── simulator.ts              # Scenario generator
│           └── broker.ts                 # Unified broker coordinator singleton
```

---

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Run Development Server
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. Build for Production
```bash
npm run build
npm start
```

---

## Ingesting Events via HTTP

You can send events to the broker using standard HTTP POST requests:

```bash
curl -X POST http://localhost:3000/api/events/ingest \
  -H "Content-Type: application/json" \
  -d '{
    "topic": "orders.checkout",
    "key": "usr_992",
    "payload": {
      "orderId": "ORD-12345",
      "customerEmail": "sarah@example.com",
      "amount": 250.00
    }
  }'
```
