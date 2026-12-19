import { redisGet, redisSet } from '@/lib/redis';

const KEY = 'kalasetu:products_store';
const TTL_1_YEAR = 60 * 60 * 24 * 365;

let memProducts: any[] | null = null;
let cacheVersion = 1;

export function getProductsCacheVersion(): number {
  return cacheVersion;
}

export function bumpProductsCacheVersion() {
  cacheVersion += 1;
}

export async function readStoredProducts(): Promise<any[]> {
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memProducts = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return memProducts || [];
}

export async function writeStoredProducts(list: any[]): Promise<void> {
  memProducts = list;
  bumpProductsCacheVersion();
  await redisSet(KEY, JSON.stringify(list), TTL_1_YEAR).catch(() => undefined);
}
