import { getBroker } from '@/lib/engine/broker';
import { IngestRequest } from '@/lib/engine/types';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const events: IngestRequest[] = Array.isArray(body) ? body : body.events;

    if (!events || !Array.isArray(events)) {
      return NextResponse.json(
        { error: 'Bad Request: Body must contain an array of events or an "events" property.' },
        { status: 400 }
      );
    }

    const broker = getBroker();
    const result = broker.ingestBatch(events);

    return NextResponse.json({
      success: true,
      processed: result.count,
      failed: result.failed,
      total: events.length,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Internal Server Error', details: error?.message },
      { status: 500 }
    );
  }
}
