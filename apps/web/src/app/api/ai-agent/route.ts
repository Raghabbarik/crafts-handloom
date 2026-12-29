import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendBrandedEmail } from '@/lib/email';
import { readAiAgentMemory, recordAiCheckAndDecision } from '@/lib/ai-agent-memory';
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
  alertEmails: string[];
  errorThreshold: number;
  haltThreshold: number;
}

type IssueSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';

interface PrioritizedIssue {
  id: string;
  severity: IssueSeverity;
  priorityRank: number; // 1 = highest
  type: string;
  source: string;
  status?: number;
  message: string;
  impact: string;
  at: string;
}

interface SectionHealthMetrics {
  key: 'user_seller' | 'admin_subadmin';
  label: string;
  healthScore: number;
  status: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  totalRequests: number;
  totalErrors: number;
  totalHalts: number;
  avgResponseMs: number;
  p95Ms: number;
  slowestApis: Array<{
    endpoint: string;
    count: number;
    avgMs: number;
    maxMs: number;
    p95Ms: number;
    errorCount: number;
    haltCount: number;
  }>;
  prioritizedIssues: PrioritizedIssue[];
}

interface AgentReport {
  id: string;
  createdAt: string;
  kind: 'audit' | 'chat';
  scope?: 'all' | 'user_seller' | 'admin_subadmin';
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
  emailRecipients?: string[];
  emailError?: string;
}

const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'rraghabbarik@gmail.com';
let memConfig: AgentConfig = {
  autoEmailEnabled: true,
  alertEmail: DEFAULT_ADMIN_EMAIL,
  alertEmails: DEFAULT_ADMIN_EMAIL ? [DEFAULT_ADMIN_EMAIL] : [],
  errorThreshold: 1,
  haltThreshold: 2,
};
let memReports: AgentReport[] = [];

function normalizeEmailList(input: unknown, fallbackEmail = ''): string[] {
  const raw: string[] = [];
  if (Array.isArray(input)) {
    for (const item of input) {
      if (typeof item === 'string') raw.push(item);
    }
  } else if (typeof input === 'string') {
    raw.push(...input.split(/[,;\n]+/));
  }
  if (fallbackEmail) raw.push(fallbackEmail);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of raw) {
    const clean = e.trim().toLowerCase();
    if (clean && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) && !seen.has(clean)) {
      seen.add(clean);
      out.push(clean);
    }
  }
  return out;
}

function classifySource(source: string): 'admin_subadmin' | 'user_seller' {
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
    s.includes('/admin') ||
    s.includes('sub-admin') ||
    s.includes('subadmin')
  ) {
    return 'admin_subadmin';
  }
  return 'user_seller';
}

function scoreSeverity(err: any): { severity: IssueSeverity; rank: number; impact: string } {
  const status = Number(err.status || 0);
  const type = String(err.type || '');
  const msg = String(err.message || '').toLowerCase();
  const msMatch = msg.match(/\((\d+)ms\)/);
  const ms = msMatch ? Number(msMatch[1]) : 0;

  if (status >= 500 || type === 'component_error' || type === 'runtime_error') {
    return {
      severity: 'CRITICAL',
      rank: 1,
      impact: status >= 500 ? 'Server crash / failed request blocking workflow' : 'UI crash interrupting active session',
    };
  }
  if (type === 'api_error' || status >= 400) {
    return {
      severity: 'HIGH',
      rank: 2,
      impact: 'API error affecting user, seller, or admin operation',
    };
  }
  if (ms >= 8000) {
    return {
      severity: 'HIGH',
      rank: 2,
      impact: `Severe slowdown (${ms}ms) risking timeout`,
    };
  }
  if (type === 'halt' || ms >= 5000) {
    return {
      severity: 'MEDIUM',
      rank: 3,
      impact: 'Slow response exceeding 5s SLA',
    };
  }
  return {
    severity: 'LOW',
    rank: 4,
    impact: 'Minor warning to monitor',
  };
}

