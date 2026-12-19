import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendBrandedEmail } from '@/lib/email';
import { redisGet, redisSet } from '@/lib/redis';
import { requireAdmin } from '@/lib/security';

export const dynamic = 'force-dynamic';

const TELEMETRY_KEY = 'kalasetu:telemetry';
const ANALYTICS_KEY = 'kalasetu:buyer_analytics';
const CONFIG_KEY = 'kalasetu:ai_agent_config';
const REPORTS_KEY = 'kalasetu:ai_agent_reports';
const TTL_30_DAYS = 60 * 60 * 24 * 30;

interface AgentConfig {
  autoEmailEnabled: boolean;
  alertEmail: string;
  errorThreshold: number;
  haltThreshold: number;
}

interface AgentReport {
  id: string;
  createdAt: string;
  kind: 'audit' | 'chat';
  prompt?: string;
  status: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  healthScore: number;
  summary: string;
  problems: string[];
  improvements: string[];
  aiSource: 'gemini' | 'diagnostic-engine';
  aiNote?: string;
  emailSent: boolean;
  emailTo?: string;
  emailError?: string;
}

let memConfig: AgentConfig = {
  autoEmailEnabled: true,
  alertEmail: process.env.ADMIN_EMAIL || 'rraghabbarik@gmail.com',
  errorThreshold: 1,
  haltThreshold: 2,
};
let memReports: AgentReport[] = [];

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('placeholder')) return null;
  return createClient(url, key);
}

async function readConfig(): Promise<AgentConfig> {
  try {
    const raw = await redisGet(CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...memConfig, ...parsed };
    }
  } catch {
    // ignore
  }
  return memConfig;
}

async function writeConfig(cfg: AgentConfig) {
  memConfig = cfg;
  await redisSet(CONFIG_KEY, JSON.stringify(cfg), TTL_30_DAYS).catch(() => undefined);
}

