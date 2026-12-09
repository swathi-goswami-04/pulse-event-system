import { getBroker } from '@/lib/engine/broker';
import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  const broker = getBroker();
  const dlqRecords = broker.getDlq().getAll();
  return NextResponse.json({ records: dlqRecords, total: dlqRecords.length });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, recordId, modifiedPayload } = body;
    const broker = getBroker();

    if (action === 'redrive' && recordId) {
      const success = broker.redriveDlq(recordId, modifiedPayload);
      return NextResponse.json({
        success,
        message: success ? 'Event successfully redriven into live pipeline.' : 'Failed to redrive event.',
      });
    }

    if (action === 'purge') {
      const count = broker.getDlq().purge();
      return NextResponse.json({ success: true, purgedCount: count });
    }

    return NextResponse.json({ error: 'Invalid action or missing recordId' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