function computeRateHealth(params: {
  totalRequests: number;
  totalErrors: number;
  totalHalts: number;
  avgResponseMs: number;
}): { healthScore: number; status: 'HEALTHY' | 'WARNING' | 'CRITICAL' } {
  const { totalRequests, totalErrors, totalHalts, avgResponseMs } = params;
  if (totalRequests === 0) {
    const score = Math.max(20, 100 - Math.min(60, totalErrors * 10));
    return {
      healthScore: score,
      status: totalErrors >= 3 ? 'CRITICAL' : totalErrors > 0 ? 'WARNING' : 'HEALTHY',
    };
  }
  const errorRate = totalErrors / totalRequests; // e.g. 0.005 = 0.5%
  const haltRate = totalHalts / totalRequests; // >5s rate
  // Fair rate-based penalties so large traffic volumes don't stay stuck at 15/100 forever
  const errorPenalty = Math.min(55, Math.round(errorRate * 600)); // 1% errors = -6, 5% = -30, 9%+ = -55
  const haltPenalty = Math.min(25, Math.round(haltRate * 150)); // 1% >5s = -2, 10% = -15
  const latencyPenalty =
    avgResponseMs > 5000
      ? 20
      : avgResponseMs > 3000
        ? 12
        : avgResponseMs > 1500
          ? 6
          : avgResponseMs > 800
            ? 2
            : 0;
  const healthScore = Math.max(10, Math.min(100, 100 - errorPenalty - haltPenalty - latencyPenalty));
  const status: 'HEALTHY' | 'WARNING' | 'CRITICAL' =
    healthScore < 55 || errorRate >= 0.05
      ? 'CRITICAL'
      : healthScore < 85 || errorRate >= 0.01 || avgResponseMs > 3000
        ? 'WARNING'
        : 'HEALTHY';
  return { healthScore, status };
}

