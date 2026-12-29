import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin, stripDangerousKeys } from '@/lib/security';
import {
  getWhatsAppSessions,
  normalizePhoneDigits,
  readSentWhatsAppMessages,
  readWhatsAppConfig,
  sendWhatsAppBulk,
  sendWhatsAppText,
  writeWhatsAppConfig,
} from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

function maskKey(key: string): string {
  if (!key) return '';
  if (key.length <= 12) return '••••••';
  return `${key.slice(0, 8)}••••••••${key.slice(-4)}`;
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;

  const cfg = await readWhatsAppConfig();
  const [sess, sentMessages] = await Promise.all([
    cfg.apiKey
      ? getWhatsAppSessions(cfg)
      : Promise.resolve({
          ok: false,
          sessions: [] as any[],
          readySessionId: '',
          error: undefined as string | undefined,
        }),
    readSentWhatsAppMessages(),
  ]);

  return NextResponse.json(
    {
      config: {
        enabled: cfg.enabled,
        apiUrl: cfg.apiUrl,
        sessionId: cfg.sessionId || sess.readySessionId || '',
        hasApiKey: Boolean(cfg.apiKey),
        apiKeyMasked: maskKey(cfg.apiKey),
        hasWebhookSecret: Boolean(cfg.webhookSecret),
        webhookSecretMasked: maskKey(cfg.webhookSecret || ''),
        adminPhones: cfg.adminPhones,
        autoOrderBuyer: cfg.autoOrderBuyer,
        autoOrderSeller: cfg.autoOrderSeller,
        autoOrderAdmin: cfg.autoOrderAdmin,
        autoSupport: cfg.autoSupport,
        autoAiAlerts: cfg.autoAiAlerts,
      },
      connection: {
        ok: sess.ok,
        readySessionId: sess.readySessionId,
        sessions: sess.sessions,
        error: sess.error,
      },
      sentMessages,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const body = stripDangerousKeys(await req.json());
    const action = String(body.action || '');

    if (action === 'save-config') {
      const prev = await readWhatsAppConfig();
      const rawPhones = Array.isArray(body.adminPhones)
        ? body.adminPhones
        : String(body.adminPhones || '').split(/[,;\n]+/);
      const adminPhones: string[] = Array.from(
        new Set<string>(rawPhones.map((p: any) => normalizePhoneDigits(String(p))).filter(Boolean)),
      );
      const next = {
        enabled: typeof body.enabled === 'boolean' ? body.enabled : prev.enabled,
        apiUrl: String(body.apiUrl || prev.apiUrl || 'https://whatsapp-zeta-one.vercel.app')
          .trim()
          .replace(/\/$/, ''),
        sessionId: body.sessionId !== undefined ? String(body.sessionId).trim() : prev.sessionId,
        apiKey: String(body.apiKey || '').trim() || prev.apiKey,
        webhookSecret: String(body.webhookSecret || '').trim() || prev.webhookSecret || '',
        adminPhones,
        autoOrderBuyer:
          typeof body.autoOrderBuyer === 'boolean' ? body.autoOrderBuyer : prev.autoOrderBuyer,
        autoOrderSeller:
          typeof body.autoOrderSeller === 'boolean' ? body.autoOrderSeller : prev.autoOrderSeller,
        autoOrderAdmin:
          typeof body.autoOrderAdmin === 'boolean' ? body.autoOrderAdmin : prev.autoOrderAdmin,
        autoSupport: typeof body.autoSupport === 'boolean' ? body.autoSupport : prev.autoSupport,
        autoAiAlerts:
          typeof body.autoAiAlerts === 'boolean' ? body.autoAiAlerts : prev.autoAiAlerts,
      };
      await writeWhatsAppConfig(next);
      const sess = next.apiKey ? await getWhatsAppSessions(next) : { ok: false, sessions: [], readySessionId: '' };
      return NextResponse.json({
        ok: true,
        config: {
          ...next,
          apiKey: undefined,
          webhookSecret: undefined,
          hasApiKey: Boolean(next.apiKey),
          apiKeyMasked: maskKey(next.apiKey),
          hasWebhookSecret: Boolean(next.webhookSecret),
          webhookSecretMasked: maskKey(next.webhookSecret || ''),
        },
        connection: sess,
      });
    }

    if (action === 'check-sessions') {
      const sess = await getWhatsAppSessions();
      return NextResponse.json({ ok: sess.ok, connection: sess });
    }

    if (action === 'send-text') {
      const to = String(body.to || '').trim();
      const text = String(body.text || '').trim();
      const recipientName = String(body.recipientName || '').trim() || undefined;
      if (!to || !text) {
        return NextResponse.json({ ok: false, error: 'Phone number and message text are required.' }, { status: 400 });
      }
      const res = await sendWhatsAppText({ to, text, recipientName, mode: 'single', force: true });
      return NextResponse.json(res, { status: res.ok ? 200 : 424 });
    }

    if (action === 'send-bulk') {
      const recipients: Array<{ phone: string; name?: string }> = Array.isArray(body.recipients)
        ? body.recipients
        : String(body.phones || '')
            .split(/[,;\n]+/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((phone) => ({ phone }));
      const textTemplate = String(body.text || '').trim();
      if (recipients.length === 0 || !textTemplate) {
        return NextResponse.json(
          { ok: false, error: 'Recipients and message text are required.' },
          { status: 400 },
        );
      }
      const res = await sendWhatsAppBulk({
        recipients,
        textTemplate,
        delayBetweenMessages: Number(body.delayMs || 3500),
      });
      return NextResponse.json(res, { status: res.ok ? 200 : 424 });
    }

    return NextResponse.json({ ok: false, error: 'Invalid WhatsApp action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'WhatsApp API request failed.' },
      { status: 500 },
    );
  }
}
