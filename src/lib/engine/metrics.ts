import { ClusterMetrics } from './types';

export class MetricsCollector {
  private eventTimestamps: number[] = [];
  private latencySamples: number[] = [];
  private totalEvents: number = 0;
  private failedEvents: number = 0;
  private startTime: number = Date.now();
  private history: { time: string; eps: number; latency: number }[] = [];
  private readonly historyLimit = 30;

  constructor() {
    // Record periodic history snapshot every 2 seconds
    if (typeof setInterval !== 'undefined') {
      setInterval(() => this.snapshotHistory(), 2000);
    }
  }

  public recordEvent(latencyMs: number, isFailure: boolean = false) {
    const now = Date.now();
    this.totalEvents++;
    if (isFailure) this.failedEvents++;

    this.eventTimestamps.push(now);
    this.latencySamples.push(latencyMs);

    // Keep sliding window of 5 seconds for EPS and 1000 samples for latency percentiles
    const windowCutoff = now - 5000;
    while (this.eventTimestamps.length > 0 && this.eventTimestamps[0] < windowCutoff) {
      this.eventTimestamps.shift();
    }

    if (this.latencySamples.length > 1000) {
      this.latencySamples.splice(0, this.latencySamples.length - 1000);
    }
  }

  private snapshotHistory() {
    const metrics = this.getMetrics(0, 0, 0);
    const timeStr = new Date().toLocaleTimeString('en-US', {
      hour12: false,
      minute: '2-digit',
      second: '2-digit',
    });

    this.history.push({
      time: timeStr,
      eps: metrics.eventsPerSec,
      latency: metrics.avgLatencyMs,
    });

    if (this.history.length > this.historyLimit) {
      this.history.shift();
    }
  }

  public getMetrics(activeNodes: number, totalPartitions: number, dlqCount: number): ClusterMetrics {
    const now = Date.now();
    // Prune old timestamps
    const windowCutoff = now - 5000;
    while (this.eventTimestamps.length > 0 && this.eventTimestamps[0] < windowCutoff) {
      this.eventTimestamps.shift();
    }

    const eventsInWindow = this.eventTimestamps.length;
    // Window is 5s, so eps is eventsInWindow / 5
    const eventsPerSec = Math.round((eventsInWindow / 5) * 10) / 10;

    let p50LatencyMs = 0;
    let p95LatencyMs = 0;
    let p99LatencyMs = 0;
    let avgLatencyMs = 0;

    if (this.latencySamples.length > 0) {
      const sorted = [...this.latencySamples].sort((a, b) => a - b);
      const sum = sorted.reduce((acc, v) => acc + v, 0);
      avgLatencyMs = Math.round((sum / sorted.length) * 10) / 10;

      const p50Idx = Math.floor(sorted.length * 0.5);
      const p95Idx = Math.floor(sorted.length * 0.95);
      const p99Idx = Math.floor(sorted.length * 0.99);

      p50LatencyMs = Math.round(sorted[p50Idx] * 10) / 10;
      p95LatencyMs = Math.round(sorted[p95Idx] * 10) / 10;
      p99LatencyMs = Math.round(sorted[p99Idx] * 10) / 10;
    }

    const errorRatePct =
      this.totalEvents > 0 ? Math.round((this.failedEvents / this.totalEvents) * 1000) / 10 : 0;

    const uptimeSeconds = Math.floor((now - this.startTime) / 1000);

    return {
      eventsPerSec,
      totalEvents: this.totalEvents,
      avgLatencyMs,
      p50LatencyMs,
      p95LatencyMs,
      p99LatencyMs,
      errorRatePct,
      activeNodes,
      totalPartitions,
      dlqCount,
      uptimeSeconds,
      history: [...this.history],
    };
  }
}
