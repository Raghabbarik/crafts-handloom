import { NextResponse } from 'next/server';
import { DEFAULT_INR_RATES } from '@/i18n/currencies';
import { redisGet, redisSet } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const CACHE_KEY = 'kalasetu:fx_rates_inr';
const TTL_6_HOURS = 60 * 60 * 6;
let memRates: { rates: Record<string, number>; updatedAt: string; expiresAt: number } | null = null;

export async function GET() {
  if (memRates && Date.now() < memRates.expiresAt) {
    return NextResponse.json(
      { ok: true, base: 'INR', rates: memRates.rates, updatedAt: memRates.updatedAt, source: 'memory' },
      { headers: { 'Cache-Control': 'public, max-age=3600' } },
    );
  }

  try {
    const cached = await redisGet(CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached);
      if (parsed?.rates && typeof parsed.rates === 'object') {
        memRates = {
          rates: { ...DEFAULT_INR_RATES, ...parsed.rates, INR: 1 },
          updatedAt: parsed.updatedAt || new Date().toISOString(),
          expiresAt: Date.now() + 60 * 60 * 1000,
        };
        return NextResponse.json(
          { ok: true, base: 'INR', rates: memRates.rates, updatedAt: memRates.updatedAt, source: 'redis' },
          { headers: { 'Cache-Control': 'public, max-age=3600' } },
        );
      }
    }
  } catch {
    // ignore
  }

  try {
    const res = await fetch('https://open.er-api.com/v6/latest/INR', {
      signal: AbortSignal.timeout(3500),
      cache: 'no-store',
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.rates && typeof data.rates === 'object') {
        const picked: Record<string, number> = { ...DEFAULT_INR_RATES, INR: 1 };
        for (const k of Object.keys(DEFAULT_INR_RATES)) {
          if (k === 'INR') continue;
          const v = Number(data.rates[k]);
          if (Number.isFinite(v) && v > 0) picked[k] = v;
        }
        const updatedAt = new Date().toISOString();
        memRates = { rates: picked, updatedAt, expiresAt: Date.now() + 60 * 60 * 1000 };
        await redisSet(CACHE_KEY, JSON.stringify({ rates: picked, updatedAt }), TTL_6_HOURS).catch(
          () => undefined,
        );
        return NextResponse.json(
          { ok: true, base: 'INR', rates: picked, updatedAt, source: 'live' },
          { headers: { 'Cache-Control': 'public, max-age=3600' } },
        );
      }
    }
  } catch {
    // fall back to baseline rates
  }

  return NextResponse.json(
    {
      ok: true,
      base: 'INR',
      rates: DEFAULT_INR_RATES,
      updatedAt: new Date().toISOString(),
      source: 'fallback',
    },
    { headers: { 'Cache-Control': 'public, max-age=600' } },
  );
}
