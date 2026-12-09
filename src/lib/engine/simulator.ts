import { IngestRequest } from './types';

export type SimulationScenario = 'ecommerce_peak' | 'iot_fleet' | 'cyber_threat' | 'steady_stream';

export class TrafficSimulator {
  private active: boolean = false;
  private scenario: SimulationScenario = 'steady_stream';
  private rate: number = 10; // Events per second
  private intervalTimer: NodeJS.Timeout | null = null;
  private onEventGenerated: ((event: IngestRequest) => void) | null = null;

  public setEventHandler(handler: (event: IngestRequest) => void) {
    this.onEventGenerated = handler;
  }

  public start(scenario: SimulationScenario = 'steady_stream', rate: number = 12) {
    this.scenario = scenario;
    this.rate = Math.max(1, Math.min(100, rate));
    this.active = true;

    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
    }

    const intervalMs = Math.max(15, Math.floor(1000 / this.rate));
    this.intervalTimer = setInterval(() => {
      if (!this.active || !this.onEventGenerated) return;
      const sample = this.generateSampleEvent(this.scenario);
      this.onEventGenerated(sample);
    }, intervalMs);
  }

  public stop() {
    this.active = false;
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = null;
    }
  }

  public isActive(): boolean {
    return this.active;
  }

  public getScenario(): SimulationScenario {
    return this.scenario;
  }

  public getRate(): number {
    return this.rate;
  }

  private generateSampleEvent(scenario: SimulationScenario): IngestRequest {
    const randomId = Math.floor(Math.random() * 90000) + 10000;

    switch (scenario) {
      case 'ecommerce_peak': {
        const isPoison = Math.random() < 0.05; // 5% malformed for DLQ demonstration
        const amount = Math.floor(Math.random() * 500) + 15;
        const isHighValue = Math.random() < 0.15;

        if (isPoison) {
          return {
            topic: 'orders.checkout',
            key: `order-${randomId}`,
            payload: {
              orderId: `ORD-${randomId}`,
              // Intentionally corrupted or missing required customer
              corruptedData: 'POISON_PILL_NULL_POINTER_EXCEPTION',
              forceFailure: true,
            },
            headers: { 'x-client-version': 'v1.0.0-legacy' },
            producerId: 'checkout-frontend-service',
          };
        }

        return {
          topic: Math.random() > 0.4 ? 'orders.checkout' : 'payments.crypto',
          key: `usr_${Math.floor(Math.random() * 500)}`,
          payload: {
            orderId: `ORD-${randomId}`,
            userId: `usr_${Math.floor(Math.random() * 500)}`,
            customerEmail: `shopper_${randomId}@example.com`,
            creditCard: `411122223333${Math.floor(Math.random() * 9000) + 1000}`,
            amount: isHighValue ? Math.floor(Math.random() * 20000) + 10500 : amount,
            currency: 'USD',
            status: 'completed',
            itemCount: Math.floor(Math.random() * 5) + 1,
          },
          headers: { 'x-region': 'us-east-1', 'x-trace-id': `trace-${randomId}` },
          producerId: 'checkout-service',
        };
      }

      case 'iot_fleet': {
        const temp = Math.floor(Math.random() * 50) + 40 + (Math.random() > 0.85 ? 40 : 0);
        const sensorId = `sensor-${Math.floor(Math.random() * 30) + 1}`;
        return {
          topic: 'iot.sensors',
          key: sensorId,
          payload: {
            sensorId,
            temperature: temp,
            humidity: Math.floor(Math.random() * 40) + 30,
            vibrationIndex: Math.round(Math.random() * 100) / 10,
            batteryPct: Math.floor(Math.random() * 90) + 10,
            firmware: 'v2.4.1',
          },
          headers: { 'x-facility': 'factory-berlin-04' },
          producerId: 'iot-gateway-daemon',
        };
      }

      case 'cyber_threat': {
        const ips = ['192.168.1.1', '10.0.0.45', '185.220.101.5', '45.154.255.89'];
        const isAnomaly = Math.random() < 0.3;
        return {
          topic: 'security.audit',
          key: `auth-${randomId}`,
          payload: {
            eventType: isAnomaly ? 'FAILED_LOGIN_ANOMALY' : 'TOKEN_ISSUED',
            sourceIp: ips[Math.floor(Math.random() * ips.length)],
            userAgent: isAnomaly ? 'curl/7.68.0-exploit-bot' : 'Mozilla/5.0 Chrome/128.0',
            attempts: isAnomaly ? Math.floor(Math.random() * 20) + 5 : 1,
            targetAccount: `admin@pulse.internal`,
            riskScore: isAnomaly ? 95 : 12,
          },
          headers: { 'x-sec-zone': 'dmz-gateway' },
          producerId: 'edge-waf-sentinel',
        };
      }

      case 'steady_stream':
      default: {
        const topics = ['orders.checkout', 'payments.crypto', 'iot.sensors', 'security.audit'];
        const chosenTopic = topics[Math.floor(Math.random() * topics.length)];

        if (chosenTopic === 'orders.checkout') {
          return {
            topic: chosenTopic,
            key: `user-${randomId}`,
            payload: {
              orderId: `ORD-${randomId}`,
              amount: Math.floor(Math.random() * 250) + 10,
              customerEmail: `user_${randomId}@company.io`,
              creditCard: `424242424242${Math.floor(Math.random() * 9000) + 1000}`,
              items: ['Widget-Pro', 'Pulse-Cable'],
            },
            producerId: 'web-storefront',
          };
        } else if (chosenTopic === 'payments.crypto') {
          return {
            topic: chosenTopic,
            key: `wallet-${randomId}`,
            payload: {
              txHash: `0x${Math.random().toString(16).substring(2, 18)}`,
              amount: Math.random() > 0.8 ? 15000 : 450,
              asset: 'ETH',
              confirmationBlocks: 12,
            },
            producerId: 'crypto-bridge',
          };
        } else if (chosenTopic === 'iot.sensors') {
          return {
            topic: chosenTopic,
            key: `device-${Math.floor(Math.random() * 10)}`,
            payload: {
              temperature: Math.floor(Math.random() * 40) + 50,
              humidity: 55,
              pressureHpa: 1013,
            },
            producerId: 'telemetry-daemon',
          };
        } else {
          return {
            topic: chosenTopic,
            key: `audit-${randomId}`,
            payload: {
              action: 'USER_LOGIN',
              ip: '10.200.4.12',
              latency: Math.floor(Math.random() * 40) + 5,
            },
            producerId: 'auth-service',
          };
        }
      }
    }
  }
}
