import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { redisGet, redisSet } from '@/lib/redis';

const KEY = 'kalasetu:payment_settings';
const TTL_30_DAYS = 60 * 60 * 24 * 30;
const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, 'payment-settings.json');

export interface PaymentSettings {
  onlineEnabled: boolean;
  codEnabled: boolean;
  razorpayKeyId: string;
  razorpayKeySecret: string;
  mode: 'TEST' | 'LIVE';
}

export async function getPaymentSettings(): Promise<PaymentSettings> {
  const defaults: PaymentSettings = {
    onlineEnabled: true,
    codEnabled: true,
    razorpayKeyId: process.env.RAZORPAY_KEY_ID || 'rzp_test_TxJ87ji7k95ncJ',
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || 'sDn86f6zHqhRx7Fjg4TA1DD5',
    mode: 'TEST',
  };
  try {
    const raw = await redisGet(KEY);
    if (raw) return { ...defaults, ...JSON.parse(raw) };
  } catch {
    // fall through
  }
  try {
    const fileRaw = await readFile(DATA_FILE, 'utf8');
    return { ...defaults, ...JSON.parse(fileRaw) };
  } catch {
    return defaults;
  }
}

export async function savePaymentSettings(next: PaymentSettings): Promise<void> {
  const payload = JSON.stringify(next, null, 2);
  await redisSet(KEY, payload, TTL_30_DAYS).catch(() => undefined);
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(DATA_FILE, payload, 'utf8');
  } catch {
    // ignore read-only fs errors
  }
}