function buildSectionMetrics(
  key: 'user_seller' | 'admin_subadmin',
  label: string,
  sectionApis: any[],
  sectionErrors: any[],
): SectionHealthMetrics {
  const totalRequests = sectionApis.reduce((s: number, a: any) => s + Number(a.count || 0), 0);
  const apiErrors = sectionApis.reduce((s: number, a: any) => s + Number(a.errorCount || 0), 0);
  // Count only non-API client/component crashes here so api_error events are NOT double-counted
  const runtimeErrors = sectionErrors.filter(
    (e: any) => e.type === 'component_error' || e.type === 'runtime_error',
  ).length;
  const totalErrors = apiErrors + runtimeErrors;
  const totalHalts = sectionApis.reduce((s: number, a: any) => s + Number(a.haltCount || 0), 0);
  const avgResponseMs =
    totalRequests > 0
      ? Math.round(sectionApis.reduce((s: number, a: any) => s + Number(a.totalMs || 0), 0) / totalRequests)
      : 0;
  const allSamples = sectionApis.flatMap((a: any) => (Array.isArray(a.samplesMs) ? a.samplesMs : [])).sort((x: number, y: number) => x - y);
  const p95Ms =
    allSamples.length > 0
      ? allSamples[Math.min(allSamples.length - 1, Math.max(0, Math.ceil(0.95 * allSamples.length) - 1))]
      : sectionApis.reduce((m: number, a: any) => Math.max(m, Number(a.p95Ms || a.maxMs || 0)), 0);

  const slowestApis = [...sectionApis]
    .map((a: any) => ({
      endpoint: a.endpoint,
      count: Number(a.count || 0),
      avgMs: a.count > 0 ? Math.round(a.totalMs / a.count) : 0,
      maxMs: Number(a.maxMs || 0),
      p95Ms: Number(a.p95Ms || a.maxMs || 0),
      errorCount: Number(a.errorCount || 0),
      haltCount: Number(a.haltCount || 0),
    }))
    .sort((a, b) => b.errorCount - a.errorCount || b.maxMs - a.maxMs)
    .slice(0, 10);

  const prioritizedIssues: PrioritizedIssue[] = sectionErrors
    .map((e: any, idx: number) => {
      const sev = scoreSeverity(e);
      return {
        id: e.id || `${key}-err-${idx}`,
        severity: sev.severity,
        priorityRank: sev.rank,
        type: String(e.type || 'api_error'),
        source: String(e.source || 'unknown'),
        status: e.status,
        message: String(e.message || 'Unknown issue'),
        impact: sev.impact,
        at: String(e.at || new Date().toISOString()),
      };
    })
    .sort(
      (a, b) =>
        a.priorityRank - b.priorityRank ||
        new Date(b.at).getTime() - new Date(a.at).getTime(),
    )
    .slice(0, 30);

  const { healthScore, status } = computeRateHealth({
    totalRequests,
    totalErrors,
    totalHalts,
    avgResponseMs,
  });

  return {
    key,
    label,
    healthScore,
    status,
    totalRequests,
    totalErrors,
    totalHalts,
    avgResponseMs,
    p95Ms,
    slowestApis,
    prioritizedIssues,
  };
}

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
      const alertEmails = normalizeEmailList(
        parsed.alertEmails,
        parsed.alertEmail || memConfig.alertEmail,
      );
      return {
        ...memConfig,
        ...parsed,
        alertEmails,
        alertEmail: alertEmails[0] || memConfig.alertEmail,
      };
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
  // Only add client/runtime crashes so api_error entries aren't double-counted
  const runtimeErrors = (telemetry.errors || []).filter(
    (e: any) => e.type === 'component_error' || e.type === 'runtime_error',
  ).length;
  const totalErrors = apiErrors + runtimeErrors;
  const totalHalts = apis.reduce((s: number, a: any) => s + Number(a.haltCount || 0), 0);
  const avgResponseMs =
    totalRequests > 0
      ? Math.round(apis.reduce((s: number, a: any) => s + Number(a.totalMs || 0), 0) / totalRequests)
      : 0;
  const overallHealth = computeRateHealth({
    totalRequests,
    totalErrors,
    totalHalts,
    avgResponseMs,
  });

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

  const userSellerApis = apis.filter((a: any) => classifySource(a.endpoint) === 'user_seller');
  const adminSubAdminApis = apis.filter((a: any) => classifySource(a.endpoint) === 'admin_subadmin');
  const userSellerErrors = (telemetry.errors || []).filter((e: any) => classifySource(e.source) === 'user_seller');
  const adminSubAdminErrors = (telemetry.errors || []).filter((e: any) => classifySource(e.source) === 'admin_subadmin');

  const userSeller = buildSectionMetrics('user_seller', 'User & Seller Storefront', userSellerApis, userSellerErrors);
  const adminSubAdmin = buildSectionMetrics('admin_subadmin', 'Admin & Sub-Admin Console', adminSubAdminApis, adminSubAdminErrors);

  return {
    healthScore: overallHealth.healthScore,
    status: overallHealth.status,
    totalRequests,
    totalErrors,
    totalHalts,
    avgResponseMs,
    slowestApis,
    recentErrors,
    userSeller,
    adminSubAdmin,
    mostTimeSpent,
    ordersCount,
    productsCount,
    sellersCount,
    capturedAt: new Date().toISOString(),
  };
}

