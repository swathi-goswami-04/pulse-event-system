import { DlqRecord, PulseEvent } from './types';

export class DeadLetterQueue {
  private records: Map<string, DlqRecord> = new Map();
  private maxRecords: number = 500;

  public add(event: PulseEvent, reason: string, stackTrace?: string): DlqRecord {
    const record: DlqRecord = {
      id: `dlq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      originalEvent: { ...event, status: 'DLQ', error: reason },
      reason,
      stackTrace: stackTrace || (new Error().stack || ''),
      failedAt: Date.now(),
      retryCount: 0,
      status: 'QUARANTINED',
    };

    this.records.set(record.id, record);

    if (this.records.size > this.maxRecords) {
      const oldestKey = this.records.keys().next().value;
      if (oldestKey) this.records.delete(oldestKey);
    }

    return record;
  }

  public getAll(): DlqRecord[] {
    return Array.from(this.records.values()).reverse();
  }

  public get(id: string): DlqRecord | undefined {
    return this.records.get(id);
  }

  public markReplaying(id: string): boolean {
    const rec = this.records.get(id);
    if (!rec) return false;
    rec.status = 'REPLAYING';
    rec.retryCount++;
    return true;
  }

  public resolve(id: string): boolean {
    return this.records.delete(id);
  }

  public purge(): number {
    const count = this.records.size;
    this.records.clear();
    return count;
  }

  public getCount(): number {
    return this.records.size;
  }
}
