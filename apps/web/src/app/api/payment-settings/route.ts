import { NextRequest, NextResponse } from 'next/server';
import { getPaymentSettings, PaymentSettings, savePaymentSettings } from '@/lib/payment-settings';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const isAdmin = req.nextUrl.searchParams.get('admin') === '1';
  const settings = await getPaymentSettings();
  return NextResponse.json({
    onlineEnabled: settings.onlineEnabled,
    codEnabled: settings.codEnabled,
    razorpayKeyId: settings.razorpayKeyId,
    mode: settings.mode,
    ...(isAdmin ? { razorpayKeySecret: settings.razorpayKeySecret } : {}),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const current = await getPaymentSettings();
    const next: PaymentSettings = {
      onlineEnabled: typeof body.onlineEnabled === 'boolean' ? body.onlineEnabled : current.onlineEnabled,
      codEnabled: typeof body.codEnabled === 'boolean' ? body.codEnabled : current.codEnabled,
      razorpayKeyId: String(body.razorpayKeyId ?? current.razorpayKeyId).trim(),
      razorpayKeySecret: String(body.razorpayKeySecret ?? current.razorpayKeySecret).trim(),
      mode: body.mode === 'LIVE' ? 'LIVE' : 'TEST',
    };
    await savePaymentSettings(next);
    return NextResponse.json({ ok: true, settings: next });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Failed to save payment settings' }, { status: 500 });
  }
}
