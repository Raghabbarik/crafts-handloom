import crypto from 'crypto';
import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { redisGet, redisSet } from '@/lib/redis';
import { safeEqual } from '@/lib/security';

const KEY = 'kalasetu:admin_accounts';
const TTL_30_DAYS = 60 * 60 * 24 * 30;
const DATA_FILE = path.join(getDataDir(), 'admin-accounts.json');

export const ADMIN_SECTION_OPTIONS = [
  { key: 'dashboard', label: 'Dashboard' },
  { key: 'ads', label: 'Ads & Offers' },
  { key: 'gallery', label: 'Media & Public Gallery' },
  { key: 'gift-cards', label: 'Gift Cards & Wallets' },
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

export async function readAdminAccounts(): Promise<AdminAccountRecord[]> {
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fall through
  }
  try {
    const fileRaw = await readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(fileRaw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // ignore
  }
  return [];
}

export async function writeAdminAccounts(list: AdminAccountRecord[]): Promise<void> {
  const payload = JSON.stringify(list, null, 2);
  await redisSet(KEY, payload, TTL_30_DAYS).catch(() => undefined);
  try {
    await mkdir(path.dirname(DATA_FILE), { recursive: true });
    await writeFile(DATA_FILE, payload, 'utf8');
  } catch {
    // ignore read-only fs on serverless
  }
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
      roleLabel: matched.roleLabel || 'Admin',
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
    roleLabel: matched.roleLabel || 'Admin',
    isPrimary: false,
    allowedSections: normalizeSections(matched.allowedSections),
  };
}
