import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { redisGet, redisSet } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const KEY = 'kalasetu:buyer_analytics';
const TTL_30_DAYS = 60 * 60 * 24 * 30;

interface ProductDwellStat {
  productId: string;
  productName: string;
  views: number;
  totalSeconds: number;
  lastViewedAt: string;
}

let memoryDwell: Record<string, ProductDwellStat> = {};

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('placeholder')) return null;
  return createClient(url, key);
}

async function readDwell(): Promise<Record<string, ProductDwellStat>> {
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return memoryDwell;
}

async function writeDwell(next: Record<string, ProductDwellStat>) {
  memoryDwell = next;
  await redisSet(KEY, JSON.stringify(next), TTL_30_DAYS).catch(() => undefined);
}

export async function GET() {
  const dwellMap = await readDwell();
  const mostTimeSpent = Object.values(dwellMap)
    .map((d) => ({
      ...d,
      avgSeconds: d.views > 0 ? Math.round(d.totalSeconds / d.views) : d.totalSeconds,
    }))
    .sort((a, b) => b.totalSeconds - a.totalSeconds)
    .slice(0, 20);

  const salesMap = new Map<
    string,
    { productId: string; productName: string; unitsSold: number; revenueInr: number }
  >();

  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data } = await supabase
        .from('order_items')
        .select('product_id,product_name,quantity,price_inr');
      for (const row of data || []) {
        const pid = String(row.product_id || row.product_name || 'unknown');
        const prev = salesMap.get(pid) || {
          productId: pid,
          productName: row.product_name || 'Craft Item',
          unitsSold: 0,
          revenueInr: 0,
        };
        const qty = Number(row.quantity || 1);
        const price = Number(row.price_inr || 0);
        prev.unitsSold += qty;
        prev.revenueInr += qty * price;
        salesMap.set(pid, prev);
      }
    } catch {
      // ignore
    }
  }

  const topSelling = Array.from(salesMap.values())
    .sort((a, b) => b.unitsSold - a.unitsSold || b.revenueInr - a.revenueInr)
    .slice(0, 20);

  return NextResponse.json({
    topSelling,
    mostTimeSpent,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const productId = String(body.productId || '').trim();
    if (!productId) return NextResponse.json({ ok: false }, { status: 400 });

    const dwellMap = await readDwell();
    const prev = dwellMap[productId] || {
      productId,
      productName: String(body.productName || 'Craft Item'),
      views: 0,
      totalSeconds: 0,
      lastViewedAt: new Date().toISOString(),
    };

    const addSec = Math.min(3600, Math.max(0, Math.round(Number(body.secondsSpent || 0))));
    dwellMap[productId] = {
      productId,
      productName: String(body.productName || prev.productName),
      views: prev.views + (body.isView ? 1 : 0),
      totalSeconds: prev.totalSeconds + addSec,
      lastViewedAt: new Date().toISOString(),
    };

    await writeDwell(dwellMap);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
