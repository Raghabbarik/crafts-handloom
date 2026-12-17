import Redis from 'ioredis';

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const memoryStore = new Map<string, MemoryEntry>();
let redisClient: Redis | null = null;
let redisAvailable = false;
let connectPromise: Promise<boolean> | null = null;

async function ensureRedis(): Promise<Redis | null> {
  if (redisClient && redisAvailable) return redisClient;
  if (connectPromise) {
    const ok = await connectPromise;
    return ok ? redisClient : null;
  }

  const url = process.env.REDIS_URL || 'redis://127.0.0.1:6379';
  connectPromise = new Promise<boolean>((resolve) => {
    try {
      const client = new Redis(url, {
        maxRetriesPerRequest: 1,
        connectTimeout: 800,
        lazyConnect: true,
        retryStrategy: () => null,
      });
      client.on('ready', () => {
        redisAvailable = true;
      });
      client.on('error', () => {
        redisAvailable = false;
      });
      client.on('end', () => {
        redisAvailable = false;
      });
      redisClient = client;
      client
        .connect()
        .then(() => {
          redisAvailable = true;
          resolve(true);
        })
        .catch(() => {
          redisAvailable = false;
          resolve(false);
        });
    } catch {
      redisAvailable = false;
      resolve(false);
    }
  });

  const ok = await connectPromise;
  connectPromise = null;
  return ok ? redisClient : null;
}

function cleanExpiredMemory(key: string) {
  const entry = memoryStore.get(key);
  if (entry && Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return entry;
}

export async function redisSet(key: string, value: string, ttlSeconds: number): Promise<void> {
  const client = await ensureRedis();
  if (client && redisAvailable) {
    try {
      await client.set(key, value, 'EX', ttlSeconds);
      return;
    } catch {
      // fall through to memoryStore
    }
  }
  memoryStore.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export async function redisGet(key: string): Promise<string | null> {
  const client = await ensureRedis();
  if (client && redisAvailable) {
    try {
      return await client.get(key);
    } catch {
      // fall through
    }
  }
  const entry = cleanExpiredMemory(key);
  return entry ? entry.value : null;
}

export async function redisDel(key: string): Promise<void> {
  const client = await ensureRedis();
  if (client && redisAvailable) {
    try {
      await client.del(key);
    } catch {
      // ignore
    }
  }
  memoryStore.delete(key);
}

export async function redisTtl(key: string): Promise<number> {
  const client = await ensureRedis();
  if (client && redisAvailable) {
    try {
      return await client.ttl(key);
    } catch {
      // fall through
    }
  }
  const entry = cleanExpiredMemory(key);
  if (!entry) return -2;
  return Math.max(0, Math.ceil((entry.expiresAt - Date.now()) / 1000));
}

export async function checkRateLimit(
  bucketKey: string,
  maxAttempts = 5,
  windowSeconds = 180,
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const client = await ensureRedis();
  if (client && redisAvailable) {
    try {
      const count = await client.incr(bucketKey);
      if (count === 1) {
        await client.expire(bucketKey, windowSeconds);
      }
      const ttl = await client.ttl(bucketKey);
      return {
        allowed: count <= maxAttempts,
        remaining: Math.max(0, maxAttempts - count),
        retryAfterSeconds: ttl > 0 ? ttl : windowSeconds,
      };
    } catch {
      // fall through
    }
  }

  const entry = cleanExpiredMemory(bucketKey);
  const current = entry ? Number(entry.value) : 0;
  const next = current + 1;
  const expiresAt = entry ? entry.expiresAt : Date.now() + windowSeconds * 1000;
  memoryStore.set(bucketKey, { value: String(next), expiresAt });
  const retryAfter = Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000));
  return {
    allowed: next <= maxAttempts,
    remaining: Math.max(0, maxAttempts - next),
    retryAfterSeconds: retryAfter,
  };
}
