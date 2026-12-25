import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getPaymentSettings } from '@/lib/payment-settings';
import { createTraceId, logStructured, withIdempotency } from '@/lib/resilience';
import { BUYER_SESSION_COOKIE, verifyBuyerSessionToken } from '@/lib/security';
import { createClient } from '@/utils/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const cookieStore = await cookies();
    const hasBuyerCookie = verifyBuyerSessionToken(cookieStore.get(BUYER_SESSION_COOKIE)?.value);
    const supabase = createClient(cookieStore);
    const {
      data: { user },
    } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
    if (!user && !hasBuyerCookie) {
      return NextResponse.json(
        { error: 'Please sign in or create an account before placing an order.' },
        { status: 401 },
      );
    }

    const traceId = createTraceId(req.headers);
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

    const idemKey =
      req.headers.get('x-idempotency-key') ||
      String(body.idempotencyKey || '') ||
      '';

    const { data: orderPayload, replayed } = await withIdempotency(
      idemKey ? `rzp:${user?.id || 'buyer'}:${idemKey}` : '',
      600,
      async () => {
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
          signal: AbortSignal.timeout(8000),
        });

        const rzpData = await rzpRes.json();
        if (!rzpRes.ok) {
          throw new Error(rzpData?.error?.description || `Failed to create Razorpay order (${rzpRes.status})`);
        }

        return {
          orderId: rzpData.id,
          amount: rzpData.amount,
          currency: rzpData.currency,
          keyId: settings.razorpayKeyId,
        };
      },
    );

    logStructured('info', 'razorpay.order_created', {
      traceId,
      orderId: orderPayload.orderId,
      replayed,
    });

    return NextResponse.json(
      { ...orderPayload, replayed },
      { headers: { 'x-trace-id': traceId } },
    );
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Razorpay order creation failed' }, { status: 500 });
  }
}