async function readReports(): Promise<AgentReport[]> {
  try {
    const raw = await redisGet(REPORTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return memReports;
}

async function pushReport(report: AgentReport) {
  const list = await readReports();
  const next = [report, ...list].slice(0, 30);
  memReports = next;
  await redisSet(REPORTS_KEY, JSON.stringify(next), TTL_30_DAYS).catch(() => undefined);
  return next;
}

async function gatherLiveMetrics() {
  let telemetry: { apis: Record<string, any>; errors: any[] } = { apis: {}, errors: [] };
  try {
    const raw = await redisGet(TELEMETRY_KEY);
    if (raw) telemetry = JSON.parse(raw);
  } catch {
    // ignore
  }

  let dwell: Record<string, any> = {};
  try {
    const raw = await redisGet(ANALYTICS_KEY);
    if (raw) dwell = JSON.parse(raw);
  } catch {
    // ignore
  }

  const apis = Object.values(telemetry.apis || {}).sort((a: any, b: any) => b.count - a.count);
  const totalRequests = apis.reduce((s: number, a: any) => s + Number(a.count || 0), 0);
  const apiErrors = apis.reduce((s: number, a: any) => s + Number(a.errorCount || 0), 0);
  const runtimeErrors = (telemetry.errors || []).filter((e: any) => e.type !== 'halt').length;
  const totalErrors = apiErrors + runtimeErrors;
  const totalHalts = apis.reduce((s: number, a: any) => s + Number(a.haltCount || 0), 0);
  const avgResponseMs =
    totalRequests > 0
      ? Math.round(apis.reduce((s: number, a: any) => s + Number(a.totalMs || 0), 0) / totalRequests)
      : 0;

  const slowestApis = [...apis]
    .map((a: any) => ({
      endpoint: a.endpoint,
      count: a.count,
      avgMs: a.count > 0 ? Math.round(a.totalMs / a.count) : 0,
      maxMs: a.maxMs || 0,
      errorCount: a.errorCount || 0,
      haltCount: a.haltCount || 0,
    }))
    .sort((a, b) => b.maxMs - a.maxMs)
    .slice(0, 6);

  const recentErrors = (telemetry.errors || []).slice(0, 12).map((e: any) => ({
    type: e.type,
    source: e.source,
    status: e.status,
    message: e.message,
    at: e.at,
  }));

  const mostTimeSpent = Object.values(dwell)
    .map((d: any) => ({
      productName: d.productName || 'Product',
      views: d.views || 0,
      totalSeconds: d.totalSeconds || 0,
      avgSeconds: d.views > 0 ? Math.round(d.totalSeconds / d.views) : d.totalSeconds || 0,
    }))
    .sort((a: any, b: any) => b.totalSeconds - a.totalSeconds)
    .slice(0, 5);

  let ordersCount = 0;
  let productsCount = 0;
  let sellersCount = 0;
  const supabase = getSupabase();
  if (supabase) {
    try {
      const [o, p, s] = await Promise.all([
        supabase.from('orders').select('id', { count: 'exact', head: true }),
        supabase.from('products').select('id', { count: 'exact', head: true }),
        supabase.from('sellers').select('id', { count: 'exact', head: true }),
      ]);
      ordersCount = o.count || 0;
      productsCount = p.count || 0;
      sellersCount = s.count || 0;
    } catch {
      // ignore
    }
  }

  return {
    totalRequests,
    totalErrors,
    totalHalts,
    avgResponseMs,
    slowestApis,
    recentErrors,
    mostTimeSpent,
    ordersCount,
    productsCount,
    sellersCount,
    capturedAt: new Date().toISOString(),
  };
}

function buildFallbackAnalysis(
  metrics: Awaited<ReturnType<typeof gatherLiveMetrics>>,
  customPrompt?: string,
): {
  status: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  healthScore: number;
  summary: string;
  problems: string[];
  improvements: string[];
} {
  const penalty = Math.min(60, metrics.totalErrors * 8) + Math.min(25, metrics.totalHalts * 4);
  const healthScore = Math.max(15, 100 - penalty);
  const status: 'HEALTHY' | 'WARNING' | 'CRITICAL' =
    metrics.totalErrors >= 5 || healthScore < 55
      ? 'CRITICAL'
      : metrics.totalErrors > 0 || metrics.totalHalts > 0 || healthScore < 85
        ? 'WARNING'
        : 'HEALTHY';

  const problems: string[] = [];
  if (metrics.totalErrors > 0) {
    problems.push(`Detected ${metrics.totalErrors} API/runtime error event(s) in telemetry.`);
  }
  if (metrics.totalHalts > 0) {
    problems.push(`Detected ${metrics.totalHalts} slow response halt(s) exceeding 1000ms.`);
  }
  for (const err of metrics.recentErrors.slice(0, 3)) {
    problems.push(`[${err.type}] ${err.source}: ${err.message}`);
  }
  if (problems.length === 0) {
    problems.push('No active API errors, slow halts, or component crashes detected right now.');
  }

  const improvements: string[] = [];
  if (metrics.slowestApis[0]?.maxMs > 1000) {
    improvements.push(
      `Cache or optimize ${metrics.slowestApis[0].endpoint} (peak ${metrics.slowestApis[0].maxMs}ms) using Redis TTL caching.`,
    );
  }
  if (metrics.mostTimeSpent.length > 0) {
    improvements.push(
      `Feature "${metrics.mostTimeSpent[0].productName}" prominently on the homepage — buyers spend the most time viewing it (${metrics.mostTimeSpent[0].totalSeconds}s total).`,
    );
  }
  improvements.push(
    'Keep Redis caching enabled for /api/site-settings and /api/cache/products to sustain fast page loads.',
  );
  if (metrics.ordersCount === 0) {
    improvements.push('Run a targeted offer email campaign to convert product browsers into first orders.');
  }

  const summary = customPrompt
    ? `Live diagnostic check for "${customPrompt}": Health score is ${healthScore}/100 (${status}) across ${metrics.totalRequests} tracked API calls with avg latency ${metrics.avgResponseMs}ms, ${metrics.totalErrors} error(s), and ${metrics.totalHalts} slow halt(s).`
    : `KalaSetu site health is ${status} (${healthScore}/100). Tracked ${metrics.totalRequests} API calls (avg ${metrics.avgResponseMs}ms), ${metrics.totalErrors} error(s), and ${metrics.totalHalts} halt(s). Catalog has ${metrics.productsCount} products, ${metrics.sellersCount} sellers, and ${metrics.ordersCount} orders.`;

  return { status, healthScore, summary, problems, improvements };
}

async function callGemini(promptText: string): Promise<{ text: string | null; note?: string }> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return { text: null, note: 'GEMINI_API_KEY is not configured in environment variables.' };
  }

  const models = ['gemini-2.0-flash', 'gemini-1.5-flash'];
  let lastNote = '';

  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 900,
          },
        }),
        signal: AbortSignal.timeout(12000),
      });

      if (res.ok) {
        const data = await res.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text && typeof text === 'string') {
          return { text };
        }
      } else {
        const errBody = await res.text().catch(() => '');
        lastNote = `Gemini API (${model}) returned HTTP ${res.status}: ${errBody.slice(0, 180)}`;
      }
    } catch (err: any) {
      lastNote = `Gemini API (${model}) unreachable: ${err?.message || 'network error'}`;
    }
  }

  return { text: null, note: lastNote || 'Gemini API did not return a response.' };
}

