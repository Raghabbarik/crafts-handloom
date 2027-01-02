import { createClient } from '@/utils/supabase/client';
import { SAMPLE_CATEGORIES, SAMPLE_PRODUCTS } from './sample-fallback';
import { DEFAULT_SITE_SETTINGS } from './site-settings';

function mapSeller(s: any) {
  if (!s) return null;
  return {
    id: s.id,
    userId: s.user_id,
    email: s.email,
    phone: s.phone,
    shopName: s.shop_name,
    makerName: s.maker_name,
    bio: s.bio,
    photoUrl: s.photo_url,
    coverUrl: s.cover_url || s.coverUrl || '',
    village: s.village,
    district: s.district,
    state: s.state,
    pincode: s.pincode,
    craftCategory: s.craft_category,
    monthlyCapacity: s.monthly_capacity,
    priceRange: s.price_range,
    gstinOrEnrolment: s.gstin_or_enrolment,
    hasGstRegistration: s.has_gst_registration,
    bankAccountName: s.bank_account_name,
    bankAccountNumber: s.bank_account_number,
    bankIfsc: s.bank_ifsc,
    upiId: s.upi_id,
    passbookUrl: s.passbook_url || s.passbookUrl || '',
    status: s.status,
    verifiedBy: s.verified_by,
    verifiedAt: s.verified_at,
    isSample: s.is_sample,
    products: Array.isArray(s.products) ? s.products.map(mapProduct) : undefined,
  };
}

function mapStory(ms: any) {
  if (!ms) return null;
  return {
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
  };
}

function mapProduct(p: any): any {
  if (!p) return null;
  const story = Array.isArray(p.making_stories) ? p.making_stories[0] : p.making_stories;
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
    images: p.images || [],
    status: p.status,
    isSample: p.is_sample,
    seller: p.sellers ? mapSeller(p.sellers) : undefined,
    makingStory: mapStory(story),
    reviews: Array.isArray(p.reviews)
      ? p.reviews.map((r: any) => ({
          id: r.id,
          rating: r.rating,
          comment: r.comment,
          buyer: { name: 'Verified Buyer' },
        }))
      : [],
  };
}

