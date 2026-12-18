import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { redisGet, redisSet } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const MEDIA_BUCKET = 'kalasetu-media';
const FOLDERS = ['admin', 'icons', 'logos'] as const;
const GALLERY_CACHE_KEY = 'kalasetu:gallery_items';
const TTL_30_DAYS = 60 * 60 * 24 * 30;

interface GalleryItem {
  name: string;
  path: string;
  folder: string;
  url: string;
  createdAt: string;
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

async function readSavedGallery(): Promise<GalleryItem[]> {
  try {
    const raw = await redisGet(GALLERY_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {
    // ignore
  }
  return [];
}

async function saveGalleryItem(item: GalleryItem) {
  const current = await readSavedGallery();
  const next = [item, ...current.filter((i) => i.url !== item.url)].slice(0, 200);
  await redisSet(GALLERY_CACHE_KEY, JSON.stringify(next), TTL_30_DAYS).catch(() => undefined);
}

function isLiveWebsiteUrl(url?: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const u = url.trim();
  if (!u) return false;
  return !u.startsWith('/uploads/') && !u.startsWith('/api/upload') && !u.startsWith('/sample-media/');
}

export async function GET(req: NextRequest) {
  const supabase = getSupabase();
  const folderParam = req.nextUrl.searchParams.get('folder');
  const foldersToScan =
    folderParam && FOLDERS.includes(folderParam as any) ? [folderParam] : [...FOLDERS];

  const byUrl = new Map<string, GalleryItem>();

  // 1. Saved gallery items from Redis (instant & works even when Storage list() is restricted by RLS)
  const saved = await readSavedGallery();
  for (const item of saved) {
    if (
      FOLDERS.includes(item.folder as any) &&
      foldersToScan.includes(item.folder as any) &&
      isLiveWebsiteUrl(item.url)
    ) {
      byUrl.set(item.url, item);
    }
  }

  if (supabase) {
    // 2. Scan Supabase Storage folders (admin, icons, logos)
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
              url: pub.publicUrl,
              createdAt: f.created_at || '',
            });
          }
        }
      }),
    );

    // 3. Also include live website Hero & Category images from site_settings (only when scanning 'all' or 'admin')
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
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const rawFolder = String(formData.get('folder') || 'admin').replace(/[^a-z0-9_-]/gi, '');
    const folder = FOLDERS.includes(rawFolder as any) ? rawFolder : 'admin';

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ error: 'Supabase Storage not configured' }, { status: 500 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const ext = file.name.split('.').pop()?.replace(/[^a-z0-9]/gi, '') || 'jpg';
    const objectPath = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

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
      name: file.name || objectPath.split('/').pop() || objectPath,
      path: objectPath,
      folder,
      url: pub.publicUrl,
      createdAt: new Date().toISOString(),
    };
    await saveGalleryItem(item);

    return NextResponse.json({ ok: true, url: pub.publicUrl, item });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Upload failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const pathParam = req.nextUrl.searchParams.get('path') || '';
  const urlParam = req.nextUrl.searchParams.get('url') || '';

  const saved = await readSavedGallery();
  const next = saved.filter((i) => (urlParam ? i.url !== urlParam : i.path !== pathParam));
  await redisSet(GALLERY_CACHE_KEY, JSON.stringify(next), TTL_30_DAYS).catch(() => undefined);

  if (pathParam) {
    const supabase = getSupabase();
    if (supabase) {
      await supabase.storage.from(MEDIA_BUCKET).remove([pathParam]).catch(() => undefined);
    }
  }
  return NextResponse.json({ ok: true });
}
