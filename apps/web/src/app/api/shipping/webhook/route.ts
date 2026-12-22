import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { redisGet, redisSet } from '@/lib/redis';
import { mapShiprocketStatus } from '@/lib/shiprocket';

export const dynamic = 'force-dynamic';

const EVENTS_KEY = 'kalasetu:shipping_webhook_events';
const TTL_30_DAYS = 60 * 60 * 24 * 30;

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('placeholder')) return null;
  return createClient(url, key);
}

export async function POST(req: NextRequest) {
  try {
    const secret = process.env.SHIPROCKET_WEBHOOK_SECRET?.trim();
    if (secret) {
      const provided = req.headers.get('x-api-key') || req.nextUrl.searchParams.get('token') || '';
      if (provided !== secret) {
        return NextResponse.json({ error: 'Invalid webhook secret.' }, { status: 401 });
      }
    }

    const payload = await req.json().catch(() => ({}));
    const awb = String(payload?.awb || payload?.awb_code || '').trim();
    const orderNumber = String(payload?.order_id || '').trim();
    const rawStatus = String(payload?.current_status || payload?.shipment_status || '').trim();
    const etd = payload?.etd ? String(payload.etd) : null;
    const mappedStatus = mapShiprocketStatus(rawStatus);

    const supabase = getSupabase();
    if (supabase && (awb || orderNumber)) {
      const updates: Record<string, any> = { status: mappedStatus };
      if (etd) updates.expected_delivery_date = etd;
      if (awb) {
        await supabase.from('seller_orders').update(updates).eq('tracking_number', awb);
      } else if (orderNumber) {
        await supabase.from('seller_orders').update(updates).eq('sub_order_number', orderNumber);
      }
    }

    const eventRecord = {
      at: new Date().toISOString(),
      awb,
      orderNumber,
      rawStatus,
      mappedStatus,
      etd,
    };
    const prevRaw = await redisGet(EVENTS_KEY).catch(() => null);
    const prev = prevRaw ? JSON.parse(prevRaw) : [];
    const next = [eventRecord, ...(Array.isArray(prev) ? prev : [])].slice(0, 40);
    await redisSet(EVENTS_KEY, JSON.stringify(next), TTL_30_DAYS).catch(() => undefined);

    return NextResponse.json({ ok: true, mappedStatus, awb });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Webhook processing failed.' },
      { status: 500 },
    );
  }
}
