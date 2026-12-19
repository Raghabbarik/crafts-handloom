import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isSafeStoragePath, validateImageUpload } from '@/lib/security';

export const dynamic = 'force-dynamic';

const MEDIA_BUCKET = 'kalasetu-media';

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const rawFolder = String(formData.get('folder') || 'general')
      .replace(/[^a-z0-9_/-]/gi, '')
      .replace(/\/+/g, '/')
      .replace(/^\/|\/$/g, '');

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }
    if (!isSafeStoragePath(rawFolder)) {
      return NextResponse.json({ error: 'Invalid upload folder path.' }, { status: 400 });
    }
    const validation = validateImageUpload(file);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error }, { status: 400 });
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: 'Supabase Storage is not configured on the server.' },
        { status: 500 },
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const objectPath = `${rawFolder || 'general'}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${validation.ext}`;

    const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(objectPath, buffer, {
      contentType: file.type || 'image/jpeg',
      cacheControl: '31536000',
      upsert: false,
    });

    if (error) {
      return NextResponse.json({ error: `Supabase upload failed: ${error.message}` }, { status: 500 });
    }

    const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
    return NextResponse.json({ ok: true, url: data.publicUrl });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to upload image to Supabase Storage.' },
      { status: 500 },
    );
  }
}
