import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { redisGet, redisSet } from '@/lib/redis';

const KEY = 'kalasetu:payment_settings';
const TTL_30_DAYS = 60 * 60 * 24 * 30;
const MEM_CACHE_MS = 15_000;
const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, 'payment-settings.json');
let memCache: { value: PaymentSettings; expiresAt: number } | null = null;

export interface PaymentSettings {
  onlineEnabled: boolean;
  codEnabled: boolean;
  razorpayKeyId: string;
  razorpayKeySecret: string;
  mode: 'TEST' | 'LIVE';
}

export async function getPaymentSettings(): Promise<PaymentSettings> {
  if (memCache && Date.now() < memCache.expiresAt) {
    return memCache.value;
  }
  const defaults: PaymentSettings = {
    onlineEnabled: true,
    codEnabled: true,
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || '',
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
    mode: 'TEST',
  };
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      const merged = { ...defaults, ...JSON.parse(raw) };
      memCache = { value: merged, expiresAt: Date.now() + MEM_CACHE_MS };
      return merged;
    }
  } catch {
    // fall through
  }
  try {
    const fileRaw = await readFile(DATA_FILE, 'utf8');
    const merged = { ...defaults, ...JSON.parse(fileRaw) };
    memCache = { value: merged, expiresAt: Date.now() + MEM_CACHE_MS };
    return merged;
  } catch {
    memCache = { value: defaults, expiresAt: Date.now() + MEM_CACHE_MS };
    return defaults;
  }
}

export async function savePaymentSettings(next: PaymentSettings): Promise<void> {
  memCache = { value: next, expiresAt: Date.now() + MEM_CACHE_MS };
  const payload = JSON.stringify(next, null, 2);
  await redisSet(KEY, payload, TTL_30_DAYS).catch(() => undefined);
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(DATA_FILE, payload, 'utf8');
  } catch {
    // ignore read-only fs errors
  }
}
