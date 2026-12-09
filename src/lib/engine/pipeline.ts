import { PulseEvent, StreamRule } from './types';

export class PipelineProcessor {
  private rules: Map<string, StreamRule> = new Map();

  constructor() {
    this.seedDefaultRules();
  }

  private seedDefaultRules() {
    const defaultRules: StreamRule[] = [
      {
        id: 'rule_fraud_detection',
        name: 'High-Value Transaction Flagging',
        sourceTopic: 'payments.crypto',
        targetTopic: 'fraud.alerts',
        action: 'ALERT',
        condition: 'payload.amount && Number(payload.amount) > 10000',
        alertSeverity: 'CRITICAL',
        enabled: true,
        invocations: 0,
        matches: 0,
      },
      {
        id: 'rule_pii_masking',
        name: 'Sanitize Customer PII & Emails',
        sourceTopic: 'orders.checkout',
        action: 'TRANSFORM',
        condition: 'payload.customerEmail || payload.creditCard',
        transformScript: `
          if (payload.customerEmail) {
            const parts = payload.customerEmail.split('@');
            payload.customerEmail = parts[0].slice(0, 2) + '***@' + (parts[1] || 'domain.com');
          }
          if (payload.creditCard) {
            payload.creditCard = '****-****-****-' + String(payload.creditCard).slice(-4);
          }
        `,
        enabled: true,
        invocations: 0,
        matches: 0,
      },
      {
        id: 'rule_iot_threshold',
        name: 'IoT Sensor Temperature Spike',
        sourceTopic: 'iot.sensors',
        targetTopic: 'alerts.equipment',
        action: 'ALERT',
        condition: 'payload.temperature && Number(payload.temperature) > 85',
        alertSeverity: 'WARNING',
        enabled: true,
        invocations: 0,
        matches: 0,
      },
    ];

    for (const rule of defaultRules) {
      this.rules.set(rule.id, rule);
    }
  }

  public getRules(): StreamRule[] {
    return Array.from(this.rules.values());
  }

  public addRule(rule: StreamRule): void {
    this.rules.set(rule.id, rule);
  }

  public toggleRule(id: string, enabled?: boolean): boolean {
    const rule = this.rules.get(id);
    if (!rule) return false;
    rule.enabled = enabled !== undefined ? enabled : !rule.enabled;
    return true;
  }

  public deleteRule(id: string): boolean {
    return this.rules.delete(id);
  }

  /**
   * Process an event through all matching rules.
   * Returns: { modifiedEvent, shouldDrop, spawnedEvents }
   */
  public process(event: PulseEvent): {
    event: PulseEvent;
    shouldDrop: boolean;
    spawnedEvents: Omit<PulseEvent, 'id' | 'offset' | 'partition' | 'timestamp' | 'status'>[];
  } {
    let currentEvent = { ...event };
    let shouldDrop = false;
    const spawnedEvents: Omit<PulseEvent, 'id' | 'offset' | 'partition' | 'timestamp' | 'status'>[] = [];

    for (const rule of this.rules.values()) {
      if (!rule.enabled || rule.sourceTopic !== currentEvent.topic) {
        continue;
      }

      rule.invocations++;

      let matchesCondition = false;
      try {
        // Safe evaluation context with payload and headers
        const evalFn = new Function('payload', 'headers', `
          try {
            return Boolean(${rule.condition});
          } catch(e) {
            return false;
          }
        `);
        matchesCondition = evalFn(currentEvent.payload, currentEvent.headers || {});
      } catch (err) {
        matchesCondition = false;
      }

      if (matchesCondition) {
        rule.matches++;
        rule.lastMatchedAt = Date.now();

        switch (rule.action) {
          case 'FILTER':
            shouldDrop = true;
            currentEvent.status = 'FILTERED';
            return { event: currentEvent, shouldDrop: true, spawnedEvents };

          case 'TRANSFORM':
            if (rule.transformScript) {
              try {
                const transformFn = new Function('payload', 'headers', `
                  ${rule.transformScript}
                  return payload;
                `);
                currentEvent.payload = transformFn({ ...currentEvent.payload }, currentEvent.headers || {}) || currentEvent.payload;
              } catch (e) {
                // Ignore transformation error or keep original
              }
            }
            break;

          case 'ALERT':
            if (rule.targetTopic) {
              spawnedEvents.push({
                topic: rule.targetTopic,
                key: currentEvent.key || 'alert',
                payload: {
                  alertRule: rule.name,
                  severity: rule.alertSeverity || 'WARNING',
                  triggerEventId: currentEvent.id,
                  originalPayload: currentEvent.payload,
                  timestamp: Date.now(),
                },
                headers: { 'x-pulse-synthetic': 'true', 'x-alert-severity': rule.alertSeverity || 'WARNING' },
              });
            }
            break;

          case 'ENRICH':
            currentEvent.payload._enriched = {
              timestamp: Date.now(),
              rule: rule.name,
              processedBy: 'pulse-pipeline-v1',
            };
            break;
        }
      }
    }

    return { event: currentEvent, shouldDrop, spawnedEvents };
  }
}
