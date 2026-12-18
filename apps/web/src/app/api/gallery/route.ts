import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

const MEDIA_BUCKET = 'kalasetu-media';
const FOLDERS = ['admin', 'icons', 'logos', 'seller', 'buyer'] as const;

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('placeholder')) return null;
  return createClient(url, key);
}

export async function GET(req: NextRequest) {
  const supabase = getSupabase();
  if (!supabase) {
    return NextResponse.json({ items: [] });
  }

  const folderParam = req.nextUrl.searchParams.get('folder');
  const foldersToScan =
    folderParam && FOLDERS.includes(folderParam as any) ? [folderParam] : [...FOLDERS];

  const items: Array<{
    name: string;
    path: string;
    folder: string;
    url: string;
    createdAt: string;
  }> = [];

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
        if (pub?.publicUrl) {
          items.push({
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

  items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const rawFolder = String(formData.get('folder') || 'admin').replace(/[^a-z0-9_-]/gi, '');
    const folder = rawFolder || 'admin';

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
    return NextResponse.json({
      ok: true,
      url: pub.publicUrl,
      item: {
        name: objectPath.split('/').pop() || objectPath,
        path: objectPath,
        folder,
        url: pub.publicUrl,
        createdAt: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Upload failed' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const pathParam = req.nextUrl.searchParams.get('path');
  if (!pathParam) {
    return NextResponse.json({ error: 'Missing path' }, { status: 400 });
  }
  const supabase = getSupabase();
  if (!supabase) {
    return NextResponse.json({ error: 'Supabase Storage not configured' }, { status: 500 });
  }
  const { error } = await supabase.storage.from(MEDIA_BUCKET).remove([pathParam]);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
