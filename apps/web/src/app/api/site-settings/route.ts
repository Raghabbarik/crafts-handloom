import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { redisGet, redisSet } from '@/lib/redis';
import { requireAdmin, stripDangerousKeys } from '@/lib/security';
import {
  DEFAULT_AD_ROTATION,
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TRUST_ITEMS,
  SiteSettingsConfig,
} from '@/lib/site-settings';

export const dynamic = 'force-dynamic';

const KEY = 'kalasetu:site_settings';
const TTL_30_DAYS = 60 * 60 * 24 * 30;
const MEM_CACHE_TTL_MS = 1000 * 60 * 15; // 15-minute ultra-fast memory cache

let memSettingsCache: { data: StoredSiteSettings; expiresAt: number } | null = null;
let bgRefreshInFlight = false;

async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

interface StoredSiteSettings extends SiteSettingsConfig {
  updatedAt?: number;
}

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('placeholder')) return null;
  return createClient(url, key);
}

function rowToSettings(row: any): StoredSiteSettings {
  return {
    announcementText: row.announcement_text || DEFAULT_SITE_SETTINGS.announcementText,
    heroSlides:
      Array.isArray(row.hero_slides) && row.hero_slides.length > 0
        ? row.hero_slides
        : DEFAULT_SITE_SETTINGS.heroSlides,
    featuredCategories:
      Array.isArray(row.featured_categories) && row.featured_categories.length > 0
        ? row.featured_categories
        : DEFAULT_SITE_SETTINGS.featuredCategories,
    promoTitle: row.promo_title || DEFAULT_SITE_SETTINGS.promoTitle,
    promoSubtitle: row.promo_subtitle || DEFAULT_SITE_SETTINGS.promoSubtitle,
    trustItems: DEFAULT_TRUST_ITEMS,
    ads: [],
    updatedAt: row.updated_at ? new Date(row.updated_at).getTime() : 0,
  };
}

