import { NextRequest, NextResponse } from 'next/server';
import {
  EmailSenderAccount,
  readEmailSenders,
  writeEmailSenders,
} from '@/lib/email-senders-store';
import { requireAdmin, stripDangerousKeys } from '@/lib/security';

export const dynamic = 'force-dynamic';

function maskSenders(list: EmailSenderAccount[]) {
  return list.map((s) => ({
    id: s.id,
    label: s.label,
    companyName: s.companyName,
    email: s.email,
    isDefault: Boolean(s.isDefault),
    createdAt: s.createdAt,
    hasAppPassword: Boolean(s.appPassword),
  }));
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;

  const list = await readEmailSenders();
  const envCompanyEmail = (process.env.SMTP_USER || '').trim();
  return NextResponse.json(
    {
      senders: maskSenders(list),
      defaultEnvEmail: envCompanyEmail || 'artisanhand2026@gmail.com',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;

  try {
    const body = stripDangerousKeys(await req.json());
    const action = String(body.action || 'add');
    const list = await readEmailSenders();

    if (action === 'set-default') {
      const id = String(body.id || '').trim();
      const next = list.map((s) => ({ ...s, isDefault: s.id === id }));
      await writeEmailSenders(next);
      return NextResponse.json({ ok: true, senders: maskSenders(next) });
    }

    const email = String(body.email || '').trim().toLowerCase();
    const appPassword = String(body.appPassword || '').replace(/\s+/g, '');
    const companyName = String(body.companyName || 'KalaSetu').trim();
    const label = String(body.label || companyName || email).trim();
    const isDefault = body.isDefault === true || list.length === 0;

    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid company email is required.' }, { status: 400 });
    }
    if (!appPassword || appPassword.length < 8) {
      return NextResponse.json(
        { error: 'Valid Gmail App Password (min 8 chars) is required.' },
        { status: 400 },
      );
    }

    const newEntry: EmailSenderAccount = {
      id: `snd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      companyName,
      email,
      appPassword,
      isDefault,
      createdAt: new Date().toISOString(),
    };

    const next = [
      newEntry,
      ...(isDefault ? list.map((s) => ({ ...s, isDefault: false })) : list),
    ];
    await writeEmailSenders(next);

    return NextResponse.json({ ok: true, senders: maskSenders(next) });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to save sender email.' },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = (searchParams.get('id') || '').trim();
  if (!id) {
    return NextResponse.json({ error: 'Sender ID is required.' }, { status: 400 });
  }

  const list = await readEmailSenders();
  const filtered = list.filter((s) => s.id !== id);
  if (filtered.length > 0 && !filtered.some((s) => s.isDefault)) {
    filtered[0] = { ...filtered[0], isDefault: true };
  }
  await writeEmailSenders(filtered);
  return NextResponse.json({ ok: true, senders: maskSenders(filtered) });
}
