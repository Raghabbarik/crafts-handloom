import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { redisGet, redisSet } from '@/lib/redis';
import {
  isSafeStoragePath,
  requireAdmin,
  validateImageUpload,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

const MEDIA_BUCKET = 'kalasetu-media';
const ADMIN_FOLDERS = ['admin', 'icons', 'logos'] as const;
const PUBLIC_GALLERY_FOLDER = 'public-gallery';
const GALLERY_CACHE_KEY = 'kalasetu:gallery_items';
const PUBLIC_GALLERY_CACHE_KEY = 'kalasetu:public_gallery_items';
const TTL_30_DAYS = 60 * 60 * 24 * 30;
const LIST_CACHE_TTL_MS = 1000 * 60 * 2; // 2-minute ultra-fast memory cache
const LIST_CACHE_REDIS_TTL = 600; // 10-minute Redis cache to eliminate >1000ms halts

const memGalleryListCache = new Map<string, { items: GalleryItem[]; expiresAt: number }>();

function invalidateGalleryCache(keyPrefix?: string) {
  if (!keyPrefix) {
    memGalleryListCache.clear();
    return;
  }
  for (const k of Array.from(memGalleryListCache.keys())) {
    if (k.startsWith(keyPrefix)) memGalleryListCache.delete(k);
  }
}

export interface GalleryItem {
  name: string;
  path: string;
  folder: string;
  url: string;
  createdAt: string;
  scope?: 'admin' | 'public-gallery' | 'seller' | 'buyer';
  ownerId?: string;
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

function sanitizeOwnerId(raw: string | null | undefined): string {
  return String(raw || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 80);
}

function getUserGalleryKey(scope: 'seller' | 'buyer', ownerId: string): string {
  return `kalasetu:user_gallery:${scope}:${ownerId}`;
}

async function readList(key: string): Promise<GalleryItem[]> {
  try {
    const raw = await redisGet(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // ignore
  }
  return [];
}

async function saveItemToKey(key: string, item: GalleryItem, limit = 200) {
  const current = await readList(key);
  const next = [item, ...current.filter((i) => i.url !== item.url)].slice(0, limit);
  await redisSet(key, JSON.stringify(next), TTL_30_DAYS).catch(() => undefined);
}

function isLiveWebsiteUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const u = url.trim();
  if (!u) return false;
  return (
    (u.startsWith('http://') || u.startsWith('https://')) &&
    !u.startsWith('/uploads/') &&
    !u.startsWith('/api/upload') &&
    !u.startsWith('/sample-media/')
  );
}

export async function GET(req: NextRequest) {
  const supabase = getSupabase();
  const folderParam = req.nextUrl.searchParams.get('folder') || '';
  const scopeParam = req.nextUrl.searchParams.get('scope') || '';
  const ownerId = sanitizeOwnerId(req.nextUrl.searchParams.get('ownerId'));
  const forceFresh = req.nextUrl.searchParams.get('fresh') === '1';

  const listCacheKey =
    scopeParam === 'seller' || scopeParam === 'buyer'
      ? `gal:list:${scopeParam}:${ownerId}`
      : folderParam === PUBLIC_GALLERY_FOLDER
        ? `gal:list:public-gallery`
        : `gal:list:admin:${folderParam || 'all'}`;

  if (!forceFresh) {
    const memHit = memGalleryListCache.get(listCacheKey);
    if (memHit && Date.now() < memHit.expiresAt) {
      return NextResponse.json(
        { items: memHit.items, cached: 'memory' },
        { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
      );
    }
    try {
      const redisHit = await redisGet(listCacheKey);
      if (redisHit) {
        const parsed = JSON.parse(redisHit);
        if (Array.isArray(parsed)) {
          memGalleryListCache.set(listCacheKey, {
            items: parsed,
            expiresAt: Date.now() + LIST_CACHE_TTL_MS,
          });
          return NextResponse.json(
            { items: parsed, cached: 'redis' },
            { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
          );
        }
      }
    } catch {
      // ignore cache read error
    }
  }

  // 1. STRICT ISOLATION FOR SELLER / BUYER PRIVATE GALLERIES
  // Sellers & buyers can ONLY ever see their own uploaded images — never admin images or other users' images.
  if (scopeParam === 'seller' || scopeParam === 'buyer') {
    if (!ownerId) {
      return NextResponse.json({ items: [] });
    }
    const cacheKey = getUserGalleryKey(scopeParam, ownerId);
    const storagePrefix = `${scopeParam}s/${ownerId}`;
    const byUrl = new Map<string, GalleryItem>();

    const saved = await readList(cacheKey);
    for (const item of saved) {
      if (isLiveWebsiteUrl(item.url)) {
        byUrl.set(item.url, item);
      }
    }

    if (supabase) {
      const { data, error } = await supabase.storage
        .from(MEDIA_BUCKET)
        .list(storagePrefix, { limit: 150, sortBy: { column: 'created_at', order: 'desc' } });
      if (!error && Array.isArray(data)) {
        for (const f of data) {
          if (!f.name || f.name.startsWith('.') || f.name.endsWith('.txt')) continue;
          const objectPath = `${storagePrefix}/${f.name}`;
          const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
          if (pub?.publicUrl && !byUrl.has(pub.publicUrl)) {
            byUrl.set(pub.publicUrl, {
              name: f.name,
              path: objectPath,
              folder: scopeParam,
              scope: scopeParam,
              ownerId,
              url: pub.publicUrl,
              createdAt: f.created_at || '',
            });
          }
        }
      }
    }

    const items = Array.from(byUrl.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || ''),
    );
    memGalleryListCache.set(listCacheKey, { items, expiresAt: Date.now() + LIST_CACHE_TTL_MS });
    redisSet(listCacheKey, JSON.stringify(items), LIST_CACHE_REDIS_TTL).catch(() => undefined);
    return NextResponse.json(
      { items },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
    );
  }

  // 2. DEDICATED PUBLIC GALLERY (/gallery page) — ONLY images explicitly added to public-gallery
  if (folderParam === PUBLIC_GALLERY_FOLDER) {
    const byUrl = new Map<string, GalleryItem>();
    const saved = await readList(PUBLIC_GALLERY_CACHE_KEY);
    for (const item of saved) {
      if (isLiveWebsiteUrl(item.url)) {
        byUrl.set(item.url, { ...item, folder: PUBLIC_GALLERY_FOLDER, scope: 'public-gallery' });
      }
    }

    if (supabase) {
      const { data, error } = await supabase.storage
        .from(MEDIA_BUCKET)
        .list(PUBLIC_GALLERY_FOLDER, { limit: 200, sortBy: { column: 'created_at', order: 'desc' } });
      if (!error && Array.isArray(data)) {
        for (const f of data) {
          if (!f.name || f.name.startsWith('.') || f.name.endsWith('.txt')) continue;
          const objectPath = `${PUBLIC_GALLERY_FOLDER}/${f.name}`;
          const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
          if (pub?.publicUrl && !byUrl.has(pub.publicUrl)) {
            byUrl.set(pub.publicUrl, {
              name: f.name,
              path: objectPath,
              folder: PUBLIC_GALLERY_FOLDER,
              scope: 'public-gallery',
              url: pub.publicUrl,
              createdAt: f.created_at || '',
            });
          }
        }
      }
    }

    const items = Array.from(byUrl.values()).sort((a, b) =>
      (b.createdAt || '').localeCompare(a.createdAt || ''),
    );
    memGalleryListCache.set(listCacheKey, { items, expiresAt: Date.now() + LIST_CACHE_TTL_MS });
    redisSet(listCacheKey, JSON.stringify(items), LIST_CACHE_REDIS_TTL).catch(() => undefined);
    return NextResponse.json(
      { items },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
    );
  }

  // 3. ADMIN MEDIA GALLERY (admin, icons, logos ONLY — excludes public-gallery, seller, buyer)
  const foldersToScan =
    folderParam && ADMIN_FOLDERS.includes(folderParam as any) ? [folderParam] : [...ADMIN_FOLDERS];

  const byUrl = new Map<string, GalleryItem>();

  const saved = await readList(GALLERY_CACHE_KEY);
  for (const item of saved) {
    if (
      ADMIN_FOLDERS.includes(item.folder as any) &&
      foldersToScan.includes(item.folder as any) &&
      isLiveWebsiteUrl(item.url)
    ) {
      byUrl.set(item.url, item);
    }
  }

  if (supabase) {
    await Promise.all(
      foldersToScan.map(async (folder) => {
        const { data, error } = await supabase.storage
          .from(MEDIA_BUCKET)
          .list(folder, { limit: 100, sortBy: { column: 'created_at', order: 'desc' } });
        if (error || !Array.isArray(data)) return;
        for (const f of data) {
          if (!f.name || f.name.startsWith('.') || f.name.endsWith('.txt')) continue;
          const objectPath = `${folder}/${f.name}`;
          const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
          if (pub?.publicUrl && !byUrl.has(pub.publicUrl)) {
            byUrl.set(pub.publicUrl, {
              name: f.name,
              path: objectPath,
              folder,
              scope: 'admin',
              url: pub.publicUrl,
              createdAt: f.created_at || '',
            });
          }
        }
      }),
    );

    if (!folderParam || folderParam === 'admin') {
      try {
        const { data: ss } = await supabase
          .from('site_settings')
          .select('hero_slides,featured_categories,updated_at')
          .eq('id', 'default')
          .maybeSingle();
        if (ss) {
          const ts = ss.updated_at || '';
          for (const sl of ss.hero_slides || []) {
            if (isLiveWebsiteUrl(sl?.image) && !byUrl.has(sl.image)) {
              byUrl.set(sl.image, {
                name: sl.title || 'Hero Slide',
                path: '',
                folder: 'admin',
                scope: 'admin',
                url: sl.image,
                createdAt: ts,
              });
            }
          }
          for (const cat of ss.featured_categories || []) {
            if (isLiveWebsiteUrl(cat?.image) && !byUrl.has(cat.image)) {
              byUrl.set(cat.image, {
                name: cat.label || 'Category',
                path: '',
                folder: 'admin',
                scope: 'admin',
                url: cat.image,
                createdAt: ts,
              });
            }
          }
        }
      } catch {
        // ignore
      }
    }
  }

  const items = Array.from(byUrl.values()).sort((a, b) =>
    (b.createdAt || '').localeCompare(a.createdAt || ''),
  );
  memGalleryListCache.set(listCacheKey, { items, expiresAt: Date.now() + LIST_CACHE_TTL_MS });
  redisSet(listCacheKey, JSON.stringify(items), LIST_CACHE_REDIS_TTL).catch(() => undefined);
  return NextResponse.json(
    { items },
    { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
  );
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get('content-type') || '';

    // Support adding an image by external URL (used by Admin Public Gallery & Seller My Gallery)
    if (contentType.includes('application/json')) {
      const body = await request.json();
      const rawUrl = String(body.url || '').trim();
      const title = String(body.name || body.title || 'Gallery Image').trim().slice(0, 120);
      const rawFolder = String(body.folder || 'admin').replace(/[^a-z0-9_-]/gi, '');
      const scope = String(body.scope || '');
      const ownerId = sanitizeOwnerId(body.ownerId);

      if (!isLiveWebsiteUrl(rawUrl)) {
        return NextResponse.json({ error: 'Please provide a valid https:// image URL.' }, { status: 400 });
      }

      if (scope === 'seller' || scope === 'buyer') {
        if (!ownerId) {
          return NextResponse.json({ error: 'Missing ownerId for private gallery.' }, { status: 400 });
        }
        const item: GalleryItem = {
          name: title,
          path: '',
          folder: scope,
          scope,
          ownerId,
          url: rawUrl,
          createdAt: new Date().toISOString(),
        };
        await saveItemToKey(getUserGalleryKey(scope, ownerId), item);
        return NextResponse.json({ ok: true, url: rawUrl, item });
      }

      if (rawFolder === PUBLIC_GALLERY_FOLDER) {
        const auth = requireAdmin(request as NextRequest, 'gallery');
        if (!auth.ok) return auth.response;
        const item: GalleryItem = {
          name: title,
          path: '',
          folder: PUBLIC_GALLERY_FOLDER,
          scope: 'public-gallery',
          url: rawUrl,
          createdAt: new Date().toISOString(),
        };
        await saveItemToKey(PUBLIC_GALLERY_CACHE_KEY, item);
        invalidateGalleryCache('gal:list:public-gallery');
        await redisSet('gal:list:public-gallery', '', 1).catch(() => undefined);
        return NextResponse.json({ ok: true, url: rawUrl, item });
      }

      const auth = requireAdmin(request as NextRequest, 'gallery');
      if (!auth.ok) return auth.response;
      const folder = ADMIN_FOLDERS.includes(rawFolder as any) ? rawFolder : 'admin';
      const item: GalleryItem = {
        name: title,
        path: '',
        folder,
        scope: 'admin',
        url: rawUrl,
        createdAt: new Date().toISOString(),
      };
      await saveItemToKey(GALLERY_CACHE_KEY, item);
      invalidateGalleryCache('gal:list:admin');
      await redisSet('gal:list:admin:all', '', 1).catch(() => undefined);
      return NextResponse.json({ ok: true, url: rawUrl, item });
    }

    // Multipart file upload
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const rawFolder = String(formData.get('folder') || 'admin').replace(/[^a-z0-9_-]/gi, '');
    const scope = String(formData.get('scope') || '');
    const ownerId = sanitizeOwnerId(String(formData.get('ownerId') || ''));
    const customTitle = String(formData.get('title') || '').trim();

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }
    const validation = validateImageUpload(file);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ error: 'Supabase Storage not configured' }, { status: 500 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const ext = validation.ext;

    let objectPath: string;
    let cacheKey: string;
    let resolvedFolder: string;
    let resolvedScope: GalleryItem['scope'];

    if (scope === 'seller' || scope === 'buyer' || rawFolder === 'seller' || rawFolder === 'buyer') {
      const userScope: 'seller' | 'buyer' =
        scope === 'buyer' || rawFolder === 'buyer' ? 'buyer' : 'seller';
      const effectiveOwner = ownerId || 'shared-unassigned';
      objectPath = `${userScope}s/${effectiveOwner}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      cacheKey = getUserGalleryKey(userScope, effectiveOwner);
      resolvedFolder = userScope;
      resolvedScope = userScope;
    } else if (rawFolder === PUBLIC_GALLERY_FOLDER) {
      const auth = requireAdmin(request as NextRequest, 'gallery');
      if (!auth.ok) return auth.response;
      objectPath = `${PUBLIC_GALLERY_FOLDER}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      cacheKey = PUBLIC_GALLERY_CACHE_KEY;
      resolvedFolder = PUBLIC_GALLERY_FOLDER;
      resolvedScope = 'public-gallery';
    } else {
      const auth = requireAdmin(request as NextRequest, 'gallery');
      if (!auth.ok) return auth.response;
      const folder = ADMIN_FOLDERS.includes(rawFolder as any) ? rawFolder : 'admin';
      objectPath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      cacheKey = GALLERY_CACHE_KEY;
      resolvedFolder = folder;
      resolvedScope = 'admin';
    }

    const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(objectPath, buffer, {
      contentType: file.type || 'image/jpeg',
      cacheControl: '31536000',
      upsert: false,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const { data: pub } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
    const item: GalleryItem = {
      name: customTitle || file.name || objectPath.split('/').pop() || objectPath,
      path: objectPath,
      folder: resolvedFolder,
      scope: resolvedScope,
      ...(ownerId ? { ownerId } : {}),
      url: pub.publicUrl,
      createdAt: new Date().toISOString(),
    };
    await saveItemToKey(cacheKey, item);
    invalidateGalleryCache();
    redisSet(`gal:list:${resolvedScope === 'public-gallery' ? 'public-gallery' : resolvedScope === 'admin' ? 'admin:all' : `${resolvedScope}:${ownerId || 'shared-unassigned'}`}`, '', 1).catch(() => undefined);

    return NextResponse.json({ ok: true, url: pub.publicUrl, item });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Upload failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const pathParam = req.nextUrl.searchParams.get('path') || '';
  const urlParam = req.nextUrl.searchParams.get('url') || '';
  const scopeParam = req.nextUrl.searchParams.get('scope') || '';
  const folderParam = req.nextUrl.searchParams.get('folder') || '';
  const ownerId = sanitizeOwnerId(req.nextUrl.searchParams.get('ownerId'));

  if (pathParam && !isSafeStoragePath(pathParam)) {
    return NextResponse.json({ error: 'Invalid file path.' }, { status: 400 });
  }

  let cacheKey = GALLERY_CACHE_KEY;
  if ((scopeParam === 'seller' || scopeParam === 'buyer') && ownerId) {
    // Only allow deleting paths inside the owner's own folder
    if (pathParam && !pathParam.startsWith(`${scopeParam}s/${ownerId}/`)) {
      return NextResponse.json({ error: 'Not allowed to delete another user file.' }, { status: 403 });
    }
    cacheKey = getUserGalleryKey(scopeParam, ownerId);
  } else {
    const auth = requireAdmin(req, 'gallery');
    if (!auth.ok) return auth.response;
    if (folderParam === PUBLIC_GALLERY_FOLDER || pathParam.startsWith(`${PUBLIC_GALLERY_FOLDER}/`)) {
      cacheKey = PUBLIC_GALLERY_CACHE_KEY;
    }
  }

  const saved = await readList(cacheKey);
  const next = saved.filter((i) => (urlParam ? i.url !== urlParam : i.path !== pathParam));
  await redisSet(cacheKey, JSON.stringify(next), TTL_30_DAYS).catch(() => undefined);
  invalidateGalleryCache();

  if (pathParam) {
    const supabase = getSupabase();
    if (supabase) {
      await supabase.storage.from(MEDIA_BUCKET).remove([pathParam]).catch(() => undefined);
    }
  }
  return NextResponse.json({ ok: true });
}
