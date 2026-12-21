import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';

interface EncryptedEnvelope {
  v: 1;
  iv: string;
  tag: string;
  data: string;
  updatedAt: number;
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

function getEncryptionKey(namespace: string): Buffer {
  const secret =
    process.env.ADMIN_OTP_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.ADMIN_PASSWORD ||
    'kalasetu-local-store-key';
  return crypto.createHash('sha256').update(`kalasetu-enc:${namespace}:${secret}`).digest();
}

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

export async function readEncryptedStore<T>(
  rowId: string,
): Promise<{ data: T; updatedAt: number } | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  try {
    const { data: row } = await withTimeout(
      Promise.resolve(
        supabase
          .from('site_settings')
          .select('promo_subtitle,updated_at')
          .eq('id', rowId)
          .maybeSingle(),
      ),
      3500,
      { data: null } as any,
    );
    if (!row?.promo_subtitle) return null;
    const env: EncryptedEnvelope = JSON.parse(row.promo_subtitle);
    if (!env || env.v !== 1 || !env.iv || !env.tag || !env.data) return null;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getEncryptionKey(rowId),
      Buffer.from(env.iv, 'base64'),
    );
    decipher.setAuthTag(Buffer.from(env.tag, 'base64'));
    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(env.data, 'base64')),
      decipher.final(),
    ]).toString('utf8');
    const parsed = JSON.parse(plaintext) as T;
    const updatedAt =
      Number(env.updatedAt || 0) || (row.updated_at ? new Date(row.updated_at).getTime() : 0);
    return { data: parsed, updatedAt };
  } catch {
    return null;
  }
}

export async function writeEncryptedStore<T>(
  rowId: string,
  data: T,
  updatedAt = Date.now(),
): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;
  try {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(rowId), iv);
    const plaintext = Buffer.from(JSON.stringify(data), 'utf8');
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    const env: EncryptedEnvelope = {
      v: 1,
      iv: iv.toString('base64'),
      tag: tag.toString('base64'),
      data: encrypted.toString('base64'),
      updatedAt,
    };
    const { error } = await withTimeout(
      Promise.resolve(
        supabase.from('site_settings').upsert({
          id: rowId,
          announcement_text: '',
          hero_slides: [],
          featured_categories: [],
          promo_title: 'encrypted_store',
          promo_subtitle: JSON.stringify(env),
          updated_at: new Date(updatedAt).toISOString(),
        }),
      ),
      4500,
      { error: { message: 'timeout' } } as any,
    );
    return !error;
  } catch {
    return false;
  }
}