export async function apiFetch<T = any>(
  path: string,
  options: RequestInit & { token?: string | null } = {},
): Promise<T> {
  const supabase = createClient();
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};
  const [cleanPath, queryStr] = path.split('?');
  const params = new URLSearchParams(queryStr || '');

  const checkErr = (error: any) => {
    if (error) {
      if (error.code === 'PGRST205') {
        throw new Error(
          'Supabase tables not created yet. Run supabase/schema.sql in your Supabase SQL Editor.',
        );
      }
      throw new Error(error.message || 'Supabase query failed');
    }
  };

  // PUBLIC SITE SETTINGS (editable by Admin)
  if (cleanPath === '/site-settings' && method === 'GET') {
    const hasMedia = (s: any): boolean => {
      if (!s) return false;
      const heroHas = Array.isArray(s.heroSlides) && s.heroSlides.some((x: any) => typeof x?.image === 'string' && x.image.trim());
      const catHas = Array.isArray(s.featuredCategories) && s.featuredCategories.some((x: any) => typeof x?.image === 'string' && x.image.trim());
      const footerHas = typeof s?.footer?.backgroundImage === 'string' && s.footer.backgroundImage.trim().length > 0;
      return heroHas || catHas || footerHas;
    };

    let apiSettings: any = null;
    if (typeof window !== 'undefined') {
      try {
        const res = await fetch('/api/site-settings?fresh=1', { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (json?.heroSlides) {
            if (hasMedia(json)) {
              try {
                localStorage.setItem('kalasetu_site_settings', JSON.stringify(json));
              } catch {
                // ignore quota
              }
              return json as T;
            }
            apiSettings = json;
          }
        }
      } catch {
        // fall through
      }
    }

    const { data, error } = await supabase
      .from('site_settings')
      .select('*')
      .eq('id', 'default')
      .maybeSingle();
    if (!error && data) {
      const dbSettings: any = {
        ...(apiSettings || {}),
        announcementText: data.announcement_text ?? apiSettings?.announcementText ?? '',
        heroSlides:
          Array.isArray(data.hero_slides) && data.hero_slides.length > 0
            ? data.hero_slides
            : apiSettings?.heroSlides || DEFAULT_SITE_SETTINGS.heroSlides,
        featuredCategories:
          Array.isArray(data.featured_categories) && data.featured_categories.length > 0
            ? data.featured_categories
            : apiSettings?.featuredCategories || DEFAULT_SITE_SETTINGS.featuredCategories,
        promoTitle: data.promo_title ?? apiSettings?.promoTitle ?? DEFAULT_SITE_SETTINGS.promoTitle,
        promoSubtitle: data.promo_subtitle ?? apiSettings?.promoSubtitle ?? DEFAULT_SITE_SETTINGS.promoSubtitle,
      };
      if (hasMedia(dbSettings) && typeof window !== 'undefined') {
        try {
          localStorage.setItem('kalasetu_site_settings', JSON.stringify(dbSettings));
        } catch {
          // ignore quota
        }
      }
      if (hasMedia(dbSettings) || !apiSettings) {
        return dbSettings as T;
      }
    }

    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('kalasetu_site_settings');
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (hasMedia(parsed) || !apiSettings) return parsed as T;
        } catch {
          // ignore
        }
      }
    }
    return (apiSettings || DEFAULT_SITE_SETTINGS) as T;
  }

  if (cleanPath === '/admin/site-settings' && method === 'PATCH') {
    if (typeof window !== 'undefined') {
      localStorage.setItem('kalasetu_site_settings', JSON.stringify(body));
    }
    const rawRes = await fetch('/api/site-settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }).catch(() => null);

    if (!rawRes) {
      throw new Error('Failed to reach /api/site-settings. Check backend connection.');
    }

    const apiRes = await rawRes.json().catch(() => ({ ok: false, error: `HTTP ${rawRes.status}` }));
    if (!rawRes.ok || apiRes?.ok === false) {
      throw new Error(
        apiRes?.error || `Failed to save site settings (HTTP ${rawRes.status}). Please log in again if session expired.`,
      );
    }

    if (apiRes?.dbWarning) {
      const { error } = await supabase.from('site_settings').upsert({
        id: 'default',
        announcement_text: body.announcementText,
        hero_slides: body.heroSlides,
        featured_categories: body.featuredCategories,
        promo_title: body.promoTitle,
        promo_subtitle: body.promoSubtitle,
        updated_at: new Date().toISOString(),
      });
      if (error) {
        throw new Error(
          `Database permission error (${error.message}). Run the SQL grant for site_settings in Supabase SQL Editor or add SUPABASE_SERVICE_ROLE_KEY.`,
        );
      }
    }
    return (apiRes?.settings || body) as T;
  }

  // CATEGORIES
  if (cleanPath === '/categories' && method === 'GET') {
    const { data, error } = await supabase.from('categories').select('*').order('name_en');
    if (error || !data || data.length === 0) return SAMPLE_CATEGORIES as T;
    return data.map((c: any) => ({
      id: c.id,
      slug: c.slug,
      nameEn: c.name_en,
      nameHi: c.name_hi,
      nameOr: c.name_or,
    })) as T;
  }

  // PRODUCTS LIST (Redis-cached via /api/cache/products for fast first-load & search)
  if (cleanPath === '/products' && method === 'GET') {
    if (typeof window !== 'undefined') {
      try {
        const res = await fetch(`/api/cache/products${queryStr ? `?${queryStr}` : ''}`, { cache: 'no-store' });
        if (res.ok) {
          const json = await res.json();
          if (Array.isArray(json.products)) return json.products as T;
        }
      } catch {
        // fall through to direct Supabase query
      }
    }
    let q = supabase
      .from('products')
      .select('*, sellers(*), making_stories(*)')
      .eq('status', 'APPROVED');

    const cat = params.get('category');
    const dist = params.get('district');
    const maxPrice = params.get('maxPrice');
    const search = params.get('q');
    const sort = params.get('sort');

    if (cat && cat !== 'all') q = q.eq('category', cat);
    if (dist && dist !== 'all') q = q.eq('district', dist);
    if (maxPrice) q = q.lte('price_inr', Number(maxPrice));
    if (search) q = q.ilike('name', `%${search}%`);
    if (sort === 'price_asc') q = q.order('price_inr', { ascending: true });
    else if (sort === 'price_desc') q = q.order('price_inr', { ascending: false });
    else q = q.order('created_at', { ascending: false });

    const [supaRes, storeRes] = await Promise.all([
      q,
      typeof window !== 'undefined'
        ? fetch('/api/products-store?status=APPROVED', { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        : Promise.resolve(null),
    ]);
    const { data, error } = supaRes;
    const storedApproved: any[] = Array.isArray(storeRes?.products) ? storeRes.products : [];

    const baseList = error || !data || data.length === 0 ? [...SAMPLE_PRODUCTS] : data.map(mapProduct);
    const byId = new Map<string, any>();
    for (const p of [...storedApproved, ...baseList]) {
      if (p?.id && !byId.has(p.id)) byId.set(p.id, p);
    }
    let filtered = Array.from(byId.values());
    const subcat = params.get('subcategory');
    if (cat && cat !== 'all') filtered = filtered.filter((p) => p.category === cat);
    if (subcat && subcat !== 'all') filtered = filtered.filter((p) => p.subcategory === subcat);
    if (dist && dist !== 'all') filtered = filtered.filter((p) => p.district === dist);
    if (maxPrice) filtered = filtered.filter((p) => Number(p.priceInr) <= Number(maxPrice));
    if (search) {
      const s = search.toLowerCase();
      filtered = filtered.filter(
        (p) =>
          String(p.name || '').toLowerCase().includes(s) ||
          String(p.district || '').toLowerCase().includes(s) ||
          String(p.makingStory?.makerName || '').toLowerCase().includes(s),
      );
    }
    if (sort === 'price_asc') filtered.sort((a, b) => Number(a.priceInr) - Number(b.priceInr));
    if (sort === 'price_desc') filtered.sort((a, b) => Number(b.priceInr) - Number(a.priceInr));
    return filtered as T;
  }

  // PRODUCT DETAIL
  if (cleanPath.startsWith('/products/') && method === 'GET') {
    const id = cleanPath.split('/')[2];
    const sample = SAMPLE_PRODUCTS.find((p) => p.id === id);
    if (sample) return sample as T;
    if (typeof window !== 'undefined' && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      try {
        const sRes = await fetch(`/api/products-store?id=${encodeURIComponent(id)}`, {
          cache: 'no-store',
        });
        if (sRes.ok) {
          const sJson = await sRes.json();
          if (sJson?.product) return sJson.product as T;
        }
      } catch {
        // fall through to Supabase
      }
    }
    const [storeLookup, supaLookup] = await Promise.all([
      typeof window !== 'undefined'
        ? fetch(`/api/products-store?id=${encodeURIComponent(id)}`, { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null)
        : Promise.resolve(null),
      supabase
        .from('products')
        .select('*, sellers(*), making_stories(*), reviews(*)')
        .eq('id', id)
        .single(),
    ]);
    if (storeLookup?.product) return storeLookup.product as T;
    const { data, error } = supaLookup;
    checkErr(error);
    return mapProduct(data) as T;
  }

  // STORY QR CODE
  if (cleanPath.startsWith('/stories/') && method === 'GET') {
    const code = cleanPath.split('/')[2];
    const sampleProd = SAMPLE_PRODUCTS.find((p) => p.makingStory.storyCode === code);
    if (sampleProd) return { ...sampleProd.makingStory, product: sampleProd } as T;
    if (typeof window !== 'undefined') {
      try {
        const sRes = await fetch('/api/products-store?status=APPROVED', { cache: 'no-store' });
        if (sRes.ok) {
          const sJson = await sRes.json();
          const match = (sJson?.products || []).find(
            (p: any) => p?.makingStory?.storyCode === code,
          );
          if (match) return { ...match.makingStory, product: match } as T;
        }
      } catch {
        // fall through
      }
    }
    const { data, error } = await supabase
      .from('making_stories')
      .select('*, products(*, sellers(*))')
      .eq('story_code', code)
      .single();
    checkErr(error);
    return {
      ...mapStory(data),
      product: mapProduct(data.products),
    } as T;
  }

  // MAKER PAGE
  if (cleanPath.startsWith('/makers/') && method === 'GET') {
    const id = cleanPath.split('/')[2];
    const sampleProd = SAMPLE_PRODUCTS.find((p) => p.seller.id === id);
    if (sampleProd) {
      return {
        ...sampleProd.seller,
        products: SAMPLE_PRODUCTS.filter((p) => p.seller.id === id),
      } as T;
    }
    const { data, error } = await supabase
      .from('sellers')
      .select('*, products(*, making_stories(*))')
      .eq('id', id)
      .single();
    checkErr(error);
    return mapSeller(data) as T;
  }

  // AUTH ME
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (cleanPath === '/auth/me' && method === 'GET') {
    if (!user && typeof window !== 'undefined') {
      const rawBuyer = localStorage.getItem('kalasetu_verified_buyer');
      if (rawBuyer) {
        try {
          const b = JSON.parse(rawBuyer);
          if (b?.email) {
            return {
              id: b.id,
              name: b.name || b.email,
              email: b.email,
              mobile: b.mobile || null,
              role: 'BUYER',
              language: b.language || 'en',
              addressLine: b.addressLine,
              city: b.city,
              district: b.district,
              state: b.state || 'Odisha',
              pincode: b.pincode,
              avatarUrl: b.avatarUrl || null,
              coverUrl: b.coverUrl || null,
            } as T;
          }
        } catch {
          // ignore
        }
      }
    }
    if (!user) throw new Error('Not signed in');
    const [{ data: profile }, storeRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
      typeof window !== 'undefined'
        ? fetch(
            `/api/sellers-store?userId=${encodeURIComponent(user.id)}&email=${encodeURIComponent(user.email || '')}`,
            { cache: 'no-store' },
          ).catch(() => null)
        : Promise.resolve(null),
    ]);
    const storeJson = storeRes && storeRes.ok ? await storeRes.json() : null;
    const isRegisteredSeller = Boolean(storeJson?.seller);
    const baseRole = user.user_metadata?.role || profile?.role;
    const resolvedRole = (
      baseRole === 'ADMIN'
        ? 'ADMIN'
        : baseRole === 'SELLER' || isRegisteredSeller
          ? 'SELLER'
          : 'BUYER'
    ) as 'BUYER' | 'SELLER' | 'ADMIN';

    const resolvedEmail =
      profile?.email ||
      user.email ||
      user.user_metadata?.email ||
      user.identities?.[0]?.identity_data?.email ||
      null;

    return {
      id: user.id,
      name: profile?.name || user.user_metadata?.name || resolvedEmail || 'TruKala User',
      email: resolvedEmail,
      mobile: profile?.mobile || user.user_metadata?.mobile || user.phone || null,
      role: resolvedRole,
      language: profile?.language || user.user_metadata?.language || 'en',
      addressLine: profile?.address_line || user.user_metadata?.addressLine,
      city: profile?.city || user.user_metadata?.city,
      district: profile?.district || user.user_metadata?.district,
      state: profile?.state || user.user_metadata?.state || 'Odisha',
      pincode: profile?.pincode || user.user_metadata?.pincode,
      avatarUrl: profile?.avatar_url || user.user_metadata?.avatarUrl || null,
      coverUrl: profile?.cover_url || user.user_metadata?.coverUrl || null,
    } as T;
  }

  if (cleanPath === '/auth/me' && method === 'PATCH') {
    if (!user && typeof window !== 'undefined') {
      const rawBuyer = localStorage.getItem('kalasetu_verified_buyer');
      if (rawBuyer) {
        try {
          const parsed = JSON.parse(rawBuyer);
          const merged = {
            ...parsed,
            ...(body.name !== undefined ? { name: body.name } : {}),
            ...(body.mobile !== undefined ? { mobile: body.mobile } : {}),
            ...(body.language !== undefined ? { language: body.language } : {}),
            ...(body.addressLine !== undefined ? { addressLine: body.addressLine } : {}),
            ...(body.city !== undefined ? { city: body.city } : {}),
            ...(body.district !== undefined ? { district: body.district } : {}),
            ...(body.state !== undefined ? { state: body.state } : {}),
            ...(body.pincode !== undefined ? { pincode: body.pincode } : {}),
            ...(body.avatarUrl !== undefined ? { avatarUrl: body.avatarUrl } : {}),
            ...(body.coverUrl !== undefined ? { coverUrl: body.coverUrl } : {}),
          };
          localStorage.setItem('kalasetu_verified_buyer', JSON.stringify(merged));
          return { ok: true } as T;
        } catch {
          // ignore
        }
      }
    }
    if (!user) throw new Error('Not signed in');
    const metaPatch: Record<string, any> = {};
    for (const k of ['name', 'mobile', 'language', 'addressLine', 'city', 'district', 'state', 'pincode', 'avatarUrl', 'coverUrl']) {
      if (body[k] !== undefined) metaPatch[k] = body[k];
    }
    const { error: authErr } = await supabase.auth.updateUser({
      data: metaPatch,
    });
    if (authErr) throw new Error(authErr.message);
    const profilePatch: Record<string, any> = { id: user.id, email: user.email };
    if (body.name !== undefined) profilePatch.name = body.name;
    if (body.mobile !== undefined) profilePatch.mobile = body.mobile;
    if (body.language !== undefined) profilePatch.language = body.language;
    if (body.addressLine !== undefined) profilePatch.address_line = body.addressLine;
    if (body.city !== undefined) profilePatch.city = body.city;
    if (body.district !== undefined) profilePatch.district = body.district;
    if (body.state !== undefined) profilePatch.state = body.state;
    if (body.pincode !== undefined) profilePatch.pincode = body.pincode;
    const { error } = await supabase.from('profiles').upsert(profilePatch);
    // Gracefully ignore missing table (PGRST205) or table GRANT/RLS permission errors (42501)
    // because user_metadata has already been updated via supabase.auth.updateUser above.
    if (error && error.code !== 'PGRST205' && error.code !== '42501' && !error.message?.toLowerCase().includes('permission denied')) {
      throw new Error(error.message);
    }
    return { ok: true } as T;
  }

  // BUYER MULTIPLE DELIVERY ADDRESSES
  if (cleanPath === '/addresses' && method === 'GET') {
    const uid = user?.id || 'guest';
    const lsKey = `kalasetu_addresses_${uid}`;
    const isUuid = (v: any) =>
      typeof v === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    if (user && isUuid(user.id)) {
      const { data, error } = await supabase
        .from('buyer_addresses')
        .select('*')
        .eq('user_id', user.id)
        .order('is_default', { ascending: false })
        .order('created_at', { ascending: false });
      if (!error && data && data.length > 0) return data as T;
    }
    if (typeof window !== 'undefined') {
      return JSON.parse(localStorage.getItem(lsKey) || '[]') as T;
    }
    return [] as T;
  }

  if (cleanPath === '/addresses' && method === 'POST') {
    const uid = user?.id || 'guest';
    const lsKey = `kalasetu_addresses_${uid}`;
    const isUuid = (v: any) =>
      typeof v === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    const addr = {
      id: `addr-${Date.now()}`,
      user_id: uid,
      label: body.label || 'Home',
      recipient_name: body.recipientName,
      recipient_mobile: body.recipientMobile,
      address_line: body.addressLine,
      landmark: body.landmark || '',
      city: body.city,
      district: body.district,
      state: body.state || 'Odisha',
      pincode: body.pincode,
      is_default: Boolean(body.isDefault),
      created_at: new Date().toISOString(),
    };
    if (user && isUuid(user.id)) {
      if (addr.is_default) {
        await supabase.from('buyer_addresses').update({ is_default: false }).eq('user_id', user.id);
      }
      const { data, error } = await supabase
        .from('buyer_addresses')
        .insert({
          user_id: user.id,
          label: addr.label,
          recipient_name: addr.recipient_name,
          recipient_mobile: addr.recipient_mobile,
          address_line: addr.address_line,
          landmark: addr.landmark,
          city: addr.city,
          district: addr.district,
          state: addr.state,
          pincode: addr.pincode,
          is_default: addr.is_default,
        })
        .select()
        .single();
      if (!error && data) return data as T;
    }
    if (typeof window !== 'undefined') {
      const all = JSON.parse(localStorage.getItem(lsKey) || '[]');
      if (addr.is_default) all.forEach((a: any) => (a.is_default = false));
      all.unshift(addr);
      localStorage.setItem(lsKey, JSON.stringify(all));
    }
    return addr as T;
  }

  if (cleanPath.startsWith('/addresses/') && method === 'DELETE') {
    const id = cleanPath.split('/')[2];
    const uid = user?.id || 'guest';
    const lsKey = `kalasetu_addresses_${uid}`;
    const isUuid = (v: any) =>
      typeof v === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    if (user && isUuid(id)) {
      await supabase.from('buyer_addresses').delete().eq('id', id);
    }
    if (typeof window !== 'undefined') {
      const all = JSON.parse(localStorage.getItem(lsKey) || '[]').filter((a: any) => a.id !== id);
      localStorage.setItem(lsKey, JSON.stringify(all));
    }
    return { ok: true } as T;
  }

  if (cleanPath.startsWith('/addresses/') && cleanPath.endsWith('/default')) {
    const id = cleanPath.split('/')[2];
    const uid = user?.id || 'guest';
    const lsKey = `kalasetu_addresses_${uid}`;
    const isUuid = (v: any) =>
      typeof v === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
    if (user && isUuid(user.id) && isUuid(id)) {
      await supabase.from('buyer_addresses').update({ is_default: false }).eq('user_id', user.id);
      await supabase.from('buyer_addresses').update({ is_default: true }).eq('id', id);
    }
    if (typeof window !== 'undefined') {
      const all = JSON.parse(localStorage.getItem(lsKey) || '[]').map((a: any) => ({
        ...a,
        is_default: a.id === id,
      }));
      localStorage.setItem(lsKey, JSON.stringify(all));
    }
    return { ok: true } as T;
  }

  // ORDERS (BUYER)
  if (cleanPath === '/orders' && method === 'POST') {
    if (!user) throw new Error('Sign in required');
    const isUuid = (val: any) =>
      typeof val === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val);

    const productIds: string[] = body.items.map((i: any) => String(i.productId || ''));
    const uuidProductIds = productIds.filter(isUuid);

    let dbProducts: any[] = [];
    if (uuidProductIds.length > 0) {
      const { data: products, error: pErr } = await supabase
        .from('products')
        .select('*, sellers(*)')
        .in('id', uuidProductIds);
      checkErr(pErr);
      dbProducts = products || [];
    }

    let storeProducts: any[] = [];
    if (typeof window !== 'undefined' && uuidProductIds.length < productIds.length) {
      try {
        const sr = await fetch('/api/products-store', { cache: 'no-store' });
        if (sr.ok) {
          const sj = await sr.json();
          if (Array.isArray(sj?.products)) storeProducts = sj.products;
        }
      } catch {
        // ignore
      }
    }

    const resolvedEntries: Array<{ product: any; quantity: number; isDb: boolean }> = [];
    for (const item of body.items) {
      const dbP = dbProducts.find((x: any) => x.id === item.productId);
      if (dbP) {
        resolvedEntries.push({ product: dbP, quantity: item.quantity, isDb: true });
        continue;
      }
      const stP = storeProducts.find((x: any) => x.id === item.productId);
      if (stP) {
        resolvedEntries.push({
          product: {
            ...stP,
            price_inr: Number(stP.priceInr ?? stP.price_inr ?? 0),
            seller_id: stP.sellerId || stP.seller?.id || 'seller-default',
          },
          quantity: item.quantity,
          isDb: false,
        });
        continue;
      }
      throw new Error('Product unavailable');
    }

    const canUseSupabaseTables =
      isUuid(user.id) &&
      resolvedEntries.every((e) => e.isDb && isUuid(e.product.seller_id));

    if (!canUseSupabaseTables) {
      if (typeof window === 'undefined') {
        throw new Error('Order placement requires browser context for store products.');
      }
      const storeRes = await fetch('/api/orders-store', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerId: user.id,
          buyerEmail: user.email || '',
          recipientName: body.recipientName,
          recipientMobile: body.recipientMobile,
          addressLine: body.addressLine,
          city: body.city,
          state: body.state,
          pincode: body.pincode,
          paymentMethod: body.paymentMethod,
          entries: resolvedEntries.map((e) => ({ product: e.product, quantity: e.quantity })),
        }),
      });
      const storeJson = await storeRes.json();
      if (!storeRes.ok) {
        throw new Error(storeJson?.error || 'Could not place order.');
      }
      return { id: storeJson.id, totalInr: storeJson.totalInr } as T;
    }

    const groups = new Map<string, any[]>();
    for (const entry of resolvedEntries) {
      const p = entry.product;
      const arr = groups.get(p.seller_id) || [];
      arr.push({ product: p, quantity: entry.quantity });
      groups.set(p.seller_id, arr);
    }

    const subtotal = Array.from(groups.values())
      .flat()
      .reduce((s, e) => s + e.product.price_inr * e.quantity, 0);
    const delivery = groups.size * 80;
    const total = subtotal + delivery;
    const orderNumber = `KS${Math.floor(102 + Math.random() * 800)}`;

    const { data: order, error: oErr } = await supabase
      .from('orders')
      .insert({
        order_number: orderNumber,
        buyer_id: user.id,
        recipient_name: body.recipientName,
        recipient_mobile: body.recipientMobile,
        address_line: body.addressLine,
        city: body.city,
        state: body.state,
        pincode: body.pincode,
        subtotal_inr: subtotal,
        delivery_inr: delivery,
        total_inr: total,
        payment_status: body.paymentMethod === 'CASH_ON_DELIVERY' ? 'COD_PENDING' : 'PAID',
      })
      .select()
      .single();
    checkErr(oErr);

    let idx = 0;
    for (const [sellerId, entries] of groups.entries()) {
      const subOrderNumber = `${orderNumber}-${String.fromCharCode(65 + idx++)}`;
      const sSub = entries.reduce((s, e) => s + e.product.price_inr * e.quantity, 0);
      const comm = Math.round(sSub * 0.15);
      const tcs = Math.round(sSub * 0.005);

      const { data: so, error: soErr } = await supabase
        .from('seller_orders')
        .insert({
          order_id: order.id,
          seller_id: sellerId,
          sub_order_number: subOrderNumber,
          subtotal_inr: sSub,
          delivery_inr: 80,
          commission_inr: comm,
          tcs_inr: tcs,
          amount_inr: sSub + 80,
          status: 'PENDING_ADMIN_VERIFY',
        })
        .select()
        .single();
      checkErr(soErr);

      await supabase.from('order_items').insert(
        entries.map((e) => ({
          seller_order_id: so.id,
          product_id: e.product.id,
          product_name: e.product.name,
          quantity: e.quantity,
          price_inr: e.product.price_inr,
        })),
      );

      await supabase.from('shipments').insert({
        seller_order_id: so.id,
        tracking_number: `KSTC-${subOrderNumber}-${Math.floor(1000 + Math.random() * 8999)}`,
        shipping_label: `LBL-${subOrderNumber}`,
        status: 'LABEL_CREATED',
        timeline: [{ status: 'LABEL_CREATED', note: 'Parcel split for seller', timestamp: new Date().toISOString() }],
      });

      await supabase.from('payouts').insert({
        seller_order_id: so.id,
        seller_id: sellerId,
        gross_inr: sSub,
        commission_inr: comm,
        tax_collected_inr: tcs,
        net_payable_inr: sSub - comm - tcs,
        status: 'ON_HOLD_RETURN_WINDOW',
        eligible_after: new Date(Date.now() + 7 * 86400000).toISOString(),
      });
    }

    return { id: order.id, totalInr: total } as T;
  }

  if (cleanPath === '/payments/webhook' && method === 'POST') {
    if (!user) throw new Error('Sign in required to place an order.');
    const isOrderUuid =
      typeof body.orderId === 'string' &&
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.orderId);
    if (!isOrderUuid) {
      if (typeof window !== 'undefined') {
        await fetch('/api/orders-store', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: body.orderId,
            paymentStatus: body.status,
            gatewayReference: body.gatewayReference,
          }),
        }).catch(() => undefined);
      }
      return { payment: { orderId: body.orderId, status: body.status } } as T;
    }
    const { data, error } = await supabase
      .from('payments')
      .upsert(
        {
          order_id: body.orderId,
          gateway_reference: body.gatewayReference,
          idempotency_key: body.idempotencyKey,
          method: body.method,
          amount_inr: body.amountInr,
          status: body.status,
        },
        { onConflict: 'idempotency_key' },
      )
      .select()
      .single();
    checkErr(error);
    return { payment: data } as T;
  }

  if (cleanPath === '/orders' && method === 'GET') {
    if (!user) return [] as T;
    let storeOrders: any[] = [];
    if (typeof window !== 'undefined') {
      try {
        const sr = await fetch(
          `/api/orders-store?buyerId=${encodeURIComponent(user.id)}&buyerEmail=${encodeURIComponent(user.email || '')}`,
          { cache: 'no-store' },
        );
        if (sr.ok) {
          const sj = await sr.json();
          if (Array.isArray(sj?.orders)) storeOrders = sj.orders;
        }
      } catch {
        // ignore
      }
    }
    let dbOrders: any[] = [];
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id)) {
      const { data, error } = await supabase
        .from('orders')
        .select('*, seller_orders(*, sellers(*), order_items(*, products(id, name, images), returns(*)), shipments(*))')
        .eq('buyer_id', user.id)
        .order('created_at', { ascending: false });
      if (!error && data) {
        dbOrders = data.map((o: any) => ({
      id: o.id,
      orderNumber: o.order_number,
      totalInr: o.total_inr,
      paymentStatus: o.payment_status,
      isSample: o.is_sample,
      createdAt: o.created_at,
      expectedDeliveryDate: o.expected_delivery_date || null,
      sellerOrders: (o.seller_orders || []).map((so: any) => ({
        id: so.id,
        subOrderNumber: so.sub_order_number,
        amountInr: so.amount_inr,
        status: so.status,
        deliveredAt: so.delivered_at || null,
        packedAt: so.packed_at || null,
        acceptedAt: so.accepted_at || null,
        seller: mapSeller(so.sellers),
        items: (so.order_items || []).map((it: any) => ({
          id: it.id,
          productId: it.product_id || it.products?.id || null,
          productName: it.product_name || it.products?.name || 'Handcrafted Item',
          image: Array.isArray(it.products?.images) ? it.products.images[0] || '' : '',
          quantity: it.quantity,
          priceInr: it.price_inr,
          returns: it.returns || [],
        })),
        shipment: so.shipments?.[0] || so.shipments
          ? {
              id: (so.shipments?.[0] || so.shipments).id,
              courierName: (so.shipments?.[0] || so.shipments).courier_name,
              trackingNumber: (so.shipments?.[0] || so.shipments).tracking_number,
              status: (so.shipments?.[0] || so.shipments).status,
              timeline: (so.shipments?.[0] || so.shipments).timeline,
            }
          : null,
      })),
        }));
      }
    }
    const combinedOrders = [...storeOrders, ...dbOrders];
    const seenOrd = new Set<string>();
    return combinedOrders.filter((o: any) => {
      if (!o?.id || seenOrd.has(o.id)) return false;
      seenOrd.add(o.id);
      return true;
    }) as T;
  }

  // TEST COURIER SIMULATOR
  if (cleanPath.startsWith('/shipments/') && cleanPath.endsWith('/simulate')) {
    const shipmentId = cleanPath.split('/')[2];
    const { data: ship, error: sErr } = await supabase
      .from('shipments')
      .select('*')
      .eq('id', shipmentId)
      .single();
    checkErr(sErr);

    const nextTimeline = [
      ...(Array.isArray(ship.timeline) ? ship.timeline : []),
      {
        status: body.status,
        note: `Test Courier updated status to ${body.status.replaceAll('_', ' ')}`,
        timestamp: new Date().toISOString(),
      },
    ];
    await supabase.from('shipments').update({ status: body.status, timeline: nextTimeline }).eq('id', shipmentId);
    await supabase
      .from('seller_orders')
      .update({
        status: body.status,
        ...(body.status === 'DELIVERED' ? { delivered_at: new Date().toISOString() } : {}),
      })
      .eq('id', ship.seller_order_id);
    return { ok: true } as T;
  }

  // RETURNS
  if (cleanPath === '/returns' && method === 'POST') {
    const { data, error } = await supabase
      .from('returns')
      .insert({
        order_item_id: body.orderItemId,
        reason: body.reason,
        buyer_note: body.buyerNote,
        delivery_paid_by: body.reason === 'CHANGED_MIND' ? 'BUYER' : 'SELLER',
        status: 'REQUESTED',
      })
      .select()
      .single();
    checkErr(error);
    return data as T;
  }

  // SELLER HUB ENDPOINTS
  if (cleanPath === '/sellers/register' && method === 'POST') {
    if (!user) throw new Error('Sign in required');
    const storeRes = await fetch('/api/sellers-store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        email: user.email,
        shopName: body.shopName,
        makerName: body.makerName,
        bio: body.bio,
        photoUrl: body.photoUrl,
        coverUrl: body.coverUrl,
        village: body.village,
        district: body.district,
        state: body.state || 'Odisha',
        pincode: body.pincode,
        gstinOrEnrolment: body.gstinOrEnrolment,
        hasGstRegistration: Boolean(body.hasGstRegistration),
        bankAccountName: body.bankAccountName,
        bankAccountNumber: body.bankAccountNumber,
        bankIfsc: body.bankIfsc,
        status: 'PENDING',
      }),
    }).catch(() => null);
    const storeJson = storeRes && storeRes.ok ? await storeRes.json() : null;

    const { data, error } = await supabase
      .from('sellers')
      .insert({
        user_id: user.id,
        email: user.email,
        phone: body.phone || user.user_metadata?.mobile || null,
        shop_name: body.shopName,
        maker_name: body.makerName,
        bio: body.bio,
        photo_url: '/sample-media/maker-weaver.svg',
        village: body.village,
        district: body.district,
        state: body.state || 'Odisha',
        pincode: body.pincode,
        gstin_or_enrolment: body.gstinOrEnrolment,
        has_gst_registration: Boolean(body.hasGstRegistration),
        bank_account_name: body.bankAccountName,
        bank_account_number: body.bankAccountNumber,
        bank_ifsc: body.bankIfsc,
        upi_id: body.upiId || null,
      })
      .select()
      .single();
    if (!error && data) return mapSeller(data) as T;
    if (storeJson?.seller) return storeJson.seller as T;
    checkErr(error);
  }

  if (cleanPath === '/sellers/me' && method === 'GET') {
    let activeUser: { id: string; email?: string | null } | null = user
      ? { id: user.id, email: user.email }
      : null;

    if (!activeUser && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('kalasetu_verified_seller');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.email) {
            activeUser = { id: parsed.userId || parsed.id, email: parsed.email };
          }
        }
      } catch {
        // ignore
      }
    }
    if (!activeUser) throw new Error('Not signed in');

    const [{ data: byUid, error: uidErr }, storeRes] = await Promise.all([
      supabase
        .from('sellers')
        .select('*, products(*, making_stories(*))')
        .eq('user_id', activeUser.id)
        .maybeSingle(),
      fetch(
        `/api/sellers-store?userId=${encodeURIComponent(activeUser.id)}&email=${encodeURIComponent(activeUser.email || '')}`,
        { cache: 'no-store' },
      ).catch(() => null),
    ]);
    let data = byUid;
    if (!data && activeUser.email) {
      const { data: byEmail } = await supabase
        .from('sellers')
        .select('*, products(*, making_stories(*))')
        .eq('email', activeUser.email)
        .maybeSingle();
      if (byEmail) data = byEmail;
    }

    const storeJson = storeRes && storeRes.ok ? await storeRes.json() : null;
    const storeSeller = storeJson?.seller || null;
    const overrides =
      typeof window !== 'undefined'
        ? JSON.parse(localStorage.getItem('kalasetu_seller_overrides') || '{}')
        : {};

    const mergeSellerProducts = async (baseSeller: any) => {
      if (!baseSeller || typeof window === 'undefined') return baseSeller;
      try {
        const res = await fetch(
          `/api/products-store?sellerId=${encodeURIComponent(baseSeller.id || activeUser.id)}&email=${encodeURIComponent(baseSeller.email || activeUser.email || '')}`,
          { cache: 'no-store' },
        );
        if (res.ok) {
          const json = await res.json();
          const storeProds = Array.isArray(json?.products) ? json.products : [];
          const existing = Array.isArray(baseSeller.products) ? baseSeller.products : [];
          const byId = new Map<string, any>();
          for (const p of [...storeProds, ...existing]) {
            if (p?.id && !byId.has(p.id)) byId.set(p.id, p);
          }
          return { ...baseSeller, products: Array.from(byId.values()) };
        }
      } catch {
        // ignore
      }
      return baseSeller;
    };

    if (uidErr && !data && !storeSeller) throw new Error('No seller profile');
    if (!uidErr && data) {
      const mapped = mapSeller(data);
      if (mapped) {
        const overrideStatus = overrides[mapped.id] || overrides[activeUser.id];
        const effectiveStatus =
          storeSeller?.status === 'VERIFIED' || overrideStatus === 'VERIFIED'
            ? 'VERIFIED'
            : overrideStatus || storeSeller?.status || mapped.status;
        return (await mergeSellerProducts({
          ...mapped,
          photoUrl: storeSeller?.photoUrl || mapped.photoUrl || '',
          coverUrl: storeSeller?.coverUrl || mapped.coverUrl || '',
          passbookUrl: storeSeller?.passbookUrl || mapped.passbookUrl || '',
          status: effectiveStatus,
        })) as T;
      }
    }
    if (storeSeller) {
      const overrideStatus = overrides[storeSeller.id] || overrides[activeUser.id];
      return (await mergeSellerProducts({
        ...storeSeller,
        status: overrideStatus || storeSeller.status,
        products: [],
      })) as T;
    }
    throw new Error('No seller profile');
  }

  if (cleanPath === '/sellers/me' && method === 'PATCH') {
    let activeUser: { id: string; email?: string | null } | null = user
      ? { id: user.id, email: user.email }
      : null;
    if (!activeUser && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('kalasetu_verified_seller');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.email) activeUser = { id: parsed.userId || parsed.id, email: parsed.email };
        }
      } catch {
        // ignore
      }
    }
    if (!activeUser) throw new Error('Not signed in');
    await fetch('/api/sellers-store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: activeUser.id,
        email: activeUser.email,
        shopName: body.shopName,
        makerName: body.makerName,
        bio: body.bio,
        photoUrl: body.photoUrl,
        coverUrl: body.coverUrl,
        village: body.village,
        district: body.district,
        state: body.state,
        pincode: body.pincode,
        craftCategory: body.craftCategory,
        monthlyCapacity: body.monthlyCapacity,
        priceRange: body.priceRange,
        gstinOrEnrolment: body.gstinOrEnrolment,
        bankAccountName: body.bankAccountName,
        bankAccountNumber: body.bankAccountNumber,
        bankIfsc: body.bankIfsc,
        upiId: body.upiId,
        passbookUrl: body.passbookUrl,
      }),
    }).catch(() => undefined);

    const { error } = await supabase
      .from('sellers')
      .update({
        shop_name: body.shopName,
        maker_name: body.makerName,
        bio: body.bio,
        ...(body.photoUrl !== undefined ? { photo_url: body.photoUrl } : {}),
        village: body.village,
        district: body.district,
        state: body.state,
        pincode: body.pincode,
        craft_category: body.craftCategory,
        monthly_capacity: body.monthlyCapacity,
        price_range: body.priceRange,
        gstin_or_enrolment: body.gstinOrEnrolment,
        bank_account_name: body.bankAccountName,
        bank_account_number: body.bankAccountNumber,
        bank_ifsc: body.bankIfsc,
        upi_id: body.upiId || null,
      })
      .eq(user ? 'user_id' : 'email', user ? activeUser.id : activeUser.email || '');
    if (error && error.code !== 'PGRST205' && error.code !== '42501') {
      throw new Error(error.message);
    }
    return { ok: true } as T;
  }

  if (cleanPath === '/seller/products' && method === 'POST') {
    let activeUser: { id: string; email?: string | null; shopName?: string } | null = user
      ? { id: user.id, email: user.email }
      : null;
    if (!activeUser && typeof window !== 'undefined') {
      try {
        const raw = localStorage.getItem('kalasetu_verified_seller');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed?.email) {
            activeUser = {
              id: parsed.userId || parsed.id,
              email: parsed.email,
              shopName: parsed.shopName,
            };
          }
        }
      } catch {
        // ignore
      }
    }
    if (!activeUser) throw new Error('Not signed in');

    // Always persist instantly to /api/products-store (fast, zero hang, works for Redis- & Supabase-backed sellers)
    const storeRes = await fetch('/api/products-store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...body,
        sellerId: body.sellerId || activeUser.id,
        sellerUserId: activeUser.id,
        sellerEmail: activeUser.email || '',
        shopName: body.shopName || activeUser.shopName || 'TruKala Artisan Shop',
      }),
    });
    const storeJson = await storeRes.json().catch(() => ({}));
    if (!storeRes.ok || !storeJson?.product) {
      throw new Error(storeJson?.error || 'Failed to save product.');
    }

    // Clear public cache so approved updates appear promptly
    if (typeof window !== 'undefined') {
      fetch('/api/cache/products', { method: 'DELETE' }).catch(() => undefined);
    }
    return storeJson.product as T;
  }

  if (cleanPath.startsWith('/seller/products/') && cleanPath.endsWith('/stock')) {
    const id = cleanPath.split('/')[3];
    if (typeof window !== 'undefined') {
      await fetch('/api/products-store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, stock: Number(body.stock) }),
      }).catch(() => undefined);
    }
    if (/^[0-9a-f-]{36}$/i.test(id)) {
      await supabase.from('products').update({ stock: body.stock }).eq('id', id).then(() => undefined, () => undefined);
    }
    return { ok: true } as T;
  }

  if (cleanPath === '/seller/orders' && method === 'GET') {
    if (!user) return [] as T;
    let storeSellerOrders: any[] = [];
    if (typeof window !== 'undefined') {
      try {
        const sr = await fetch(
          `/api/orders-store?sellerId=${encodeURIComponent(user.id)}&sellerEmail=${encodeURIComponent(user.email || '')}`,
          { cache: 'no-store' },
        );
        if (sr.ok) {
          const sj = await sr.json();
          if (Array.isArray(sj?.sellerOrders)) storeSellerOrders = sj.sellerOrders;
        }
      } catch {
        // ignore
      }
    }
    let dbSellerOrders: any[] = [];
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id)) {
      const { data: seller } = await supabase.from('sellers').select('id').eq('user_id', user.id).maybeSingle();
      if (seller) {
        const { data, error } = await supabase
          .from('seller_orders')
          .select('*, orders(*), order_items(*, returns(*)), shipments(*)')
          .eq('seller_id', seller.id)
          .order('created_at', { ascending: false });
        if (!error && data) {
          dbSellerOrders = data.map((so: any) => ({
            id: so.id,
            subOrderNumber: so.sub_order_number,
            amountInr: so.amount_inr,
            status: so.status,
            order: so.orders
              ? {
                  recipientName: so.orders.recipient_name,
                  city: so.orders.city,
                  pincode: so.orders.pincode,
                }
              : null,
            items: (so.order_items || []).map((it: any) => ({
              id: it.id,
              productName: it.product_name,
              quantity: it.quantity,
              priceInr: it.price_inr,
              returns: it.returns || [],
            })),
            shipment: so.shipments?.[0] || so.shipments,
          }));
        }
      }
    }
    const combined = [...storeSellerOrders, ...dbSellerOrders];
    const seen = new Set<string>();
    return combined.filter((so: any) => {
      if (!so?.id || seen.has(so.id)) return false;
      seen.add(so.id);
      return true;
    }) as T;
  }

  if (cleanPath.startsWith('/seller/orders/') && method === 'PATCH') {
    const id = cleanPath.split('/')[3];
    const now = new Date().toISOString();
    const patch: Record<string, any> = {};
    if (body.action === 'ACCEPT') {
      patch.status = 'ACCEPTED';
      patch.accepted_at = now;
    } else if (body.action === 'PACK') {
      patch.status = 'PACKED';
      patch.packed_at = now;
    } else if (body.action === 'DISPATCH') {
      patch.status = 'PICKED_UP';
    } else if (body.action === 'REJECT') {
      patch.status = 'REJECTED';
    } else if (body.action === 'DELIVER') {
      patch.status = 'DELIVERED';
      patch.delivered_at = now;
    } else {
      patch.status = 'CANCELLED';
    }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      if (typeof window !== 'undefined') {
        await fetch('/api/orders-store', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sellerOrderId: id, status: patch.status }),
        });
      }
      return { ok: true } as T;
    }
    const { error } = await supabase.from('seller_orders').update(patch).eq('id', id);
    checkErr(error);
    return { ok: true } as T;
  }

  if (cleanPath === '/seller/payouts' && method === 'GET') {
    if (!user) return [] as T;
    const { data: seller } = await supabase.from('sellers').select('id').eq('user_id', user.id).maybeSingle();
    if (!seller) return [] as T;
    const { data, error } = await supabase
      .from('payouts')
      .select('*, seller_orders(sub_order_number)')
      .eq('seller_id', seller.id);
    checkErr(error);
    return (data || []).map((p: any) => ({
      id: p.id,
      grossInr: p.gross_inr,
      commissionInr: p.commission_inr,
      taxCollectedInr: p.tax_collected_inr,
      netPayableInr: p.net_payable_inr,
      status: p.status,
      bankReference: p.bank_reference,
      sellerOrder: { subOrderNumber: p.seller_orders?.sub_order_number },
    })) as T;
  }

  // ADMIN <-> SELLER DIRECT MESSAGES
  if (cleanPath === '/admin/seller-messages' && method === 'GET') {
    const { data, error } = await supabase
      .from('seller_messages')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) return data as T;
    if (typeof window !== 'undefined') {
      return JSON.parse(localStorage.getItem('kalasetu_seller_messages') || '[]') as T;
    }
    return [] as T;
  }

  if (cleanPath === '/admin/seller-messages' && method === 'POST') {
    const msgObj = {
      id: `msg-${Date.now()}`,
      seller_id: body.sellerId,
      seller_name: body.sellerName,
      message: body.message,
      sender: 'TruKala Admin',
      created_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from('seller_messages')
      .insert({
        seller_id: body.sellerId,
        seller_name: body.sellerName,
        message: body.message,
        sender: 'TruKala Admin',
      })
      .select()
      .single();
    if (!error && data) return data as T;
    if (typeof window !== 'undefined') {
      const all = JSON.parse(localStorage.getItem('kalasetu_seller_messages') || '[]');
      all.unshift(msgObj);
      localStorage.setItem('kalasetu_seller_messages', JSON.stringify(all));
    }
    return msgObj as T;
  }

  if (cleanPath === '/seller/messages' && method === 'GET') {
    if (!user) return [] as T;
    const { data: seller } = await supabase.from('sellers').select('id').eq('user_id', user.id).maybeSingle();
    if (seller) {
      const { data, error } = await supabase
        .from('seller_messages')
        .select('*')
        .eq('seller_id', seller.id)
        .order('created_at', { ascending: false });
      if (!error && data) return data as T;
    }
    if (typeof window !== 'undefined') {
      const all = JSON.parse(localStorage.getItem('kalasetu_seller_messages') || '[]');
      return (seller ? all.filter((m: any) => m.seller_id === seller.id) : all) as T;
    }
    return [] as T;
  }

  // ADMIN ENDPOINTS
  if (cleanPath === '/admin/sellers' && method === 'GET') {
    const [{ data, error }, storeRes] = await Promise.all([
      supabase.from('sellers').select('*').order('created_at', { ascending: false }),
      fetch('/api/sellers-store', { cache: 'no-store' }).catch(() => null),
    ]);
    const storeJson = storeRes && storeRes.ok ? await storeRes.json() : { sellers: [] };
    const storeSellers: any[] = Array.isArray(storeJson?.sellers) ? storeJson.sellers : [];
    const dbSellers: any[] = !error && Array.isArray(data) ? data.map(mapSeller) : [];

    // Merge server store sellers + Supabase sellers (dedup by userId or id)
    // Never let a stale PENDING db row overwrite a VERIFIED store status.
    const mergedMap = new Map<string, any>();
    for (const s of [...storeSellers, ...dbSellers]) {
      const key = s.userId || s.user_id || s.id;
      if (!mergedMap.has(key)) {
        mergedMap.set(key, s);
      } else {
        const existing = mergedMap.get(key);
        const keepStatus =
          existing.status === 'VERIFIED' || s.status === 'VERIFIED'
            ? 'VERIFIED'
            : s.status || existing.status;
        mergedMap.set(key, { ...existing, ...s, status: keepStatus });
      }
    }
    let list = Array.from(mergedMap.values());

    if (list.length === 0) {
      const uniqueSellers = Array.from(
        new Map(SAMPLE_PRODUCTS.map((p) => [p.seller.id, p.seller])).values(),
      );
      list = [
        ...uniqueSellers,
        {
          id: 'sample-seller-pending',
          shopName: '[SAMPLE] Pipili Chandua Heritage',
          makerName: 'Kalyani Das',
          village: 'Pipili',
          district: 'Puri',
          state: 'Odisha',
          pincode: '752104',
          craftCategory: 'Handicrafts',
          monthlyCapacity: '6-15 products/month',
          priceRange: '₹1,000 – ₹2,000',
          gstinOrEnrolment: 'ENR-OD-2026-0118 (Pending)',
          bankAccountName: 'Kalyani Das',
          bankAccountNumber: 'XXXX-1105',
          bankIfsc: 'BARB0PIPILI',
          status: 'PENDING',
          isSample: true,
        },
      ];
    }

    if (typeof window !== 'undefined') {
      const overrides = JSON.parse(localStorage.getItem('kalasetu_seller_overrides') || '{}');
      return list.map((s: any) => (overrides[s.id] ? { ...s, status: overrides[s.id] } : s)) as T;
    }
    return list as T;
  }

  if (cleanPath.startsWith('/admin/sellers/') && cleanPath.endsWith('/verify')) {
    const id = cleanPath.split('/')[3];
    if (typeof window !== 'undefined') {
      const overrides = JSON.parse(localStorage.getItem('kalasetu_seller_overrides') || '{}');
      overrides[id] = body.status;
      if (body.userId) overrides[body.userId] = body.status;
      localStorage.setItem('kalasetu_seller_overrides', JSON.stringify(overrides));
    }
    await fetch('/api/sellers-store', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id,
        userId: body.userId,
        email: body.email,
        shopName: body.shopName,
        makerName: body.makerName,
        status: body.status,
      }),
    }).catch(() => undefined);

    const { error } = await supabase
      .from('sellers')
      .update({ status: body.status, verified_at: new Date().toISOString() })
      .eq('id', id);
    if (error && error.code !== 'PGRST205' && error.code !== '42501') {
      if (!error.message?.toLowerCase().includes('uuid')) {
        throw new Error(error.message);
      }
    }
    return { ok: true } as T;
  }

  if (cleanPath === '/admin/products' && method === 'GET') {
    let storeProds: any[] = [];
    if (typeof window !== 'undefined') {
      try {
        const sr = await fetch('/api/products-store', { cache: 'no-store' });
        if (sr.ok) {
          const sj = await sr.json();
          if (Array.isArray(sj?.products)) storeProds = sj.products;
        }
      } catch {
        // ignore
      }
    }
    const { data, error } = await supabase
      .from('products')
      .select('*, sellers(*), making_stories(*)')
      .order('created_at', { ascending: false });
    const dbProds = !error && data && data.length > 0 ? data.map(mapProduct) : [];
    const combined = [...storeProds, ...dbProds];
    if (combined.length > 0) {
      const seen = new Set<string>();
      return combined.filter((p: any) => {
        if (!p?.id || seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      }) as T;
    }
    const list = [
      ...SAMPLE_PRODUCTS,
      {
        ...SAMPLE_PRODUCTS[2],
        id: 'sample-prod-pending',
        name: '[SAMPLE] Dokra Peacock Diya Stand (Pending Check)',
        priceInr: 980,
        stock: 6,
        status: 'PENDING_APPROVAL',
        makingStory: {
          ...SAMPLE_PRODUCTS[2].makingStory,
          id: 'sample-ms-pending',
          storyCode: 'KS-MS-PENDING-05',
          checkedBy: null,
          checkedOn: null,
        },
      },
    ];
    if (typeof window !== 'undefined') {
      const overrides = JSON.parse(localStorage.getItem('kalasetu_product_overrides') || '{}');
      return list.map((p: any) => {
        const ov = overrides[p.id];
        if (!ov) return p;
        if (typeof ov === 'string') return { ...p, status: ov };
        return { ...p, status: ov.status || p.status, priceInr: ov.priceInr ?? p.priceInr };
      }) as T;
    }
    return list as T;
  }

  if (cleanPath.startsWith('/admin/products/') && method === 'PATCH') {
    const id = cleanPath.split('/')[3];
    if (typeof window !== 'undefined') {
      const overrides = JSON.parse(localStorage.getItem('kalasetu_product_overrides') || '{}');
      overrides[id] = {
        status: body.status,
        ...(body.priceInr ? { priceInr: Number(body.priceInr) } : {}),
      };
      localStorage.setItem('kalasetu_product_overrides', JSON.stringify(overrides));
      await fetch('/api/products-store', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          status: body.status,
          checkedBy: body.checkedBy || 'TruKala Admin',
          ...(body.priceInr ? { priceInr: Number(body.priceInr) } : {}),
        }),
      }).catch(() => undefined);
    }
    const updatePayload: Record<string, any> = { status: body.status };
    if (body.priceInr && Number(body.priceInr) > 0) {
      updatePayload.price_inr = Number(body.priceInr);
    }
    if (/^[0-9a-f-]{36}$/i.test(id)) {
      const { error } = await supabase.from('products').update(updatePayload).eq('id', id);
      if (error && error.code !== 'PGRST205' && error.code !== '42501') throw new Error(error.message);
      if (body.status === 'APPROVED') {
        await supabase
          .from('making_stories')
          .update({ checked_by: body.checkedBy || 'TruKala Admin', checked_on: new Date().toISOString() })
          .eq('product_id', id);
      }
    }
    if (typeof window !== 'undefined') {
      await fetch('/api/cache/products', { method: 'DELETE' }).catch(() => undefined);
    }
    return { ok: true } as T;
  }

  // WALLET & GIFT CARDS (Buyer Wallet + Admin Gift Cards)
  if (cleanPath === '/wallet' && method === 'GET') {
    const uid = user?.id || 'guest';
    const email = (user?.email || '').toLowerCase();
    const lsKey = `kalasetu_wallet_${uid}`;
    if (typeof window !== 'undefined' && (email || user?.id)) {
      try {
        const res = await fetch(
          `/api/admin-wallet?email=${encodeURIComponent(email)}&userId=${encodeURIComponent(uid)}`,
          { cache: 'no-store' },
        );
        if (res.ok) {
          const w = await res.json();
          if (w?.exists) {
            return {
              exists: true,
              balanceInr: Number(w.balanceInr || 0),
              transactions: Array.isArray(w.transactions) ? w.transactions : [],
            } as T;
          }
        }
      } catch {
        // fall through to Supabase / localStorage
      }
    }
    if (user) {
      const { data: wallet, error } = await supabase
        .from('wallets')
        .select('*, wallet_transactions(*)')
        .eq('user_id', user.id)
        .maybeSingle();
      if (!error && wallet) {
        return {
          exists: true,
          id: wallet.id,
          balanceInr: wallet.balance_inr,
          transactions: wallet.wallet_transactions || [],
        } as T;
      }
    }
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(lsKey);
      if (saved) return JSON.parse(saved) as T;
    }
    return { exists: false, balanceInr: 0, transactions: [] } as T;
  }

  if (cleanPath === '/wallet/create' && method === 'POST') {
    const uid = user?.id || 'guest';
    const lsKey = `kalasetu_wallet_${uid}`;
    if (user) {
      const { data, error } = await supabase
        .from('wallets')
        .upsert({ user_id: user.id, balance_inr: 0 }, { onConflict: 'user_id' })
        .select()
        .single();
      if (!error && data) {
        return { exists: true, id: data.id, balanceInr: data.balance_inr, transactions: [] } as T;
      }
    }
    const created = { exists: true, balanceInr: 0, transactions: [] };
    if (typeof window !== 'undefined') localStorage.setItem(lsKey, JSON.stringify(created));
    return created as T;
  }

  if (cleanPath === '/wallet/topup' && method === 'POST') {
    const amount = Number(body.amountInr || 0);
    const uid = user?.id || 'guest';
    const email = (user?.email || '').toLowerCase();
    const lsKey = `kalasetu_wallet_${uid}`;
    if (typeof window !== 'undefined' && email) {
      try {
        const res = await fetch('/api/admin-wallet', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email,
            userId: uid,
            name: user?.user_metadata?.name || email.split('@')[0],
            amountInr: amount,
            type: 'CREDIT',
            note: body.note || 'Test Wallet Top-up',
            by: 'USER',
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.wallet) return data.wallet as T;
        }
      } catch {
        // fallback below
      }
    }
    if (user) {
      const { data: wallet } = await supabase
        .from('wallets')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      if (wallet) {
        const nextBal = wallet.balance_inr + amount;
        await supabase.from('wallets').update({ balance_inr: nextBal }).eq('id', wallet.id);
        await supabase.from('wallet_transactions').insert({
          wallet_id: wallet.id,
          type: 'CREDIT',
          amount_inr: amount,
          note: body.note || 'Test Wallet Top-up',
        });
        return { ok: true, balanceInr: nextBal } as T;
      }
    }
    if (typeof window !== 'undefined') {
      const cur = JSON.parse(localStorage.getItem(lsKey) || '{"exists":true,"balanceInr":0,"transactions":[]}');
      cur.exists = true;
      cur.balanceInr += amount;
      cur.transactions.unshift({
        id: `tx-${Date.now()}`,
        type: 'CREDIT',
        amount_inr: amount,
        note: body.note || 'Test Wallet Top-up',
        created_at: new Date().toISOString(),
      });
      localStorage.setItem(lsKey, JSON.stringify(cur));
      return cur as T;
    }
    return { ok: true } as T;
  }

  if (cleanPath === '/gift-cards/my' && method === 'GET') {
    const email = (user?.email || '').toLowerCase();
    if (email) {
      const { data, error } = await supabase
        .from('gift_cards')
        .select('*')
        .ilike('recipient_email', email)
        .order('created_at', { ascending: false });
      if (!error && data) return data as T;
    }
    if (typeof window !== 'undefined') {
      const all = JSON.parse(localStorage.getItem('kalasetu_gift_cards') || '[]');
      return (email ? all.filter((g: any) => g.recipient_email.toLowerCase() === email) : all) as T;
    }
    return [] as T;
  }

  if (cleanPath === '/gift-cards/redeem' && method === 'POST') {
    const code = String(body.code || '').trim().toUpperCase();
    const uid = user?.id || 'guest';
    const lsKey = `kalasetu_wallet_${uid}`;

    const { data: gc, error } = await supabase
      .from('gift_cards')
      .select('*')
      .eq('code', code)
      .maybeSingle();

    if (!error && gc) {
      if (gc.status === 'REDEEMED') throw new Error('This gift card has already been redeemed.');
      let { data: wallet } = await supabase.from('wallets').select('*').eq('user_id', uid).maybeSingle();
      if (!wallet) {
        const created = await supabase.from('wallets').insert({ user_id: uid, balance_inr: 0 }).select().single();
        wallet = created.data;
      }
      const nextBal = (wallet?.balance_inr || 0) + gc.amount_inr;
      await supabase.from('wallets').update({ balance_inr: nextBal }).eq('id', wallet!.id);
      await supabase.from('wallet_transactions').insert({
        wallet_id: wallet!.id,
        type: 'GIFT_CARD',
        amount_inr: gc.amount_inr,
        note: `Redeemed Gift Card ${gc.code}`,
      });
      await supabase
        .from('gift_cards')
        .update({ status: 'REDEEMED', redeemed_by: uid, redeemed_at: new Date().toISOString() })
        .eq('id', gc.id);
      return { ok: true, amountInr: gc.amount_inr, balanceInr: nextBal } as T;
    }

    if (typeof window !== 'undefined') {
      const all = JSON.parse(localStorage.getItem('kalasetu_gift_cards') || '[]');
      const idx = all.findIndex((g: any) => g.code.toUpperCase() === code);
      if (idx === -1) throw new Error('Gift card code not found.');
      if (all[idx].status === 'REDEEMED') throw new Error('Gift card already redeemed.');
      all[idx].status = 'REDEEMED';
      localStorage.setItem('kalasetu_gift_cards', JSON.stringify(all));

      const cur = JSON.parse(localStorage.getItem(lsKey) || '{"exists":true,"balanceInr":0,"transactions":[]}');
      cur.exists = true;
      cur.balanceInr += all[idx].amount_inr;
      cur.transactions.unshift({
        id: `tx-${Date.now()}`,
        type: 'GIFT_CARD',
        amount_inr: all[idx].amount_inr,
        note: `Redeemed Gift Card ${code}`,
        created_at: new Date().toISOString(),
      });
      localStorage.setItem(lsKey, JSON.stringify(cur));
      return { ok: true, amountInr: all[idx].amount_inr, balanceInr: cur.balanceInr } as T;
    }

    throw new Error('Gift card code not found.');
  }

  if (cleanPath === '/admin/gift-cards' && method === 'GET') {
    const { data, error } = await supabase
      .from('gift_cards')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) return data as T;
    if (typeof window !== 'undefined') {
      return JSON.parse(localStorage.getItem('kalasetu_gift_cards') || '[]') as T;
    }
    return [] as T;
  }

  if (cleanPath === '/admin/gift-cards' && method === 'POST') {
    const code = `KS-GIFT-${Math.random().toString(36).substring(2, 7).toUpperCase()}`;
    const card = {
      id: `gc-${Date.now()}`,
      code,
      recipient_email: String(body.recipientEmail || '').trim().toLowerCase(),
      amount_inr: Number(body.amountInr || 500),
      message: body.message || 'Warm wishes from TruKala!',
      status: 'ACTIVE',
      created_at: new Date().toISOString(),
    };
    const { data, error } = await supabase
      .from('gift_cards')
      .insert({
        code: card.code,
        recipient_email: card.recipient_email,
        amount_inr: card.amount_inr,
        message: card.message,
      })
      .select()
      .single();
    if (!error && data) return data as T;
    if (typeof window !== 'undefined') {
      const all = JSON.parse(localStorage.getItem('kalasetu_gift_cards') || '[]');
      all.unshift(card);
      localStorage.setItem('kalasetu_gift_cards', JSON.stringify(all));
    }
    return card as T;
  }

  if (cleanPath === '/admin/orders' && method === 'GET') {
    let storeAdminOrders: any[] = [];
    if (typeof window !== 'undefined') {
      try {
        const sr = await fetch('/api/orders-store', { cache: 'no-store' });
        if (sr.ok) {
          const sj = await sr.json();
          if (Array.isArray(sj?.sellerOrders)) storeAdminOrders = sj.sellerOrders;
        }
      } catch {
        // ignore
      }
    }
    const { data, error } = await supabase
      .from('seller_orders')
      .select('*, sellers(*), orders(*, payments(*)), order_items(*), shipments(*)')
      .order('created_at', { ascending: false });
    const dbAdminOrders =
      !error && data && data.length > 0
        ? data.map((so: any) => {
            const pay = Array.isArray(so.orders?.payments) ? so.orders.payments[0] : so.orders?.payments;
            const ship = Array.isArray(so.shipments) ? so.shipments[0] : so.shipments;
            return {
              id: so.id,
              orderId: so.order_id,
              subOrderNumber: so.sub_order_number,
              amountInr: so.amount_inr,
              status: so.status,
              createdAt: so.created_at,
              expectedDeliveryDate: so.orders?.expected_delivery_date || null,
              acceptedAt: so.accepted_at,
              packedAt: so.packed_at,
              deliveredAt: so.delivered_at,
              seller: mapSeller(so.sellers),
              items: (so.order_items || []).map((it: any) => ({
                id: it.id,
                productName: it.product_name,
                quantity: it.quantity,
                priceInr: it.price_inr,
              })),
              order: so.orders
                ? {
                    id: so.orders.id,
                    orderNumber: so.orders.order_number,
                    paymentStatus: so.orders.payment_status,
                    paymentMethod: pay?.method || (so.orders.payment_status === 'COD_PENDING' ? 'CASH_ON_DELIVERY' : 'ONLINE'),
                    gatewayReference: pay?.gateway_reference || null,
                    buyer: { name: so.orders.recipient_name, mobile: so.orders.recipient_mobile },
                    deliveryAddress: {
                      addressLine: so.orders.address_line,
                      city: so.orders.city,
                      state: so.orders.state,
                      pincode: so.orders.pincode,
                    },
                  }
                : null,
              shipment: ship
                ? {
                    trackingNumber: ship.tracking_number,
                    status: ship.status,
                    timeline: ship.timeline || [],
                  }
                : null,
            };
          })
        : [];
    const combinedAdmin = [...storeAdminOrders, ...dbAdminOrders];
    if (combinedAdmin.length > 0) {
      const seenAdmin = new Set<string>();
      const unique = combinedAdmin.filter((so: any) => {
        if (!so?.id || seenAdmin.has(so.id)) return false;
        seenAdmin.add(so.id);
        return true;
      });
      unique.sort((a: any, b: any) => {
        const diff = new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime();
        if (diff !== 0) return diff;
        return String(a?.id || '').localeCompare(String(b?.id || ''));
      });
      return unique as T;
    }
    return [
      {
        id: 'sample-so-1',
        subOrderNumber: 'KS101-A',
        amountInr: 4280,
        status: 'DELIVERED',
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
        acceptedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        packedAt: new Date(Date.now() - 86400000).toISOString(),
        deliveredAt: new Date().toISOString(),
        seller: SAMPLE_PRODUCTS[0].seller,
        items: [{ id: 'it-1', productName: 'Sambalpuri Pasapalli Cotton Saree', quantity: 1, priceInr: 4200 }],
        order: {
          orderNumber: 'KS101',
          paymentStatus: 'PAID',
          paymentMethod: 'TEST_UPI',
          gatewayReference: 'TEST_GW_101',
          buyer: { name: 'Ananya Mohanty', mobile: '9861000001' },
          deliveryAddress: { addressLine: 'Plot 14, Saheed Nagar', city: 'Bhubaneswar', state: 'Odisha', pincode: '751007' },
        },
        shipment: { trackingNumber: 'KSTC-KS101-A-4410', status: 'DELIVERED' },
      },
      {
        id: 'sample-so-2',
        subOrderNumber: 'KS101-B',
        amountInr: 1930,
        status: 'PENDING_ADMIN_VERIFY',
        createdAt: new Date().toISOString(),
        seller: SAMPLE_PRODUCTS[1].seller,
        items: [{ id: 'it-2', productName: 'Tree of Life Pattachitra Scroll', quantity: 1, priceInr: 1850 }],
        order: {
          orderNumber: 'KS101',
          paymentStatus: 'COD_PENDING',
          paymentMethod: 'CASH_ON_DELIVERY',
          gatewayReference: 'COD_101',
          buyer: { name: 'Ananya Mohanty', mobile: '9861000001' },
          deliveryAddress: { addressLine: 'Plot 14, Saheed Nagar', city: 'Bhubaneswar', state: 'Odisha', pincode: '751007' },
        },
        shipment: { trackingNumber: 'KSTC-KS101-B-8821', status: 'LABEL_CREATED' },
      },
    ] as T;
  }

  if (cleanPath.startsWith('/admin/orders/') && cleanPath.endsWith('/verify') && method === 'PATCH') {
    const id = cleanPath.split('/')[3];
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      if (typeof window !== 'undefined') {
        await fetch('/api/orders-store', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sellerOrderId: id,
            status: 'PLACED_AND_PAID',
            confirmPayment: Boolean(body.confirmPayment),
          }),
        });
      }
      return { ok: true } as T;
    }
    const { data: so, error } = await supabase
      .from('seller_orders')
      .update({ status: 'PLACED_AND_PAID' })
      .eq('id', id)
      .select('order_id')
      .single();
    checkErr(error);
    if (body.confirmPayment && so?.order_id) {
      await supabase.from('orders').update({ payment_status: 'PAID' }).eq('id', so.order_id);
      await supabase.from('payments').update({ status: 'PAID' }).eq('order_id', so.order_id);
    }
    return { ok: true } as T;
  }

  if (cleanPath.startsWith('/admin/orders/') && cleanPath.endsWith('/status') && method === 'PATCH') {
    const id = cleanPath.split('/')[3];
    const nextStatus = String(body.status || 'OUT_FOR_DELIVERY');
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
      if (typeof window !== 'undefined') {
        await fetch('/api/orders-store', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sellerOrderId: id,
            status: nextStatus,
            expectedDate: body.expectedDate,
            expectedDeliveryDate: body.expectedDate,
          }),
        });
      }
      return { ok: true } as T;
    }
    const patch: Record<string, any> = { status: nextStatus };
    if (nextStatus === 'DELIVERED') {
      patch.delivered_at = new Date().toISOString();
    }
    const { data: updatedSo, error } = await supabase
      .from('seller_orders')
      .update(patch)
      .eq('id', id)
      .select('order_id')
      .maybeSingle();
    checkErr(error);

    const parentOrderId = body.orderId || updatedSo?.order_id;
    if (body.expectedDate && parentOrderId) {
      await supabase
        .from('orders')
        .update({ expected_delivery_date: body.expectedDate })
        .eq('id', parentOrderId);
    }

    if (body.shipmentId) {
      const { data: ship } = await supabase
        .from('shipments')
        .select('timeline')
        .eq('id', body.shipmentId)
        .maybeSingle();
      const prevTimeline = Array.isArray(ship?.timeline) ? ship.timeline : [];
      const noteParts = [
        nextStatus.replaceAll('_', ' '),
        body.expectedDate ? `Expected Delivery: ${body.expectedDate}` : '',
      ].filter(Boolean);
      await supabase
        .from('shipments')
        .update({
          status: nextStatus,
          timeline: [
            ...prevTimeline,
            {
              status: nextStatus,
              note: noteParts.join(' · '),
              at: new Date().toISOString(),
            },
          ],
        })
        .eq('id', body.shipmentId);
    }
    return { ok: true } as T;
  }

  if (cleanPath === '/admin/returns' && method === 'GET') {
    const { data, error } = await supabase.from('returns').select('*, order_items(product_name)');
    if (!error && data) {
      return data.map((r: any) => ({
        id: r.id,
        reason: r.reason,
        buyerNote: r.buyer_note,
        deliveryPaidBy: r.delivery_paid_by,
        status: r.status,
        refundAmountInr: r.refund_amount_inr,
        orderItem: { product: { name: r.order_items?.product_name } },
      })) as T;
    }
    return [] as T;
  }

  if (cleanPath.startsWith('/admin/returns/') && method === 'PATCH') {
    const id = cleanPath.split('/')[3];
    const { error } = await supabase.from('returns').update({ status: body.status }).eq('id', id);
    if (error && error.code !== 'PGRST205') throw new Error(error.message);
    return { ok: true } as T;
  }

  if (cleanPath === '/admin/payouts' && method === 'GET') {
    const { data, error } = await supabase
      .from('payouts')
      .select('*, sellers(*), seller_orders(sub_order_number)');
    if (!error && data && data.length > 0) {
      return data.map((p: any) => ({
        id: p.id,
        grossInr: p.gross_inr,
        commissionInr: p.commission_inr,
        taxCollectedInr: p.tax_collected_inr,
        netPayableInr: p.net_payable_inr,
        status: p.status,
        seller: mapSeller(p.sellers),
        sellerOrder: { subOrderNumber: p.seller_orders?.sub_order_number },
      })) as T;
    }
    return [
      {
        id: 'sample-pay-1',
        grossInr: 4200,
        commissionInr: 630,
        taxCollectedInr: 21,
        netPayableInr: 3549,
        status: 'READY_FOR_PAYOUT',
        seller: SAMPLE_PRODUCTS[0].seller,
        sellerOrder: { subOrderNumber: 'KS101-A' },
      },
      {
        id: 'sample-pay-2',
        grossInr: 1850,
        commissionInr: 278,
        taxCollectedInr: 9,
        netPayableInr: 1563,
        status: 'ON_HOLD_RETURN_WINDOW',
        seller: SAMPLE_PRODUCTS[1].seller,
        sellerOrder: { subOrderNumber: 'KS101-B' },
      },
    ] as T;
  }

  if (cleanPath.startsWith('/admin/payouts/') && cleanPath.endsWith('/pay')) {
    const id = cleanPath.split('/')[3];
    const { error } = await supabase
      .from('payouts')
      .update({ status: 'PAID', bank_reference: body.bankReference, paid_on: new Date().toISOString() })
      .eq('id', id);
    checkErr(error);
    return { ok: true } as T;
  }

  if (cleanPath === '/admin/reports' && method === 'GET') {
    const [{ count: verifiedSellers }, { count: approvedProducts }, { data: orders }, { data: so }] =
      await Promise.all([
        supabase.from('sellers').select('*', { count: 'exact', head: true }).eq('status', 'VERIFIED'),
        supabase.from('products').select('*', { count: 'exact', head: true }).eq('status', 'APPROVED'),
        supabase.from('orders').select('total_inr').eq('payment_status', 'PAID'),
        supabase.from('seller_orders').select('commission_inr, tcs_inr'),
      ]);
    return {
      summary: {
        verifiedSellers: verifiedSellers || 0,
        approvedProducts: approvedProducts || 0,
        gmvInr: (orders || []).reduce((s: number, o: any) => s + o.total_inr, 0),
        totalCommissionInr: (so || []).reduce((s: number, x: any) => s + x.commission_inr, 0),
        totalTcsInr: (so || []).reduce((s: number, x: any) => s + x.tcs_inr, 0),
      },
      auditLogs: [],
    } as T;
  }

  return [] as T;
}
