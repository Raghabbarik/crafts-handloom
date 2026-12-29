import { redisGet, redisSet } from '@/lib/redis';

const WHATSAPP_CONFIG_KEY = 'kalasetu:whatsapp_config';
const WHATSAPP_SENT_KEY = 'kalasetu:whatsapp_sent';
const TTL_1_YEAR = 60 * 60 * 24 * 365;
const TTL_30_DAYS = 60 * 60 * 24 * 30;
let memWhatsAppConfig: Partial<WhatsAppConfig> | null = null;
let memSentMessages: WhatsAppSentRecord[] = [];

export interface WhatsAppSentRecord {
  id: string;
  to: string;
  recipientName?: string;
  text: string;
  ok: boolean;
  sessionId?: string;
  error?: string;
  sentAt: string;
  mode: 'single' | 'bulk' | 'auto';
}

export async function readSentWhatsAppMessages(): Promise<WhatsAppSentRecord[]> {
  try {
    const raw = await redisGet(WHATSAPP_SENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memSentMessages = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return memSentMessages;
}

async function recordSentWhatsApp(entry: Omit<WhatsAppSentRecord, 'id' | 'sentAt'>) {
  const rec: WhatsAppSentRecord = {
    id: `wa-out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    sentAt: new Date().toISOString(),
    ...entry,
  };
  const curr = await readSentWhatsAppMessages();
  const next = [rec, ...curr].slice(0, 100);
  memSentMessages = next;
  await redisSet(WHATSAPP_SENT_KEY, JSON.stringify(next), TTL_30_DAYS).catch(() => undefined);
}

export interface WhatsAppConfig {
  enabled: boolean;
  apiUrl: string;
  sessionId: string;
  apiKey: string;
  webhookSecret?: string;
  adminPhones: string[];
  autoOrderBuyer: boolean;
  autoOrderSeller: boolean;
  autoOrderAdmin: boolean;
  autoSupport: boolean;
  autoAiAlerts: boolean;
}

const DEFAULT_CONFIG: WhatsAppConfig = {
  enabled: true,
  apiUrl: (process.env.OPENWA_API_URL || 'https://whatsapp-zeta-one.vercel.app').trim().replace(/\/$/, ''),
  sessionId: (process.env.OPENWA_SESSION_ID || '').trim(),
  apiKey: (process.env.OPENWA_API_KEY || '').trim(),
  adminPhones: (process.env.OPENWA_ADMIN_PHONES || '')
    .split(/[,;\s]+/)
    .map((p) => p.trim())
    .filter(Boolean),
  autoOrderBuyer: true,
  autoOrderSeller: true,
  autoOrderAdmin: true,
  autoSupport: true,
  autoAiAlerts: true,
};

export function normalizePhoneDigits(phone: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  // Default 10-digit Indian mobile numbers to country code 91
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function formatWhatsAppChatId(phoneOrChatId: string): string {
  const raw = String(phoneOrChatId || '').trim();
  if (!raw) return '';
  if (raw.endsWith('@c.us') || raw.endsWith('@g.us')) return raw;
  const digits = normalizePhoneDigits(raw);
  return digits ? `${digits}@c.us` : '';
}

export async function readWhatsAppConfig(): Promise<WhatsAppConfig> {
  let stored: Partial<WhatsAppConfig> = memWhatsAppConfig ? { ...memWhatsAppConfig } : {};
  try {
    const raw = await redisGet(WHATSAPP_CONFIG_KEY);
    if (raw) {
      stored = JSON.parse(raw);
      memWhatsAppConfig = stored;
    }
  } catch {
    // ignore
  }
  const apiUrl = (stored.apiUrl || process.env.OPENWA_API_URL || DEFAULT_CONFIG.apiUrl)
    .trim()
    .replace(/\/$/, '');
  const sessionId = (stored.sessionId || process.env.OPENWA_SESSION_ID || '').trim();
  const apiKey = (stored.apiKey || process.env.OPENWA_API_KEY || '').trim();
  const webhookSecret = (stored.webhookSecret || process.env.OPENWA_WEBHOOK_SECRET || '').trim();
  const adminPhones = Array.isArray(stored.adminPhones)
    ? stored.adminPhones.map((p) => normalizePhoneDigits(p)).filter(Boolean)
    : DEFAULT_CONFIG.adminPhones.map((p) => normalizePhoneDigits(p)).filter(Boolean);

  return {
    enabled: typeof stored.enabled === 'boolean' ? stored.enabled : DEFAULT_CONFIG.enabled,
    apiUrl,
    sessionId,
    apiKey,
    webhookSecret,
    adminPhones: Array.from(new Set(adminPhones)),
    autoOrderBuyer:
      typeof stored.autoOrderBuyer === 'boolean' ? stored.autoOrderBuyer : true,
    autoOrderSeller:
      typeof stored.autoOrderSeller === 'boolean' ? stored.autoOrderSeller : true,
    autoOrderAdmin:
      typeof stored.autoOrderAdmin === 'boolean' ? stored.autoOrderAdmin : true,
    autoSupport: typeof stored.autoSupport === 'boolean' ? stored.autoSupport : true,
    autoAiAlerts: typeof stored.autoAiAlerts === 'boolean' ? stored.autoAiAlerts : true,
  };
}

export async function writeWhatsAppConfig(next: WhatsAppConfig): Promise<void> {
  memWhatsAppConfig = { ...next };
  await redisSet(WHATSAPP_CONFIG_KEY, JSON.stringify(next), TTL_1_YEAR).catch(() => undefined);
}

export async function getWhatsAppSessions(override?: Partial<WhatsAppConfig>): Promise<{
  ok: boolean;
  sessions: any[];
  readySessionId: string;
  error?: string;
}> {
  const cfg = { ...(await readWhatsAppConfig()), ...(override || {}) };
  if (!cfg.apiUrl || !cfg.apiKey) {
    return {
      ok: false,
      sessions: [],
      readySessionId: '',
      error: 'OPENWA_API_URL or OPENWA_API_KEY is not configured.',
    };
  }
  try {
    const res = await fetch(`${cfg.apiUrl}/api/sessions`, {
      method: 'GET',
      headers: {
        'X-API-Key': cfg.apiKey,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(8000),
      cache: 'no-store',
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        ok: false,
        sessions: [],
        readySessionId: '',
        error: data?.error || data?.message || `HTTP ${res.status}`,
      };
    }
    const list: any[] = Array.isArray(data)
      ? data
      : Array.isArray(data?.sessions)
        ? data.sessions
        : Array.isArray(data?.data)
          ? data.data
          : [];
    const ready =
      list.find((s) =>
        ['ready', 'connected', 'authenticated', 'working', 'running'].includes(
          String(s?.status || s?.state || '').toLowerCase(),
        ),
      ) || list[0];
    const readySessionId = String(ready?.id || ready?.sessionId || ready?.name || '').trim();
    return { ok: true, sessions: list, readySessionId };
  } catch (err: any) {
    return {
      ok: false,
      sessions: [],
      readySessionId: '',
      error: err?.message || 'Failed to reach OpenWA server.',
    };
  }
}

async function resolveSessionId(cfg: WhatsAppConfig): Promise<string> {
  if (cfg.sessionId) return cfg.sessionId;
  const sess = await getWhatsAppSessions(cfg);
  return sess.readySessionId || '';
}

export async function sendWhatsAppText(params: {
  to: string;
  text: string;
  recipientName?: string;
  mode?: 'single' | 'bulk' | 'auto';
  force?: boolean;
}): Promise<{ ok: boolean; error?: string; data?: any; sessionId?: string }> {
  const cfg = await readWhatsAppConfig();
  if (!cfg.enabled && !params.force) {
    return { ok: false, error: 'WhatsApp notifications are disabled in Admin.' };
  }
  if (!cfg.apiUrl || !cfg.apiKey) {
    return { ok: false, error: 'WhatsApp gateway API key is not configured.' };
  }
  const chatId = formatWhatsAppChatId(params.to);
  if (!chatId) {
    return { ok: false, error: 'Invalid or missing WhatsApp phone number.' };
  }

  // Build ordered list of candidate session IDs (configured, session.id, session.name)
  const candidates: string[] = [];
  if (cfg.sessionId) candidates.push(cfg.sessionId);
  const sess = await getWhatsAppSessions(cfg);
  for (const s of sess.sessions || []) {
    for (const key of [s?.id, s?.sessionId, s?.name]) {
      const v = String(key || '').trim();
      if (v && !candidates.includes(v)) candidates.push(v);
    }
  }
  if (candidates.length === 0) {
    const errMsg = sess.error || 'No active WhatsApp session ID found. Check Sessions in OpenMessage.';
    await recordSentWhatsApp({
      to: params.to,
      recipientName: params.recipientName,
      text: params.text,
      ok: false,
      error: errMsg,
      mode: params.mode || 'single',
    });
    return { ok: false, error: errMsg };
  }

  let lastError = 'WhatsApp send failed.';
  for (const sid of candidates.slice(0, 3)) {
    try {
      const res = await fetch(
        `${cfg.apiUrl}/api/sessions/${encodeURIComponent(sid)}/messages/send-text`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-API-Key': cfg.apiKey,
          },
          body: JSON.stringify({
            chatId,
            text: String(params.text || '').slice(0, 4000),
          }),
          signal: AbortSignal.timeout(20000),
        },
      );
      const rawText = await res.text().catch(() => '');
      let data: any = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }
      if (res.ok) {
        await recordSentWhatsApp({
          to: params.to,
          recipientName: params.recipientName,
          text: params.text,
          ok: true,
          sessionId: sid,
          mode: params.mode || 'single',
        });
        return { ok: true, data, sessionId: sid };
      }
      const detail =
        data?.error ||
        data?.message ||
        (rawText ? rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180) : '');
      lastError = `HTTP ${res.status} (session "${sid}")${detail ? `: ${detail}` : ''}`;
      // Retry with alternate session identifier only on 404/500/502
      if (![404, 500, 502].includes(res.status)) break;
    } catch (err: any) {
      lastError = `${err?.message || 'WhatsApp send failed.'} (session "${sid}")`;
    }
  }

  await recordSentWhatsApp({
    to: params.to,
    recipientName: params.recipientName,
    text: params.text,
    ok: false,
    sessionId: candidates[0],
    error: lastError,
    mode: params.mode || 'single',
  });
  return { ok: false, error: lastError };
}

export async function sendWhatsAppBulk(params: {
  recipients: Array<{ phone: string; name?: string }>;
  textTemplate: string;
  delayBetweenMessages?: number;
}): Promise<{ ok: boolean; batchId?: string; count: number; error?: string; data?: any }> {
  const cfg = await readWhatsAppConfig();
  if (!cfg.apiUrl || !cfg.apiKey) {
    return { ok: false, count: 0, error: 'WhatsApp gateway API key is not configured.' };
  }
  const sessionId = await resolveSessionId(cfg);
  if (!sessionId) {
    return { ok: false, count: 0, error: 'No active WhatsApp session ID found.' };
  }
  const messages = params.recipients
    .map((r) => {
      const chatId = formatWhatsAppChatId(r.phone);
      if (!chatId) return null;
      return {
        chatId,
        type: 'text',
        content: { text: params.textTemplate },
        variables: { name: r.name || 'Friend' },
      };
    })
    .filter(Boolean);

  if (messages.length === 0) {
    return { ok: false, count: 0, error: 'No valid recipient phone numbers provided.' };
  }

  try {
    const res = await fetch(
      `${cfg.apiUrl}/api/sessions/${encodeURIComponent(sessionId)}/messages/send-bulk`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': cfg.apiKey,
        },
        body: JSON.stringify({
          messages,
          options: {
            delayBetweenMessages: Math.max(3000, Number(params.delayBetweenMessages || 3500)),
            randomizeDelay: true,
            stopOnError: false,
          },
        }),
        signal: AbortSignal.timeout(15000),
      },
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        count: messages.length,
        error: data?.error || data?.message || `HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      batchId: data?.batchId || data?.id,
      count: messages.length,
      data,
    };
  } catch (err: any) {
    return { ok: false, count: messages.length, error: err?.message || 'Bulk WhatsApp send failed.' };
  }
}

export async function notifyAdminsWhatsApp(text: string): Promise<void> {
  const cfg = await readWhatsAppConfig();
  if (!cfg.enabled || !cfg.apiKey || cfg.adminPhones.length === 0) return;
  for (const phone of cfg.adminPhones) {
    await sendWhatsAppText({ to: phone, text }).catch(() => undefined);
  }
}

export async function sendOrderWhatsAppNotifications(params: {
  orderNumber: string;
  buyerName: string;
  buyerPhone: string;
  itemSummary: string;
  totalInr: number;
  deliveryAddress: string;
  sellerPhones?: Array<{ phone: string; shopName: string; subOrderNumber: string; amountInr: number }>;
}): Promise<void> {
  const cfg = await readWhatsAppConfig();
  if (!cfg.enabled || !cfg.apiKey) return;

  if (cfg.autoOrderBuyer && params.buyerPhone) {
    await sendWhatsAppText({
      to: params.buyerPhone,
      text: [
        `Namaste ${params.buyerName}! 🙏`,
        `Your *TruKala* order *${params.orderNumber}* is confirmed!`,
        `• Item: ${params.itemSummary}`,
        `• Total: ₹${Number(params.totalInr || 0).toLocaleString('en-IN')}`,
        `• Delivery to: ${params.deliveryAddress}`,
        ``,
        `Every piece includes its maker's QR Making Story Card. Track your order at odishacraftshandloom.vercel.app/orders`,
      ].join('\n'),
    }).catch(() => undefined);
  }

  if (cfg.autoOrderSeller && Array.isArray(params.sellerPhones)) {
    for (const s of params.sellerPhones) {
      if (!s.phone) continue;
      await sendWhatsAppText({
        to: s.phone,
        text: [
          `Hello *${s.shopName}*!`,
          `New TruKala order *${s.subOrderNumber}* (₹${Number(s.amountInr || 0).toLocaleString('en-IN')}) is waiting for review.`,
          `Please log in to your Seller Hub to pack & prepare once approved by Admin.`,
        ].join('\n'),
      }).catch(() => undefined);
    }
  }

  if (cfg.autoOrderAdmin && cfg.adminPhones.length > 0) {
    await notifyAdminsWhatsApp(
      `🛍️ *New TruKala Order: ${params.orderNumber}*\nBuyer: ${params.buyerName} (${params.buyerPhone || 'no phone'})\nItem: ${params.itemSummary}\nTotal: ₹${Number(params.totalInr || 0).toLocaleString('en-IN')}`,
    );
  }
}

export async function sendSupportWhatsAppNotifications(params: {
  ticketCode: string;
  name: string;
  phone: string;
  subject: string;
  type: string;
}): Promise<void> {
  const cfg = await readWhatsAppConfig();
  if (!cfg.enabled || !cfg.apiKey || !cfg.autoSupport) return;

  if (params.phone) {
    await sendWhatsAppText({
      to: params.phone,
      text: [
        `Namaste ${params.name}!`,
        `We received your *TruKala Support* request.`,
        `• Ticket: *${params.ticketCode}*`,
        `• Subject: ${params.subject}`,
        `Our team will reply soon.`,
      ].join('\n'),
    }).catch(() => undefined);
  }

  if (cfg.adminPhones.length > 0) {
    await notifyAdminsWhatsApp(
      `🎫 *New Support Ticket: ${params.ticketCode}*\nType: ${params.type}\nFrom: ${params.name} (${params.phone || 'no phone'})\nSubject: ${params.subject}`,
    );
  }
}
