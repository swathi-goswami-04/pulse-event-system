import { getBroker } from '@/lib/engine/broker';
import { IngestRequest } from '@/lib/engine/types';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body: IngestRequest = await req.json();

    if (!body.topic || !body.payload) {
      return NextResponse.json(
        { error: 'Bad Request: "topic" and "payload" are required fields.' },
        { status: 400 }
      );
    }

    const broker = getBroker();
    const result = broker.ingest(body);

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error,
          event: result.event,
        },
        { status: 422 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        event: result.event,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: 'Internal Server Error', details: error?.message },
      { status: 500 }
    );
  }
}
