import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { redisGet, redisSet } from '@/lib/redis';
import { DEFAULT_SITE_SETTINGS, SiteSettingsConfig } from '@/lib/site-settings';

export const dynamic = 'force-dynamic';

const KEY = 'kalasetu:site_settings';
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

function rowToSettings(row: any): SiteSettingsConfig {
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
  };
}

async function readSiteSettings(): Promise<SiteSettingsConfig> {
  // 1. Try Supabase database first so deployed app always reflects database state
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data } = await supabase
        .from('site_settings')
        .select('*')
        .eq('id', 'default')
        .maybeSingle();
      if (data) {
        const mapped = rowToSettings(data);
        await redisSet(KEY, JSON.stringify(mapped), TTL_30_DAYS).catch(() => undefined);
        return mapped;
      }
    } catch {
      // fall through to Redis
    }
  }

  // 2. Fallback to Redis cache
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      return { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // fall through
  }

  return DEFAULT_SITE_SETTINGS;
}

async function writeSiteSettings(next: SiteSettingsConfig): Promise<void> {
  const payload = JSON.stringify(next);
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
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' },
    );
    if (error) {
      throw new Error(`Supabase site_settings save failed: ${error.message}`);
    }
  }
}

function sanitizeImageUrl(url?: string): string {
  if (!url) return '';
  // Reject ephemeral local /uploads/ or /api/upload?file= paths that don't exist in cloud deployments
  if (url.startsWith('/uploads/') || url.startsWith('/api/upload')) {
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
    ...s,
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

export async function GET() {
  const settings = normalizeSettings(await readSiteSettings());
  return NextResponse.json(settings);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const current = await readSiteSettings();
    const next: SiteSettingsConfig = {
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
    };
    await writeSiteSettings(next);
    return NextResponse.json({ ok: true, settings: normalizeSettings(next) });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to save site settings' },
      { status: 500 },
    );
  }
}
