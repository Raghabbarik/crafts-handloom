import crypto from 'crypto';
import { createClient } from '@supabase/supabase-js';
import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { redisGet, redisSet } from '@/lib/redis';
import { safeEqual } from '@/lib/security';

const KEY = 'kalasetu:admin_accounts';
const SUPABASE_ROW_ID = 'admin_accounts_enc';
const TTL_1_YEAR = 60 * 60 * 24 * 365;
const DATA_FILE = path.join(getDataDir(), 'admin-accounts.json');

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

function getEncryptionKey(): Buffer {
  const secret =
    process.env.ADMIN_OTP_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.ADMIN_PASSWORD ||
    'kalasetu-local-admin-accounts-key';
  return crypto.createHash('sha256').update(`kalasetu-admin-store:${secret}`).digest();
}

function encryptAccounts(list: AdminAccountRecord[], updatedAt: number): EncryptedEnvelope {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(list), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    v: 1,
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: encrypted.toString('base64'),
    updatedAt,
  };
}

function decryptAccounts(env: any): { list: AdminAccountRecord[]; updatedAt: number } | null {
  try {
    if (!env || env.v !== 1 || !env.iv || !env.tag || !env.data) return null;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getEncryptionKey(),
      Buffer.from(env.iv, 'base64'),
    );
    decipher.setAuthTag(Buffer.from(env.tag, 'base64'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(env.data, 'base64')),
      decipher.final(),
    ]).toString('utf8');
    const parsed = JSON.parse(decrypted);
    if (!Array.isArray(parsed)) return null;
    return { list: parsed, updatedAt: Number(env.updatedAt || 0) };
  } catch {
    return null;
  }
}

async function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms))]);
}

export const ADMIN_SECTION_OPTIONS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'ads', label: 'Ads & Offers' },
  { key: 'gallery', label: 'Media & Public Gallery' },
  { key: 'gift-cards', label: 'Gift Cards & Wallets' },
  { key: 'buyers', label: 'Registered Buyers' },
  { key: 'sellers', label: 'Verify Sellers' },
  { key: 'messages', label: 'Message Sellers' },
  { key: 'products', label: 'Approve Stories' },
  { key: 'orders', label: 'All Orders' },
  { key: 'problems', label: 'Problems' },
  { key: 'returns', label: 'Returns & Refunds' },
  { key: 'payouts', label: 'Payouts' },
  { key: 'reviews', label: 'Buyer Reviews' },
  { key: 'buyer-analytics', label: 'Buyer Analytics' },
  { key: 'email-campaigns', label: 'Email Campaigns' },
  { key: 'admin-profile', label: 'Admin Profile' },
  { key: 'ai-agent', label: 'AI Health & Agent' },
  { key: 'site-editor', label: 'Public Site Editor' },
  { key: 'system-health', label: 'System Health & APIs' },
  { key: 'payment-settings', label: 'Payment Controls' },
] as const;

export const ALL_ADMIN_SECTION_KEYS: string[] = ADMIN_SECTION_OPTIONS.map((s) => s.key);

export interface AdminAccountRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  roleLabel: string;
  allowedSections?: string[];
  isPrimary?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface SafeAdminAccount {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  isPrimary: boolean;
  allowedSections: string[];
}

export function hashAdminPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyAdminPasswordHash(password: string, stored: string): boolean {
  const [salt, hash] = String(stored || '').split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
  } catch {
    return false;
  }
}

function parseStoredList(raw: string): { list: AdminAccountRecord[]; updatedAt: number } | null {
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return { list: parsed, updatedAt: 0 };
    if (parsed && Array.isArray(parsed.list)) {
      return { list: parsed.list, updatedAt: Number(parsed.updatedAt || 0) };
    }
  } catch {
    // ignore
  }
  return null;
}

export async function readAdminAccounts(): Promise<AdminAccountRecord[]> {
  let redisEntry: { list: AdminAccountRecord[]; updatedAt: number } | null = null;
  try {
    const raw = await redisGet(KEY);
    if (raw) redisEntry = parseStoredList(raw);
  } catch {
    // fall through
  }

  // Always check encrypted Supabase backup on serverless cold reads or if Redis is empty
  let dbEntry: { list: AdminAccountRecord[]; updatedAt: number } | null = null;
  const supabase = getSupabase();
  if (supabase) {
    try {
      const { data } = await withTimeout(
        Promise.resolve(
          supabase
            .from('site_settings')
            .select('promo_subtitle,updated_at')
            .eq('id', SUPABASE_ROW_ID)
            .maybeSingle(),
        ),
        3500,
        { data: null } as any,
      );
      if (data?.promo_subtitle) {
        const env = JSON.parse(data.promo_subtitle);
        dbEntry = decryptAccounts(env);
        if (dbEntry && !dbEntry.updatedAt && data.updated_at) {
          dbEntry.updatedAt = new Date(data.updated_at).getTime();
        }
      }
    } catch {
      // fall through
    }
  }

  // Choose the newest non-null copy between Redis and encrypted Supabase backup
  let best: { list: AdminAccountRecord[]; updatedAt: number } | null = null;
  if (redisEntry && dbEntry) {
    best = redisEntry.updatedAt >= dbEntry.updatedAt ? redisEntry : dbEntry;
  } else {
    best = dbEntry || redisEntry;
  }

  if (best) {
    // Keep Redis warm if DB was newer or Redis missed
    if (!redisEntry || (dbEntry && dbEntry.updatedAt > redisEntry.updatedAt)) {
      redisSet(KEY, JSON.stringify({ updatedAt: best.updatedAt, list: best.list }), TTL_1_YEAR).catch(
        () => undefined,
      );
    }
    return best.list;
  }

  try {
    const fileRaw = await readFile(DATA_FILE, 'utf8');
    const fileEntry = parseStoredList(fileRaw);
    if (fileEntry) return fileEntry.list;
  } catch {
    // ignore
  }
  return [];
}

