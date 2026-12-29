import { NextRequest, NextResponse } from 'next/server';
import { sendBrandedEmail } from '@/lib/email';
import { redisDel, redisGet, redisSet } from '@/lib/redis';
import { notifyAdminsWhatsApp, readWhatsAppConfig } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

const KEY = 'kalasetu:telemetry';
const AI_CONFIG_KEY = 'kalasetu:ai_agent_config';
const TTL_7_DAYS = 60 * 60 * 24 * 7;

function getSectionLabel(source: string): string {
  const s = String(source || '').toLowerCase();
  if (
    s.startsWith('/api/admin') ||
    s.startsWith('/api/site-settings') ||
    s.startsWith('/api/employees') ||
    s.startsWith('/api/ai-agent') ||
    s.startsWith('/api/telemetry') ||
    s.startsWith('/api/health') ||
    s.startsWith('/api/payment-settings') ||
    s.startsWith('/api/analytics') ||
    s.includes('/ks-ctrl-') ||
    s.includes('/ks-desk-') ||
    s.includes('/admin')
  ) {
    return 'Admin & Sub-Admin Console';
  }
  return 'User & Seller Storefront';
}

async function maybeSendAutoAlert(params: {
  source: string;
  kind: 'api_error' | 'halt' | 'component_error' | 'runtime_error';
  message: string;
  status?: number;
}) {
  try {
    const rawCfg = await redisGet(AI_CONFIG_KEY);
    if (!rawCfg) return;
    const cfg = JSON.parse(rawCfg);
    if (!cfg?.autoEmailEnabled) return;

    const list: string[] = Array.isArray(cfg.alertEmails)
      ? cfg.alertEmails
      : cfg.alertEmail
        ? [String(cfg.alertEmail)]
        : [];
    const recipients = Array.from(
      new Set(list.map((e) => String(e || '').trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))),
    );
    if (recipients.length === 0) return;

    // 5-minute cooldown per source+kind so live spikes alert immediately without inbox flooding
    const cdKey = `kalasetu:ai_auto_cd:${params.kind}:${params.source.replace(/[^a-z0-9_-]/gi, '_')}`;
    const cooled = await redisGet(cdKey);
    if (cooled) return;
    await redisSet(cdKey, '1', 300).catch(() => undefined);

    const sectionLabel = getSectionLabel(params.source);
    const severity =
      params.kind === 'component_error' || params.kind === 'runtime_error' || (params.status && params.status >= 500)
        ? 'CRITICAL'
        : params.kind === 'api_error'
          ? 'HIGH'
          : 'MEDIUM';

    for (const to of recipients) {
      await sendBrandedEmail({
        to,
        recipientName: 'TruKala Admin',
        subject: `[Auto Alert · ${severity}] ${sectionLabel}: ${params.source}`,
        heading: `${severity} Alert — ${sectionLabel}`,
        bodyHtml: `
          <p>TruKala AI Health Monitor automatically detected a problem:</p>
          <div style="background:#FBF4E4;border:1px solid #6E111B;border-radius:10px;padding:14px 16px;margin:12px 0;">
            <div><strong>Section:</strong> ${sectionLabel}</div>
            <div><strong>Type:</strong> ${params.kind}</div>
            <div><strong>Source:</strong> ${params.source}</div>
            ${params.status ? `<div><strong>HTTP Status:</strong> ${params.status}</div>` : ''}
            <div><strong>Details:</strong> ${params.message}</div>
          </div>
          <p style="font-size:12px;color:#6F5E53;">Further alerts for this endpoint are paused for 5 minutes to avoid duplicates.</p>
        `,
        bodyText: `[${severity}] ${sectionLabel} · ${params.source}: ${params.message}`,
        isTransactional: true,
      }).catch(() => undefined);
    }

    // Also notify Admins via WhatsApp if enabled
    const waCfg = await readWhatsAppConfig().catch(() => null);
    if (waCfg?.enabled && waCfg.autoAiAlerts) {
      await notifyAdminsWhatsApp(
        `⚠️ *[${severity} Alert] ${sectionLabel}*\nSource: ${params.source}\n${params.message}`,
      ).catch(() => undefined);
    }
  } catch {
    // non-fatal
  }
}

interface ApiMetric {
  endpoint: string;
  count: number;
  errorCount: number;
  haltCount: number; // > 5000ms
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
  const totalErrors =
    apis.reduce((s, a) => s + a.errorCount, 0) +
    store.errors.filter((e) => e.type === 'component_error' || e.type === 'runtime_error').length;
  const totalHalts = apis.reduce((s, a) => s + a.haltCount, 0);
  const errorRate = totalRequests > 0 ? totalErrors / totalRequests : 0;
  const haltRate = totalRequests > 0 ? totalHalts / totalRequests : 0;

  return NextResponse.json({
    summary: {
      totalRequests,
      totalErrors,
      totalHalts,
      p95Ms: globalP95Ms,
      health: errorRate >= 0.05 || haltRate >= 0.1 ? 'DEGRADED' : 'HEALTHY',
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
      const durationMs = Math.max(0, Math.round(Number(body.durationMs || 0)));
      const status = Number(body.status || 200);
      // Treat 401/403 as expected auth rejections rather than server crashes
      const isErr = status >= 400 && status !== 401 && status !== 403;
      // Ignore extreme background-tab/sleep outliers (>30s on successful responses) so avg latency stays accurate
      if (!isErr && durationMs > 30000) {
        return NextResponse.json({ ok: true, ignoredOutlier: true });
      }
      // External SMTP / LLM / upload endpoints naturally take longer than normal APIs
      const isSlowExternal =
        endpoint.startsWith('/api/admin-otp') ||
        endpoint.startsWith('/api/seller-otp') ||
        endpoint.startsWith('/api/admin-email') ||
        endpoint.startsWith('/api/ai-agent') ||
        endpoint.startsWith('/api/upload');
      const haltThresholdMs = isSlowExternal ? 10000 : 5000;
      const isHalt = durationMs > haltThresholdMs;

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
        const msgText = isErr
          ? `HTTP ${status}: ${body.message || 'API request failed'}`
          : `Slow response / halt (${durationMs}ms)`;
        store.errors.unshift({
          id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: isErr ? 'api_error' : 'halt',
          source: endpoint,
          status,
          message: msgText,
          at: new Date().toISOString(),
        });
        store.errors = store.errors.slice(0, 100);
        void maybeSendAutoAlert({
          source: endpoint,
          kind: isErr ? 'api_error' : 'halt',
          status,
          message: msgText,
        });
      }
    } else {
      const errType = body.type === 'component_error' ? 'component_error' : 'runtime_error';
      const errSource = String(body.source || 'Client UI');
      const errMsg = String(body.message || 'Unknown error');
      store.errors.unshift({
        id: `err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: errType,
        source: errSource,
        message: errMsg,
        at: new Date().toISOString(),
      });
      store.errors = store.errors.slice(0, 100);
      void maybeSendAutoAlert({
        source: errSource,
        kind: errType,
        message: errMsg,
      });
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
