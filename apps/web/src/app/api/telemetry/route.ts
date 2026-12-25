import { NextRequest, NextResponse } from 'next/server';
import { redisDel, redisGet, redisSet } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const KEY = 'kalasetu:telemetry';
const TTL_7_DAYS = 60 * 60 * 24 * 7;

interface ApiMetric {
  endpoint: string;
  count: number;
  errorCount: number;
  haltCount: number; // > 1000ms
  totalMs: number;
  maxMs: number;
  samplesMs?: number[];
  p50Ms?: number;
  p95Ms?: number;
  lastStatus: number;
  lastSeen: string;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

interface LiveErrorItem {
  id: string;
  type: 'api_error' | 'component_error' | 'runtime_error' | 'halt';
  source: string;
  status?: number;
  message: string;
  at: string;
}

interface TelemetryStore {
  apis: Record<string, ApiMetric>;
  errors: LiveErrorItem[];
}

let memoryStore: TelemetryStore = { apis: {}, errors: [] };

async function readTelemetry(): Promise<TelemetryStore> {
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.apis && parsed?.errors) return parsed;
    }
  } catch {
    // ignore
  }
  return memoryStore;
}

async function writeTelemetry(next: TelemetryStore) {
  memoryStore = next;
  await redisSet(KEY, JSON.stringify(next), TTL_7_DAYS).catch(() => undefined);
}

export async function GET() {
  const store = await readTelemetry();
  const apis = Object.values(store.apis)
    .map((a) => {
      const sorted = [...(a.samplesMs || [])].sort((x, y) => x - y);
      return {
        ...a,
        p50Ms: a.p50Ms ?? percentile(sorted, 50),
        p95Ms: a.p95Ms ?? percentile(sorted, 95),
      };
    })
    .sort((a, b) => b.count - a.count);
  const allSamples = apis.flatMap((a) => a.samplesMs || []).sort((x, y) => x - y);
  const globalP95Ms = percentile(allSamples, 95);
  const totalRequests = apis.reduce((s, a) => s + a.count, 0);
  const totalErrors = apis.reduce((s, a) => s + a.errorCount, 0) + store.errors.filter((e) => e.type !== 'halt').length;
  const totalHalts = apis.reduce((s, a) => s + a.haltCount, 0);

  return NextResponse.json({
    summary: {
      totalRequests,
      totalErrors,
      totalHalts,
      p95Ms: globalP95Ms,
      health: totalErrors > 10 || totalHalts > 5 ? 'DEGRADED' : 'HEALTHY',
    },
    apis,
    errors: store.errors.slice(0, 60),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const store = await readTelemetry();

    if (body.type === 'api_call') {
      const endpoint = String(body.endpoint || '/api/unknown').split('?')[0];
      if (endpoint === '/api/telemetry') {
        return NextResponse.json({ ok: true });
      }
      const durationMs = Math.max(0, Number(body.durationMs || 0));
      const status = Number(body.status || 200);
      // Treat 401/403 as expected auth rejections rather than server crashes
      const isErr = status >= 400 && status !== 401 && status !== 403;
      // External SMTP / LLM / upload endpoints naturally take >1s
      const isSlowExternal =
        endpoint.startsWith('/api/admin-otp') ||
        endpoint.startsWith('/api/seller-otp') ||
        endpoint.startsWith('/api/admin-email') ||
        endpoint.startsWith('/api/ai-agent') ||
        endpoint.startsWith('/api/upload');
      const isHalt = durationMs > (isSlowExternal ? 6000 : 1000);

      const prev = store.apis[endpoint] || {
        endpoint,
        count: 0,
        errorCount: 0,
        haltCount: 0,
        totalMs: 0,
        maxMs: 0,
        samplesMs: [],
        lastStatus: status,
        lastSeen: new Date().toISOString(),
      };
      const nextSamples = [...(prev.samplesMs || []), durationMs].slice(-100);
      const sortedSamples = [...nextSamples].sort((x, y) => x - y);
      store.apis[endpoint] = {
        endpoint,
        count: prev.count + 1,
        errorCount: prev.errorCount + (isErr ? 1 : 0),
        haltCount: prev.haltCount + (isHalt ? 1 : 0),
        totalMs: prev.totalMs + durationMs,
        maxMs: Math.max(prev.maxMs, durationMs),
        samplesMs: nextSamples,
        p50Ms: percentile(sortedSamples, 50),
        p95Ms: percentile(sortedSamples, 95),
        lastStatus: status,
        lastSeen: new Date().toISOString(),
      };

      if (isErr || isHalt) {
        store.errors.unshift({
          id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: isErr ? 'api_error' : 'halt',
          source: endpoint,
          status,
          message: isErr
            ? `HTTP ${status}: ${body.message || 'API request failed'}`
            : `Slow response / halt (${durationMs}ms)`,
          at: new Date().toISOString(),
        });
        store.errors = store.errors.slice(0, 100);
      }
    } else {
      store.errors.unshift({
        id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: body.type === 'component_error' ? 'component_error' : 'runtime_error',
        source: String(body.source || 'Client UI'),
        message: String(body.message || 'Unknown error'),
        at: new Date().toISOString(),
      });
      store.errors = store.errors.slice(0, 100);
    }

    await writeTelemetry(store);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}

export async function DELETE() {
  memoryStore = { apis: {}, errors: [] };
  await redisDel(KEY).catch(() => undefined);
  return NextResponse.json({ ok: true });
}
