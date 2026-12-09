export type EventStatus = 'PROCESSED' | 'FILTERED' | 'FAILED' | 'DLQ' | 'REPLAYED';

export interface PulseEvent {
  id: string;
  topic: string;
  partition: number;
  offset: number;
  key?: string;
  payload: Record<string, any>;
  headers?: Record<string, string>;
  timestamp: number;
  producerId?: string;
  nodeId?: string;
  status: EventStatus;
  latencyMs?: number;
  error?: string;
}

export interface IngestRequest {
  topic: string;
  key?: string;
  payload: Record<string, any>;
  headers?: Record<string, string>;
  producerId?: string;
}

export interface TopicConfig {
  name: string;
  partitionsCount: number;
  replicationFactor: number;
  createdAt: number;
  totalEvents: number;
}

export type NodeRole = 'LEADER' | 'FOLLOWER';
export type NodeStatus = 'HEALTHY' | 'DEGRADED' | 'DEAD';

export interface PartitionAssignment {
  topic: string;
  partitionId: number;
  isLeader: boolean;
}

export interface BrokerNode {
  id: string;
  name: string;
  role: NodeRole;
  status: NodeStatus;
  host: string;
  port: number;
  assignedPartitions: PartitionAssignment[];
  cpuUsage: number; // percentage 0-100
  memoryMb: number;
  eventsHandled: number;
  lastHeartbeat: number;
  uptimeSeconds: number;
}

export type RuleAction = 'TRANSFORM' | 'FILTER' | 'ALERT' | 'ENRICH';

export interface StreamRule {
  id: string;
  name: string;
  sourceTopic: string;
  targetTopic?: string;
  action: RuleAction;
  condition: string; // JS expression evaluated against 'payload' and 'headers'
  transformScript?: string; // Optional JS transformation expression
  alertSeverity?: 'INFO' | 'WARNING' | 'CRITICAL';
  enabled: boolean;
  invocations: number;
  matches: number;
  lastMatchedAt?: number;
}

export interface DlqRecord {
  id: string;
  originalEvent: PulseEvent;
  reason: string;
  stackTrace?: string;
  failedAt: number;
  retryCount: number;
  status: 'QUARANTINED' | 'RESOLVED' | 'REPLAYING';
}

export interface ClusterMetrics {
  eventsPerSec: number;
  totalEvents: number;
  avgLatencyMs: number;
  p50LatencyMs: number;
  p95LatencyMs: number;
  p99LatencyMs: number;
  errorRatePct: number;
  activeNodes: number;
  totalPartitions: number;
  dlqCount: number;
  uptimeSeconds: number;
  history: { time: string; eps: number; latency: number }[];
}

export interface ClusterState {
  nodes: BrokerNode[];
  topics: Record<string, TopicConfig>;
  metrics: ClusterMetrics;
  rules: StreamRule[];
  dlq: DlqRecord[];
  isSimulatorActive: boolean;
  simulatorScenario: string;
  simulatorRate: number;
}
