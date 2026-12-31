'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useApp } from '@/context/AppContext';
import { LangCode } from '@/i18n/translations';

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'CODE',
  'PRE',
  'INPUT',
  'TEXTAREA',
  'SELECT',
  'OPTION',
  'SVG',
  'PATH',
]);

// Reverse map for Unicode small-caps used by toSmallCapsCss() & CurvedYellowRibbon
const SMALL_CAPS_REVERSE: Record<string, string> = {
  'ᴀ': 'a', 'ʙ': 'b', 'ᴄ': 'c', 'ᴅ': 'd', 'ᴇ': 'e', 'ꜰ': 'f', 'ɢ': 'g', 'ʜ': 'h',
  'ɪ': 'i', 'ᴊ': 'j', 'ᴋ': 'k', 'ʟ': 'l', 'ᴍ': 'm', 'ɴ': 'n', 'ᴏ': 'o', 'ᴘ': 'p',
  'ǫ': 'q', 'ʀ': 'r', 'ꜱ': 's', 'ᴛ': 't', 'ᴜ': 'u', 'ᴠ': 'v', 'ᴡ': 'w', 'ʏ': 'y',
  'ᴢ': 'z',
};

function normalizeSmallCaps(text: string): string {
  let changed = false;
  let out = '';
  for (const ch of text) {
    const mapped = SMALL_CAPS_REVERSE[ch];
    if (mapped) {
      out += mapped;
      changed = true;
    } else {
      out += ch;
    }
  }
  return changed ? out : text;
}

function hasTranslatableLetters(text: string): boolean {
  const normalized = normalizeSmallCaps(text);
  return /[A-Za-z]/.test(normalized);
}

// Brand / email / currency / pure-numeric tokens that should never be machine-translated
function shouldSkipText(text: string): boolean {
  const trimmed = normalizeSmallCaps(text.trim());
  if (trimmed.length < 2 || trimmed.length > 2000) return true;
  if (!/[A-Za-z]/.test(trimmed)) return true; // numbers, prices, symbols, already non-Latin
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return true;
  if (
    /^(TruKala|INR|USD|GBP|EUR|AED|CAD|AUD|SGD|JPY|SAR|MYR|BDT|COD|OTP|QR|AWB|SKU|GST|IFSC|UPI|FAQ|EMI)$/i.test(
      trimmed,
    )
  ) {
    return true;
  }
  if (/^(AED|SAR|CA\$|A\$|S\$|RM|₹|\$|£|€|¥|৳)\s*[\d,.\s]+$/i.test(trimmed)) return true;
  if (/^[A-Z0-9_-]{10,}$/.test(trimmed) && /\d/.test(trimmed)) return true; // order IDs / codes with digits
  return false;
}

