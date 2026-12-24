import Redis from 'ioredis';

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const memoryStore = new Map<string, MemoryEntry>();
let redisClient: Redis | null = null;
let redisAvailable = false;
let connectPromise: Promise<boolean> | null = null;
let lastFailedAt = 0;
const RETRY_COOLDOWN_MS = 8_000; // Short cooldown so transient cold-start TLS blips recover fast

async function withCmdTimeout<T>(p: Promise<T>, ms = 1200): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('redis_timeout')), ms)),
  ]);
}

async function ensureRedis(): Promise<Redis | null> {
  if (redisClient && redisAvailable) return redisClient;

  // Circuit breaker: don't stall every HTTP request waiting on an offline/slow Redis server
  if (lastFailedAt > 0 && Date.now() - lastFailedAt < RETRY_COOLDOWN_MS) {
    return null;
  }

  if (connectPromise) {
    const ok = await connectPromise;
    return ok ? redisClient : null;
  }

  const url = process.env.REDIS_URL || '';
  if (!url) {
    lastFailedAt = Date.now();
    return null;
  }

  connectPromise = new Promise<boolean>((resolve) => {
    try {
      const client = new Redis(url, {
        maxRetriesPerRequest: 1,
        connectTimeout: 2500,
        commandTimeout: 1500,
        lazyConnect: true,
        retryStrategy: () => null,
      });
      client.on('ready', () => {
        redisAvailable = true;
        lastFailedAt = 0;
      });
      client.on('error', () => {
        redisAvailable = false;
        lastFailedAt = Date.now();
      });
      client.on('end', () => {
        redisAvailable = false;
      });
      redisClient = client;

      withCmdTimeout(client.connect(), 2800)
        .then(() => {
          redisAvailable = true;
          lastFailedAt = 0;
          resolve(true);
        })
        .catch(() => {
          redisAvailable = false;
          lastFailedAt = Date.now();
          client.disconnect();
          resolve(false);
        });
    } catch {
      redisAvailable = false;
      lastFailedAt = Date.now();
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

export async function redisSet(key: string, value: string, ttlSeconds: number): Promise<boolean> {
  // Always keep memoryStore warm for <1ms reads
  memoryStore.set(key, {
    value,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
  const client = await ensureRedis();
  if (client && redisAvailable) {
    try {
      await withCmdTimeout(client.set(key, value, 'EX', ttlSeconds), 1200);
      return true;
    } catch {
      redisAvailable = false;
      lastFailedAt = Date.now();
    }
  }
  return false;
}

export async function redisGet(key: string): Promise<string | null> {
  const memEntry = cleanExpiredMemory(key);
  const client = await ensureRedis();
  if (client && redisAvailable) {
    try {
      const val = await withCmdTimeout(client.get(key), 1200);
      if (val !== null) {
        return val;
      }
    } catch {
      redisAvailable = false;
      lastFailedAt = Date.now();
    }
  }
  return memEntry ? memEntry.value : null;
}

export async function redisDel(key: string): Promise<void> {
  memoryStore.delete(key);
  const client = await ensureRedis();
  if (client && redisAvailable) {
    try {
      await withCmdTimeout(client.del(key), 1200);
    } catch {
      redisAvailable = false;
      lastFailedAt = Date.now();
    }
  }
}

export async function redisTtl(key: string): Promise<number> {
  const client = await ensureRedis();
  if (client && redisAvailable) {
    try {
      return await withCmdTimeout(client.ttl(key), 1200);
    } catch {
      redisAvailable = false;
      lastFailedAt = Date.now();
    }
  }
  const entry = cleanExpiredMemory(key);
  if (!entry) return -2;
  return Math.max(0, Math.floor((entry.expiresAt - Date.now()) / 1000));
}

export async function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  const client = await ensureRedis();
  if (client && redisAvailable) {
    try {
      const count = await withCmdTimeout(client.incr(bucketKey), 1200);
      if (count === 1) {
        await withCmdTimeout(client.expire(bucketKey, windowSeconds), 1200);
      }
      const ttl = await withCmdTimeout(client.ttl(bucketKey), 1200);
      const retryAfterSeconds = ttl > 0 ? ttl : windowSeconds;
      return {
        allowed: count <= maxRequests,
        remaining: Math.max(0, maxRequests - count),
        retryAfterSeconds,
      };
    } catch {
      redisAvailable = false;
      lastFailedAt = Date.now();
    }
  }

  const now = Date.now();
  const raw = await redisGet(bucketKey);
  let state: { count: number; resetAt: number } = {
    count: 0,
    resetAt: now + windowSeconds * 1000,
  };

  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed.resetAt && now < parsed.resetAt) {
        state = parsed;
      }
    } catch {
      // reset
    }
  }

  state.count += 1;
  const ttl = Math.max(1, Math.ceil((state.resetAt - now) / 1000));
  await redisSet(bucketKey, JSON.stringify(state), ttl);

  return {
    allowed: state.count <= maxRequests,
    remaining: Math.max(0, maxRequests - state.count),
    retryAfterSeconds: ttl,
  };
}

export async function getRedisHealth(): Promise<{
  connected: boolean;
  mode: 'redis' | 'memory';
  urlConfigured: boolean;
  pingOk: boolean;
  latencyMs: number | null;
  memoryFallbackKeys: number;
}> {
  const urlConfigured = Boolean((process.env.REDIS_URL || '').trim());
  const client = await ensureRedis();
  if (client && redisAvailable) {
    const start = Date.now();
    try {
      const pong = await withCmdTimeout(client.ping(), 1500);
      return {
        connected: pong === 'PONG',
        mode: 'redis',
        urlConfigured,
        pingOk: pong === 'PONG',
        latencyMs: Date.now() - start,
        memoryFallbackKeys: memoryStore.size,
      };
    } catch {
      redisAvailable = false;
      lastFailedAt = Date.now();
    }
  }
  return {
    connected: false,
    mode: 'memory',
    urlConfigured,
    pingOk: false,
    latencyMs: null,
    memoryFallbackKeys: memoryStore.size,
  };
}
