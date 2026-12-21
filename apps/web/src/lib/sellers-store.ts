import crypto from 'crypto';
import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { readEncryptedStore, writeEncryptedStore } from '@/lib/encrypted-store';
import { redisGet, redisSet } from '@/lib/redis';

const KEY = 'kalasetu:registered_sellers';
const SUPABASE_ROW_ID = 'sellers_store_enc';
const TTL_1_YEAR = 60 * 60 * 24 * 365;
const MEM_SELLERS_TTL_MS = 1000 * 60; // 1-minute fast cache to prevent >1000ms halts
const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, 'sellers.json');

let memSellersCache: { data: any[]; updatedAt: number; expiresAt: number } | null = null;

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

function parseSellerStore(raw: string): { list: any[]; updatedAt: number } | null {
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

export async function readSellers(): Promise<any[]> {
  if (memSellersCache && Date.now() < memSellersCache.expiresAt) {
    return memSellersCache.data;
  }

  let redisEntry: { list: any[]; updatedAt: number } | null = null;
  try {
    const raw = await redisGet(KEY);
    if (raw) redisEntry = parseSellerStore(raw);
  } catch {
    // fall through
  }

  const dbRaw = await readEncryptedStore<any[]>(SUPABASE_ROW_ID);
  const dbEntry =
    dbRaw && Array.isArray(dbRaw.data) ? { list: dbRaw.data, updatedAt: dbRaw.updatedAt } : null;

  let best: { list: any[]; updatedAt: number } | null = null;
  if (redisEntry && dbEntry) {
    best = redisEntry.updatedAt >= dbEntry.updatedAt ? redisEntry : dbEntry;
  } else {
    best = dbEntry || redisEntry;
  }

  if (best && best.list.length > 0) {
    memSellersCache = {
      data: best.list,
      updatedAt: best.updatedAt,
      expiresAt: Date.now() + MEM_SELLERS_TTL_MS,
    };
    if (!redisEntry || (dbEntry && dbEntry.updatedAt > redisEntry.updatedAt)) {
      redisSet(KEY, JSON.stringify({ updatedAt: best.updatedAt, list: best.list }), TTL_1_YEAR).catch(
        () => undefined,
      );
    }
    return best.list;
  }

  try {
    const fileRaw = await readFile(DATA_FILE, 'utf8');
    const fileEntry = parseSellerStore(fileRaw);
    if (fileEntry) {
      memSellersCache = {
        data: fileEntry.list,
        updatedAt: fileEntry.updatedAt,
        expiresAt: Date.now() + MEM_SELLERS_TTL_MS,
      };
      return fileEntry.list;
    }
  } catch {
    // file does not exist yet
  }
  return [];
}

export async function writeSellers(list: any[]): Promise<{ redis: boolean; database: boolean }> {
  const updatedAt = Date.now();
  memSellersCache = { data: list, updatedAt, expiresAt: Date.now() + MEM_SELLERS_TTL_MS };
  const payload = JSON.stringify({ updatedAt, list }, null, 2);
  const [redisSaved, dbSaved] = await Promise.all([
    redisSet(KEY, payload, TTL_1_YEAR).catch(() => false),
    writeEncryptedStore(SUPABASE_ROW_ID, list, updatedAt).catch(() => false),
  ]);
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(DATA_FILE, payload, 'utf8');
  } catch {
    // ignore read-only fs errors
  }
  return { redis: redisSaved, database: dbSaved };
}
