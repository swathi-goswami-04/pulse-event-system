import { PulseEvent } from './types';

export class PartitionLog {
  public readonly topic: string;
  public readonly partitionId: number;
  private events: PulseEvent[] = [];
  private nextOffset: number = 0;
  private readonly maxBufferSize: number = 2000;

  constructor(topic: string, partitionId: number) {
    this.topic = topic;
    this.partitionId = partitionId;
  }

  /**
   * Append an event to this partition's append-only commit log.
   * Assigns an atomic monotonic offset and stamps arrival.
   */
  public append(eventData: Omit<PulseEvent, 'offset' | 'partition' | 'topic'>): PulseEvent {
    const assignedOffset = this.nextOffset++;
    const fullEvent: PulseEvent = {
      ...eventData,
      topic: this.topic,
      partition: this.partitionId,
      offset: assignedOffset,
    };

    this.events.push(fullEvent);

    // Retain sliding window to maintain fast performance while serving recent history
    if (this.events.length > this.maxBufferSize) {
      this.events.shift();
    }

    return fullEvent;
  }

  public getEvents(fromOffset: number = 0, limit: number = 100): PulseEvent[] {
    return this.events.filter((e) => e.offset >= fromOffset).slice(0, limit);
  }

  public getRecent(limit: number = 50): PulseEvent[] {
    return this.events.slice(-limit);
  }

  public getLatestOffset(): number {
    return this.nextOffset;
  }

  public getCount(): number {
    return this.events.length;
  }
}

/**
 * Deterministic hash algorithm for partition key routing (similar to Kafka Murmur2)
 */
export function hashPartitionKey(key: string, totalPartitions: number): number {
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    const char = key.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }
  return Math.abs(hash) % totalPartitions;
}
