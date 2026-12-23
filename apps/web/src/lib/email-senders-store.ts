import fs from 'fs';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { readEncryptedStore, writeEncryptedStore } from '@/lib/encrypted-store';
import { redisGet, redisSet } from '@/lib/redis';

const KEY = 'kalasetu:email_senders_store';
const ENC_ROW_ID = 'email_senders_enc';
const TTL_1_YEAR = 60 * 60 * 24 * 365;

export interface EmailSenderAccount {
  id: string;
  label: string;
  companyName: string;
  email: string;
  appPassword: string;
  isDefault: boolean;
  createdAt: string;
}

interface SendersEnvelope {
  updatedAt: number;
  list: EmailSenderAccount[];
}

let memSenders: EmailSenderAccount[] | null = null;
let memUpdatedAt = 0;

function getDiskPath(): string {
  return path.join(getDataDir(), 'email-senders.json');
}

function readDisk(): SendersEnvelope | null {
  try {
    const filePath = getDiskPath();
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return { updatedAt: 1, list: parsed };
    if (parsed && Array.isArray(parsed.list)) {
      return { updatedAt: Number(parsed.updatedAt) || 1, list: parsed.list };
    }
  } catch {
    // ignore
  }
  return null;
}

function writeDisk(env: SendersEnvelope): void {
  try {
    const filePath = getDiskPath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(filePath, JSON.stringify(env, null, 2), 'utf8');
  } catch {
    // ignore
  }
}

export async function readEmailSenders(): Promise<EmailSenderAccount[]> {
  let best: SendersEnvelope | null = memSenders
    ? { updatedAt: memUpdatedAt, list: memSenders }
    : null;

  try {
    const [redisRaw, enc] = await Promise.all([
      redisGet(KEY).catch(() => null),
      readEncryptedStore<EmailSenderAccount[]>(ENC_ROW_ID).catch(() => null),
    ]);

    if (redisRaw) {
      try {
        const parsed = JSON.parse(redisRaw);
        const env: SendersEnvelope | null = Array.isArray(parsed)
          ? { updatedAt: 1, list: parsed }
          : parsed && Array.isArray(parsed.list)
            ? { updatedAt: Number(parsed.updatedAt) || 1, list: parsed.list }
            : null;
        if (env && (!best || env.updatedAt >= best.updatedAt)) best = env;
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
  if (disk && (!best || disk.updatedAt > best.updatedAt)) best = disk;

  if (best) {
    memSenders = best.list;
    memUpdatedAt = best.updatedAt;
    return best.list;
  }
  return memSenders || [];
}

export async function writeEmailSenders(list: EmailSenderAccount[]): Promise<void> {
  const now = Date.now();
  const env: SendersEnvelope = { updatedAt: now, list };
  memSenders = list;
  memUpdatedAt = now;
  writeDisk(env);
  await Promise.allSettled([
    redisSet(KEY, JSON.stringify(env), TTL_1_YEAR),
    writeEncryptedStore(ENC_ROW_ID, list, now),
  ]);
}

export async function resolveEmailSender(senderId?: string): Promise<{
  companyName: string;
  email: string;
  appPassword: string;
} | null> {
  const list = await readEmailSenders();
  const chosen =
    (senderId && list.find((s) => s.id === senderId)) ||
    list.find((s) => s.isDefault) ||
    list[0];
  if (!chosen) return null;
  return {
    companyName: chosen.companyName || 'KalaSetu',
    email: chosen.email,
    appPassword: chosen.appPassword,
  };
}
