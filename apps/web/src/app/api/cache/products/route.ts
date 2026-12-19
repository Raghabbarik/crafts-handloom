import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { redisDel, redisGet, redisSet } from '@/lib/redis';
import { SAMPLE_PRODUCTS } from '@/lib/sample-fallback';

export const dynamic = 'force-dynamic';

const supabaseUrl =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder.supabase.co';
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  'placeholder-anon-key';

function cleanImages(arr: any): string[] {
  if (!Array.isArray(arr)) return [];
  return arr.filter(
    (u) =>
      typeof u === 'string' &&
      u.trim() &&
      !u.startsWith('/uploads/') &&
      !u.startsWith('/api/upload') &&
      !u.startsWith('/sample-media/'),
  );
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get('q') || '';
    const category = searchParams.get('category') || 'all';
    const district = searchParams.get('district') || 'all';
    const maxPrice = searchParams.get('maxPrice') || '';
    const sort = searchParams.get('sort') || 'newest';

    const cacheKey = `cache:products:${category}:${district}:${maxPrice}:${sort}:${q.toLowerCase()}`;
    const cached = await redisGet(cacheKey).catch(() => null);
    if (cached) {
      return NextResponse.json({
        source: 'redis-cache',
        products: JSON.parse(cached),
      });
    }

    const supabase = createClient(supabaseUrl, supabaseKey);
    let query = supabase
      .from('products')
      .select('*, sellers(*), making_stories(*)')
      .eq('status', 'APPROVED');

    if (category !== 'all') query = query.eq('category', category);
    if (district !== 'all') query = query.eq('district', district);
    if (maxPrice) query = query.lte('price_inr', Number(maxPrice));
    if (q.trim()) query = query.ilike('name', `%${q.trim()}%`);
    if (sort === 'price_asc') query = query.order('price_inr', { ascending: true });
    else if (sort === 'price_desc') query = query.order('price_inr', { ascending: false });
    else query = query.order('created_at', { ascending: false });

    const { data, error } = await query;

  let products: any[];
  if (error || !data || data.length === 0) {
    let filtered = [...SAMPLE_PRODUCTS];
    if (category !== 'all') filtered = filtered.filter((p) => p.category === category);
    if (district !== 'all') filtered = filtered.filter((p) => p.district === district);
    if (maxPrice) filtered = filtered.filter((p) => p.priceInr <= Number(maxPrice));
    if (q.trim()) {
      const s = q.trim().toLowerCase();
      filtered = filtered.filter(
        (p) =>
          p.name.toLowerCase().includes(s) ||
          p.district.toLowerCase().includes(s) ||
          p.makingStory.makerName.toLowerCase().includes(s),
      );
    }
    if (sort === 'price_asc') filtered.sort((a, b) => a.priceInr - b.priceInr);
    if (sort === 'price_desc') filtered.sort((a, b) => b.priceInr - a.priceInr);
    products = filtered;
  } else {
    products = data.map((p: any) => {
      const ms = Array.isArray(p.making_stories) ? p.making_stories[0] : p.making_stories;
      return {
        id: p.id,
        sellerId: p.seller_id,
        name: p.name,
        category: p.category,
        district: p.district,
        priceInr: p.price_inr,
        stock: p.stock,
        weightGrams: p.weight_grams,
        dimensions: p.dimensions,
        description: p.description,
        images: cleanImages(p.images),
        status: p.status,
        isSample: p.is_sample,
        seller: p.sellers
          ? {
              id: p.sellers.id,
              shopName: p.sellers.shop_name,
              makerName: p.sellers.maker_name,
              village: p.sellers.village,
              district: p.sellers.district,
              photoUrl: p.sellers.photo_url,
            }
          : undefined,
        makingStory: ms
          ? {
              id: ms.id,
              productId: ms.product_id,
              storyCode: ms.story_code,
              makerName: ms.maker_name,
              makerPhotoUrl: ms.maker_photo_url,
              village: ms.village,
              district: ms.district,
              processSummary: ms.process_summary,
              daysTaken: ms.days_taken,
              material: ms.material,
              meaning: ms.meaning,
              processPhotos: ms.process_photos || [],
              videoUrl: ms.video_url,
              makerConsent: ms.maker_consent,
              checkedBy: ms.checked_by,
              checkedOn: ms.checked_on,
              isSample: ms.is_sample,
            }
          : null,
      };
    });
  }

    await redisSet(cacheKey, JSON.stringify(products), 60).catch(() => undefined);

    return NextResponse.json({
      source: 'supabase-db',
      products,
    });
  } catch {
    return NextResponse.json({
      source: 'fallback',
      products: SAMPLE_PRODUCTS,
    });
  }
}

export async function DELETE() {
  await redisDel('cache:products:all:all::newest:');
  return NextResponse.json({ cleared: true });
}
