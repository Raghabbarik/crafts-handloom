import fs from 'fs';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { readEncryptedStore, writeEncryptedStore } from '@/lib/encrypted-store';
import { redisGet, redisSet } from '@/lib/redis';

const KEY = 'kalasetu:products_store';
const ENC_ROW_ID = 'products_store_enc';
const TTL_1_YEAR = 60 * 60 * 24 * 365;

interface ProductsEnvelope {
  updatedAt: number;
  list: any[];
}

let memProducts: any[] | null = null;
let memUpdatedAt = 0;
let memFetchedAt = 0;
let cacheVersion = 1;

function getDiskPath(): string {
  return path.join(getDataDir(), 'products.json');
}

function readDisk(): ProductsEnvelope | null {
  try {
    const filePath = getDiskPath();
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return { updatedAt: 1, list: parsed };
    }
    if (parsed && Array.isArray(parsed.list)) {
      return { updatedAt: Number(parsed.updatedAt) || 1, list: parsed.list };
    }
  } catch {
    // ignore
  }
  return null;
}

function writeDisk(env: ProductsEnvelope): void {
  try {
    const filePath = getDiskPath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(env, null, 2), 'utf8');
  } catch {
    // ignore on read-only serverless fs
  }
}

export function getProductsCacheVersion(): number {
  return cacheVersion;
}

export function bumpProductsCacheVersion() {
  cacheVersion += 1;
}

export async function readStoredProducts(): Promise<any[]> {
  if (memProducts && Date.now() - memFetchedAt < 5000) {
    return memProducts;
  }
  let best: ProductsEnvelope | null = memProducts ? { updatedAt: memUpdatedAt, list: memProducts } : null;

  try {
    const [redisRaw, enc] = await Promise.all([
      redisGet(KEY).catch(() => null),
      readEncryptedStore<any[]>(ENC_ROW_ID).catch(() => null),
    ]);

    if (redisRaw) {
      try {
        const parsed = JSON.parse(redisRaw);
        const env: ProductsEnvelope | null = Array.isArray(parsed)
          ? { updatedAt: 1, list: parsed }
          : parsed && Array.isArray(parsed.list)
            ? { updatedAt: Number(parsed.updatedAt) || 1, list: parsed.list }
            : null;
        if (env && (!best || env.updatedAt >= best.updatedAt)) {
          best = env;
        }
      } catch {
        // ignore
      }
    }

    if (enc && Array.isArray(enc.data) && (!best || enc.updatedAt >= best.updatedAt)) {
      best = { updatedAt: enc.updatedAt, list: enc.data };
    }
  } catch {
    // ignore
  }

  const disk = readDisk();
  if (disk && (!best || disk.updatedAt > best.updatedAt)) {
    best = disk;
  }

  if (best) {
    memProducts = best.list;
    memUpdatedAt = best.updatedAt;
    memFetchedAt = Date.now();
    return best.list;
  }

  return memProducts || [];
}

export async function writeStoredProducts(list: any[]): Promise<void> {
  const now = Date.now();
  const env: ProductsEnvelope = { updatedAt: now, list };
  memProducts = list;
  memUpdatedAt = now;
  memFetchedAt = now;
  bumpProductsCacheVersion();
  writeDisk(env);

  await Promise.allSettled([
    redisSet(KEY, JSON.stringify(env), TTL_1_YEAR),
    writeEncryptedStore(ENC_ROW_ID, list, now),
  ]);
}
