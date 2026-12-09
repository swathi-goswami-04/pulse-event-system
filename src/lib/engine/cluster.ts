import { BrokerNode, NodeRole, NodeStatus, PartitionAssignment, TopicConfig } from './types';

export class ClusterManager {
  private nodes: Map<string, BrokerNode> = new Map();
  private topics: Map<string, TopicConfig> = new Map();

  constructor() {
    this.initializeDefaultTopics();
    this.initializeNodes();
    this.rebalancePartitions();
  }

  private initializeDefaultTopics() {
    const defaultTopics: TopicConfig[] = [
      {
        name: 'orders.checkout',
        partitionsCount: 3,
        replicationFactor: 2,
        createdAt: Date.now(),
        totalEvents: 0,
      },
      {
        name: 'payments.crypto',
        partitionsCount: 3,
        replicationFactor: 2,
        createdAt: Date.now(),
        totalEvents: 0,
      },
      {
        name: 'iot.sensors',
        partitionsCount: 4,
        replicationFactor: 2,
        createdAt: Date.now(),
        totalEvents: 0,
      },
      {
        name: 'security.audit',
        partitionsCount: 2,
        replicationFactor: 2,
        createdAt: Date.now(),
        totalEvents: 0,
      },
      {
        name: 'fraud.alerts',
        partitionsCount: 2,
        replicationFactor: 1,
        createdAt: Date.now(),
        totalEvents: 0,
      },
      {
        name: 'alerts.equipment',
        partitionsCount: 2,
        replicationFactor: 1,
        createdAt: Date.now(),
        totalEvents: 0,
      },
    ];

    for (const t of defaultTopics) {
      this.topics.set(t.name, t);
    }
  }

  private initializeNodes() {
    const initialNodes: BrokerNode[] = [
      {
        id: 'node-pulse-01',
        name: 'Pulse Core Alpha (Leader)',
        role: 'LEADER',
        status: 'HEALTHY',
        host: '10.0.1.10',
        port: 9092,
        assignedPartitions: [],
        cpuUsage: 18,
        memoryMb: 412,
        eventsHandled: 0,
        lastHeartbeat: Date.now(),
        uptimeSeconds: 120,
      },
      {
        id: 'node-pulse-02',
        name: 'Pulse Worker Beta',
        role: 'FOLLOWER',
        status: 'HEALTHY',
        host: '10.0.1.11',
        port: 9093,
        assignedPartitions: [],
        cpuUsage: 14,
        memoryMb: 345,
        eventsHandled: 0,
        lastHeartbeat: Date.now(),
        uptimeSeconds: 120,
      },
      {
        id: 'node-pulse-03',
        name: 'Pulse Worker Gamma',
        role: 'FOLLOWER',
        status: 'HEALTHY',
        host: '10.0.1.12',
        port: 9094,
        assignedPartitions: [],
        cpuUsage: 12,
        memoryMb: 320,
        eventsHandled: 0,
        lastHeartbeat: Date.now(),
        uptimeSeconds: 120,
      },
      {
        id: 'node-pulse-04',
        name: 'Pulse Worker Delta',
        role: 'FOLLOWER',
        status: 'HEALTHY',
        host: '10.0.1.13',
        port: 9095,
        assignedPartitions: [],
        cpuUsage: 15,
        memoryMb: 360,
        eventsHandled: 0,
        lastHeartbeat: Date.now(),
        uptimeSeconds: 120,
      },
    ];

    for (const n of initialNodes) {
      this.nodes.set(n.id, n);
    }
  }

  /**
   * Evenly distributes all topic partitions across currently HEALTHY nodes.
   */
  public rebalancePartitions() {
    const healthyNodes = Array.from(this.nodes.values()).filter(
      (n) => n.status === 'HEALTHY'
    );

    // Clear existing assignments
    for (const node of this.nodes.values()) {
      node.assignedPartitions = [];
    }

    if (healthyNodes.length === 0) return;

    let nodeIndex = 0;
    for (const topic of this.topics.values()) {
      for (let p = 0; p < topic.partitionsCount; p++) {
        const primaryNode = healthyNodes[nodeIndex % healthyNodes.length];
        primaryNode.assignedPartitions.push({
          topic: topic.name,
          partitionId: p,
          isLeader: true,
        });
        nodeIndex++;
      }
    }
  }

  public getNodes(): BrokerNode[] {
    return Array.from(this.nodes.values());
  }

  public getTopics(): Record<string, TopicConfig> {
    const result: Record<string, TopicConfig> = {};
    this.topics.forEach((val, key) => {
      result[key] = val;
    });
    return result;
  }

  public getNodeForPartition(topic: string, partitionId: number): BrokerNode | undefined {
    for (const node of this.nodes.values()) {
      if (
        node.status === 'HEALTHY' &&
        node.assignedPartitions.some((p) => p.topic === topic && p.partitionId === partitionId)
      ) {
        return node;
      }
    }
    // Fallback to any healthy node
    return Array.from(this.nodes.values()).find((n) => n.status === 'HEALTHY');
  }

  /**
   * Chaos action: Kill a specific node and trigger leader election/rebalancing.
   */
  public killNode(nodeId: string): { success: boolean; newLeaderId?: string; message: string } {
    const node = this.nodes.get(nodeId);
    if (!node) return { success: false, message: 'Node not found' };

    node.status = 'DEAD';
    node.cpuUsage = 0;
    node.memoryMb = 0;

    let newLeaderId: string | undefined;

    // If killed node was leader, elect a new one
    if (node.role === 'LEADER') {
      const remainingHealthy = Array.from(this.nodes.values()).filter(
        (n) => n.id !== nodeId && n.status === 'HEALTHY'
      );
      if (remainingHealthy.length > 0) {
        const nextLeader = remainingHealthy[0];
        nextLeader.role = 'LEADER';
        node.role = 'FOLLOWER';
        newLeaderId = nextLeader.id;
      }
    }

    this.rebalancePartitions();

    return {
      success: true,
      newLeaderId,
      message: `Node ${node.name} killed. Partitions rebalanced. ${
        newLeaderId ? `Elected ${newLeaderId} as new Leader.` : ''
      }`,
    };
  }

  /**
   * Revive a dead node and rebalance partitions.
   */
  public reviveNode(nodeId: string): { success: boolean; message: string } {
    const node = this.nodes.get(nodeId);
    if (!node) return { success: false, message: 'Node not found' };

    node.status = 'HEALTHY';
    node.cpuUsage = Math.floor(Math.random() * 10) + 10;
    node.memoryMb = 320 + Math.floor(Math.random() * 50);
    node.lastHeartbeat = Date.now();

    // If no leader exists currently, elect this node
    const hasLeader = Array.from(this.nodes.values()).some(
      (n) => n.status === 'HEALTHY' && n.role === 'LEADER'
    );
    if (!hasLeader) {
      node.role = 'LEADER';
    }

    this.rebalancePartitions();

    return {
      success: true,
      message: `Node ${node.name} restored to HEALTHY state. Rebalance complete.`,
    };
  }

  public recordNodeActivity(nodeId: string) {
    const node = this.nodes.get(nodeId);
    if (node && node.status === 'HEALTHY') {
      node.eventsHandled++;
      node.lastHeartbeat = Date.now();
      // Slight fluctuation in cpu
      node.cpuUsage = Math.min(95, Math.max(10, Math.floor(15 + Math.random() * 25)));
    }
  }

  public getTotalPartitions(): number {
    let total = 0;
    for (const t of this.topics.values()) {
      total += t.partitionsCount;
    }
    return total;
  }
}
