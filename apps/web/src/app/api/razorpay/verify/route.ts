import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getPaymentSettings } from '@/lib/payment-settings';

export async function POST(req: NextRequest) {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return NextResponse.json({ verified: false, error: 'Missing Razorpay payment fields' }, { status: 400 });
    }

    const settings = await getPaymentSettings();
    const expected = crypto
      .createHmac('sha256', settings.razorpayKeySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    if (expected !== razorpay_signature) {
      return NextResponse.json({ verified: false, error: 'Invalid Razorpay signature' }, { status: 400 });
    }

    return NextResponse.json({
      verified: true,
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
    });
  } catch (err: any) {
    return NextResponse.json({ verified: false, error: err?.message || 'Verification failed' }, { status: 500 });
  }
}
