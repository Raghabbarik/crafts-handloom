import { NextRequest, NextResponse } from 'next/server';
import { getPaymentSettings } from '@/lib/payment-settings';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const amountInr = Number(body.amountInr || 0);
    if (!amountInr || amountInr <= 0) {
      return NextResponse.json({ error: 'Valid amountInr is required' }, { status: 400 });
    }

    const settings = await getPaymentSettings();
    if (!settings.onlineEnabled) {
      return NextResponse.json({ error: 'Online payment is currently disabled by Admin.' }, { status: 403 });
    }
    if (!settings.razorpayKeyId || !settings.razorpayKeySecret) {
      return NextResponse.json({ error: 'Razorpay API keys are not configured.' }, { status: 500 });
    }

    const auth = Buffer.from(`${settings.razorpayKeyId}:${settings.razorpayKeySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(amountInr * 100),
        currency: 'INR',
        receipt: `ks_rcpt_${Date.now()}`,
      }),
    });

    const rzpData = await rzpRes.json();
    if (!rzpRes.ok) {
      return NextResponse.json(
        { error: rzpData?.error?.description || 'Failed to create Razorpay order' },
        { status: rzpRes.status },
      );
    }

    return NextResponse.json({
      orderId: rzpData.id,
      amount: rzpData.amount,
      currency: rzpData.currency,
      keyId: settings.razorpayKeyId,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Razorpay order creation failed' }, { status: 500 });
  }
}
