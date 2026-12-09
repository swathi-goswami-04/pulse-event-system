import { getBroker } from '@/lib/engine/broker';
import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  const broker = getBroker();
  const cluster = broker.getClusterManager();
  return NextResponse.json({
    nodes: cluster.getNodes(),
    topics: cluster.getTopics(),
    totalPartitions: cluster.getTotalPartitions(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, nodeId } = body;
    const cluster = getBroker().getClusterManager();

    if (action === 'killNode') {
      if (!nodeId) return NextResponse.json({ error: 'nodeId required' }, { status: 400 });
      const res = cluster.killNode(nodeId);
      return NextResponse.json(res);
    }

    if (action === 'reviveNode') {
      if (!nodeId) return NextResponse.json({ error: 'nodeId required' }, { status: 400 });
      const res = cluster.reviveNode(nodeId);
      return NextResponse.json(res);
    }

    if (action === 'rebalance') {
      cluster.rebalancePartitions();
      return NextResponse.json({ success: true, message: 'Partition rebalance complete.' });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
