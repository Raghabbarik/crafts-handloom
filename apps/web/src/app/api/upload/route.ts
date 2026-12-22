import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { isSafeStoragePath, validateImageUpload } from '@/lib/security';

export const dynamic = 'force-dynamic';

const MEDIA_BUCKET = 'kalasetu-media';

function getFirebaseConfig() {
  const bucket =
    process.env.FIREBASE_STORAGE_BUCKET ||
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    '';
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL || '';
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  if (!bucket) return null;
  return { bucket, clientEmail, privateKey };
}

async function getGoogleAccessToken(clientEmail: string, privateKey: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
  const claim = Buffer.from(
    JSON.stringify({
      iss: clientEmail,
      scope: 'https://www.googleapis.com/auth/devstorage.read_write',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  ).toString('base64url');
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(`${header}.${claim}`);
  const signature = signer.sign(privateKey, 'base64url');
  const jwt = `${header}.${claim}.${signature}`;

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`Firebase OAuth token failed (${tokenRes.status})`);
  }
  const tokenJson = await tokenRes.json();
  return tokenJson.access_token;
}

async function uploadToFirebaseStorage(
  objectPath: string,
  buffer: Buffer,
  contentType: string,
): Promise<string | null> {
  const cfg = getFirebaseConfig();
  if (!cfg) return null;

  const headers: Record<string, string> = { 'Content-Type': contentType };
  if (cfg.clientEmail && cfg.privateKey) {
    const accessToken = await getGoogleAccessToken(cfg.clientEmail, cfg.privateKey);
    headers.Authorization = `Bearer ${accessToken}`;
  }

  const downloadToken = crypto.randomUUID();
  const uploadUrl = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(
    cfg.bucket,
  )}/o?uploadType=media&name=${encodeURIComponent(objectPath)}`;

  const res = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      ...headers,
      'X-Goog-Meta-firebaseStorageDownloadTokens': downloadToken,
    },
    body: new Uint8Array(buffer),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Firebase Storage upload failed (${res.status}): ${errText}`);
  }

  const data = await res.json().catch(() => ({}));
  const token = data?.downloadTokens || downloadToken;
  return `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(
    cfg.bucket,
  )}/o/${encodeURIComponent(objectPath)}?alt=media&token=${encodeURIComponent(token)}`;
}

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

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const objectPath = `${rawFolder || 'general'}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${validation.ext}`;
    const contentType = file.type || 'image/jpeg';

    // Prefer Firebase Storage when FIREBASE_STORAGE_BUCKET is configured
    const fbCfg = getFirebaseConfig();
    if (fbCfg) {
      const fbUrl = await uploadToFirebaseStorage(objectPath, buffer, contentType);
      if (fbUrl) {
        return NextResponse.json({ ok: true, url: fbUrl, provider: 'firebase' });
      }
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      return NextResponse.json(
        { error: 'Neither Firebase Storage nor Supabase Storage is configured on the server.' },
        { status: 500 },
      );
    }

    const { error } = await supabase.storage.from(MEDIA_BUCKET).upload(objectPath, buffer, {
      contentType,
      cacheControl: '31536000',
      upsert: false,
    });

    if (error) {
      return NextResponse.json({ error: `Supabase upload failed: ${error.message}` }, { status: 500 });
    }

    const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(objectPath);
    return NextResponse.json({ ok: true, url: data.publicUrl, provider: 'supabase' });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to upload image.' },
      { status: 500 },
    );
  }
}
