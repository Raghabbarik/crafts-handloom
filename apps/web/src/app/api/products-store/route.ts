import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { redisGet, redisSet } from '@/lib/redis';
import { stripDangerousKeys } from '@/lib/security';

export const dynamic = 'force-dynamic';

const KEY = 'kalasetu:products_store';
const TTL_1_YEAR = 60 * 60 * 24 * 365;

let memProducts: any[] | null = null;

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('placeholder')) return null;
  return createClient(url, key);
}

async function readProducts(): Promise<any[]> {
  if (memProducts) return memProducts;
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memProducts = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  memProducts = [];
  return memProducts;
}

async function writeProducts(list: any[]) {
  memProducts = list;
  await redisSet(KEY, JSON.stringify(list), TTL_1_YEAR).catch(() => undefined);
}

export async function GET(req: NextRequest) {
  const sellerId = (req.nextUrl.searchParams.get('sellerId') || '').trim();
  const email = (req.nextUrl.searchParams.get('email') || '').trim().toLowerCase();
  const status = (req.nextUrl.searchParams.get('status') || '').trim().toUpperCase();

  const all = await readProducts();
  const filtered = all.filter((p) => {
    if (sellerId || email) {
      const matchId = sellerId && (p.sellerId === sellerId || p.seller?.id === sellerId || p.seller?.userId === sellerId);
      const matchEmail = email && (p.sellerEmail?.toLowerCase() === email || p.seller?.email?.toLowerCase() === email);
      if (!matchId && !matchEmail) return false;
    }
    if (status && p.status !== status) return false;
    return true;
  });

  return NextResponse.json(
    { products: filtered },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = stripDangerousKeys(await req.json());
    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ error: 'Product name is required.' }, { status: 400 });
    }

    const id = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const storyCode = `KS-MS-${Date.now().toString(36).toUpperCase()}`;
    const images = Array.isArray(body.images)
      ? body.images.filter((u: any) => typeof u === 'string' && u.trim())
      : body.imageUrl
        ? [String(body.imageUrl).trim()]
        : [];
    const now = new Date().toISOString();

    const record = {
      id,
      sellerId: String(body.sellerId || 'seller-unknown'),
      sellerEmail: String(body.sellerEmail || '').toLowerCase(),
      name,
      category: String(body.category || 'handloom-sarees'),
      subcategory: String(body.subcategory || ''),
      district: String(body.district || 'Odisha'),
      priceInr: Math.max(1, Number(body.priceInr || 0)),
      basePriceInr: Math.max(1, Number(body.priceInr || 0)),
      stock: Math.max(0, Number(body.stock ?? 1)),
      description: String(body.description || ''),
      images,
      status: 'PENDING_APPROVAL',
      createdAt: now,
      updatedAt: now,
      seller: {
        id: String(body.sellerId || ''),
        userId: String(body.sellerUserId || ''),
        email: String(body.sellerEmail || '').toLowerCase(),
        shopName: String(body.shopName || 'KalaSetu Artisan Shop'),
        makerName: String(body.makerName || 'Artisan'),
        village: String(body.village || ''),
        district: String(body.district || 'Odisha'),
      },
      makingStory: {
        id: `ms-${Date.now()}`,
        storyCode,
        makerName: String(body.makerName || 'Artisan'),
        village: String(body.village || ''),
        district: String(body.district || 'Odisha'),
        processSummary: String(body.processSummary || ''),
        daysTaken: Math.max(1, Number(body.daysTaken || 1)),
        material: String(body.material || ''),
        meaning: String(body.meaning || ''),
        processPhotos: Array.isArray(body.processPhotos) ? body.processPhotos : images,
        makerConsent: Boolean(body.makerConsent),
        checkedBy: null,
        checkedOn: null,
      },
    };

    const list = await readProducts();
    await writeProducts([record, ...list].slice(0, 500));

    // Best-effort non-blocking sync to Supabase (never hangs or blocks the seller UI)
    const supabase = getSupabase();
    if (supabase && body.sellerId && /^[0-9a-f-]{36}$/i.test(String(body.sellerId))) {
      Promise.resolve(
        supabase.from('products').insert({
          seller_id: body.sellerId,
          name: record.name,
          category: record.category,
          district: record.district,
          price_inr: record.priceInr,
          stock: record.stock,
          description: record.description,
          images: record.images,
          status: 'PENDING_APPROVAL',
        }),
      ).catch(() => undefined);
    }

    return NextResponse.json({ ok: true, product: record });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to save product.' },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = stripDangerousKeys(await req.json());
    const id = String(body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Product id is required.' }, { status: 400 });
    }

    const list = await readProducts();
    const idx = list.findIndex((p) => p.id === id);
    if (idx < 0) {
      return NextResponse.json({ ok: true, missing: true });
    }

    const prev = list[idx];
    const updated = {
      ...prev,
      ...(body.status ? { status: String(body.status).toUpperCase() } : {}),
      ...(body.priceInr && Number(body.priceInr) > 0 ? { priceInr: Number(body.priceInr) } : {}),
      ...(body.stock !== undefined ? { stock: Math.max(0, Number(body.stock)) } : {}),
      updatedAt: new Date().toISOString(),
      ...(body.status === 'APPROVED'
        ? {
            makingStory: {
              ...(prev.makingStory || {}),
              checkedBy: String(body.checkedBy || 'KalaSetu Admin'),
              checkedOn: new Date().toISOString(),
            },
          }
        : {}),
    };

    list[idx] = updated;
    await writeProducts(list);
    return NextResponse.json({ ok: true, product: updated });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to update product.' },
      { status: 500 },
    );
  }
}