function buildSmartChatFallback(
  metrics: Awaited<ReturnType<typeof gatherLiveMetrics>>,
  question: string,
): {
  status: 'HEALTHY' | 'WARNING' | 'CRITICAL';
  healthScore: number;
  summary: string;
  problems: string[];
  improvements: string[];
} {
  const q = question.toLowerCase();
  const base = buildFallbackAnalysis(metrics);

  // Greeting
  if (/^(hi+|hello+|hey+|namaste)\b/.test(q) && q.split(/\s+/).length <= 4) {
    return {
      status: base.status,
      healthScore: base.healthScore,
      summary: `Hello! I'm TruKala's AI assistant. Ask me anything about your store — live site health, slow APIs, sellers (${metrics.sellersCount}), products (${metrics.productsCount}), orders (${metrics.ordersCount}), or marketing ideas.`,
      problems: [],
      improvements: [],
    };
  }

  // Counts: sellers / products / orders
  if (/(how many|count|total).*(seller|product|craft|order|sale)|seller|product|order/.test(q) && !/(error|bug|halt|slow|health|problem|issue)/.test(q)) {
    return {
      status: base.status,
      healthScore: base.healthScore,
      summary: `Right now TruKala has ${metrics.sellersCount} seller(s), ${metrics.productsCount} product(s), and ${metrics.ordersCount} order(s). Tracked API calls: ${metrics.totalRequests} (avg latency ${metrics.avgResponseMs}ms).`,
      problems: [],
      improvements: [],
    };
  }

  // Explicit health / error / bug / slowness questions
  if (/(health|error|bug|crash|problem|issue|halt|slow|500|latency|check)/.test(q)) {
    return base;
  }

  return {
    status: base.status,
    healthScore: base.healthScore,
    summary: `I received your question: "${question}". Live site status is currently ${base.status} (${base.healthScore}/100) with ${metrics.productsCount} products, ${metrics.sellersCount} sellers, and ${metrics.ordersCount} orders. Try asking specifically about site health, API latency, or sales/offer ideas.`,
    problems: [],
    improvements: [],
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
  const { healthScore, status } = computeRateHealth({
    totalRequests: metrics.totalRequests,
    totalErrors: metrics.totalErrors,
    totalHalts: metrics.totalHalts,
    avgResponseMs: metrics.avgResponseMs,
  });

  const problems: string[] = [];
  if (metrics.totalErrors > 0) {
    const rate = metrics.totalRequests > 0 ? ((metrics.totalErrors / metrics.totalRequests) * 100).toFixed(2) : '0';
    problems.push(`Detected ${metrics.totalErrors} unique API/runtime error event(s) (${rate}% error rate).`);
  }
  if (metrics.totalHalts > 0) {
    problems.push(`Detected ${metrics.totalHalts} slow response halt(s) exceeding 5000ms (5s SLA).`);
  }
  for (const err of metrics.recentErrors.slice(0, 3)) {
    problems.push(`[${err.type}] ${err.source}: ${err.message}`);
  }
  if (problems.length === 0) {
    problems.push('No active API errors, slow halts (>5s), or component crashes detected right now.');
  }

  const improvements: string[] = [];
  const NON_CACHEABLE_PREFIXES = ['/api/admin-otp', '/api/seller-otp', '/api/admin-email', '/api/ai-agent', '/api/upload'];
  const cacheableSlow = metrics.slowestApis.find(
    (a) => a.maxMs > 5000 && !NON_CACHEABLE_PREFIXES.some((p) => a.endpoint.startsWith(p)),
  );
  if (cacheableSlow) {
    improvements.push(
      `Cache or optimize ${cacheableSlow.endpoint} (peak ${cacheableSlow.maxMs}ms) using Redis/in-memory TTL caching.`,
    );
  }
  if (metrics.slowestApis.some((a) => NON_CACHEABLE_PREFIXES.some((p) => a.endpoint.startsWith(p)))) {
    improvements.push(
      'External SMTP/AI endpoints (/api/admin-otp, /api/admin-email, /api/ai-agent) naturally take longer — do NOT cache OTPs; keep rate limits enabled.',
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
    : `TruKala site health is ${status} (${healthScore}/100). Tracked ${metrics.totalRequests} API calls (avg ${metrics.avgResponseMs}ms), ${metrics.totalErrors} error(s), and ${metrics.totalHalts} halt(s). Catalog has ${metrics.productsCount} products, ${metrics.sellersCount} sellers, and ${metrics.ordersCount} orders.`;

  return { status, healthScore, summary, problems, improvements };
}

async function discoverGeminiModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    if (!res.ok) return [];
    const data = await res.json();
    const list: string[] = [];
    for (const m of data?.models || []) {
      const name = String(m?.name || '').replace(/^models\//, '');
      const methods: string[] = Array.isArray(m?.supportedGenerationMethods)
        ? m.supportedGenerationMethods
        : [];
      if (name && methods.includes('generateContent') && name.includes('gemini')) {
        list.push(name);
      }
    }
    // Prefer newest flash models (3.5 > 3.0 > 2.5) for speed & free-tier quota
    return list.sort((a, b) => {
      const score = (n: string) =>
        n.includes('3.5-flash-lite')
          ? 0
          : n.includes('3.5-flash')
            ? 1
            : n.includes('3.0-flash')
              ? 2
              : n.includes('2.5-flash')
                ? 3
                : n.includes('flash')
                  ? 4
                  : 5;
      return score(a) - score(b);
    });
  } catch {
    return [];
  }
}

async function callGemini(promptText: string): Promise<{ text: string | null; note?: string }> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    return { text: null, note: 'GEMINI_API_KEY is not configured in environment variables.' };
  }

  const preferred = [
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.0-flash',
    'gemini-2.5-flash',
  ];
  const discovered = await discoverGeminiModels(apiKey);
  const models = Array.from(new Set([...preferred, ...discovered.slice(0, 4)]));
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
            temperature: 0.15,
            maxOutputTokens: 1600,
            responseMimeType: 'application/json',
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
        // Stop immediately on invalid API key (400/401/403) rather than retrying all models
        if (res.status === 401 || res.status === 403) break;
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
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req, 'ai-agent');
  if (!auth.ok) return auth.response;

  const [config, metrics, reports, memory] = await Promise.all([
    readConfig(),
    gatherLiveMetrics(),
    readReports(),
    readAiAgentMemory(),
  ]);

  return NextResponse.json(
    {
      config: {
        ...config,
        geminiConfigured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      },
      metrics,
      reports,
      memory,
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
      const alertEmails = normalizeEmailList(
        body.alertEmails !== undefined ? body.alertEmails : prev.alertEmails,
        String(body.alertEmail || '').trim() || (Array.isArray(body.alertEmails) ? '' : prev.alertEmail),
      );
      const next: AgentConfig = {
        autoEmailEnabled:
          typeof body.autoEmailEnabled === 'boolean'
            ? body.autoEmailEnabled
            : prev.autoEmailEnabled,
        alertEmails: alertEmails.length > 0 ? alertEmails : prev.alertEmails,
        alertEmail: alertEmails[0] || prev.alertEmail || DEFAULT_ADMIN_EMAIL,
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

    if (action === 'send-report') {
      const [config, reports] = await Promise.all([readConfig(), readReports()]);
      const target = reports.find((r) => r.id === body.reportId) || reports[0];
      if (!target) {
        return NextResponse.json({ ok: false, error: 'No report found to email.' }, { status: 404 });
      }
      const recipients = normalizeEmailList(
        body.emailToList || body.alertEmails || config.alertEmails,
        String(body.emailTo || '').trim() || config.alertEmail,
      );
      if (recipients.length === 0) {
        return NextResponse.json({ ok: false, error: 'Add at least one alert email first.' }, { status: 400 });
      }
      const sentTo: string[] = [];
      const errors: string[] = [];
      const problemsHtml = (target.problems || []).map((p) => `<li style="margin-bottom:6px;">${p}</li>`).join('');
      const improvementsHtml = (target.improvements || []).map((imp) => `<li style="margin-bottom:6px;">${imp}</li>`).join('');
      for (const to of recipients) {
        try {
          await sendBrandedEmail({
            to,
            recipientName: 'TruKala Admin',
            subject: `[TruKala AI Report] ${target.status} · Health ${target.healthScore}/100`,
            heading: `AI Health Report: ${target.status} (${target.healthScore}/100)`,
            bodyHtml: `
              <p>${target.summary}</p>
              <h3 style="color:#9C3D24;font-size:14px;margin:14px 0 6px;">Detected Problems &amp; Errors</h3>
              <ul style="padding-left:18px;margin:0 0 12px;">${problemsHtml || '<li>None</li>'}</ul>
              <h3 style="color:#166534;font-size:14px;margin:14px 0 6px;">Recommended Improvements</h3>
              <ul style="padding-left:18px;margin:0;">${improvementsHtml || '<li>None</li>'}</ul>
            `,
            bodyText: `${target.summary}\n\nProblems:\n- ${(target.problems || []).join('\n- ')}\n\nImprovements:\n- ${(target.improvements || []).join('\n- ')}`,
            isTransactional: true,
          });
          sentTo.push(to);
        } catch (err: any) {
          errors.push(`${to}: ${err?.message || 'SMTP error'}`);
        }
      }
      return NextResponse.json({
        ok: sentTo.length > 0,
        emailSent: sentTo.length > 0,
        emailRecipients: sentTo,
        emailError: errors.length > 0 ? errors.join('; ') : undefined,
      });
    }

    const scope: 'all' | 'user_seller' | 'admin_subadmin' =
      body.scope === 'user_seller' || body.scope === 'admin_subadmin' ? body.scope : 'all';

    const [config, metrics, memory] = await Promise.all([
      readConfig(),
      gatherLiveMetrics(),
      readAiAgentMemory(),
    ]);
    const customPrompt = action === 'ask' ? String(body.prompt || '').trim() : undefined;
    const scopedSection =
      scope === 'user_seller'
        ? metrics.userSeller
        : scope === 'admin_subadmin'
          ? metrics.adminSubAdmin
          : null;

    const memoryContext = {
      baseline: memory.baseline,
      recentSnapshots: memory.recentSnapshots.slice(0, 5),
      recentDecisions: memory.decisions.slice(0, 5),
      contextNotes: memory.contextNotes.slice(0, 6),
    };

    const systemPrompt =
      action === 'ask'
        ? `You are TruKala's factual AI Admin Assistant & Site Health Agent for an Odisha handloom & handicrafts marketplace.
Answer the admin's EXACT question directly using ONLY verified live metrics and stored context memory below. Never invent numbers, and never flip between "good" and "bad" unless the live metrics actually changed.
- ONLY populate "problems" and "improvements" if the admin's question actually asks about website health, errors, bugs, slowness, APIs, performance, or improvements.
- For casual questions, greetings, counts, marketing/offer copy, or general questions, answer them directly in "summary" and return EMPTY arrays: "problems": [], "improvements": [].
Respond in strict JSON ONLY (no markdown fences):
{"status":"HEALTHY|WARNING|CRITICAL","healthScore":0-100,"summary":"clear direct answer grounded in real metrics & stored context","problems":[],"improvements":[]}
Admin question: "${customPrompt}"
Stored Context Memory: ${JSON.stringify(memoryContext)}
Live metrics: ${JSON.stringify(metrics)}`
        : `You are TruKala's autonomous AI Site Health & Performance Agent monitoring an Odisha handloom & handicrafts e-commerce marketplace.
Review the live API telemetry, errors, slow halts (>5000ms), buyer activity, AND your Stored Context Memory (past snapshots & decisions) below.
Be strictly factual and consistent with your prior baseline unless metrics actually changed.
Respond in strict JSON ONLY (no markdown fences):
{"status":"HEALTHY|WARNING|CRITICAL","healthScore":0-100,"summary":"2-sentence factual summary comparing with previous checks if available","problems":["specific error or problem 1","..."],"improvements":["concrete improvement 1","..."]}
Stored Context Memory: ${JSON.stringify(memoryContext)}
Live metrics: ${JSON.stringify(metrics)}`;

    const aiRes = await callGemini(systemPrompt);
    const parsed = aiRes.text ? parseAiJson(aiRes.text) : null;
    const isAsk = action === 'ask';
    const fallback = isAsk
      ? buildSmartChatFallback(metrics, customPrompt || '')
      : buildFallbackAnalysis(metrics, customPrompt);

    // Always compute healthScore & status deterministically on the server from actual live metrics
    const status: 'HEALTHY' | 'WARNING' | 'CRITICAL' = scopedSection
      ? scopedSection.status
      : fallback.status;
    const healthScore = scopedSection ? scopedSection.healthScore : fallback.healthScore;
    const scopedIssues = scopedSection
      ? scopedSection.prioritizedIssues.slice(0, 6).map((i) => `[${i.severity}] ${i.source}: ${i.message}`)
      : [];
    const parsedSummary =
      typeof parsed?.summary === 'string' && parsed.summary.trim() && !parsed.summary.trim().startsWith('{')
        ? parsed.summary.trim()
        : '';
    const plainAiText =
      aiRes.text && !parsed && !aiRes.text.trim().startsWith('{') && !aiRes.text.trim().startsWith('```')
        ? aiRes.text.trim().slice(0, 1200)
        : '';
    const summary =
      parsedSummary ||
      plainAiText ||
      (scopedSection
        ? `${scopedSection.label} is ${scopedSection.status} (${scopedSection.healthScore}/100) with ${scopedSection.totalErrors} unique error(s), ${scopedSection.totalHalts} slow halt(s) (>5s), and p95 latency ${scopedSection.p95Ms}ms across ${scopedSection.totalRequests} requests.`
        : fallback.summary);
    const problems: string[] = Array.isArray(parsed?.problems) && !scopedSection
      ? parsed.problems.map(String).filter(Boolean)
      : scopedSection
        ? scopedIssues.length > 0
          ? scopedIssues
          : [`No active errors or slow halts in ${scopedSection.label}.`]
        : fallback.problems;
    const improvements: string[] = Array.isArray(parsed?.improvements)
      ? parsed.improvements.map(String).filter(Boolean)
      : fallback.improvements;

    const recipients = normalizeEmailList(
      body.emailToList || body.alertEmails || config.alertEmails,
      String(body.emailTo || '').trim() || config.alertEmail || process.env.ADMIN_EMAIL || '',
    );
    const shouldEmail =
      Boolean(body.sendEmail) ||
      (action === 'analyze' &&
        config.autoEmailEnabled &&
        (status === 'CRITICAL' ||
          (scopedSection ? scopedSection.totalErrors : metrics.totalErrors) >= config.errorThreshold ||
          (scopedSection ? scopedSection.totalHalts : metrics.totalHalts) >= config.haltThreshold));

    let emailSent = false;
    let emailError: string | undefined;
    const sentRecipients: string[] = [];
    const sendErrors: string[] = [];

    if (shouldEmail && recipients.length > 0) {
      const problemsHtml = problems.map((p) => `<li style="margin-bottom:6px;">${p}</li>`).join('');
      const improvementsHtml = improvements
        .map((imp) => `<li style="margin-bottom:6px;">${imp}</li>`)
        .join('');
      const scopeLabel = scopedSection ? scopedSection.label : 'All Systems';

      for (const to of recipients) {
        try {
          await sendBrandedEmail({
            to,
            recipientName: 'TruKala Admin',
            subject: `[TruKala AI · ${scopeLabel}] ${status} · Health ${healthScore}/100`,
            heading: `${scopeLabel}: ${status} (${healthScore}/100)`,
            bodyHtml: `
              <p>${summary}</p>
              <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:13px;">
                <tr>
                  <td style="padding:8px;border:1px solid #E7DCCB;"><strong>Requests:</strong> ${scopedSection ? scopedSection.totalRequests : metrics.totalRequests}</td>
                  <td style="padding:8px;border:1px solid #E7DCCB;"><strong>Avg / p95:</strong> ${scopedSection ? `${scopedSection.avgResponseMs}ms / ${scopedSection.p95Ms}ms` : `${metrics.avgResponseMs}ms`}</td>
                </tr>
                <tr>
                  <td style="padding:8px;border:1px solid #E7DCCB;"><strong>Errors:</strong> ${scopedSection ? scopedSection.totalErrors : metrics.totalErrors}</td>
                  <td style="padding:8px;border:1px solid #E7DCCB;"><strong>Slow Halts:</strong> ${scopedSection ? scopedSection.totalHalts : metrics.totalHalts}</td>
                </tr>
              </table>
              <h3 style="color:#9C3D24;font-size:14px;margin:14px 0 6px;">Priority Problems &amp; Errors</h3>
              <ul style="padding-left:18px;margin:0 0 12px;">${problemsHtml}</ul>
              <h3 style="color:#166534;font-size:14px;margin:14px 0 6px;">Recommended Improvements</h3>
              <ul style="padding-left:18px;margin:0;">${improvementsHtml}</ul>
            `,
            bodyText: `${summary}\n\nProblems:\n- ${problems.join('\n- ')}\n\nImprovements:\n- ${improvements.join('\n- ')}`,
            isTransactional: true,
          });
          sentRecipients.push(to);
        } catch (err: any) {
          sendErrors.push(`${to}: ${err?.message || 'SMTP error'}`);
        }
      }
      emailSent = sentRecipients.length > 0;
      if (sendErrors.length > 0) emailError = sendErrors.join('; ');
    }

    const report: AgentReport = {
      id: `ai-${Date.now()}`,
      createdAt: new Date().toISOString(),
      kind: action === 'ask' ? 'chat' : 'audit',
      scope,
      ...(customPrompt ? { prompt: customPrompt } : {}),
      status,
      healthScore,
      summary,
      problems,
      improvements,
      aiSource: aiRes.text ? 'gemini' : 'diagnostic-engine',
      ...(aiRes.note ? { aiNote: aiRes.note } : {}),
      emailSent,
      ...(emailSent ? { emailTo: sentRecipients.join(', '), emailRecipients: sentRecipients } : {}),
      ...(emailError ? { emailError } : {}),
    };

    const slowestEndpoint = metrics.slowestApis[0]?.endpoint || 'system';
    const decisionToStore =
      status !== 'HEALTHY'
        ? {
            action: metrics.totalErrors > 0 ? 'FLAG_ERROR_SPIKE' : 'OPTIMIZE_SLOW_ROUTE',
            target: metrics.recentErrors[0]?.source || slowestEndpoint,
            reason: `${status} (${healthScore}/100): ${metrics.totalErrors} error(s), ${metrics.totalHalts} halt(s)`,
            outcome: 'ACTION_REQUIRED' as const,
          }
        : memory.baseline.lastStatus !== 'HEALTHY'
          ? {
              action: 'MARK_RECOVERED',
              target: 'platform-health',
              reason: `Recovered from ${memory.baseline.lastStatus} to HEALTHY (${healthScore}/100)`,
              outcome: 'RESOLVED' as const,
            }
          : !isAsk
            ? {
                action: 'BASELINE_VERIFIED',
                target: 'platform-health',
                reason: `Stable HEALTHY (${healthScore}/100) across ${metrics.totalRequests} requests`,
                outcome: 'MONITORING' as const,
              }
            : null;

    const updatedMemory = await recordAiCheckAndDecision({
      snapshot: {
        at: new Date().toISOString(),
        healthScore,
        status,
        totalRequests: metrics.totalRequests,
        totalErrors: metrics.totalErrors,
        totalHalts: metrics.totalHalts,
        avgResponseMs: metrics.avgResponseMs,
      },
      decision: decisionToStore,
      contextNote: isAsk
        ? `Q: "${(customPrompt || '').slice(0, 60)}" -> ${status} (${healthScore}/100)`
        : `Audit -> ${status} (${healthScore}/100), ${metrics.totalErrors} errors, ${metrics.totalHalts} halts`,
    });

    const reports = await pushReport(report);
    return NextResponse.json({
      ok: true,
      report,
      reports,
      metrics,
      memory: updatedMemory,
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
