'use client';

import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  PackageCheck,
  QrCode,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CertificationsStrip } from '@/components/CertificationsStrip';
import { CurvedYellowRibbon } from '@/components/CurvedYellowRibbon';
import { FaqShowcaseSection } from '@/components/FaqShowcaseSection';
import { OrangeCloudWave } from '@/components/OrangeCloudWave';
import { ProductCard } from '@/components/ProductCard';
import { QrScannerModal } from '@/components/QrScannerModal';
import { LoadMoreSentinel, ScrollSection } from '@/components/ScrollSection';
import { SkeletonImage } from '@/components/SkeletonImage';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { DEFAULT_SITE_SETTINGS, DEFAULT_TRUST_ITEMS, SiteSettingsConfig } from '@/lib/site-settings';

function toSmallCapsCss(text: string): string {
  const map: Record<string, string> = {
    a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ꜰ', g: 'ɢ', h: 'ʜ', i: 'ɪ',
    j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ', o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ',
    s: 'ꜱ', t: 'ᴛ', u: 'ᴜ', v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ',
  };
  return String(text || '').toLowerCase().split('').map((c) => map[c] || c).join('');
}

let homeSettingsCache: SiteSettingsConfig | null = null;
let homeProductsCache: any[] | null = null;
let homeReviewsCache: any[] | null = null;

