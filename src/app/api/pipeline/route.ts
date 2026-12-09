import { getBroker } from '@/lib/engine/broker';
import { StreamRule } from '@/lib/engine/types';
import { NextRequest, NextResponse } from 'next/server';

export async function GET() {
  const broker = getBroker();
  const rules = broker.getPipeline().getRules();
  return NextResponse.json({ rules });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, rule, ruleId, enabled } = body;
    const pipeline = getBroker().getPipeline();

    if (action === 'add' && rule) {
      const newRule: StreamRule = {
        ...rule,
        id: rule.id || `rule_${Date.now()}`,
        invocations: 0,
        matches: 0,
      };
      pipeline.addRule(newRule);
      return NextResponse.json({ success: true, rule: newRule });
    }

    if (action === 'toggle' && ruleId) {
      const success = pipeline.toggleRule(ruleId, enabled);
      return NextResponse.json({ success });
    }

    if (action === 'delete' && ruleId) {
      const success = pipeline.deleteRule(ruleId);
      return NextResponse.json({ success });
    }

    return NextResponse.json({ error: 'Invalid action or missing parameters' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
