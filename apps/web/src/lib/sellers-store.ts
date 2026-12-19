import crypto from 'crypto';
import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { redisGet, redisSet } from '@/lib/redis';

const KEY = 'kalasetu:registered_sellers';
const TTL_30_DAYS = 60 * 60 * 24 * 30;
const MEM_SELLERS_TTL_MS = 1000 * 60; // 1-minute fast cache to prevent >1000ms halts
const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, 'sellers.json');

let memSellersCache: { data: any[]; expiresAt: number } | null = null;

export function hashSellerPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifySellerPassword(password: string, storedHash?: string): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function sanitizeSeller<T extends Record<string, any>>(s: T): Omit<T, 'passwordHash'> {
  const copy = { ...s };
  delete (copy as any).passwordHash;
  return copy;
}

export async function readSellers(): Promise<any[]> {
  if (memSellersCache && Date.now() < memSellersCache.expiresAt) {
    return memSellersCache.data;
  }
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        memSellersCache = { data: parsed, expiresAt: Date.now() + MEM_SELLERS_TTL_MS };
        return parsed;
      }
    }
  } catch {
    // fall through to disk
  }
  try {
    const fileRaw = await readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(fileRaw);
    if (Array.isArray(parsed)) {
      memSellersCache = { data: parsed, expiresAt: Date.now() + MEM_SELLERS_TTL_MS };
      return parsed;
    }
  } catch {
    // file does not exist yet
  }
  return [];
}

export async function writeSellers(list: any[]): Promise<void> {
  memSellersCache = { data: list, expiresAt: Date.now() + MEM_SELLERS_TTL_MS };
  const payload = JSON.stringify(list, null, 2);
  await redisSet(KEY, payload, TTL_30_DAYS).catch(() => undefined);
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(DATA_FILE, payload, 'utf8');
  } catch {
    // ignore read-only fs errors
  }
}