function parseAiJson(raw: string) {
  const cleaned = raw
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req, 'ai-agent');
  if (!auth.ok) return auth.response;

  const [config, metrics, reports] = await Promise.all([
    readConfig(),
    gatherLiveMetrics(),
    readReports(),
  ]);

  return NextResponse.json(
    {
      config: {
        ...config,
        geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      },
      metrics,
      reports,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, 'ai-agent');
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const action = String(body.action || 'analyze');

    if (action === 'save-config') {
      const prev = await readConfig();
      const next: AgentConfig = {
        autoEmailEnabled:
          typeof body.autoEmailEnabled === 'boolean'
            ? body.autoEmailEnabled
            : prev.autoEmailEnabled,
        alertEmail: String(body.alertEmail || prev.alertEmail || '').trim(),
        errorThreshold: Math.max(1, Number(body.errorThreshold || prev.errorThreshold || 1)),
        haltThreshold: Math.max(1, Number(body.haltThreshold || prev.haltThreshold || 2)),
      };
      await writeConfig(next);
      return NextResponse.json({
        ok: true,
        config: {
          ...next,
          geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
        },
      });
    }

    const [config, metrics] = await Promise.all([readConfig(), gatherLiveMetrics()]);
    const customPrompt = action === 'ask' ? String(body.prompt || '').trim() : undefined;

    const systemPrompt =
      action === 'ask'
        ? `You are KalaSetu's autonomous AI Site Health & Performance Agent.
Analyze the live metrics JSON below and answer the admin's question concisely in JSON ONLY (no markdown fences):
{"status":"HEALTHY|WARNING|CRITICAL","healthScore":0-100,"summary":"direct answer to admin","problems":["..."],"improvements":["..."]}
Admin question: "${customPrompt}"
Live metrics: ${JSON.stringify(metrics)}`
        : `You are KalaSetu's autonomous AI Site Health & Performance Agent monitoring an Odisha handloom & handicrafts e-commerce marketplace.
Review the live API telemetry, errors, slow halts (>1000ms), and buyer activity JSON below.
Respond in strict JSON ONLY (no markdown fences):
{"status":"HEALTHY|WARNING|CRITICAL","healthScore":0-100,"summary":"2-sentence executive summary","problems":["specific error or problem 1","..."],"improvements":["concrete improvement 1","..."]}
Live metrics: ${JSON.stringify(metrics)}`;

    const aiRes = await callGemini(systemPrompt);
    const parsed = aiRes.text ? parseAiJson(aiRes.text) : null;
    const fallback = buildFallbackAnalysis(metrics, customPrompt);

    const status: 'HEALTHY' | 'WARNING' | 'CRITICAL' =
      parsed?.status === 'CRITICAL' || parsed?.status === 'WARNING' || parsed?.status === 'HEALTHY'
        ? parsed.status
        : fallback.status;
    const healthScore =
      typeof parsed?.healthScore === 'number'
        ? Math.max(0, Math.min(100, Math.round(parsed.healthScore)))
        : fallback.healthScore;
    const summary =
      typeof parsed?.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : aiRes.text && !parsed
          ? aiRes.text.slice(0, 600)
          : fallback.summary;
    const problems: string[] =
      Array.isArray(parsed?.problems) && parsed.problems.length > 0
        ? parsed.problems.map(String)
        : fallback.problems;
    const improvements: string[] =
      Array.isArray(parsed?.improvements) && parsed.improvements.length > 0
        ? parsed.improvements.map(String)
        : fallback.improvements;

    const targetEmail = String(body.emailTo || config.alertEmail || process.env.ADMIN_EMAIL || '').trim();
    const shouldEmail =
      Boolean(body.sendEmail) ||
      (action === 'analyze' &&
        config.autoEmailEnabled &&
        (status === 'CRITICAL' ||
          metrics.totalErrors >= config.errorThreshold ||
          metrics.totalHalts >= config.haltThreshold));

    let emailSent = false;
    let emailError: string | undefined;

    if (shouldEmail && targetEmail) {
      try {
        const problemsHtml = problems.map((p) => `<li style="margin-bottom:6px;">${p}</li>`).join('');
        const improvementsHtml = improvements
          .map((imp) => `<li style="margin-bottom:6px;">${imp}</li>`)
          .join('');

        await sendBrandedEmail({
          to: targetEmail,
          recipientName: 'KalaSetu Admin',
          subject: `[KalaSetu AI Agent] ${status} · Health ${healthScore}/100 (${metrics.totalErrors} errors, ${metrics.totalHalts} halts)`,
          heading: `AI Health Report: ${status} (${healthScore}/100)`,
          bodyHtml: `
            <p>${summary}</p>
            <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:13px;">
              <tr>
                <td style="padding:8px;border:1px solid #E7DCCB;"><strong>API Requests:</strong> ${metrics.totalRequests}</td>
                <td style="padding:8px;border:1px solid #E7DCCB;"><strong>Avg Latency:</strong> ${metrics.avgResponseMs}ms</td>
              </tr>
              <tr>
                <td style="padding:8px;border:1px solid #E7DCCB;"><strong>Errors:</strong> ${metrics.totalErrors}</td>
                <td style="padding:8px;border:1px solid #E7DCCB;"><strong>Slow Halts:</strong> ${metrics.totalHalts}</td>
              </tr>
            </table>
            <h3 style="color:#9C3D24;font-size:14px;margin:14px 0 6px;">Detected Problems &amp; Errors</h3>
            <ul style="padding-left:18px;margin:0 0 12px;">${problemsHtml}</ul>
            <h3 style="color:#166534;font-size:14px;margin:14px 0 6px;">Recommended Improvements</h3>
            <ul style="padding-left:18px;margin:0;">${improvementsHtml}</ul>
          `,
          bodyText: `${summary}\n\nProblems:\n- ${problems.join('\n- ')}\n\nImprovements:\n- ${improvements.join('\n- ')}`,
          ctaText: 'Open Admin AI Agent',
          ctaHref: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3200'}/admin`,
        });
        emailSent = true;
      } catch (err: any) {
        emailError = err?.message || 'Failed to send email alert.';
      }
    }

    const report: AgentReport = {
      id: `ai-${Date.now()}`,
      createdAt: new Date().toISOString(),
      kind: action === 'ask' ? 'chat' : 'audit',
      ...(customPrompt ? { prompt: customPrompt } : {}),
      status,
      healthScore,
      summary,
      problems,
      improvements,
      aiSource: aiRes.text ? 'gemini' : 'diagnostic-engine',
      ...(aiRes.note ? { aiNote: aiRes.note } : {}),
      emailSent,
      ...(emailSent ? { emailTo: targetEmail } : {}),
      ...(emailError ? { emailError } : {}),
    };

    const reports = await pushReport(report);
    return NextResponse.json({
      ok: true,
      report,
      reports,
      metrics,
      emailSent,
      emailError,
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'AI Agent request failed.' },
      { status: 500 },
    );
  }
}
