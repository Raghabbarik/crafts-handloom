import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireAdmin } from '@/lib/security';
import { isShiprocketConfigured, shiprocketBookShipment } from '@/lib/shiprocket';

export const dynamic = 'force-dynamic';

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('placeholder')) return null;
  return createClient(url, key);
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req, 'orders');
  if (!auth.ok) return auth.response;

  return NextResponse.json(
    {
      configured: isShiprocketConfigured(),
      pickupLocation: process.env.SHIPROCKET_PICKUP_LOCATION || 'Primary',
      webhookPath: '/api/shipping/webhook',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, 'orders');
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const sellerOrderId = String(body.sellerOrderId || '').trim();
    const orderNumber = String(body.orderNumber || sellerOrderId || `KS-${Date.now()}`).trim();

    if (!isShiprocketConfigured()) {
      return NextResponse.json(
        {
          ok: false,
          configured: false,
          error:
            'Shiprocket API credentials are not configured yet. Add SHIPROCKET_EMAIL & SHIPROCKET_PASSWORD to .env.local and Vercel Environment Variables.',
        },
        { status: 400 },
      );
    }

    const result = await shiprocketBookShipment({
      orderNumber,
      orderDateIso: body.orderDateIso,
      pickupLocation: body.pickupLocation,
      buyerName: String(body.buyerName || 'KalaSetu Buyer'),
      buyerPhone: String(body.buyerPhone || '9000000000'),
      buyerEmail: body.buyerEmail,
      addressLine: String(body.addressLine || 'Odisha'),
      city: String(body.city || 'Bhubaneswar'),
      state: String(body.state || 'Odisha'),
      pincode: String(body.pincode || '751001'),
      paymentMethod: body.paymentMethod === 'CASH_ON_DELIVERY' ? 'COD' : 'PREPAID',
      subTotalInr: Number(body.subTotalInr || 500),
      items: Array.isArray(body.items) && body.items.length > 0
        ? body.items
        : [{ name: 'Odisha Handcraft', sku: orderNumber, units: 1, sellingPriceInr: Number(body.subTotalInr || 500) }],
      weightKg: Number(body.weightKg || 0.5),
    });

    const supabase = getSupabase();
    if (supabase && /^[0-9a-f-]{36}$/i.test(sellerOrderId)) {
      await supabase
        .from('seller_orders')
        .update({
          status: 'IN_TRANSIT',
          courier_name: result.courierName,
          tracking_number: result.awbCode,
        })
        .eq('id', sellerOrderId);
    }

    return NextResponse.json({ ok: true, shipment: result });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Shiprocket booking failed.' },
      { status: 500 },
    );
  }
}
