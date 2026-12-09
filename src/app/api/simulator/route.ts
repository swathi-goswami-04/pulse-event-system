import { getBroker } from '@/lib/engine/broker';
import { SimulationScenario } from '@/lib/engine/simulator';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, scenario, rate } = body;
    const simulator = getBroker().getSimulator();

    if (action === 'start') {
      const selectedScenario: SimulationScenario = scenario || 'steady_stream';
      const selectedRate = rate ? Number(rate) : 10;
      simulator.start(selectedScenario, selectedRate);
      return NextResponse.json({
        success: true,
        active: true,
        scenario: selectedScenario,
        rate: selectedRate,
      });
    }

    if (action === 'stop') {
      simulator.stop();
      return NextResponse.json({
        success: true,
        active: false,
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
