import { getBroker } from '@/lib/engine/broker';
import { PulseEvent } from '@/lib/engine/types';

export const dynamic = 'force-dynamic';

export async function GET() {
  const broker = getBroker();
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    start(controller) {
      // 1. Send initial cluster state snapshot & recent events
      const state = broker.getFullState();
      const recentEvents = broker.getRecentEvents(40);

      const snapshotPayload = JSON.stringify({
        type: 'SNAPSHOT',
        state,
        recentEvents,
        timestamp: Date.now(),
      });
      controller.enqueue(encoder.encode(`data: ${snapshotPayload}\n\n`));

      // 2. Subscribe to live broker events
      const unsubscribe = broker.subscribe((event: PulseEvent) => {
        try {
          const eventPayload = JSON.stringify({
            type: 'EVENT',
            event,
          });
          controller.enqueue(encoder.encode(`data: ${eventPayload}\n\n`));
        } catch (e) {
          // Stream might be closed
        }
      });

      // 3. Periodic telemetry heartbeat (every 1.5s)
      const interval = setInterval(() => {
        try {
          const liveState = broker.getFullState();
          const metricsPayload = JSON.stringify({
            type: 'METRICS_PULSE',
            metrics: liveState.metrics,
            nodes: liveState.nodes,
            isSimulatorActive: liveState.isSimulatorActive,
            simulatorScenario: liveState.simulatorScenario,
            simulatorRate: liveState.simulatorRate,
            dlqCount: liveState.dlq.length,
          });
          controller.enqueue(encoder.encode(`data: ${metricsPayload}\n\n`));
        } catch (e) {
          clearInterval(interval);
        }
      }, 1500);

      // Clean up on disconnect
      return () => {
        unsubscribe();
        clearInterval(interval);
      };
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
