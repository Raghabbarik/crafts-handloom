import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getDataDir } from '@/lib/data-dir';
import { redisGet, redisSet } from '@/lib/redis';
import { DEFAULT_SITE_SETTINGS, SiteSettingsConfig } from '@/lib/site-settings';

export const dynamic = 'force-dynamic';

const KEY = 'kalasetu:site_settings';
const TTL_30_DAYS = 60 * 60 * 24 * 30;
const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, 'site-settings.json');

async function readSiteSettings(): Promise<SiteSettingsConfig> {
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      return { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(raw) };
    }
  } catch {
    // fall through
  }
  try {
    const fileRaw = await readFile(DATA_FILE, 'utf8');
    return { ...DEFAULT_SITE_SETTINGS, ...JSON.parse(fileRaw) };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

async function writeSiteSettings(next: SiteSettingsConfig): Promise<void> {
  const payload = JSON.stringify(next, null, 2);
  await redisSet(KEY, payload, TTL_30_DAYS).catch(() => undefined);
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(DATA_FILE, payload, 'utf8');
  } catch {
    // ignore read-only fs errors
  }
}

function normalizeImageUrl(url?: string): string {
  if (!url) return '';
  if (url.startsWith('/uploads/')) {
    return `/api/upload?file=${encodeURIComponent(url.replace(/^\/uploads\//, ''))}`;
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
    heroSlides: (s.heroSlides || []).map((sl) => ({ ...sl, image: normalizeImageUrl(sl.image) })),
    featuredCategories: (s.featuredCategories || []).map((c) => ({
      ...c,
      image: normalizeImageUrl(c.image),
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
    return NextResponse.json({ ok: true, settings: next });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to save site settings' },
      { status: 500 },
    );
  }
}
