import { NextRequest, NextResponse } from 'next/server';
import { redisGet, redisSet } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const TTL_30_DAYS = 60 * 60 * 24 * 30;

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId');
  if (!userId) return NextResponse.json({ items: [] });

  try {
    const raw = await redisGet(`kalasetu:wishlist:${userId}`);
    const items = raw ? JSON.parse(raw) : [];
    return NextResponse.json({ items: Array.isArray(items) ? items : [] });
  } catch {
    return NextResponse.json({ items: [] });
  }
}

export async function POST(req: NextRequest) {
  try {
    const { userId, product } = await req.json();
    if (!userId || !product?.id) {
      return NextResponse.json({ error: 'userId and product.id required' }, { status: 400 });
    }
    const key = `kalasetu:wishlist:${userId}`;
    const raw = await redisGet(key).catch(() => null);
    const current: any[] = raw ? JSON.parse(raw) : [];
    const exists = current.some((p) => p.id === product.id);
    const next = exists ? current.filter((p) => p.id !== product.id) : [product, ...current];
    await redisSet(key, JSON.stringify(next), TTL_30_DAYS).catch(() => undefined);
    return NextResponse.json({ ok: true, liked: !exists, items: next });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Wishlist error' }, { status: 500 });
  }
}
