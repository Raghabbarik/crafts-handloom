import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import {
  bumpProductsCacheVersion,
  getProductsCacheVersion,
  readStoredProducts,
} from '@/lib/products-store';
import { redisDel, redisGet, redisSet } from '@/lib/redis';
import { SAMPLE_PRODUCTS } from '@/lib/sample-fallback';

export const dynamic = 'force-dynamic';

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
    const q = (searchParams.get('q') || '').trim();
    const category = searchParams.get('category') || 'all';
    const subcategory = searchParams.get('subcategory') || 'all';
    const district = searchParams.get('district') || 'all';
    const maxPrice = searchParams.get('maxPrice') || '';
    const sort = searchParams.get('sort') || 'newest';

    // Always read live approved products from /api/products-store (fast in-memory + Redis)
    const storedApproved = (await readStoredProducts()).filter(
      (p) => p?.status === 'APPROVED',
    );

    const ver = getProductsCacheVersion();
    const cacheKey = `cache:products:v${ver}:${category}:${subcategory}:${district}:${maxPrice}:${sort}:${q.toLowerCase()}`;
    const cached = await redisGet(cacheKey).catch(() => null);
    let baseProducts: any[] = [];

    if (cached) {
      baseProducts = JSON.parse(cached);
    } else {
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
      const supabaseKey =
        process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        '';

      let dbProducts: any[] = [];
      if (supabaseUrl && supabaseKey && !supabaseUrl.includes('placeholder')) {
        const supabase = createClient(supabaseUrl, supabaseKey);
        let query = supabase
          .from('products')
          .select('*, sellers(*), making_stories(*)')
          .eq('status', 'APPROVED');

        if (category !== 'all') query = query.eq('category', category);
        if (district !== 'all') query = query.eq('district', district);
        if (maxPrice) query = query.lte('price_inr', Number(maxPrice));
        if (q) query = query.ilike('name', `%${q}%`);
        if (sort === 'price_asc') query = query.order('price_inr', { ascending: true });
        else if (sort === 'price_desc') query = query.order('price_inr', { ascending: false });
        else query = query.order('created_at', { ascending: false });

        const { data, error } = await query;
        if (!error && Array.isArray(data) && data.length > 0) {
          dbProducts = data.map((p: any) => {
            const ms = Array.isArray(p.making_stories) ? p.making_stories[0] : p.making_stories;
            return {
              id: p.id,
              sellerId: p.seller_id,
              name: p.name,
              category: p.category,
              subcategory: p.subcategory || '',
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
      }

      baseProducts = dbProducts.length > 0 ? dbProducts : [...SAMPLE_PRODUCTS];
      await redisSet(cacheKey, JSON.stringify(baseProducts), 60).catch(() => undefined);
    }

    // Merge newly approved Seller products FIRST so they appear immediately on Home & Explore!
    const byId = new Map<string, any>();
    for (const p of [...storedApproved, ...baseProducts]) {
      if (p?.id && !byId.has(p.id)) {
        byId.set(p.id, p);
      }
    }

    let merged = Array.from(byId.values());
    if (category !== 'all') {
      const normCat = category.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
      merged = merged.filter((p) => {
        const pc = String(p.category || '').trim().toLowerCase();
        const pcNorm = pc.replace(/[^a-z0-9]+/g, '-');
        return pc === category.trim().toLowerCase() || pcNorm === normCat;
      });
    }
    if (subcategory !== 'all') {
      merged = merged.filter(
        (p) =>
          (p.subcategory || '').toLowerCase() === subcategory.toLowerCase() ||
          (p.name || '').toLowerCase().includes(subcategory.replace(/-/g, ' ').toLowerCase()),
      );
    }
    if (district !== 'all') {
      merged = merged.filter((p) => p.district === district);
    }
    if (maxPrice) {
      merged = merged.filter((p) => Number(p.priceInr || 0) <= Number(maxPrice));
    }
    if (q) {
      const s = q.toLowerCase();
      merged = merged.filter(
        (p) =>
          (p.name || '').toLowerCase().includes(s) ||
          (p.district || '').toLowerCase().includes(s) ||
          (p.category || '').toLowerCase().includes(s) ||
          (p.subcategory || '').toLowerCase().includes(s) ||
          (p.makingStory?.makerName || '').toLowerCase().includes(s),
      );
    }
    if (sort === 'price_asc') merged.sort((a, b) => Number(a.priceInr || 0) - Number(b.priceInr || 0));
    else if (sort === 'price_desc') merged.sort((a, b) => Number(b.priceInr || 0) - Number(a.priceInr || 0));

    const total = merged.length;
    const rawPage = Number(searchParams.get('page') || 0);
    const rawLimit = Number(searchParams.get('limit') || 0);
    const paginate = rawPage > 0 || rawLimit > 0;
    const page = Math.max(1, rawPage || 1);
    const limit = Math.min(100, Math.max(1, rawLimit || 24));
    const pagedProducts = paginate ? merged.slice((page - 1) * limit, page * limit) : merged;

    return NextResponse.json(
      {
        source: storedApproved.length > 0 ? 'merged-live' : 'cache-or-db',
        products: pagedProducts,
        pagination: {
          page,
          limit: paginate ? limit : total,
          total,
          totalPages: paginate ? Math.max(1, Math.ceil(total / limit)) : 1,
          hasMore: paginate ? page * limit < total : false,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ source: 'fallback', products: SAMPLE_PRODUCTS });
  }
}

export async function DELETE() {
  bumpProductsCacheVersion();
  await redisDel('cache:products:all:all::newest:');
  return NextResponse.json({ cleared: true });
}
