import { NextResponse } from 'next/server';
import { getRedisHealth } from '@/lib/redis';

export const dynamic = 'force-dynamic';

export async function GET() {
  const health = await getRedisHealth();
  return NextResponse.json(
    {
      ok: true,
      redis: health,
      note: health.connected
        ? 'Connected to Redis server.'
        : 'Redis unreachable; using in-memory fallback. Set REDIS_URL to a running Redis or Upstash rediss:// URL.',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