export async function writeAdminAccounts(
  list: AdminAccountRecord[],
): Promise<{ redis: boolean; database: boolean }> {
  const updatedAt = Date.now();
  const payload = JSON.stringify({ updatedAt, list }, null, 2);

  const redisSaved = await redisSet(KEY, payload, TTL_1_YEAR).catch(() => false);

  let dbSaved = false;
  const supabase = getSupabase();
  if (supabase) {
    try {
      const envelope = encryptAccounts(list, updatedAt);
      const { error } = await withTimeout(
        Promise.resolve(
          supabase.from('site_settings').upsert({
            id: SUPABASE_ROW_ID,
            announcement_text: '',
            hero_slides: [],
            featured_categories: [],
            promo_title: 'encrypted_admin_store',
            promo_subtitle: JSON.stringify(envelope),
            updated_at: new Date(updatedAt).toISOString(),
          }),
        ),
        4500,
        { error: { message: 'timeout' } } as any,
      );
      if (!error) dbSaved = true;
    } catch {
      dbSaved = false;
    }
  }

  try {
    await mkdir(path.dirname(DATA_FILE), { recursive: true });
    await writeFile(DATA_FILE, payload, 'utf8');
  } catch {
    // ignore read-only fs on serverless
  }

  return { redis: redisSaved, database: dbSaved };
}

function normalizeSections(sections?: string[]): string[] {
  if (!Array.isArray(sections) || sections.length === 0) return ['dashboard'];
  const valid = new Set(ALL_ADMIN_SECTION_KEYS);
  const filtered = sections.filter((s) => typeof s === 'string' && valid.has(s));
  return filtered.length > 0 ? Array.from(new Set(filtered)) : ['dashboard'];
}

export async function findAdminByCredentials(
  email: string,
  password: string,
): Promise<SafeAdminAccount | null> {
  const cleanEmail = email.trim().toLowerCase();
  const primaryEmail = (process.env.ADMIN_EMAIL || 'rraghabbarik@gmail.com').trim().toLowerCase();
  const primaryPass = process.env.ADMIN_PASSWORD || '';

  if (primaryPass && safeEqual(cleanEmail, primaryEmail) && safeEqual(password, primaryPass)) {
    return {
      id: 'admin-primary',
      name: 'Raghab Barik (Primary Admin)',
      email: primaryEmail,
      roleLabel: 'Super Admin',
      isPrimary: true,
      allowedSections: ['*'],
    };
  }

  const list = await readAdminAccounts();
  const matched = list.find((a) => safeEqual(a.email.toLowerCase(), cleanEmail));
  if (matched && verifyAdminPasswordHash(password, matched.passwordHash)) {
    return {
      id: matched.id,
      name: matched.name,
      email: matched.email,
      roleLabel:
        matched.roleLabel && matched.roleLabel !== 'Admin'
          ? matched.roleLabel
          : 'Sub-Admin',
      isPrimary: false,
      allowedSections: normalizeSections(matched.allowedSections),
    };
  }

  return null;
}

export async function findAdminByEmail(email: string): Promise<SafeAdminAccount | null> {
  const cleanEmail = email.trim().toLowerCase();
  const primaryEmail = (process.env.ADMIN_EMAIL || 'rraghabbarik@gmail.com').trim().toLowerCase();
  if (safeEqual(cleanEmail, primaryEmail)) {
    return {
      id: 'admin-primary',
      name: 'Raghab Barik (Primary Admin)',
      email: primaryEmail,
      roleLabel: 'Super Admin',
      isPrimary: true,
      allowedSections: ['*'],
    };
  }
  const list = await readAdminAccounts();
  const matched = list.find((a) => a.email.toLowerCase() === cleanEmail);
  if (!matched) return null;
  return {
    id: matched.id,
    name: matched.name,
    email: matched.email,
    roleLabel:
      matched.roleLabel && matched.roleLabel !== 'Admin'
        ? matched.roleLabel
        : 'Sub-Admin',
    isPrimary: false,
    allowedSections: normalizeSections(matched.allowedSections),
  };
}
