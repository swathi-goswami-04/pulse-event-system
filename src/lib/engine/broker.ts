import { ClusterManager } from './cluster';
import { DeadLetterQueue } from './dlq';
import { MetricsCollector } from './metrics';
import { hashPartitionKey, PartitionLog } from './partition';
import { PipelineProcessor } from './pipeline';
import { TrafficSimulator } from './simulator';
import {
  ClusterState,
  IngestRequest,
  PulseEvent,
} from './types';

export class PulseBroker {
  private cluster: ClusterManager;
  private dlq: DeadLetterQueue;
  private pipeline: PipelineProcessor;
  private metrics: MetricsCollector;
  private simulator: TrafficSimulator;
  private partitionLogs: Map<string, PartitionLog> = new Map();
  private subscribers: Set<(event: PulseEvent) => void> = new Set();
  private roundRobinCounters: Map<string, number> = new Map();

  constructor() {
    this.cluster = new ClusterManager();
    this.dlq = new DeadLetterQueue();
    this.pipeline = new PipelineProcessor();
    this.metrics = new MetricsCollector();
    this.simulator = new TrafficSimulator();

    this.initializePartitionLogs();
    this.setupSimulator();
  }

  private initializePartitionLogs() {
    const topics = this.cluster.getTopics();
    for (const [topicName, config] of Object.entries(topics)) {
      for (let p = 0; p < config.partitionsCount; p++) {
        const key = `${topicName}:${p}`;
        this.partitionLogs.set(key, new PartitionLog(topicName, p));
      }
    }
  }

  private setupSimulator() {
    this.simulator.setEventHandler((req: IngestRequest) => {
      this.ingest(req);
    });
  }

