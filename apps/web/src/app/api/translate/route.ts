import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { redisGet, redisSet } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const LANG_NAMES: Record<string, string> = {
  hi: 'Hindi',
  or: 'Odia (Oriya)',
  bn: 'Bengali',
  te: 'Telugu',
  ta: 'Tamil',
  mr: 'Marathi',
  gu: 'Gujarati',
  kn: 'Kannada',
  es: 'Spanish',
  fr: 'French',
  ar: 'Arabic',
};

const TTL_30_DAYS = 60 * 60 * 24 * 30;
const memCache = new Map<string, string>();

function cacheKey(lang: string, text: string): string {
  const hash = crypto.createHash('sha1').update(text).digest('hex').slice(0, 16);
  return `kalasetu:i18n:v2:${lang}:${hash}`;
}

async function storeTranslation(lang: string, orig: string, translated: string) {
  const key = cacheKey(lang, orig);
  memCache.set(key, translated);
  if (memCache.size > 6000) {
    const firstKey = memCache.keys().next().value;
    if (firstKey) memCache.delete(firstKey);
  }
  await redisSet(key, translated, TTL_30_DAYS).catch(() => undefined);
}

async function translateViaGoogleGtx(text: string, targetLang: string): Promise<string | null> {
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(
      targetLang,
    )}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const translated = Array.isArray(data?.[0])
      ? data[0].map((part: any) => String(part?.[0] || '')).join('').trim()
      : '';
    return translated || null;
  } catch {
    return null;
  }
}

async function translateBatchViaGemini(
  texts: string[],
  targetLang: string,
): Promise<Record<string, string>> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const langName = LANG_NAMES[targetLang];
  if (!apiKey || !langName || texts.length === 0) return {};

  const preferred = [
    'gemini-2.5-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.5-flash',
    'gemini-3.0-flash',
    'gemini-2.0-flash',
    'gemini-1.5-flash',
  ];
  let models = preferred;
  try {
    const listRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (listRes.ok) {
      const listData = await listRes.json();
      const found: string[] = [];
      for (const m of listData?.models || []) {
        const name = String(m?.name || '').replace(/^models\//, '');
        if (
          name &&
          name.includes('gemini') &&
          name.includes('flash') &&
          Array.isArray(m?.supportedGenerationMethods) &&
          m.supportedGenerationMethods.includes('generateContent')
        ) {
          found.push(name);
        }
      }
      if (found.length > 0) models = Array.from(new Set([...found.slice(0, 4), ...preferred]));
    }
  } catch {
    // use preferred list
  }
  const prompt = `Translate each English UI string in the JSON array below into natural ${langName}.
Keep brand name "TruKala", numbers, currency symbols, and email addresses unchanged.
Return ONLY a valid JSON array of strings in the exact same order and length as the input.
Input: ${JSON.stringify(texts)}`;

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey,
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              temperature: 0.1,
              maxOutputTokens: 2048,
              responseMimeType: 'application/json',
            },
          }),
          signal: AbortSignal.timeout(10000),
        },
      );
      if (!res.ok) continue;
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) continue;
      const arr = JSON.parse(String(raw).trim());
      if (Array.isArray(arr) && arr.length === texts.length) {
        const out: Record<string, string> = {};
        texts.forEach((orig, idx) => {
          const val = String(arr[idx] || '').trim();
          if (val) out[orig] = val;
        });
        return out;
      }
    } catch {
      // try next model
    }
  }
  return {};
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const targetLang = String(body?.targetLang || '').trim().toLowerCase();
    if (!LANG_NAMES[targetLang]) {
      return NextResponse.json({ ok: true, translations: {} });
    }
    const rawList: unknown[] = Array.isArray(body?.texts) ? body.texts : [];
    const uniqueTexts = Array.from(
      new Set(
        rawList
          .map((t) => String(t || '').trim())
          .filter((t) => t.length > 0 && t.length <= 2000),
      ),
    ).slice(0, 60);

    if (uniqueTexts.length === 0) {
      return NextResponse.json({ ok: true, translations: {} });
    }

    const translations: Record<string, string> = {};
    const uncached: string[] = [];

    // 1. Check in-memory and Redis caches first
    for (const text of uniqueTexts) {
      const key = cacheKey(targetLang, text);
      const memHit = memCache.get(key);
      if (memHit) {
        translations[text] = memHit;
        continue;
      }
      const rHit = await redisGet(key).catch(() => null);
      if (rHit) {
        memCache.set(key, rHit);
        translations[text] = rHit;
        continue;
      }
      uncached.push(text);
    }

    if (uncached.length === 0) {
      return NextResponse.json(
        { ok: true, translations },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    // 2. Try Google GTX in parallel chunks (fast & free)
    const failedForGemini: string[] = [];
    const chunkSize = 10;
    for (let i = 0; i < uncached.length; i += chunkSize) {
      const chunk = uncached.slice(i, i + chunkSize);
      const results = await Promise.all(
        chunk.map((txt) => translateViaGoogleGtx(txt, targetLang)),
      );
      await Promise.all(
        chunk.map(async (orig, idx) => {
          const t = results[idx];
          if (t) {
            translations[orig] = t;
            await storeTranslation(targetLang, orig, t);
          } else {
            failedForGemini.push(orig);
          }
        }),
      );
    }

    // 3. Automatic Gemini fallback if Google GTX blocked/rate-limited any phrases
    if (failedForGemini.length > 0) {
      const geminiMap = await translateBatchViaGemini(failedForGemini, targetLang);
      await Promise.all(
        Object.entries(geminiMap).map(async ([orig, t]) => {
          translations[orig] = t;
          await storeTranslation(targetLang, orig, t);
        }),
      );
    }

    return NextResponse.json(
      { ok: true, translations },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json({ ok: false, translations: {} }, { status: 200 });
  }
}
