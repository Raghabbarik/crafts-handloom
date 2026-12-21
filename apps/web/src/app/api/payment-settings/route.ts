import { NextRequest, NextResponse } from 'next/server';
import { getPaymentSettings, PaymentSettings, savePaymentSettings } from '@/lib/payment-settings';
import { requireAdmin } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const settings = await getPaymentSettings();
  const isAdmin = req.nextUrl.searchParams.get('admin') === '1';
  if (isAdmin) {
    const auth = requireAdmin(req, 'payment-settings');
    if (!auth.ok) return auth.response;
  }
  return NextResponse.json({
    onlineEnabled: settings.onlineEnabled,
    codEnabled: settings.codEnabled,
    razorpayKeyId: settings.razorpayKeyId,
    mode: settings.mode,
    ...(isAdmin ? { razorpayKeySecretConfigured: Boolean(settings.razorpayKeySecret) } : {}),
  });
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, 'payment-settings');
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const current = await getPaymentSettings();
    const incomingSecret = String(body.razorpayKeySecret ?? '').trim();
    const next: PaymentSettings = {
      onlineEnabled: typeof body.onlineEnabled === 'boolean' ? body.onlineEnabled : current.onlineEnabled,
      codEnabled: typeof body.codEnabled === 'boolean' ? body.codEnabled : current.codEnabled,
      razorpayKeyId: String(body.razorpayKeyId ?? current.razorpayKeyId).trim(),
      razorpayKeySecret: incomingSecret || current.razorpayKeySecret,
      mode: body.mode === 'LIVE' ? 'LIVE' : 'TEST',
    };
    await savePaymentSettings(next);
    return NextResponse.json({
      ok: true,
      settings: {
        onlineEnabled: next.onlineEnabled,
        codEnabled: next.codEnabled,
        razorpayKeyId: next.razorpayKeyId,
        mode: next.mode,
        razorpayKeySecretConfigured: Boolean(next.razorpayKeySecret),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Failed to save payment settings' }, { status: 500 });
  }
}