function getCache(lang: LangCode): Record<string, string> {
  try {
    const raw = localStorage.getItem(`kalasetu_i18n_v2_${lang}`);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveCache(lang: LangCode, map: Record<string, string>) {
  try {
    const keys = Object.keys(map);
    if (keys.length > 1500) {
      const trimmed: Record<string, string> = {};
      for (const k of keys.slice(-1100)) trimmed[k] = map[k];
      localStorage.setItem(`kalasetu_i18n_v2_${lang}`, JSON.stringify(trimmed));
    } else {
      localStorage.setItem(`kalasetu_i18n_v2_${lang}`, JSON.stringify(map));
    }
  } catch {
    // ignore storage quota errors
  }
}

const originalTextMap = new WeakMap<Text, string>();
const originalPlaceholderMap = new WeakMap<HTMLInputElement | HTMLTextAreaElement, string>();
const clientMemCache = new Map<string, Record<string, string>>();
const inFlightTexts = new Set<string>();

export function AutoTranslator() {
  const { lang } = useApp();
  const pathname = usePathname();
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const langRef = useRef<LangCode>(lang);
  langRef.current = lang;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    // Skip private admin & employee consoles so IDs/configs never shift
    const isAdminRoute =
      pathname?.startsWith('/ks-ctrl-') || pathname?.startsWith('/ks-desk-');

    const collectTextNodes = (): Text[] => {
      const nodes: Text[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          if (SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
          if (parent.closest('[data-no-translate], .no-translate, .font-mono')) {
            return NodeFilter.FILTER_REJECT;
          }
          const val = node.nodeValue || '';
          if (!val.trim()) return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      let curr = walker.nextNode();
      while (curr) {
        nodes.push(curr as Text);
        curr = walker.nextNode();
      }
      return nodes;
    };

    const collectInputs = (): Array<HTMLInputElement | HTMLTextAreaElement> => {
      return Array.from(
        document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
          'input[placeholder], textarea[placeholder]',
        ),
      ).filter((el) => !el.closest('[data-no-translate], .no-translate'));
    };

    const restoreEnglish = () => {
      for (const node of collectTextNodes()) {
        const orig = originalTextMap.get(node);
        if (orig !== undefined && node.nodeValue !== orig) {
          node.nodeValue = orig;
        }
      }
      for (const el of collectInputs()) {
        const origPh = originalPlaceholderMap.get(el);
        if (origPh !== undefined && el.placeholder !== origPh) {
          el.placeholder = origPh;
        }
      }
    };

    if (isAdminRoute || lang === 'en') {
      restoreEnglish();
      return;
    }

    if (!clientMemCache.has(lang)) {
      clientMemCache.set(lang, getCache(lang));
    }

    const applyCacheToDom = (cache: Record<string, string>) => {
      for (const node of collectTextNodes()) {
        const orig = originalTextMap.get(node);
        if (!orig) continue;
        const lookup = normalizeSmallCaps(orig.trim());
        const translated = cache[lookup];
        if (!translated) continue;
        const leading = orig.match(/^\s*/)?.[0] || '';
        const trailing = orig.match(/\s*$/)?.[0] || '';
        const nextNodeVal = `${leading}${translated}${trailing}`;
        if (node.nodeValue !== nextNodeVal) {
          node.nodeValue = nextNodeVal;
        }
      }
      for (const el of collectInputs()) {
        const origPh = originalPlaceholderMap.get(el);
        if (!origPh) continue;
        const lookup = normalizeSmallCaps(origPh.trim());
        const translated = cache[lookup];
        if (translated && el.placeholder !== translated) {
          el.placeholder = translated;
        }
      }
    };

    const applyAndFetch = async () => {
      const activeLang = langRef.current;
      if (activeLang === 'en') return;
      const cache = clientMemCache.get(activeLang) || {};
      const translatedValues = new Set(Object.values(cache));
      const missing = new Set<string>();

      for (const node of collectTextNodes()) {
        const currentVal = node.nodeValue || '';
        let orig = originalTextMap.get(node);
        if (orig === undefined) {
          if (shouldSkipText(currentVal)) continue;
          orig = currentVal;
          originalTextMap.set(node, orig);
        } else if (
          currentVal !== orig &&
          !translatedValues.has(currentVal.trim()) &&
          hasTranslatableLetters(currentVal)
        ) {
          // React re-rendered this node with new source text
          if (shouldSkipText(currentVal)) continue;
          orig = currentVal;
          originalTextMap.set(node, orig);
        }

        const key = normalizeSmallCaps(orig.trim());
        if (shouldSkipText(key)) continue;

        const cachedVal = cache[key];
        if (cachedVal) {
          const leading = orig.match(/^\s*/)?.[0] || '';
          const trailing = orig.match(/\s*$/)?.[0] || '';
          const nextNodeVal = `${leading}${cachedVal}${trailing}`;
          if (node.nodeValue !== nextNodeVal) {
            node.nodeValue = nextNodeVal;
          }
        } else if (!inFlightTexts.has(`${activeLang}:${key}`)) {
          missing.add(key);
        }
      }

      for (const el of collectInputs()) {
        const currentPh = el.placeholder || '';
        let origPh = originalPlaceholderMap.get(el);
        if (origPh === undefined) {
          if (shouldSkipText(currentPh)) continue;
          origPh = currentPh;
          originalPlaceholderMap.set(el, origPh);
        }
        const key = normalizeSmallCaps(origPh.trim());
        if (shouldSkipText(key)) continue;
        if (cache[key]) {
          if (el.placeholder !== cache[key]) el.placeholder = cache[key];
        } else if (!inFlightTexts.has(`${activeLang}:${key}`)) {
          missing.add(key);
        }
      }

      const toTranslate = Array.from(missing);
      if (toTranslate.length === 0) return;

      for (let i = 0; i < toTranslate.length; i += 40) {
        const batch = toTranslate.slice(i, i + 40);
        batch.forEach((txt) => inFlightTexts.add(`${activeLang}:${txt}`));
        try {
          let translatedMap: Record<string, string> = {};
          // 1) Try our Redis-cached server endpoint first
          try {
            const res = await fetch('/api/translate', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ targetLang: activeLang, texts: batch }),
            });
            if (res.ok) {
              const data = await res.json();
              if (data?.translations && typeof data.translations === 'object') {
                translatedMap = data.translations;
              }
            }
          } catch {
            // fall through to browser fallback
          }

          // 2) Direct browser fallback for any phrases still untranslated (works even if server IP is rate-limited)
          const stillMissing = batch.filter(
            (txt) => !translatedMap[txt] || translatedMap[txt].trim() === txt.trim(),
          );
          if (stillMissing.length > 0 && typeof window !== 'undefined') {
            const chunkSize = 8;
            for (let j = 0; j < stillMissing.length; j += chunkSize) {
              const sub = stillMissing.slice(j, j + chunkSize);
              const results = await Promise.all(
                sub.map(async (txt) => {
                  try {
                    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=${encodeURIComponent(
                      activeLang,
                    )}&dt=t&q=${encodeURIComponent(txt)}`;
                    const r = await fetch(url);
                    if (!r.ok) return null;
                    const jData = await r.json();
                    const out = Array.isArray(jData?.[0])
                      ? jData[0].map((part: any) => String(part?.[0] || '')).join('').trim()
                      : '';
                    return out || null;
                  } catch {
                    return null;
                  }
                }),
              );
              sub.forEach((orig, idx) => {
                if (results[idx]) translatedMap[orig] = results[idx]!;
              });
            }
          }

          let added = 0;
          for (const [k, v] of Object.entries(translatedMap)) {
            if (typeof v === 'string' && v.trim() && v.trim() !== k.trim()) {
              cache[k] = v.trim();
              added++;
            }
          }
          if (added > 0) {
            clientMemCache.set(activeLang, cache);
            saveCache(activeLang, cache);
            if (langRef.current === activeLang) {
              applyCacheToDom(cache);
            }
          }
        } catch {
          // non-fatal; will retry on next DOM change or navigation
        } finally {
          batch.forEach((txt) => inFlightTexts.delete(`${activeLang}:${txt}`));
        }
      }
    };

    const scheduleTranslate = (delay = 140) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => {
        void applyAndFetch();
      }, delay);
    };

    scheduleTranslate(40);

    const observer = new MutationObserver(() => {
      scheduleTranslate(220);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [lang, pathname]);

  return null;
}