export default function HomePage() {
  const { t } = useApp();
  const [products, setProducts] = useState<any[]>(() => homeProductsCache || []);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsLoaded, setProductsLoaded] = useState(() => Boolean(homeProductsCache));
  const [visibleProducts, setVisibleProducts] = useState(8);
  const [reviews, setReviews] = useState<any[]>(() => homeReviewsCache || []);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsLoaded, setReviewsLoaded] = useState(() => Boolean(homeReviewsCache));
  const [settings, setSettings] = useState<SiteSettingsConfig>(() => homeSettingsCache || DEFAULT_SITE_SETTINGS);
  const [slide, setSlide] = useState(0);
  const [activeProcessIdx, setActiveProcessIdx] = useState(0);
  const [qrScannerOpen, setQrScannerOpen] = useState(false);
  const [loading, setLoading] = useState(() => !homeSettingsCache);

  // 1) Above-the-fold priority fetch (instant from client cache on Back, silent refresh)
  useEffect(() => {
    apiFetch('/site-settings')
      .then((site) => {
        if (site?.heroSlides?.length) {
          const nextSettings = {
            ...DEFAULT_SITE_SETTINGS,
            ...site,
            featuredCategories:
              site.featuredCategories?.length > 0
                ? site.featuredCategories
                : DEFAULT_SITE_SETTINGS.featuredCategories,
          };
          homeSettingsCache = nextSettings;
          setSettings(nextSettings);
        }
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  // 2) Lazy-load products ONLY when the user scrolls near New Arrivals (cached on Back)
  const loadProducts = useCallback(() => {
    if (productsLoaded || productsLoading) return;
    setProductsLoading(true);
    apiFetch('/products')
      .then((prods) => {
        const list = Array.isArray(prods) ? prods : [];
        homeProductsCache = list;
        setProducts(list);
        setProductsLoaded(true);
      })
      .catch(() => setProductsLoaded(true))
      .finally(() => setProductsLoading(false));
  }, [productsLoaded, productsLoading]);

  // 3) Lazy-load buyer reviews ONLY when the user scrolls near Reviews (cached on Back)
  const loadReviews = useCallback(() => {
    if (reviewsLoaded || reviewsLoading) return;
    setReviewsLoading(true);
    fetch('/api/reviews-store', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { reviews: [] }))
      .catch(() => ({ reviews: [] }))
      .then((revJson) => {
        const nextRevs =
          Array.isArray(revJson?.reviews) && revJson.reviews.length > 0
            ? revJson.reviews.filter((r: any) => r.approved && r.featuredOnHome !== false)
            : [
                {
                  id: 'rev-fb-1',
                  productName: 'Sambalpuri Pasapalli Cotton Saree',
                  buyerName: 'Ananya Mohanty',
                  location: 'Bhubaneswar, Odisha',
                  rating: 5,
                  comment: 'Crisp authentic weave straight from Barpali with a verified Making Story card.',
                },
                {
                  id: 'rev-fb-2',
                  productName: 'Tree of Life Pattachitra Scroll',
                  buyerName: 'Ritika Sen',
                  location: 'Kolkata, WB',
                  rating: 5,
                  comment: 'Fine brushwork from Raghurajpur! Packed safely with tamarind-paste canvas details.',
                },
              ];
        homeReviewsCache = nextRevs;
        setReviews(nextRevs);
        setReviewsLoaded(true);
      })
      .finally(() => setReviewsLoading(false));
  }, [reviewsLoaded, reviewsLoading]);

  // Pause hero auto-rotation when tab is hidden or user has scrolled past the hero
  useEffect(() => {
    if (settings.heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      if (document.hidden || window.scrollY > 560) return;
      setSlide((prev) => (prev + 1) % settings.heroSlides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [settings.heroSlides.length]);

  const activeSlide = settings.heroSlides[slide] || settings.heroSlides[0];

  return (
    <div className="space-y-10 pb-10">
      {/* HERO CAROUSEL (Slightly smaller on phone & desktop) */}
      {loading ? (
        <section className="relative w-full h-[330px] sm:h-[440px] md:h-[470px] bg-[#F5EDE1] animate-pulse border-b border-[#E7DCCB]" />
      ) : (
      <section className="relative w-full h-[330px] sm:h-[440px] md:h-[470px] overflow-hidden border-b border-[#E7DCCB] bg-[#F5EDE1]">
        <SkeletonImage
          src={activeSlide?.image}
          alt={activeSlide?.title || 'TruKala Hero'}
          containerClassName="absolute inset-0 w-full h-full overflow-hidden"
          className="w-full h-full object-cover transition-all duration-700"
          priority
        />
        <div
          className="absolute inset-0"
          style={{
            background: `linear-gradient(90deg, rgba(252,249,244,${Math.min(1, Math.max(0, (settings.heroOverlayOpacity ?? 88) / 100))}) 0%, rgba(252,249,244,${Math.min(1, Math.max(0, ((settings.heroOverlayOpacity ?? 88) * 0.85) / 100))}) 45%, rgba(252,249,244,0) 100%)`,
          }}
        />

        <div className="relative h-full max-w-[1320px] mx-auto px-4 sm:px-8 flex items-center justify-between">
          <div className="max-w-xl space-y-2 sm:space-y-3.5">
            <div className="font-serif-display italic text-xl sm:text-3xl text-[#8F3518]">
              {activeSlide.eyebrow}
            </div>
            <h1 className="font-serif-display text-2xl sm:text-5xl font-bold text-[#2C1E16] leading-[1.12]">
              {activeSlide.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#6F5E53] max-w-md leading-relaxed line-clamp-2 sm:line-clamp-none">
              {activeSlide.subtitle}
            </p>
            <div className="pt-1 sm:pt-2">
              <Link
                href={activeSlide.ctaHref || '/explore'}
                className="inline-block px-5 py-2.5 sm:px-6 sm:py-3 rounded-lg bg-[#8F3518] text-white text-xs sm:text-sm font-semibold hover:bg-[#6F260E] shadow-sm"
              >
                {activeSlide.ctaText || 'Browse Collection'}
              </Link>
            </div>
          </div>

          <div className="hidden sm:flex flex-col gap-1.5 self-end mb-6">
            <button
              type="button"
              aria-label="Previous Slide"
              onClick={() =>
                setSlide((slide - 1 + settings.heroSlides.length) % settings.heroSlides.length)
              }
              className="w-8 h-8 rounded-md bg-[#C84B24] text-white flex items-center justify-center hover:bg-[#8F3518]"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="Next Slide"
              onClick={() => setSlide((slide + 1) % settings.heroSlides.length)}
              className="w-8 h-8 rounded-md bg-white/95 text-[#2C1E16] border border-[#E7DCCB] flex items-center justify-center hover:bg-white"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
      )}

      {/* SUNNY YELLOW HANDLOOM MARQUEE TRUST STRIP */}
      <section
        className="relative overflow-hidden text-[#241610] -mt-10 shadow-sm border-y-2 border-[#241610]"
        style={{
          backgroundColor: '#F7D638',
          backgroundImage:
            'radial-gradient(rgba(36,22,16,0.08) 1px, transparent 0), linear-gradient(115deg, rgba(247,214,56,0.98) 0%, rgba(253,224,71,0.96) 36%, rgba(245,196,24,0.94) 36.5%, rgba(245,196,24,0.94) 46%, rgba(247,214,56,0.98) 46.5%, rgba(253,224,71,0.96) 100%)',
          backgroundSize: '6px 6px, 100% 100%',
        }}
      >
        <div className="py-2 overflow-hidden">
          <div className="ks-marquee-track items-center text-[13px] font-bold tracking-widest whitespace-nowrap">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center gap-12 sm:gap-20 pr-12 sm:pr-20">
                {(settings.trustItems && settings.trustItems.length > 0
                  ? settings.trustItems
                  : DEFAULT_TRUST_ITEMS
                ).map((item, idx) => {
                  const Icon = idx % 3 === 0 ? CreditCard : idx % 3 === 1 ? Star : Truck;
                  return (
                    <div key={`${dup}-${idx}`} className="flex items-center gap-2">
                      <span className="p-1 rounded-full bg-[#241610] text-[#FDE047] shadow-xs">
                        <Icon className={`w-3.5 h-3.5 ${idx % 3 === 1 ? 'fill-current' : ''}`} />
                      </span>
                      <span>{toSmallCapsCss(item)}</span>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SHOP BY CATEGORY (All Categories in One Single Row, Compact Size on Desktop) */}
      {settings.homeSections?.showCategories !== false && (
      <section className="max-w-[1320px] mx-auto px-3 sm:px-8">
        <div className="bg-white rounded-2xl sm:rounded-3xl border border-[#E7DCCB] shadow-md px-3 py-3 sm:px-6 sm:py-4">
          {loading ? (
            <div className="flex flex-nowrap overflow-x-auto gap-3 sm:gap-4 md:gap-5 md:justify-center">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="shrink-0 w-[74px] sm:w-[88px] md:w-[104px] flex flex-col items-center gap-1.5 animate-pulse">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-xl sm:rounded-2xl bg-[#F5EDE1]" />
                  <div className="h-3 w-14 sm:w-16 rounded bg-[#F5EDE1]" />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-nowrap overflow-x-auto gap-3 sm:gap-4 md:gap-5 md:justify-center pb-0.5 text-center">
              {settings.featuredCategories.map((cat, idx) => (
                <Link
                  key={`${cat.slug}-${idx}`}
                  href={`/explore?category=${encodeURIComponent(cat.slug)}`}
                  className="group shrink-0 w-[74px] sm:w-[88px] md:w-[104px] flex flex-col items-center gap-1.5"
                >
                  <div className="relative w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-xl sm:rounded-2xl border border-[#E7DCCB]/80 bg-[#FAF5EC] flex items-center justify-center overflow-hidden shadow-xs group-hover:scale-105 transition-transform duration-300">
                    <SkeletonImage
                      src={cat.image}
                      alt={cat.label}
                      className="w-full h-full object-cover"
                      fallbackLabel={cat.label.slice(0, 2).toUpperCase()}
                    />
                  </div>
                  <div className="font-bold text-[11px] sm:text-xs text-[#241610] group-hover:text-[#9C3D24] transition leading-tight line-clamp-2">
                    {cat.label}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
      )}

      {/* CURVED LOOPING YELLOW HERITAGE RIBBON (between Categories & New Arrivals) */}
      <CurvedYellowRibbon
        variant="left-loop"
        items={
          settings.trustItems && settings.trustItems.length > 0
            ? settings.trustItems
            : DEFAULT_TRUST_ITEMS
        }
      />

      {/* NEW ARRIVALS (Lazy-loaded on scroll, reveals products in batches) */}
      {settings.homeSections?.showNewArrivals !== false && (
      <ScrollSection skeletonHeight="h-72" onEnterView={loadProducts}>
        <section className="max-w-[1320px] mx-auto px-4 sm:px-8 space-y-6">
          <h2 className="font-serif-display text-xl sm:text-2xl font-bold text-center tracking-wide uppercase text-[#241610]">
            {t('newArrivals')}
          </h2>

          {productsLoading && !productsLoaded ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-60 sm:h-72 rounded-2xl bg-[#F5EDE1] animate-pulse" />
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
                {products.slice(0, visibleProducts).map((p) => (
                  <ProductCard key={p.id} product={p} />
                ))}
              </div>
              <LoadMoreSentinel
                hasMore={visibleProducts < products.length}
                onLoadMore={() => setVisibleProducts((n) => n + 8)}
                label="Loading more new arrivals…"
              />
            </>
          )}
        </section>
      </ScrollSection>
      )}

      {/* FULL-BLEED LIGHT GREEN BAND (Top cloud wave -> Flat bottom line) */}
      {settings.homeSections?.showArtisanJourney !== false && (
      <div className="space-y-0">
        <OrangeCloudWave topBg="#FDFBF2" fillColor="#D1FAE5" highlightColor="#A7F3D0" />
        <div
          className="relative overflow-hidden text-[#064E3B] pt-6 pb-12 sm:pt-10 sm:pb-16 -mt-px border-b-2 border-[#241610]"
          style={{
            backgroundColor: '#D1FAE5',
            backgroundImage:
              'radial-gradient(circle at 12% 28%, rgba(52,211,153,0.28) 0, rgba(52,211,153,0.28) 90px, transparent 92px), radial-gradient(circle at 88% 22%, rgba(252,211,58,0.22) 0, rgba(252,211,58,0.22) 120px, transparent 122px)',
          }}
        >
          {/* Subtle decorative curving handloom highlight swirl */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1440 240"
            preserveAspectRatio="none"
            className="pointer-events-none select-none absolute inset-x-0 top-6 w-full h-44 opacity-45"
          >
            <path
              d="M-40,120 C160,20 260,210 490,110 C720,10 920,210 1160,90 C1300,20 1400,120 1490,100"
              fill="none"
              stroke="#6EE7B7"
              strokeWidth="46"
              strokeLinecap="round"
            />
          </svg>

          <div className="relative max-w-[1320px] mx-auto px-4 sm:px-8 space-y-8 sm:space-y-10">
            {/* Welcome Copy inside the Light Green Band */}
            <div className="text-center max-w-2xl mx-auto space-y-3">
              <span className="inline-block px-3.5 py-1 rounded-full bg-[#FCD33A] border border-[#241610] text-[10px] font-extrabold uppercase tracking-widest text-[#18181B]">
                Transparent Artisan Journey
              </span>
              <h2 className="font-serif-display text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-[#064E3B] drop-shadow-xs">
                {settings.homeSections?.journeyTitle || 'Welcome to TruKala!'}
              </h2>
              <p className="text-xs sm:text-sm text-[#14532D] font-medium leading-relaxed max-w-lg mx-auto">
                {settings.homeSections?.journeySubtitle ||
                  'Direct from verified Odisha village workshops to your home — every weave, scroll, and brassware carries a field-checked Making Story.'}
              </p>
              <div className="pt-1">
                <Link
                  href="/explore"
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#FCD33A] hover:bg-white text-[#18181B] border-2 border-[#241610] text-xs sm:text-sm font-extrabold tracking-wide shadow-[0_4px_0_#064E3B] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
                >
                  Explore Crafts <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* 4 Playful Angled Colorful Promise Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {[
                {
                  icon: ShieldCheck,
                  title: 'Verified Makers',
                  desc: 'Artisans verified in person at their village studio.',
                  tilt: 'sm:-rotate-2',
                  bg: 'bg-[#8B7AE8] text-white',
                  iconBg: 'bg-white/25 border-white/50 text-white',
                },
                {
                  icon: CheckCircle2,
                  title: 'Checked Stories',
                  desc: 'Natural materials, hours spent & process documented.',
                  tilt: 'sm:rotate-1',
                  bg: 'bg-[#E94F2E] text-white',
                  iconBg: 'bg-white/25 border-white/50 text-white',
                },
                {
                  icon: QrCode,
                  title: 'QR Story Card',
                  desc: 'Scan the printed card inside every parcel.',
                  tilt: 'sm:-rotate-1',
                  bg: 'bg-[#F77AA5] text-[#18181B]',
                  iconBg: 'bg-white/60 border-[#241610]/30 text-[#18181B]',
                },
                {
                  icon: Truck,
                  title: 'Direct Delivery',
                  desc: 'Packed by the maker & shipped safely nationwide.',
                  tilt: 'sm:rotate-2',
                  bg: 'bg-[#FCD33A] text-[#18181B]',
                  iconBg: 'bg-white/60 border-[#241610]/30 text-[#18181B]',
                },
              ].map((card) => {
                const CIcon = card.icon;
                return (
                  <div
                    key={card.title}
                    className={`rounded-2xl border-2 border-[#241610] p-4 sm:p-5 shadow-[0_4px_0_#241610] hover:rotate-0 hover:-translate-y-1 transition-all duration-300 space-y-2 ${card.tilt} ${card.bg}`}
                  >
                    <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${card.iconBg}`}>
                      <CIcon className="w-5 h-5" />
                    </div>
                    <div className="font-extrabold text-sm sm:text-base tracking-wide leading-tight">
                      {card.title}
                    </div>
                    <p className="text-[11px] sm:text-xs opacity-90 leading-snug">
                      {card.desc}
                    </p>
                  </div>
                );
              })}
            </div>

          </div>
        </div>
      </div>
      )}

      {/* HOW KALASETU WORKS (Clean Ivory Section — outside the colored band) */}
      {settings.homeSections?.showHowItWorks !== false && (
      <ScrollSection skeletonHeight="h-[270px]">
        <section className="max-w-[1320px] mx-auto px-4 sm:px-8 space-y-5">
          <div className="text-center space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-widest text-[#9C3D24]">
              Transparent Artisan Journey
            </div>
            <h2 className="font-serif-display text-xl sm:text-2xl font-bold text-[#241610]">
              How TruKala Works
            </h2>
            <p className="text-xs text-[#6F5E53]">
              Click any step to expand — from artisan verification to packed parcel &amp; delivery
            </p>
          </div>

        <div className="flex flex-col md:flex-row gap-2.5 md:h-[270px] items-stretch">
          {[
            {
              title: '1. Artisan & Craft Verification',
              desc: 'Every weaver and craftsperson is verified in person at their Odisha village workshop.',
              icon: ShieldCheck,
              accent: 'text-[#9C3D24]',
              bg: 'from-[#8F3518] via-[#5A2110] to-[#241610]',
              img: settings.heroSlides[0]?.image || products[0]?.images?.[0] || '',
            },
            {
              title: '2. Product & Making Story Checked',
              desc: 'Each handcrafted piece and its Making Story (materials, days taken, process) is verified before listing.',
              icon: CheckCircle2,
              accent: 'text-emerald-700',
              bg: 'from-[#2F5D46] via-[#1E3D2E] to-[#12241B]',
              img: settings.featuredCategories[0]?.image || products[1]?.images?.[0] || '',
            },
            {
              title: '3. Direct Workshop Preparation',
              desc: 'Your order goes straight to the artisan’s studio so each piece is prepared and quality-checked.',
              icon: PackageCheck,
              accent: 'text-amber-700',
              bg: 'from-[#9A5B13] via-[#633A0B] to-[#2B1904]',
              img: settings.heroSlides[1]?.image || products[2]?.images?.[0] || '',
            },
            {
              title: '4. Packed With QR Story Card',
              desc: 'Packed carefully with a printed QR Making Story card showing the maker and craft heritage.',
              icon: QrCode,
              accent: 'text-sky-700',
              bg: 'from-[#1E3557] via-[#13233B] to-[#0B1524]',
              img: settings.featuredCategories[1]?.image || products[0]?.images?.[0] || '',
            },
            {
              title: '5. Safe Doorstep Delivery',
              desc: 'Track your handcrafted parcel in real time from the artisan’s village to your doorstep.',
              icon: Truck,
              accent: 'text-rose-700',
              bg: 'from-[#6D2E46] via-[#471D2D] to-[#210D14]',
              img: settings.heroSlides[2]?.image || products[1]?.images?.[0] || '',
            },
          ].map((step, idx) => {
            const isOpen = activeProcessIdx === idx;
            const StepIcon = step.icon;
            return (
              <button
                key={step.title}
                type="button"
                onClick={() => setActiveProcessIdx(idx)}
                className={`relative overflow-hidden rounded-2xl transition-all duration-500 ease-in-out text-left border border-[#E7DCCB]/80 shadow-sm ${
                  isOpen
                    ? 'md:flex-[4.2] h-52 md:h-full'
                    : 'md:w-14 md:flex-none h-12 md:h-full hover:opacity-95'
                }`}
              >
                <div className={`absolute inset-0 bg-gradient-to-b ${step.bg}`} />
                {step.img && (
                  <SkeletonImage
                    src={step.img}
                    alt={step.title}
                    containerClassName="absolute inset-0 w-full h-full overflow-hidden"
                    className={`w-full h-full object-cover transition-transform duration-700 ease-in-out ${
                      isOpen ? 'scale-100 opacity-75' : 'scale-110 opacity-60'
                    }`}
                  />
                )}
                <div
                  className={`absolute inset-0 transition-opacity duration-500 ${
                    isOpen
                      ? 'bg-gradient-to-t from-black/80 via-black/30 to-transparent'
                      : 'bg-black/35'
                  }`}
                />

                {isOpen ? (
                  <div className="relative z-10 h-full p-4 sm:p-5 flex items-end transition-all duration-500 ease-in-out">
                    <div className="flex items-center gap-3 max-w-lg">
                      <div className="w-10 h-10 rounded-full bg-white shadow-md flex items-center justify-center shrink-0">
                        <StepIcon className={`w-4 h-4 ${step.accent}`} />
                      </div>
                      <div className="text-white transition-all duration-500">
                        <div className="font-serif-display text-base sm:text-lg font-bold leading-snug">
                          {step.title}
                        </div>
                        <p className="text-[11px] sm:text-xs text-white/90 leading-relaxed mt-0.5 transition-opacity duration-500">
                          {step.desc}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="relative z-10 h-full p-2 md:pb-3.5 flex md:flex-col items-center justify-between md:justify-end gap-2">
                    <span className="md:hidden text-xs font-semibold text-white truncate pl-2">
                      {step.title}
                    </span>
                    <div className="w-8 h-8 rounded-full bg-white shadow-md flex items-center justify-center shrink-0">
                      <StepIcon className={`w-3.5 h-3.5 ${step.accent}`} />
                    </div>
                  </div>
                )}
              </button>
            );
          })}
        </div>
        </section>
      </ScrollSection>
      )}

      {/* SMALL ABOUT PREVIEW ON HOME (links to /about) */}
      <ScrollSection skeletonHeight="h-56">
      <section className="max-w-[1320px] mx-auto px-4 sm:px-8">
        <div className="bg-white rounded-3xl border border-[#E7DCCB] p-4 sm:p-8 grid grid-cols-12 gap-3 sm:gap-6 items-center shadow-xs">
          <div className="col-span-7 sm:col-span-8 space-y-2 sm:space-y-3 min-w-0">
            <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-[#9C3D24] block truncate">
              {t('aboutEyebrow')}
            </span>
            <h2 className="font-serif-display text-lg sm:text-3xl font-bold text-[#241610] leading-snug">
              {t('aboutHomeTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[#6F5E53] leading-relaxed line-clamp-3 sm:line-clamp-none">
              {t('aboutHomeDesc')}
            </p>
            <div className="pt-1">
              <Link
                href="/about"
                className="inline-flex items-center gap-1.5 sm:gap-2 px-3.5 sm:px-5 py-2 sm:py-2.5 rounded-xl bg-[#9C3D24] text-white text-[11px] sm:text-xs font-semibold hover:bg-[#7D2E19]"
              >
                {t('aboutHomeCta')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="col-span-5 sm:col-span-4 flex justify-end">
            <SkeletonImage
              src={products?.[0]?.images?.[0] || settings.heroSlides[0]?.image}
              alt="About TruKala Crafts"
              containerClassName="relative w-full max-w-[150px] sm:max-w-[260px] aspect-[4/3] rounded-xl sm:rounded-2xl border border-[#E7DCCB] shadow-sm overflow-hidden"
              className="w-full h-full object-cover"
              fallbackLabel="TruKala Crafts"
            />
          </div>
        </div>
      </section>
      </ScrollSection>

      {/* ADMIN-EDITABLE MAKING STORY BANNER */}
      <ScrollSection skeletonHeight="h-32">
      <section className="max-w-[1320px] mx-auto px-4 sm:px-8">
        <div className="rounded-2xl bg-gradient-to-r from-[#F9ECE0] via-[#F3DFCC] to-[#EBD0B8] border border-[#E2CBB5] p-4 sm:p-8 flex flex-row items-center justify-between gap-3 sm:gap-6">
          <div className="space-y-1 sm:space-y-1.5 min-w-0 flex-1">
            <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-bold uppercase tracking-wider text-[#8F3518]">
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Know the hands behind it.
            </div>
            <h3 className="font-serif-display text-base sm:text-2xl font-bold text-[#2C1E16] leading-snug">
              {settings.promoTitle}
            </h3>
            <p className="text-[11px] sm:text-sm text-[#6F5E53] line-clamp-2 sm:line-clamp-none">{settings.promoSubtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setQrScannerOpen(true)}
            className="shrink-0 ml-auto inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-5 py-2.5 sm:py-3 rounded-lg bg-[#8F3518] text-white text-[11px] sm:text-sm font-semibold hover:bg-[#6F260E] cursor-pointer whitespace-nowrap"
          >
            <QrCode className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" /> Scan QR Story Card
          </button>
        </div>
      </section>
      </ScrollSection>

      {/* SECOND CURVED LOOPING YELLOW RIBBON (above Verified Buyer Reviews) */}
      <CurvedYellowRibbon
        variant="right-loop"
        items={[
          'KNOW THE HANDS BEHIND IT',
          'VERIFIED MAKING STORIES',
          'DIRECT FROM ARTISAN VILLAGES',
          'ODISHA HANDLOOM & CRAFTS',
        ]}
      />

      {/* 2-ROW OPPOSITE-DIRECTION AUTO-SCROLLING BUYER REVIEWS (Pop-Art Dotted Cards UI, same flow) */}
      {settings.homeSections?.showReviews !== false && (
      <ScrollSection skeletonHeight="h-64" onEnterView={loadReviews}>
      {reviewsLoading && !reviewsLoaded ? (
        <div className="max-w-[1320px] mx-auto px-4 sm:px-8">
          <div className="h-56 rounded-3xl bg-[#F5EDE1] animate-pulse" />
        </div>
      ) : reviews.length > 0 ? (
        <section className="relative space-y-5 overflow-hidden py-4 bg-[#F3F4F6]/80 rounded-[36px] mx-2 sm:mx-6 border border-[#241610]/20">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-8 text-center space-y-2">
            <span className="inline-block px-3.5 py-1 rounded-full bg-[#FCD33A] border border-[#241610] text-[10px] font-extrabold uppercase tracking-wider text-[#18181B] shadow-[0_2px_0_#241610]">
              Testimonials
            </span>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-extrabold text-[#18181B]">
              {settings.homeSections?.reviewsTitle || 'What Our Customers Say'}
            </h2>
          </div>

          <div className="relative space-y-5">
            {/* Lightweight Alpha-Gradient Side Fades */}
            <div className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 bg-gradient-to-r from-[#F3F4F6] via-[#F3F4F6]/85 to-transparent z-10" />
            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 bg-gradient-to-l from-[#F3F4F6] via-[#F3F4F6]/85 to-transparent z-10" />

            {/* Row 1: Left -> Right */}
            <div className="overflow-hidden py-1">
            <div className="ks-marquee-track-ltr gap-5">
              {[0, 1].map((dup) => (
                <div key={`ltr-${dup}`} className="flex gap-5 pr-5">
                  {reviews.map((rev, idx) => {
                    const initials = (rev.buyerName || 'B')
                      .split(' ')
                      .map((w: string) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    const palette = [
                      { bg: '#FCD33A', badge: '#F5C418' },
                      { bg: '#FF7252', badge: '#F05A38' },
                      { bg: '#8BB8DC', badge: '#74A5CC' },
                    ][idx % 3];
                    const stars = Math.max(1, Math.min(5, Number(rev.rating || 5)));
                    return (
                      <div
                        key={`r1-${dup}-${rev.id}-${idx}`}
                        className="relative w-72 sm:w-80 shrink-0 rounded-2xl border-2 border-[#241610] p-4 pt-3.5 shadow-[0_4px_0_#241610] space-y-2.5"
                        style={{ backgroundColor: palette.bg }}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-10 h-10 rounded-full border-2 border-[#241610] flex items-center justify-center text-xs font-extrabold text-[#18181B] overflow-hidden shrink-0 shadow-[0_2px_0_#241610]"
                            style={{ backgroundColor: palette.badge }}
                          >
                            {rev.photoUrl ? (
                              <SkeletonImage
                                src={rev.photoUrl}
                                alt={rev.buyerName}
                                containerClassName="relative w-full h-full overflow-hidden"
                                className="w-full h-full object-cover"
                                fallbackLabel={initials}
                              />
                            ) : (
                              initials
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-[#18181B] truncate leading-tight">
                              {rev.buyerName}
                            </div>
                            <div className="text-[10px] font-semibold text-[#18181B]/75 truncate">
                              {rev.location || rev.productName}
                            </div>
                          </div>
                        </div>
                        <div className="text-sm tracking-wide text-[#18181B] font-bold leading-none">
                          {'★'.repeat(stars)}
                          <span className="opacity-45">{'☆'.repeat(5 - stars)}</span>
                        </div>
                        <p className="text-xs font-medium text-[#18181B]/90 line-clamp-3 leading-relaxed">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Row 2: Right -> Left */}
          <div className="overflow-hidden py-1">
            <div className="ks-marquee-track-rtl gap-5">
              {[0, 1].map((dup) => (
                <div key={`rtl-${dup}`} className="flex gap-5 pr-5">
                  {[...reviews].reverse().map((rev, idx) => {
                    const initials = (rev.buyerName || 'B')
                      .split(' ')
                      .map((w: string) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    const palette = [
                      { bg: '#8BB8DC', badge: '#74A5CC' },
                      { bg: '#FCD33A', badge: '#F5C418' },
                      { bg: '#FF7252', badge: '#F05A38' },
                    ][idx % 3];
                    const stars = Math.max(1, Math.min(5, Number(rev.rating || 5)));
                    return (
                      <div
                        key={`r2-${dup}-${rev.id}-${idx}`}
                        className="relative w-72 sm:w-80 shrink-0 rounded-2xl border-2 border-[#241610] p-4 pt-3.5 shadow-[0_4px_0_#241610] space-y-2.5"
                        style={{ backgroundColor: palette.bg }}
                      >
                        <div className="flex items-center gap-2.5">
                          <div
                            className="w-10 h-10 rounded-full border-2 border-[#241610] flex items-center justify-center text-xs font-extrabold text-[#18181B] overflow-hidden shrink-0 shadow-[0_2px_0_#241610]"
                            style={{ backgroundColor: palette.badge }}
                          >
                            {rev.photoUrl ? (
                              <SkeletonImage
                                src={rev.photoUrl}
                                alt={rev.buyerName}
                                containerClassName="relative w-full h-full overflow-hidden"
                                className="w-full h-full object-cover"
                                fallbackLabel={initials}
                              />
                            ) : (
                              initials
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-extrabold text-[#18181B] truncate leading-tight">
                              {rev.buyerName}
                            </div>
                            <div className="text-[10px] font-semibold text-[#18181B]/75 truncate">
                              {rev.location || rev.productName}
                            </div>
                          </div>
                        </div>
                        <div className="text-sm tracking-wide text-[#18181B] font-bold leading-none">
                          {'★'.repeat(stars)}
                          <span className="opacity-45">{'☆'.repeat(5 - stars)}</span>
                        </div>
                        <p className="text-xs font-medium text-[#18181B]/90 line-clamp-3 leading-relaxed">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          </div>
        </section>
      ) : null}
      </ScrollSection>
      )}

      {settings.homeSections?.showCertifications !== false && (
      <ScrollSection skeletonHeight="h-28">
        <CertificationsStrip certifications={settings.certifications || []} />
      </ScrollSection>
      )}

      {settings.homeSections?.showFaq !== false && settings.pages?.faq?.enabled !== false && (
      <ScrollSection skeletonHeight="h-64">
        <FaqShowcaseSection
          compact
          title={settings.pages?.faq?.title}
          subtitle={settings.pages?.faq?.subtitle}
          highlights={settings.pages?.faq?.highlights}
          items={settings.pages?.faq?.items}
        />
      </ScrollSection>
      )}

      <QrScannerModal open={qrScannerOpen} onClose={() => setQrScannerOpen(false)} />
    </div>
  );
}
