import crypto from 'crypto';
import { redisGet, redisSet } from '@/lib/redis';

export class TimeoutError extends Error {
  constructor(label: string, ms: number) {
    super(`${label} timed out after ${ms}ms`);
    this.name = 'TimeoutError';
  }
}

export async function withTimeout<T>(promise: Promise<T>, ms = 8000, label = 'API request'): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new TimeoutError(label, ms)), ms)),
  ]);
}

interface BreakerState {
  failures: number;
  openedAt: number;
}
const breakers = new Map<string, BreakerState>();

export async function withCircuitBreaker<T>(
  name: string,
  fn: () => Promise<T>,
  opts: { failureThreshold?: number; resetMs?: number } = {},
): Promise<T> {
  const failureThreshold = opts.failureThreshold ?? 4;
  const resetMs = opts.resetMs ?? 15_000;
  const state = breakers.get(name) || { failures: 0, openedAt: 0 };

  if (state.openedAt && Date.now() - state.openedAt < resetMs) {
    throw new Error(`Circuit breaker "${name}" is OPEN; skipping downstream call.`);
  }
  if (state.openedAt && Date.now() - state.openedAt >= resetMs) {
    state.failures = 0;
    state.openedAt = 0;
  }

  try {
    const res = await fn();
    breakers.set(name, { failures: 0, openedAt: 0 });
    return res;
  } catch (err) {
    const nextFailures = state.failures + 1;
    breakers.set(name, {
      failures: nextFailures,
      openedAt: nextFailures >= failureThreshold ? Date.now() : 0,
    });
    throw err;
  }
}

export function createTraceId(headers?: Headers): string {
  const incoming = headers?.get('x-trace-id') || headers?.get('traceparent');
  if (incoming) return incoming.slice(0, 64);
  return crypto.randomUUID();
}

export function logStructured(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta: Record<string, any> = {},
) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    event,
    service: 'trukala-web',
    ...meta,
  };
  if (level === 'error') {
    console.error(JSON.stringify(entry));
  } else if (level === 'warn') {
    console.warn(JSON.stringify(entry));
  } else {
    console.info(JSON.stringify(entry));
  }
}

export async function withSpan<T>(
  spanName: string,
  traceId: string,
  fn: () => Promise<T>,
): Promise<{ result: T; durationMs: number }> {
  const start = Date.now();
  try {
    const result = await fn();
    const durationMs = Date.now() - start;
    if (durationMs > 1000) {
      logStructured('warn', 'span.slow', { spanName, traceId, durationMs });
    }
    return { result, durationMs };
  } catch (err: any) {
    const durationMs = Date.now() - start;
    logStructured('error', 'span.error', {
      spanName,
      traceId,
      durationMs,
      error: err?.message || 'Unknown error',
    });
    throw err;
  }
}

/**
 * Redis-backed idempotency guard so payment/order mutations never execute twice on retries.
 */
export async function withIdempotency<T>(
  idempotencyKey: string,
  ttlSeconds: number,
  fn: () => Promise<T>,
): Promise<{ data: T; replayed: boolean }> {
  const cleanKey = String(idempotencyKey || '').trim().slice(0, 128);
  if (!cleanKey) {
    return { data: await fn(), replayed: false };
  }
  const redisKey = `idem:${cleanKey}`;
  const existing = await redisGet(redisKey).catch(() => null);
  if (existing) {
    try {
      return { data: JSON.parse(existing) as T, replayed: true };
    } catch {
      // proceed
    }
  }
  const data = await fn();
  await redisSet(redisKey, JSON.stringify(data), ttlSeconds).catch(() => undefined);
  return { data, replayed: false };
}

/**
 * Lightweight Redis-backed background job queue for non-blocking tasks (emails, analytics, sync).
 */
export async function enqueueBackgroundJob(
  type: string,
  payload: Record<string, any>,
  runner?: () => Promise<void>,
): Promise<string> {
  const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record = { id: jobId, type, payload, queuedAt: new Date().toISOString() };
  await redisSet(`kalasetu:job:${jobId}`, JSON.stringify(record), 3600).catch(() => undefined);
  if (runner) {
    void Promise.resolve()
      .then(runner)
      .catch((err) => logStructured('error', 'job.failed', { jobId, type, error: err?.message }));
  }
  return jobId;
}
