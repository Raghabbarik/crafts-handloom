import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { redisGet, redisSet } from '@/lib/redis';
import { hashSellerPassword, verifySellerPassword } from '@/lib/sellers-store';

const KEY = 'kalasetu:buyers_auth';
const TTL_30_DAYS = 60 * 60 * 24 * 30;
const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, 'buyers.json');

export interface BuyerAuthRecord {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  updatedAt: string;
}

export async function readBuyers(): Promise<BuyerAuthRecord[]> {
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fall through
  }
  try {
    const fileRaw = await readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(fileRaw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // file does not exist yet
  }
  return [];
}

export async function writeBuyers(list: BuyerAuthRecord[]): Promise<void> {
  const payload = JSON.stringify(list, null, 2);
  await redisSet(KEY, payload, TTL_30_DAYS).catch(() => undefined);
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(DATA_FILE, payload, 'utf8');
  } catch {
    // ignore read-only fs errors
  }
}

export async function upsertBuyerPassword(email: string, password: string, name?: string) {
  const cleanEmail = email.trim().toLowerCase();
  const list = await readBuyers();
  const idx = list.findIndex((b) => b.email.toLowerCase() === cleanEmail);
  const passwordHash = hashSellerPassword(password);
  const record: BuyerAuthRecord = {
    id: idx >= 0 ? list[idx].id : `buyer-${Date.now()}`,
    email: cleanEmail,
    name: name || (idx >= 0 ? list[idx].name : cleanEmail.split('@')[0]),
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
  };
}
