import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { redisGet, redisSet } from '@/lib/redis';
import { requireAdmin, safeEqual } from '@/lib/security';
import { readWhatsAppConfig } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

const INCOMING_KEY = 'kalasetu:whatsapp_incoming';
const TTL_7_DAYS = 60 * 60 * 24 * 7;

function verifyWebhookSignature(req: NextRequest, rawBody: string, secret: string): boolean {
  if (!secret) return true; // allow until secret is configured
  const sigHeader = (
    req.headers.get('x-webhook-signature') ||
    req.headers.get('x-openwa-signature') ||
    req.headers.get('x-hub-signature-256') ||
    req.headers.get('x-signature') ||
    ''
  ).trim();
  const directSecret = (
    req.headers.get('x-webhook-secret') ||
    req.headers.get('x-api-key') ||
    ''
  ).trim();

  if (directSecret && safeEqual(directSecret, secret)) return true;

  if (sigHeader) {
    const cleanSig = sigHeader.replace(/^sha256=/i, '').trim();
    const expectedHex = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    if (safeEqual(cleanSig, expectedHex)) return true;
    // Also support timestamp.payload format if present
    const ts = req.headers.get('x-webhook-timestamp') || '';
    if (ts) {
      const expectedTsHex = crypto
        .createHmac('sha256', secret)
        .update(`${ts}.${rawBody}`)
        .digest('hex');
      if (safeEqual(cleanSig, expectedTsHex)) return true;
    }
  }
  return false;
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;
  try {
    const raw = await redisGet(INCOMING_KEY);
    const messages = raw ? JSON.parse(raw) : [];
    return NextResponse.json({ messages: Array.isArray(messages) ? messages : [] });
  } catch {
    return NextResponse.json({ messages: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const cfg = await readWhatsAppConfig().catch(() => null);
    const secret = (cfg?.webhookSecret || process.env.OPENWA_WEBHOOK_SECRET || '').trim();

    if (secret && !verifyWebhookSignature(req, rawBody, secret)) {
      return NextResponse.json(
        { ok: false, error: 'Invalid webhook signature or secret.' },
        { status: 401 },
      );
    }

    const payload = rawBody ? JSON.parse(rawBody) : {};
    const entry = {
      id: `wa-in-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      event: String(payload?.event || payload?.type || 'message.received'),
      session: String(payload?.session || payload?.sessionId || ''),
      from: String(payload?.data?.from || payload?.from || payload?.chatId || 'unknown'),
      text: String(payload?.data?.body || payload?.data?.text || payload?.text || payload?.body || ''),
      receivedAt: new Date().toISOString(),
      raw: payload,
    };
    const raw = await redisGet(INCOMING_KEY).catch(() => null);
    const existing = raw ? JSON.parse(raw) : [];
    const next = [entry, ...(Array.isArray(existing) ? existing : [])].slice(0, 50);
    await redisSet(INCOMING_KEY, JSON.stringify(next), TTL_7_DAYS).catch(() => undefined);
    return NextResponse.json({ ok: true, received: entry.event });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Webhook error' }, { status: 400 });
  }
}