  /**
   * Central event ingestion pipeline.
   */
  public ingest(request: IngestRequest): { success: boolean; event?: PulseEvent; error?: string } {
    const startMs = Date.now();
    const topics = this.cluster.getTopics();
    let topicConfig = topics[request.topic];

    // Auto-create topic if not exists
    if (!topicConfig) {
      topicConfig = {
        name: request.topic,
        partitionsCount: 3,
        replicationFactor: 2,
        createdAt: Date.now(),
        totalEvents: 0,
      };
      for (let p = 0; p < topicConfig.partitionsCount; p++) {
        const key = `${request.topic}:${p}`;
        if (!this.partitionLogs.has(key)) {
          this.partitionLogs.set(key, new PartitionLog(request.topic, p));
        }
      }
    }

    topicConfig.totalEvents++;

    // Determine target partition
    let partitionId = 0;
    if (request.key) {
      partitionId = hashPartitionKey(request.key, topicConfig.partitionsCount);
    } else {
      const current = this.roundRobinCounters.get(request.topic) || 0;
      partitionId = current % topicConfig.partitionsCount;
      this.roundRobinCounters.set(request.topic, (current + 1) % topicConfig.partitionsCount);
    }

    const logKey = `${request.topic}:${partitionId}`;
    let partitionLog = this.partitionLogs.get(logKey);
    if (!partitionLog) {
      partitionLog = new PartitionLog(request.topic, partitionId);
      this.partitionLogs.set(logKey, partitionLog);
    }

    // Locate active node
    const assignedNode = this.cluster.getNodeForPartition(request.topic, partitionId);
    const nodeId = assignedNode ? assignedNode.id : 'unknown';

    // Simulate intentional poison pill or malformed payload to test DLQ
    if (request.payload?.forceFailure || request.payload?.corruptedData) {
      const failedEvent: PulseEvent = {
        id: `ev_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        topic: request.topic,
        partition: partitionId,
        offset: partitionLog.getLatestOffset(),
        key: request.key,
        payload: request.payload,
        headers: request.headers,
        timestamp: Date.now(),
        producerId: request.producerId,
        nodeId,
        status: 'FAILED',
        latencyMs: Date.now() - startMs + Math.floor(Math.random() * 8) + 2,
      };

      this.dlq.add(
        failedEvent,
        request.payload.corruptedData || 'CRITICAL_SCHEMA_VALIDATION_FAILURE: Missing required payload attributes',
        'Error: Schema Mismatch at IngestionValidator.ts:42\n    at PulseBroker.ingest (broker.ts:108)'
      );

      this.metrics.recordEvent(failedEvent.latencyMs || 5, true);
      this.notifySubscribers(failedEvent);

      return {
        success: false,
        event: failedEvent,
        error: 'Event failed schema validation and was routed to Dead-Letter Queue (DLQ)',
      };
    }

    // Draft raw event
    const rawEvent: PulseEvent = {
      id: `ev_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
      topic: request.topic,
      partition: partitionId,
      offset: 0,
      key: request.key,
      payload: request.payload,
      headers: request.headers,
      timestamp: Date.now(),
      producerId: request.producerId,
      nodeId,
      status: 'PROCESSED',
    };

    // Run stream processing rules
    const { event: processedEvent, shouldDrop, spawnedEvents } = this.pipeline.process(rawEvent);

    const latencyMs = Math.max(1, Date.now() - startMs + Math.floor(Math.random() * 5) + 1);
    processedEvent.latencyMs = latencyMs;

    if (shouldDrop) {
      this.metrics.recordEvent(latencyMs, false);
      this.notifySubscribers(processedEvent);
      return { success: true, event: processedEvent };
    }

    // Commit to partition log
    const committedEvent = partitionLog.append({
      id: processedEvent.id,
      key: processedEvent.key,
      payload: processedEvent.payload,
      headers: processedEvent.headers,
      timestamp: processedEvent.timestamp,
      producerId: processedEvent.producerId,
      nodeId: processedEvent.nodeId,
      status: processedEvent.status,
      latencyMs: processedEvent.latencyMs,
    });

    if (assignedNode) {
      this.cluster.recordNodeActivity(assignedNode.id);
    }

    this.metrics.recordEvent(latencyMs, false);
    this.notifySubscribers(committedEvent);

    // Recursively process any spawned events (e.g. from ALERT rules)
    for (const spawned of spawnedEvents) {
      this.ingest(spawned);
    }

    return { success: true, event: committedEvent };
  }

  /**
   * Ingest a batch of events efficiently.
   */
  public ingestBatch(requests: IngestRequest[]): { count: number; failed: number } {
    let count = 0;
    let failed = 0;
    for (const req of requests) {
      const res = this.ingest(req);
      if (res.success) count++;
      else failed++;
    }
    return { count, failed };
  }

  /**
   * Replay / Redrive an event from Dead-Letter Queue back into the live pipeline.
   */
  public redriveDlq(recordId: string, modifiedPayload?: Record<string, any>): boolean {
    const record = this.dlq.get(recordId);
    if (!record) return false;

    this.dlq.markReplaying(recordId);

    const payload = modifiedPayload || { ...record.originalEvent.payload };
    // Remove failure flag
    delete payload.forceFailure;
    delete payload.corruptedData;

    const result = this.ingest({
      topic: record.originalEvent.topic,
      key: record.originalEvent.key,
      payload,
      headers: {
        ...(record.originalEvent.headers || {}),
        'x-pulse-redriven': 'true',
        'x-original-dlq-id': recordId,
      },
      producerId: `dlq-redrive-agent`,
    });

    if (result.success) {
      this.dlq.resolve(recordId);
      return true;
    }

    return false;
  }

  public subscribe(cb: (event: PulseEvent) => void): () => void {
    this.subscribers.add(cb);
    return () => this.subscribers.delete(cb);
  }

  private notifySubscribers(event: PulseEvent) {
    for (const cb of this.subscribers) {
      try {
        cb(event);
      } catch (err) {
        // Ignore subscriber error
      }
    }
  }

  public getRecentEvents(limit: number = 50): PulseEvent[] {
    const allRecent: PulseEvent[] = [];
    for (const log of this.partitionLogs.values()) {
      allRecent.push(...log.getRecent(limit));
    }
    return allRecent
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  public getFullState(): ClusterState {
    const activeNodes = this.cluster.getNodes().filter((n) => n.status === 'HEALTHY').length;
    const totalPartitions = this.cluster.getTotalPartitions();
    const dlqCount = this.dlq.getCount();

    return {
      nodes: this.cluster.getNodes(),
      topics: this.cluster.getTopics(),
      metrics: this.metrics.getMetrics(activeNodes, totalPartitions, dlqCount),
      rules: this.pipeline.getRules(),
      dlq: this.dlq.getAll(),
      isSimulatorActive: this.simulator.isActive(),
      simulatorScenario: this.simulator.getScenario(),
      simulatorRate: this.simulator.getRate(),
    };
  }

  // Accessors
  public getClusterManager(): ClusterManager {
    return this.cluster;
  }

  public getPipeline(): PipelineProcessor {
    return this.pipeline;
  }

  public getDlq(): DeadLetterQueue {
    return this.dlq;
  }

  public getSimulator(): TrafficSimulator {
    return this.simulator;
  }
}

// Global Singleton for Next.js hot-reloading preservation
declare global {
  var __pulseBrokerInstance: PulseBroker | undefined;
}

export function getBroker(): PulseBroker {
  if (!global.__pulseBrokerInstance) {
    global.__pulseBrokerInstance = new PulseBroker();
  }
  return global.__pulseBrokerInstance;
}