async function fetchFromRemoteStores(): Promise<StoredSiteSettings> {
  let redisData: StoredSiteSettings | null = null;
  try {
    const raw = await withTimeout(redisGet(KEY), 700, null);
    if (raw) {
      redisData = { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }

  let dbData: StoredSiteSettings | null = null;
  const supabase = getSupabase();
  if (supabase) {
    try {
      const [{ data }, { data: extras }, { data: certRow }] = await withTimeout(
        Promise.all([
          supabase.from('site_settings').select('*').eq('id', 'default').maybeSingle(),
          supabase.from('site_settings').select('hero_slides,featured_categories,promo_title,promo_subtitle').eq('id', 'ads_and_trust').maybeSingle(),
          supabase.from('site_settings').select('hero_slides,featured_categories').eq('id', 'certifications').maybeSingle(),
        ]),
        4500,
        [{ data: null }, { data: null }, { data: null }] as any,
      );
      if (data) {
        dbData = rowToSettings(data);
        if (extras) {
          if (Array.isArray(extras.hero_slides)) dbData.ads = extras.hero_slides;
          if (Array.isArray(extras.featured_categories) && extras.featured_categories.length > 0) {
            dbData.trustItems = extras.featured_categories;
          }
          if (extras.promo_title !== undefined && extras.promo_title !== null && extras.promo_title !== '') {
            const parsedOpacity = Number(extras.promo_title);
            if (!Number.isNaN(parsedOpacity)) dbData.heroOverlayOpacity = parsedOpacity;
          }
          if (extras.promo_subtitle && typeof extras.promo_subtitle === 'string') {
            try {
              const parsedFooter = JSON.parse(extras.promo_subtitle);
              if (parsedFooter && typeof parsedFooter === 'object') {
                dbData.footer = { ...DEFAULT_FOOTER_CONFIG, ...parsedFooter };
                if (typeof parsedFooter.logoUrl === 'string' && parsedFooter.logoUrl.trim()) {
                  dbData.logoUrl = parsedFooter.logoUrl.trim();
                }
              }
            } catch {
              // ignore non-json
            }
          }
        }
        if (certRow) {
          if (Array.isArray(certRow.hero_slides)) dbData.certifications = certRow.hero_slides;
          if (certRow.featured_categories && !Array.isArray(certRow.featured_categories)) {
            dbData.adRotation = { ...DEFAULT_AD_ROTATION, ...certRow.featured_categories };
          }
        }
      }
    } catch {
      // ignore
    }
  }

  const resolved =
    redisData && dbData
      ? (redisData.updatedAt || 0) >= (dbData.updatedAt || 0)
        ? redisData
        : dbData
      : dbData || redisData || null;

  // NEVER cache empty DEFAULT_SITE_SETTINGS in memory or Redis when DB was unreachable!
  // Otherwise a transient cold start hides all deployed hero & category images for 15 minutes.
  if (resolved) {
    memSettingsCache = { data: resolved, expiresAt: Date.now() + MEM_CACHE_TTL_MS };
    if (dbData) {
      redisSet(KEY, JSON.stringify(resolved), TTL_30_DAYS).catch(() => undefined);
    }
    return resolved;
  }
  return DEFAULT_SITE_SETTINGS;
}

async function readSiteSettings(forceFresh = false): Promise<StoredSiteSettings> {
  // 1. Always serve warm in-memory cache immediately (<2ms)
  if (!forceFresh && memSettingsCache) {
    if (Date.now() < memSettingsCache.expiresAt) {
      return memSettingsCache.data;
    }
    // Stale-while-revalidate: refresh in background without delaying this HTTP response
    if (!bgRefreshInFlight) {
      bgRefreshInFlight = true;
      fetchFromRemoteStores().finally(() => {
        bgRefreshInFlight = false;
      });
    }
    return memSettingsCache.data;
  }

  // 2. Cold boot: try Redis quickly first (<600ms) before falling back to bounded remote fetch
  if (!forceFresh) {
    try {
      const raw = await withTimeout(redisGet(KEY), 500, null);
      if (raw) {
        const parsed = { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(raw) };
        memSettingsCache = { data: parsed, expiresAt: Date.now() + MEM_CACHE_TTL_MS };
        return parsed;
      }
    } catch {
      // ignore
    }
  }

  return fetchFromRemoteStores();
}

async function writeSiteSettings(next: StoredSiteSettings): Promise<string | null> {
  const payload = JSON.stringify(next);
  memSettingsCache = { data: next, expiresAt: Date.now() + MEM_CACHE_TTL_MS };
  await redisSet(KEY, payload, TTL_30_DAYS).catch(() => undefined);

  const supabase = getSupabase();
  if (supabase) {
    const { error } = await supabase.from('site_settings').upsert(
      {
        id: 'default',
        announcement_text: next.announcementText,
        hero_slides: next.heroSlides,
        featured_categories: next.featuredCategories,
        promo_title: next.promoTitle,
        promo_subtitle: next.promoSubtitle,
        updated_at: new Date(next.updatedAt || Date.now()).toISOString(),
      },
      { onConflict: 'id' },
    );
    if (error) {
      return error.message;
    }
    await supabase
      .from('site_settings')
      .upsert(
        {
          id: 'ads_and_trust',
          announcement_text: 'ads_and_trust',
          promo_title: String(next.heroOverlayOpacity ?? 88),
          promo_subtitle: JSON.stringify({
            ...(next.footer || DEFAULT_FOOTER_CONFIG),
            logoUrl: next.logoUrl || '',
          }),
          hero_slides: next.ads || [],
          featured_categories: next.trustItems || DEFAULT_TRUST_ITEMS,
          updated_at: new Date(next.updatedAt || Date.now()).toISOString(),
        },
        { onConflict: 'id' },
      )
      .then(() => undefined);
    await supabase
      .from('site_settings')
      .upsert(
        {
          id: 'certifications',
          announcement_text: 'certifications',
          hero_slides: next.certifications || [],
          featured_categories: next.adRotation || DEFAULT_AD_ROTATION,
          updated_at: new Date(next.updatedAt || Date.now()).toISOString(),
        },
        { onConflict: 'id' },
      )
      .then(() => undefined);
  }
  return null;
}

function sanitizeImageUrl(url?: string): string {
  if (!url) return '';
  if (
    url.startsWith('/uploads/') ||
    url.startsWith('/api/upload') ||
    url.startsWith('/sample-media/')
  ) {
    return '';
  }
  return url;
}

function findDefaultSubs(slug: string, label: string) {
  const sLower = (slug || '').toLowerCase();
  const lLower = (label || '').toLowerCase();
  const match = DEFAULT_SITE_SETTINGS.featuredCategories.find(
    (d) =>
      d.slug.toLowerCase() === sLower ||
      (lLower && d.label.toLowerCase().includes(lLower.split(' ')[0])) ||
      (sLower && d.slug.toLowerCase().includes(sLower.split('-')[0])),
  );
  return match?.subcategories || [];
}

function normalizeSettings(s: SiteSettingsConfig): SiteSettingsConfig {
  return {
    logoUrl: sanitizeImageUrl(s.logoUrl) || '/icons/icon-192.svg',
    announcementText: s.announcementText ?? '',
    promoTitle: s.promoTitle,
    promoSubtitle: s.promoSubtitle,
    heroOverlayOpacity:
      typeof s.heroOverlayOpacity === 'number' ? s.heroOverlayOpacity : 88,
    trustItems:
      Array.isArray(s.trustItems) && s.trustItems.length > 0
        ? s.trustItems
        : DEFAULT_TRUST_ITEMS,
    ads: Array.isArray(s.ads) ? s.ads : [],
    adRotation: {
      ...DEFAULT_AD_ROTATION,
      ...(s.adRotation || {}),
    },
    certifications: Array.isArray(s.certifications)
      ? s.certifications.map((c) => ({ ...c, imageUrl: sanitizeImageUrl(c.imageUrl) }))
      : [],
    footer: {
      ...DEFAULT_FOOTER_CONFIG,
      ...(s.footer || {}),
      backgroundImage: sanitizeImageUrl(s.footer?.backgroundImage),
    },
    heroSlides: (s.heroSlides || []).map((sl) => ({ ...sl, image: sanitizeImageUrl(sl.image) })),
    featuredCategories: (s.featuredCategories || []).map((c) => ({
      ...c,
      image: sanitizeImageUrl(c.image),
      subcategories:
        Array.isArray(c.subcategories) && c.subcategories.length > 0
          ? c.subcategories
          : findDefaultSubs(c.slug, c.label),
    })),
  };
}

export async function GET(req: NextRequest) {
  const forceFresh = req.nextUrl.searchParams.get('fresh') === '1';
  const settings = normalizeSettings(await readSiteSettings(forceFresh));
  return NextResponse.json(settings, {
    headers: {
      'Cache-Control': forceFresh
        ? 'no-store'
        : 'public, s-maxage=120, stale-while-revalidate=300',
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, 'site-editor');
  if (!auth.ok) return auth.response;

  try {
    const body = stripDangerousKeys(await req.json());
    const current = await readSiteSettings(true);
    const next: StoredSiteSettings = {
      logoUrl: body.logoUrl !== undefined ? String(body.logoUrl) : current.logoUrl || '/icons/icon-192.svg',
      announcementText: body.announcementText ?? current.announcementText,
      heroSlides:
        Array.isArray(body.heroSlides) && body.heroSlides.length > 0
          ? body.heroSlides
          : current.heroSlides,
      featuredCategories:
        Array.isArray(body.featuredCategories) && body.featuredCategories.length > 0
          ? body.featuredCategories
          : current.featuredCategories,
      promoTitle: body.promoTitle ?? current.promoTitle,
      promoSubtitle: body.promoSubtitle ?? current.promoSubtitle,
      heroOverlayOpacity:
        typeof body.heroOverlayOpacity === 'number'
          ? body.heroOverlayOpacity
          : current.heroOverlayOpacity,
      trustItems: Array.isArray(body.trustItems) ? body.trustItems : current.trustItems,
      ads: Array.isArray(body.ads) ? body.ads : current.ads,
      adRotation: body.adRotation
        ? { ...DEFAULT_AD_ROTATION, ...(current.adRotation || {}), ...body.adRotation }
        : current.adRotation || DEFAULT_AD_ROTATION,
      certifications: Array.isArray(body.certifications)
        ? body.certifications
        : current.certifications || [],
      footer: body.footer
        ? { ...DEFAULT_FOOTER_CONFIG, ...(current.footer || {}), ...body.footer }
        : current.footer || DEFAULT_FOOTER_CONFIG,
      updatedAt: Date.now(),
    };
    const dbWarning = await writeSiteSettings(next);
    return NextResponse.json({
      ok: true,
      settings: normalizeSettings(next),
      ...(dbWarning ? { dbWarning } : {}),
    });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to save site settings' },
      { status: 500 },
    );
  }
}
