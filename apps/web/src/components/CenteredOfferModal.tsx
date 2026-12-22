'use client';

import { Check, Copy, Gift, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { SkeletonImage, isValidLiveImageUrl } from '@/components/SkeletonImage';
import { AdvertisementConfig, AdRotationConfig, DEFAULT_AD_ROTATION } from '@/lib/site-settings';

interface RotationState {
  lastPopupAt: number;
  lastAdId: string;
  counts: Record<string, { count: number; lastShownAt: number }>;
}

export function CenteredOfferModal({
  ads,
  rotation,
  userId,
}: {
  ads: AdvertisementConfig[];
  rotation?: AdRotationConfig;
  userId?: string | null;
}) {
  const [activeOffer, setActiveOffer] = useState<AdvertisementConfig | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [totalSeconds, setTotalSeconds] = useState(0);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scheduleRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cfg: AdRotationConfig = {
    ...DEFAULT_AD_ROTATION,
    ...(rotation || {}),
  };

  useEffect(() => {
    if (!cfg.enabled || !Array.isArray(ads) || ads.length === 0) return;

    const storageKey = `kalasetu_offer_rotation_${userId || 'guest'}`;

    const readState = (): RotationState => {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === 'object') {
            return {
              lastPopupAt: Number(parsed.lastPopupAt || 0),
              lastAdId: String(parsed.lastAdId || ''),
              counts: parsed.counts && typeof parsed.counts === 'object' ? parsed.counts : {},
            };
          }
        }
      } catch {
        // ignore
      }
      return { lastPopupAt: 0, lastAdId: '', counts: {} };
    };

    const writeState = (st: RotationState) => {
      try {
        localStorage.setItem(storageKey, JSON.stringify(st));
      } catch {
        // ignore
      }
    };

    const pickNextAd = (st: RotationState, now: number): AdvertisementConfig | null => {
      const today = new Date().toISOString().slice(0, 10);
      const eligible = ads.filter((ad) => {
        if (!ad.active || ad.showInCenter === false || !ad.title?.trim()) return false;
        if (ad.startAt && today < ad.startAt) return false;
        if (ad.endAt && today > ad.endAt) return false;
        const entry = st.counts[ad.id] || { count: 0, lastShownAt: 0 };
        if (entry.count >= (ad.maxImpressionsPerUser || 3)) return false;
        const cdMs = (ad.cooldownMinutes ?? 0) * 60_000;
        if (cdMs > 0 && entry.lastShownAt && now - entry.lastShownAt < cdMs) return false;
        return true;
      });

      if (eligible.length === 0) return null;

      // Never repeat the exact same ad back-to-back when >=2 eligible ads exist
      const withoutLast =
        eligible.length > 1 ? eligible.filter((a) => a.id !== st.lastAdId) : eligible;

      // Round-robin ordering: prefer the ad shown least recently (oldest lastShownAt)
      withoutLast.sort((a, b) => {
        const la = st.counts[a.id]?.lastShownAt || 0;
        const lb = st.counts[b.id]?.lastShownAt || 0;
        return la - lb;
      });

      return withoutLast[0] || eligible[0];
    };

    const tryShowOffer = () => {
      const now = Date.now();
      const st = readState();
      const intervalMs = Math.max(1, Number(cfg.intervalMinutes || 30)) * 60_000;
      const elapsed = now - st.lastPopupAt;

      if (st.lastPopupAt > 0 && elapsed < intervalMs) {
        // Schedule next check right when the interval finishes (e.g., 5m or 30m)
        const waitMs = Math.min(intervalMs - elapsed + 500, 1000 * 60 * 35);
        scheduleRef.current = setTimeout(tryShowOffer, waitMs);
        return;
      }

      const nextAd = pickNextAd(st, now);
      if (!nextAd) return;

      const prevEntry = st.counts[nextAd.id] || { count: 0, lastShownAt: 0 };
      const updatedState: RotationState = {
        lastPopupAt: now,
        lastAdId: nextAd.id,
        counts: {
          ...st.counts,
          [nextAd.id]: { count: prevEntry.count + 1, lastShownAt: now },
        },
      };
      writeState(updatedState);

      const dur =
        typeof nextAd.displaySeconds === 'number'
          ? Math.max(0, nextAd.displaySeconds)
          : Math.max(0, cfg.defaultDisplaySeconds ?? 15);
      setCopied(false);
      setActiveOffer(nextAd);
      setTotalSeconds(dur);
      setSecondsLeft(dur);

      // Queue the next different ad after intervalMs
      scheduleRef.current = setTimeout(tryShowOffer, intervalMs);
    };

    // Wait 1 minute (60s) after the user opens the website before showing an offer/ad
    const initialTimer = setTimeout(tryShowOffer, 60_000);

    return () => {
      clearTimeout(initialTimer);
      if (scheduleRef.current) clearTimeout(scheduleRef.current);
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [ads, cfg.enabled, cfg.intervalMinutes, cfg.defaultDisplaySeconds, userId]);

  useEffect(() => {
    if (!activeOffer || totalSeconds <= 0) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          setActiveOffer(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [activeOffer, totalSeconds]);

  if (!activeOffer) return null;

  const progressPct =
    totalSeconds > 0 ? Math.max(0, Math.min(100, (secondsLeft / totalSeconds) * 100)) : 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={() => setActiveOffer(null)}
    >
      <div
        className="relative bg-white rounded-3xl border border-[#E7DCCB] max-w-md w-full overflow-hidden shadow-2xl ks-save-toast"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Countdown Bar */}
        {totalSeconds > 0 && (
          <div className="h-1 bg-[#F5EFE0] w-full">
            <div
              className="h-full bg-[#9C3D24] transition-all duration-1000 ease-linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => setActiveOffer(null)}
          aria-label="Close offer"
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/95 border border-[#E7DCCB] flex items-center justify-center text-[#241610] hover:bg-[#9C3D24] hover:text-white shadow-sm transition"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Offer Artwork / Banner Header */}
        {isValidLiveImageUrl(activeOffer.imageUrl) ? (
          <div className="relative h-48 w-full bg-[#F5EFE0] overflow-hidden">
            <SkeletonImage
              src={activeOffer.imageUrl}
              alt={activeOffer.title}
              className="w-full h-full object-cover"
            />
            {activeOffer.badge && (
              <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C98A1E] text-[#241610] text-[10px] font-extrabold uppercase shadow">
                <Sparkles className="w-3 h-3" /> {activeOffer.badge}
              </span>
            )}
          </div>
        ) : (
          <div className="bg-gradient-to-br from-[#241610] via-[#6D2E1B] to-[#C98A1E] px-6 py-7 text-white relative">
            {activeOffer.badge && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-300 text-[#241610] text-[10px] font-extrabold uppercase mb-2">
                <Gift className="w-3 h-3" /> {activeOffer.badge}
              </span>
            )}
            <div className="font-serif-display text-2xl font-bold leading-tight">
              {activeOffer.title}
            </div>
          </div>
        )}

        {/* Offer Details Body */}
        <div className="p-5 sm:p-6 space-y-4 text-center">
          {isValidLiveImageUrl(activeOffer.imageUrl) && (
            <h3 className="font-serif-display text-xl sm:text-2xl font-bold text-[#241610] leading-snug">
              {activeOffer.title}
            </h3>
          )}

          {activeOffer.description && (
            <p className="text-xs sm:text-sm text-[#6F5E53] leading-relaxed">
              {activeOffer.description}
            </p>
          )}

          {activeOffer.couponCode && (
            <div className="flex items-center justify-center gap-2 p-2.5 rounded-2xl bg-[#FDFBF2] border border-dashed border-[#9C3D24]/60">
              <span className="text-[11px] font-semibold text-[#6F5E53]">CODE:</span>
              <code className="font-mono font-extrabold text-sm text-[#9C3D24] tracking-wider">
                {activeOffer.couponCode}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(activeOffer.couponCode || '');
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#241610] text-white text-[10px] font-bold hover:bg-[#9C3D24]"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {activeOffer.ctaText && activeOffer.ctaHref && (
              <Link
                href={activeOffer.ctaHref}
                onClick={() => setActiveOffer(null)}
                className="px-6 py-2.5 rounded-xl bg-[#9C3D24] hover:bg-[#7D2E19] text-white text-xs sm:text-sm font-bold shadow-sm transition"
              >
                {activeOffer.ctaText}
              </Link>
            )}
            <button
              type="button"
              onClick={() => setActiveOffer(null)}
              className="px-4 py-2.5 rounded-xl border border-[#E7DCCB] text-xs font-semibold text-[#6F5E53] hover:text-[#241610]"
            >
              {totalSeconds > 0 ? `Close (${secondsLeft}s)` : 'Maybe Later'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
