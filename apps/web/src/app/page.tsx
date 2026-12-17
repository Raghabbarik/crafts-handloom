'use client';

import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  CreditCard,
  QrCode,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ProductCard } from '@/components/ProductCard';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { DEFAULT_SITE_SETTINGS, SiteSettingsConfig } from '@/lib/site-settings';

export default function HomePage() {
  const { t } = useApp();
  const [products, setProducts] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [settings, setSettings] = useState<SiteSettingsConfig>(DEFAULT_SITE_SETTINGS);
  const [slide, setSlide] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadedImgs, setLoadedImgs] = useState<Record<string, boolean>>({});
  const [failedImgs, setFailedImgs] = useState<Record<string, boolean>>({});
  const markImgLoaded = (key: string) =>
    setLoadedImgs((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  const markImgFailed = (key: string) =>
    setFailedImgs((prev) => (prev[key] ? prev : { ...prev, [key]: true }));

  useEffect(() => {
    Promise.all([
      apiFetch('/products'),
      apiFetch('/site-settings'),
      fetch('/api/reviews-store', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { reviews: [] }))
        .catch(() => ({ reviews: [] })),
    ])
      .then(([prods, site, revJson]) => {
        setProducts(prods);
        if (Array.isArray(revJson?.reviews) && revJson.reviews.length > 0) {
          setReviews(revJson.reviews.filter((r: any) => r.approved && r.featuredOnHome !== false));
        } else {
          setReviews([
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
          ]);
        }
        if (site?.heroSlides?.length) {
          setSettings({
            ...DEFAULT_SITE_SETTINGS,
            ...site,
            featuredCategories:
              site.featuredCategories?.length > 0
                ? site.featuredCategories
                : DEFAULT_SITE_SETTINGS.featuredCategories,
          });
        }
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (settings.heroSlides.length <= 1) return;
    const timer = setInterval(() => {
      setSlide((prev) => (prev + 1) % settings.heroSlides.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [settings.heroSlides.length]);

  const activeSlide = settings.heroSlides[slide] || settings.heroSlides[0];

  return (
    <div className="space-y-10 pb-10">
      {/* HERO CAROUSEL */}
      {loading ? (
        <section className="relative w-full h-[430px] sm:h-[510px] md:h-[550px] bg-[#F5EDE1] animate-pulse border-b border-[#E7DCCB]" />
      ) : (
      <section className="relative w-full h-[430px] sm:h-[510px] md:h-[550px] overflow-hidden border-b border-[#E7DCCB] bg-[#F5EDE1]">
        {activeSlide?.image && !failedImgs[`hero-${slide}`] ? (
          <>
            {!loadedImgs[`hero-${slide}`] && (
              <div className="absolute inset-0 bg-white/40 backdrop-blur-md animate-pulse" />
            )}
            <img
              src={activeSlide.image}
              alt={activeSlide.title}
              onLoad={() => markImgLoaded(`hero-${slide}`)}
              onError={() => markImgFailed(`hero-${slide}`)}
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ${
                loadedImgs[`hero-${slide}`] ? 'opacity-100' : 'opacity-0'
              }`}
            />
          </>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#FAF5EC] via-[#F1E4D3]/85 to-[#E4CEB4]/75 backdrop-blur-xl" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#FCF9F4] via-[#FCF9F4]/88 to-transparent" />

        <div className="relative h-full max-w-[1320px] mx-auto px-4 sm:px-8 flex items-center justify-between">
          <div className="max-w-xl space-y-3.5">
            <div className="font-serif-display italic text-2xl sm:text-3xl text-[#8F3518]">
              {activeSlide.eyebrow}
            </div>
            <h1 className="font-serif-display text-3xl sm:text-5xl font-bold text-[#2C1E16] leading-[1.12]">
              {activeSlide.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#6F5E53] max-w-md leading-relaxed">
              {activeSlide.subtitle}
            </p>
            <div className="pt-2">
              <Link
                href={activeSlide.ctaHref || '/explore'}
                className="inline-block px-6 py-3 rounded-lg bg-[#8F3518] text-white text-xs sm:text-sm font-semibold hover:bg-[#6F260E] shadow-sm"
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

      {/* HANDLOOM-TEXTURED FOREST GREEN MARQUEE TRUST STRIP */}
      <section
        className="relative overflow-hidden text-[#FDFBF2] -mt-10 shadow-sm border-y border-[#8F281C]/60"
        style={{
          backgroundColor: '#103A2B',
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 0), linear-gradient(115deg, rgba(16,58,43,0.96) 0%, rgba(16,58,43,0.9) 34%, rgba(143,40,28,0.88) 34.5%, rgba(143,40,28,0.88) 44%, rgba(16,58,43,0.92) 44.5%, rgba(16,58,43,0.96) 100%)',
          backgroundSize: '6px 6px, 100% 100%',
        }}
      >
        <div className="py-1.5 overflow-hidden">
          <div className="ks-marquee-track items-center text-[11px] font-bold tracking-wider uppercase whitespace-nowrap">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center gap-12 sm:gap-20 pr-12 sm:pr-20">
                <div className="flex items-center gap-2">
                  <span className="p-1 rounded-full bg-[#FDE047] text-[#241610] shadow-xs">
                    <CreditCard className="w-3.5 h-3.5" />
                  </span>
                  <span>{t('trustPayments')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="p-1 rounded-full bg-[#FDE047] text-[#241610] shadow-xs">
                    <Star className="w-3.5 h-3.5 fill-current" />
                  </span>
                  <span>{t('trustStories')}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="p-1 rounded-full bg-[#FDE047] text-[#241610] shadow-xs">
                    <Truck className="w-3.5 h-3.5" />
                  </span>
                  <span>{t('trustDelivery')}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SHOP BY CATEGORY (Skeleton while loading, Clean Square Images when loaded) */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-8">
        <div className="bg-white rounded-3xl border border-[#E7DCCB] shadow-md px-5 sm:px-8 py-6">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex flex-col items-center gap-2.5 animate-pulse">
                  <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl bg-[#F5EDE1]" />
                  <div className="h-3.5 w-24 rounded bg-[#F5EDE1]" />
                  <div className="h-2.5 w-20 rounded bg-[#F5EDE1]/70" />
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-6 text-center">
              {settings.featuredCategories.map((cat, idx) => {
                const subText =
                  cat.subcategories && cat.subcategories.length > 0
                    ? cat.subcategories.slice(0, 2).map((s) => s.label).join(', ') +
                      (cat.subcategories.length > 2 ? ' & more' : '')
                    : 'Authentic Odisha Crafts';
                return (
                  <Link
                    key={`${cat.slug}-${idx}`}
                    href={`/explore?category=${encodeURIComponent(cat.slug)}`}
                    className="group flex flex-col items-center gap-2.5"
                  >
                    <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border border-white/70 bg-white/45 backdrop-blur-md flex items-center justify-center overflow-hidden shadow-xs group-hover:scale-105 transition duration-300">
                      {cat.image && !failedImgs[`cat-${cat.slug}-${idx}`] ? (
                        <>
                          {!loadedImgs[`cat-${cat.slug}-${idx}`] && (
                            <div className="absolute inset-0 bg-white/45 backdrop-blur-md animate-pulse" />
                          )}
                          <img
                            src={cat.image}
                            alt={cat.label}
                            onLoad={() => markImgLoaded(`cat-${cat.slug}-${idx}`)}
                            onError={() => markImgFailed(`cat-${cat.slug}-${idx}`)}
                            className={`w-full h-full object-cover transition-opacity duration-300 ${
                              loadedImgs[`cat-${cat.slug}-${idx}`] ? 'opacity-100' : 'opacity-0'
                            }`}
                          />
                        </>
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-white/60 via-[#F6ECE0]/50 to-[#E7DCCB]/50 backdrop-blur-md flex items-center justify-center text-[#9C3D24] font-serif-display font-bold text-lg">
                          {cat.label.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="space-y-0.5">
                      <div className="font-bold text-sm text-[#241610] group-hover:text-[#9C3D24] transition">
                        {cat.label}
                      </div>
                      <div className="text-[11px] text-[#6F5E53] leading-snug line-clamp-2 max-w-[160px] mx-auto">
                        {subText}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* NEW ARRIVALS */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-8 space-y-6">
        <h2 className="font-serif-display text-xl sm:text-2xl font-bold text-center tracking-wide uppercase text-[#241610]">
          {t('newArrivals')}
        </h2>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-72 rounded-2xl bg-[#F5EDE1] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* SMALL ABOUT PREVIEW ON HOME (links to /about) */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-8">
        <div className="bg-white rounded-3xl border border-[#E7DCCB] p-6 sm:p-8 grid md:grid-cols-12 gap-6 items-center shadow-xs">
          <div className="md:col-span-8 space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9C3D24]">
              {t('aboutEyebrow')}
            </span>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-bold text-[#241610]">
              {t('aboutHomeTitle')}
            </h2>
            <p className="text-sm text-[#6F5E53] leading-relaxed">
              {t('aboutHomeDesc')}
            </p>
            <div className="pt-1">
              <Link
                href="/about"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold hover:bg-[#7D2E19]"
              >
                {t('aboutHomeCta')} <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="md:col-span-4 flex justify-center">
            <img
              src="/sample-media/stole-kotpad.jpg"
              alt="About KalaSetu Crafts"
              className="w-full max-w-[260px] aspect-[4/3] object-cover rounded-2xl border border-[#E7DCCB] shadow-sm"
            />
          </div>
        </div>
      </section>

      {/* ADMIN-EDITABLE MAKING STORY BANNER */}
      <section className="max-w-[1320px] mx-auto px-4 sm:px-8">
        <div className="rounded-2xl bg-gradient-to-r from-[#F9ECE0] via-[#F3DFCC] to-[#EBD0B8] border border-[#E2CBB5] p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#8F3518]">
              <ShieldCheck className="w-4 h-4" /> Know the hands behind it.
            </div>
            <h3 className="font-serif-display text-2xl font-bold text-[#2C1E16]">
              {settings.promoTitle}
            </h3>
            <p className="text-xs sm:text-sm text-[#6F5E53]">{settings.promoSubtitle}</p>
          </div>
          <Link
            href="/story/KS-MS-PASAPALLI-01"
            className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#8F3518] text-white text-xs sm:text-sm font-semibold hover:bg-[#6F260E]"
          >
            <QrCode className="w-4 h-4" /> View Sample Story Card
          </Link>
        </div>
      </section>

      {/* 2-ROW OPPOSITE-DIRECTION AUTO-SCROLLING BUYER REVIEWS (Before Footer) */}
      {reviews.length > 0 && (
        <section className="space-y-4 overflow-hidden py-2">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-8 text-center space-y-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[#9C3D24]">
              Verified Buyer Stories
            </span>
            <h2 className="font-serif-display text-2xl sm:text-3xl font-bold text-[#241610]">
              Loved by Craft Collectors Across India
            </h2>
          </div>

          {/* Row 1: Left -> Right */}
          <div className="overflow-hidden">
            <div className="ks-marquee-track-ltr gap-4">
              {[0, 1].map((dup) => (
                <div key={`ltr-${dup}`} className="flex gap-4 pr-4">
                  {reviews.map((rev, idx) => {
                    const initials = (rev.buyerName || 'B')
                      .split(' ')
                      .map((w: string) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <div
                        key={`r1-${dup}-${rev.id}-${idx}`}
                        className="w-72 sm:w-80 shrink-0 bg-white rounded-2xl border border-[#E7DCCB] p-4 shadow-xs space-y-2.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-amber-500 font-bold">
                            {'★'.repeat(rev.rating || 5)}
                          </span>
                          <span className="text-[10px] text-[#6F5E53] truncate max-w-[130px]">
                            {rev.productName}
                          </span>
                        </div>
                        <p className="text-xs text-[#241610] line-clamp-2 leading-relaxed">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                        <div className="flex items-center gap-2.5 pt-1">
                          {rev.photoUrl ? (
                            <img
                              src={rev.photoUrl}
                              alt={rev.buyerName}
                              className="w-8 h-8 rounded-full object-cover border border-[#E7DCCB] shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#9C3D24] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                              {initials}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[#9C3D24] truncate">
                              {rev.buyerName}
                            </div>
                            <div className="text-[10px] text-[#6F5E53] truncate">{rev.location}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>

          {/* Row 2: Right -> Left */}
          <div className="overflow-hidden">
            <div className="ks-marquee-track-rtl gap-4">
              {[0, 1].map((dup) => (
                <div key={`rtl-${dup}`} className="flex gap-4 pr-4">
                  {[...reviews].reverse().map((rev, idx) => {
                    const initials = (rev.buyerName || 'B')
                      .split(' ')
                      .map((w: string) => w[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <div
                        key={`r2-${dup}-${rev.id}-${idx}`}
                        className="w-72 sm:w-80 shrink-0 bg-[#FBF9F5] rounded-2xl border border-[#E7DCCB] p-4 shadow-xs space-y-2.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-amber-500 font-bold">
                            {'★'.repeat(rev.rating || 5)}
                          </span>
                          <span className="text-[10px] text-[#6F5E53] truncate max-w-[130px]">
                            {rev.productName}
                          </span>
                        </div>
                        <p className="text-xs text-[#241610] line-clamp-2 leading-relaxed">
                          &ldquo;{rev.comment}&rdquo;
                        </p>
                        <div className="flex items-center gap-2.5 pt-1">
                          {rev.photoUrl ? (
                            <img
                              src={rev.photoUrl}
                              alt={rev.buyerName}
                              className="w-8 h-8 rounded-full object-cover border border-[#E7DCCB] shrink-0"
                            />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-[#1E3557] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                              {initials}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-[#9C3D24] truncate">
                              {rev.buyerName}
                            </div>
                            <div className="text-[10px] text-[#6F5E53] truncate">{rev.location}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
