import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { readEncryptedStore, writeEncryptedStore } from '@/lib/encrypted-store';
import { redisGet, redisSet } from '@/lib/redis';
import { hashSellerPassword, verifySellerPassword } from '@/lib/sellers-store';

const KEY = 'kalasetu:buyers_auth';
const SUPABASE_ROW_ID = 'buyers_auth_enc';
const TTL_1_YEAR = 60 * 60 * 24 * 365;
const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, 'buyers.json');

export interface BuyerAuthRecord {
  id: string;
  email: string;
  name: string;
  mobile?: string;
  passwordHash: string;
  updatedAt: string;
}

function parseBuyerStore(raw: string): { list: BuyerAuthRecord[]; updatedAt: number } | null {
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

export async function readBuyers(): Promise<BuyerAuthRecord[]> {
  let redisEntry: { list: BuyerAuthRecord[]; updatedAt: number } | null = null;
  try {
    const raw = await redisGet(KEY);
    if (raw) redisEntry = parseBuyerStore(raw);
  } catch {
    // fall through
  }

  const dbRaw = await readEncryptedStore<BuyerAuthRecord[]>(SUPABASE_ROW_ID);
  const dbEntry =
    dbRaw && Array.isArray(dbRaw.data) ? { list: dbRaw.data, updatedAt: dbRaw.updatedAt } : null;

  let best: { list: BuyerAuthRecord[]; updatedAt: number } | null = null;
  if (redisEntry && dbEntry) {
    best = redisEntry.updatedAt >= dbEntry.updatedAt ? redisEntry : dbEntry;
  } else {
    best = dbEntry || redisEntry;
  }

  if (best && best.list.length > 0) {
    if (!redisEntry || (dbEntry && dbEntry.updatedAt > redisEntry.updatedAt)) {
      redisSet(KEY, JSON.stringify({ updatedAt: best.updatedAt, list: best.list }), TTL_1_YEAR).catch(
        () => undefined,
      );
    }
    return best.list;
  }

  try {
    const fileRaw = await readFile(DATA_FILE, 'utf8');
    const fileEntry = parseBuyerStore(fileRaw);
    if (fileEntry) return fileEntry.list;
  } catch {
    // file does not exist yet
  }
  return [];
}

export async function writeBuyers(
  list: BuyerAuthRecord[],
): Promise<{ redis: boolean; database: boolean }> {
  const updatedAt = Date.now();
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

export async function upsertBuyerPassword(
  email: string,
  password: string,
  name?: string,
  mobile?: string,
) {
  const cleanEmail = email.trim().toLowerCase();
  const list = await readBuyers();
  const idx = list.findIndex((b) => b.email.toLowerCase() === cleanEmail);
  const passwordHash = hashSellerPassword(password);
  const record: BuyerAuthRecord = {
    id: idx >= 0 ? list[idx].id : `buyer-${Date.now()}`,
    email: cleanEmail,
    name: name || (idx >= 0 ? list[idx].name : cleanEmail.split('@')[0]),
    mobile: mobile !== undefined ? mobile.trim() : idx >= 0 ? list[idx].mobile || '' : '',
    passwordHash,
    updatedAt: new Date().toISOString(),
  };
  if (idx >= 0) list[idx] = record;
  else list.unshift(record);
  await writeBuyers(list);
  return record;
}

export async function verifyBuyerLogin(email: string, password: string) {
  const cleanEmail = email.trim().toLowerCase();
  const list = await readBuyers();
  const found = list.find((b) => b.email.toLowerCase() === cleanEmail);
  if (!found || !verifySellerPassword(password, found.passwordHash)) {
    return null;
  }
  return {
    id: found.id,
    email: found.email,
    name: found.name,
    mobile: found.mobile || '',
  };
}
