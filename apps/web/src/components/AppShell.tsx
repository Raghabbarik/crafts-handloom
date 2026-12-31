'use client';

import {
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Globe,
  Home,
  LayoutDashboard,
  Package,
  Search,
  ShoppingBag,
  Store,
  User,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { AutoTranslator } from '@/components/AutoTranslator';
import { CenteredOfferModal } from '@/components/CenteredOfferModal';
import { CurvedYellowRibbon } from '@/components/CurvedYellowRibbon';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { IntroSplash } from '@/components/IntroSplash';
import { SiteLogo } from '@/components/SiteLogo';
import { isRealCompanyLogo, setSharedSiteLogo } from '@/hooks/useSiteLogo';
import { useApp } from '@/context/AppContext';
import { COUNTRIES, CountryCode } from '@/i18n/currencies';
import { LANGUAGES, LangCode } from '@/i18n/translations';
import { apiFetch } from '@/lib/api';
import {
  AdvertisementConfig,
  AdRotationConfig,
  DEFAULT_AD_ROTATION,
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_SITE_SETTINGS,
  FeaturedCategoryConfig,
  FooterConfig,
} from '@/lib/site-settings';
import { isValidLiveImageUrl } from '@/components/SkeletonImage';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { lang, setLang, country, setCountry, currency, t, user, cart } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [langMenuTab, setLangMenuTab] = useState<'lang' | 'country'>('lang');
  const langMenuRef = useRef<HTMLDivElement | null>(null);
  const [navCategories, setNavCategories] = useState<FeaturedCategoryConfig[]>(
    DEFAULT_SITE_SETTINGS.featuredCategories,
  );
  const [productsMenuOpen, setProductsMenuOpen] = useState(false);
  const [hoveredCatSlug, setHoveredCatSlug] = useState<string>(
    DEFAULT_SITE_SETTINGS.featuredCategories[0]?.slug || '',
  );
  const productsCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!langMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (langMenuRef.current && !langMenuRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLangMenuOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [langMenuOpen]);
  const [activeAds, setActiveAds] = useState<AdvertisementConfig[]>([]);
  const [allAds, setAllAds] = useState<AdvertisementConfig[]>([]);
  const [adRotation, setAdRotation] = useState<AdRotationConfig>(DEFAULT_AD_ROTATION);
  const [adDismissed, setAdDismissed] = useState(false);
  const [adDelayReady, setAdDelayReady] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setAdDelayReady(true), 60_000);
    return () => clearTimeout(t);
  }, []);
  const [footerConfig, setFooterConfig] = useState<FooterConfig>(DEFAULT_FOOTER_CONFIG);
  const [siteLogo, setSiteLogo] = useState<string>('');
  const recordedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      const cachedLogo = localStorage.getItem('kalasetu_site_logo');
      if (cachedLogo && isRealCompanyLogo(cachedLogo)) {
        setSiteLogo(cachedLogo);
      }
    } catch {
      // ignore
    }
    apiFetch('/site-settings')
      .then((s) => {
        const resolvedLogo = s?.logoUrl || s?.footer?.logoUrl;
        if (resolvedLogo && isRealCompanyLogo(resolvedLogo)) {
          setSiteLogo(resolvedLogo);
          setSharedSiteLogo(resolvedLogo);
        }
        if (s?.footer) {
          setFooterConfig({ ...DEFAULT_FOOTER_CONFIG, ...s.footer });
        }
        if (Array.isArray(s?.featuredCategories) && s.featuredCategories.length > 0) {
          setNavCategories(s.featuredCategories);
          setHoveredCatSlug((prev) => prev || s.featuredCategories[0]?.slug || '');
        }
        if (s?.adRotation) {
          setAdRotation({ ...DEFAULT_AD_ROTATION, ...s.adRotation });
        }
        const ads: AdvertisementConfig[] = Array.isArray(s?.ads) ? s.ads : [];
        setAllAds(ads);
        if (ads.length === 0) {
          setActiveAds([]);
          return;
        }
        const capKey = `kalasetu_ad_caps_${user?.id || 'guest'}`;
        let caps: Record<string, { count: number; lastShownAt: number }> = {};
        try {
          caps = JSON.parse(localStorage.getItem(capKey) || '{}');
        } catch {
          caps = {};
        }

        const now = Date.now();
        const today = new Date().toISOString().slice(0, 10);
        const eligible = ads.filter((ad) => {
          if (!ad.active || !ad.title?.trim()) return false;
          if (ad.startAt && today < ad.startAt) return false;
          if (ad.endAt && today > ad.endAt) return false;
          const st = caps[ad.id] || { count: 0, lastShownAt: 0 };
          if (st.count >= (ad.maxImpressionsPerUser || 3)) return false;
          const cooldownMs = (ad.cooldownMinutes ?? 60) * 60_000;
          if (st.lastShownAt && now - st.lastShownAt < cooldownMs && !recordedRef.current.has(ad.id)) {
            return false;
          }
          return true;
        });

        if (eligible.length === 0) {
          setActiveAds([]);
          return;
        }

        setActiveAds(eligible);
        setAdDismissed(false);

        let updated = false;
        for (const chosen of eligible) {
          if (!recordedRef.current.has(chosen.id)) {
            recordedRef.current.add(chosen.id);
            const prev = caps[chosen.id] || { count: 0, lastShownAt: 0 };
            caps[chosen.id] = { count: prev.count + 1, lastShownAt: now };
            updated = true;
          }
        }
        if (updated) {
          try {
            localStorage.setItem(capKey, JSON.stringify(caps));
          } catch {
            // ignore
          }
        }
      })
      .catch(() => undefined);
  }, [user?.id]);

  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const y = window.scrollY || 0;
      setScrolled((prev) => (prev ? y > 15 : y > 50));
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/ks-ctrl-9482') ||
    pathname.startsWith('/employe') ||
    pathname.startsWith('/ks-desk-7319') ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/seller')
  ) {
    return <ErrorBoundary label="Console">{children}</ErrorBoundary>;
  }

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    router.push(`/explore${searchTerm.trim() ? `?q=${encodeURIComponent(searchTerm.trim())}` : ''}`);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FDFBF2] text-[#241610] overflow-x-clip">
      <IntroSplash />
      <CenteredOfferModal ads={allAds} rotation={adRotation} userId={user?.id} />
      {/* Frequency-Capped Advertisements & Offers Right-to-Left Scrolling Bar (shows after 1 min) */}
      {adDelayReady && activeAds.length > 0 && !adDismissed && (
        <div className="bg-[#241610] text-[#FDFBF2] text-[11px] py-1.5 relative overflow-hidden">
          <div className="flex items-center pr-8 overflow-hidden">
            <div className="ks-marquee-track items-center gap-10 whitespace-nowrap">
              {[0, 1].map((dup) => (
                <div key={dup} className="flex items-center gap-10 pr-10">
                  {activeAds.map((ad) => (
                    <span key={`${dup}-${ad.id}`} className="inline-flex items-center gap-2">
                      {ad.badge && (
                        <span className="px-2 py-0.5 rounded-full bg-[#C98A1E] text-[#241610] text-[9px] font-extrabold uppercase shrink-0">
                          {ad.badge}
                        </span>
                      )}
                      <span className="font-medium">{ad.title}</span>
                      {ad.ctaText && ad.ctaHref && (
                        <Link
                          href={ad.ctaHref}
                          className="underline font-bold text-[#FDE047] hover:text-white shrink-0"
                        >
                          {ad.ctaText}
                        </Link>
                      )}
                      <span className="text-[#C98A1E]/60 pl-4">✦</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAdDismissed(true)}
            aria-label="Dismiss advertisement"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#241610]/90 text-zinc-300 hover:text-white font-bold flex items-center justify-center"
          >
            ×
          </button>
        </div>
      )}

      {/* Sticky Header -> Smooth Single-Layer Pill Transition */}
      <header
        className={`sticky top-0 z-40 transition-[padding] duration-300 ease-out ${
          scrolled ? 'pt-2 px-3 sm:px-6' : 'pt-0 px-0'
        }`}
      >
        <div
          className={`mx-auto flex items-center justify-between gap-2 sm:gap-4 bg-white/95 backdrop-blur-md transition-[max-width,height,padding,border-radius,box-shadow] duration-300 ease-out will-change-[max-width,height] ${
            scrolled
              ? 'max-w-[1080px] rounded-full border border-[#241610]/15 shadow-[0_8px_24px_rgba(36,22,16,0.10)] px-3 sm:px-5 h-11'
              : 'max-w-full border-b border-[#E7DCCB] px-3 sm:px-8 h-14'
          }`}
        >
          <div className="w-full max-w-[1260px] mx-auto flex items-center justify-between gap-2 sm:gap-4">
          {/* Left Circular Brand Logo (shifted slightly left, smooth text collapse on scroll) */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0 min-w-0">
            <SiteLogo
              src={siteLogo}
              alt="TruKala"
              className={`rounded-full border border-[#E7DCCB] shrink-0 transition-[width,height] duration-300 ease-out ${
                scrolled ? 'w-9 h-9' : 'w-11 h-11 sm:w-12 sm:h-12'
              }`}
            />
            <span
              className={`font-serif-display font-bold text-lg sm:text-xl tracking-tight text-[#241610] whitespace-nowrap overflow-hidden transition-[max-width,opacity] duration-300 ease-out ${
                scrolled ? 'max-w-0 opacity-0' : 'max-w-[140px] opacity-100'
              }`}
            >
              {t('brand')}
            </span>
          </Link>

          {/* Center Highlighted Nav Pill Buttons: Home · Products (Cascading Menu) · Gallery · About · Support */}
          <nav
            className={`hidden lg:flex items-center font-semibold transition-all duration-300 ${
              scrolled ? 'gap-1.5 text-[11px]' : 'gap-2 text-xs'
            }`}
          >
            <Link
              href="/"
              className={`rounded-full transition-all duration-200 whitespace-nowrap ${
                scrolled ? 'px-3 py-1' : 'px-3.5 py-1.5'
              } ${
                pathname === '/'
                  ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610] shadow-[0_2px_0_#241610] font-bold'
                  : 'bg-[#FAF5EC]/80 text-[#241610] border border-[#E7DCCB] hover:border-[#241610] hover:bg-[#FCD33A]/35 hover:text-[#18181B]'
              }`}
            >
              {t('home')}
            </Link>

            {/* PRODUCTS WITH HOVER CASCADING CATEGORIES -> SUBCATEGORIES */}
            <div
              className="relative"
              onMouseEnter={() => {
                if (productsCloseTimerRef.current) clearTimeout(productsCloseTimerRef.current);
                setProductsMenuOpen(true);
                if (!hoveredCatSlug && navCategories[0]?.slug) {
                  setHoveredCatSlug(navCategories[0].slug);
                }
              }}
              onMouseLeave={() => {
                productsCloseTimerRef.current = setTimeout(() => setProductsMenuOpen(false), 160);
              }}
            >
              <Link
                href="/explore"
                className={`inline-flex items-center gap-1 rounded-full transition-all duration-200 whitespace-nowrap ${
                  scrolled ? 'px-3 py-1' : 'px-3.5 py-1.5'
                } ${
                  pathname.startsWith('/explore')
                    ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610] shadow-[0_2px_0_#241610] font-bold'
                    : 'bg-[#FAF5EC]/80 text-[#241610] border border-[#E7DCCB] hover:border-[#241610] hover:bg-[#FCD33A]/35 hover:text-[#18181B]'
                }`}
              >
                <span>{t('products')}</span>
                <ChevronDown
                  className={`w-3 h-3 transition-transform duration-200 ${
                    productsMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </Link>

              {productsMenuOpen && navCategories.length > 0 && (() => {
                const activeCat =
                  navCategories.find((c) => c.slug === hoveredCatSlug) || navCategories[0];
                const subs = activeCat?.subcategories || [];
                return (
                  <div className="absolute left-0 top-full pt-2 z-50">
                    <div className="flex bg-[#FFFDF9] rounded-2xl border-2 border-[#241610] shadow-[0_8px_0_#241610] overflow-hidden min-w-[460px]">
                      {/* Column 1: Categories */}
                      <div className="w-56 border-r border-[#E7DCCB] p-2 space-y-1 bg-[#FAF5EC]/50">
                        <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#6F5E53]">
                          Categories
                        </div>
                        {navCategories.map((cat) => {
                          const isHovered = activeCat?.slug === cat.slug;
                          return (
                            <Link
                              key={cat.slug}
                              href={`/explore?category=${encodeURIComponent(cat.slug)}`}
                              onMouseEnter={() => setHoveredCatSlug(cat.slug)}
                              onClick={() => setProductsMenuOpen(false)}
                              className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                                isHovered
                                  ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610]'
                                  : 'text-[#241610] hover:bg-white'
                              }`}
                            >
                              <span className="truncate">{cat.label}</span>
                              <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-70" />
                            </Link>
                          );
                        })}
                      </div>

                      {/* Column 2: Subcategories of hovered Category */}
                      <div className="flex-1 p-2.5 space-y-1.5 min-w-[220px]">
                        <div className="px-2 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#9C3D24]">
                          {activeCat?.label || 'Subcategories'}
                        </div>
                        {subs.length > 0 ? (
                          subs.map((sub) => (
                            <Link
                              key={sub.slug}
                              href={`/explore?category=${encodeURIComponent(activeCat.slug)}&subcategory=${encodeURIComponent(sub.slug)}`}
                              onClick={() => setProductsMenuOpen(false)}
                              className="block px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#241610] hover:bg-[#F5EFE0] hover:text-[#9C3D24] transition-colors"
                            >
                              {sub.label}
                            </Link>
                          ))
                        ) : (
                          <div className="px-2.5 py-2 text-[11px] text-[#6F5E53]">
                            No subcategories yet.
                          </div>
                        )}
                        <div className="pt-1.5 mt-1.5 border-t border-[#E7DCCB]">
                          <Link
                            href={`/explore?category=${encodeURIComponent(activeCat.slug)}`}
                            onClick={() => setProductsMenuOpen(false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-extrabold text-[#9C3D24] hover:underline"
                          >
                            View all in {activeCat?.label} →
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

            {[
              { href: '/gallery', label: t('gallery'), active: pathname.startsWith('/gallery') },
              { href: '/about', label: t('about'), active: pathname === '/about' },
              { href: '/support', label: t('support'), active: pathname.startsWith('/support') },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full transition-all duration-200 whitespace-nowrap ${
                  scrolled ? 'px-3 py-1' : 'px-3.5 py-1.5'
                } ${
                  item.active
                    ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610] shadow-[0_2px_0_#241610] font-bold'
                    : 'bg-[#FAF5EC]/80 text-[#241610] border border-[#E7DCCB] hover:border-[#241610] hover:bg-[#FCD33A]/35 hover:text-[#18181B]'
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right Controls: Inline Search -> Cart -> Black Pill Profile / Sign In -> Custom Language Pill */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <form
              onSubmit={handleSearchSubmit}
              className={`flex items-center rounded-full transition-all duration-300 ease-out ${
                searchOpen
                  ? 'bg-[#FAF5EC] border border-[#241610] pl-2.5 pr-1 py-0.5 shadow-xs'
                  : ''
              }`}
            >
              <button
                type="button"
                aria-label="Search"
                onClick={() => setSearchOpen((v) => !v)}
                className={`rounded-full hover:bg-[#F5EFE0] flex items-center justify-center text-[#241610] transition-all shrink-0 ${
                  scrolled ? 'w-7 h-7' : 'w-8 h-8'
                }`}
              >
                <Search className={scrolled ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              </button>
              <div
                className={`flex items-center overflow-hidden transition-all duration-300 ease-out ${
                  searchOpen ? 'w-32 sm:w-48 opacity-100 ml-1' : 'w-0 opacity-0'
                }`}
              >
                <input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={t('searchPlaceholder')}
                  className="w-full bg-transparent text-xs text-[#241610] placeholder:text-[#6F5E53] focus:outline-none"
                />
                {searchOpen && (
                  <button
                    type="button"
                    aria-label="Close search"
                    onClick={() => setSearchOpen(false)}
                    className="p-1 text-[#6F5E53] hover:text-[#241610] shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </form>

            <Link
              href="/cart"
              aria-label={t('cart')}
              className={`relative rounded-full hover:bg-[#F5EFE0] flex items-center justify-center text-[#241610] transition-all ${
                scrolled ? 'w-7 h-7' : 'w-8 h-8'
              }`}
            >
              <ShoppingBag className={scrolled ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#9C3D24] text-white text-[10px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>

            {user ? (
              user.role === 'SELLER' ? (
                <Link
                  href="/seller"
                  aria-label="Seller Dashboard"
                  title={`${user.name} — Seller Dashboard`}
                  className={`inline-flex items-center gap-1.5 rounded-full bg-[#18181B] text-amber-400 font-semibold hover:bg-[#9C3D24] hover:text-white transition whitespace-nowrap ${
                    scrolled ? 'px-2.5 py-1 text-[11px]' : 'px-2.5 sm:px-3.5 py-1.5 text-xs'
                  }`}
                >
                  <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
              ) : (
                <Link
                  href="/profile"
                  aria-label={t('profile')}
                  title={user.name}
                  className={`rounded-full bg-[#18181B] text-white font-semibold hover:bg-[#9C3D24] transition flex items-center justify-center shrink-0 overflow-hidden border border-[#241610] ${
                    scrolled ? 'w-7 h-7' : 'w-8 h-8'
                  }`}
                >
                  {isValidLiveImageUrl(user.avatarUrl) ? (
                    <img
                      src={user.avatarUrl!}
                      alt={user.name || 'Profile'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className={scrolled ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
                  )}
                </Link>
              )
            ) : (
              <Link
                href="/login"
                className={`rounded-full bg-[#18181B] text-white font-semibold hover:bg-[#9C3D24] transition whitespace-nowrap ${
                  scrolled ? 'px-2.5 py-1 text-[11px]' : 'px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs'
                }`}
              >
                {t('signInUp')}
              </Link>
            )}

            {/* Custom Styled Language Selector Popover */}
            <div ref={langMenuRef} className="relative hidden sm:block">
              <button
                type="button"
                aria-label="Select Language & Country"
                aria-expanded={langMenuOpen}
                onClick={() => setLangMenuOpen((v) => !v)}
                data-no-translate
                className={`inline-flex items-center gap-1.5 rounded-full bg-white border border-[#241610]/25 hover:border-[#241610] shadow-xs font-bold text-[#241610] transition-all cursor-pointer ${
                  scrolled ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]'
                }`}
              >
                <span className="leading-none">{currency.flag}</span>
                <span>{lang.toUpperCase()} | {currency.currency}</span>
                <ChevronDown
                  className={`w-3 h-3 text-[#6F5E53] transition-transform duration-200 ${
                    langMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {langMenuOpen && (
                <div
                  data-no-translate
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#FFFDF9] border-2 border-[#241610] shadow-[0_6px_0_#241610] p-2 z-50 space-y-2"
                >
                  <div className="grid grid-cols-2 gap-1 bg-[#F5EFE0] rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => setLangMenuTab('lang')}
                      className={`py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide transition ${
                        langMenuTab === 'lang'
                          ? 'bg-[#241610] text-white'
                          : 'text-[#6F5E53] hover:text-[#241610]'
                      }`}
                    >
                      Language ({LANGUAGES.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setLangMenuTab('country')}
                      className={`py-1.5 rounded-lg text-[10px] font-extrabold uppercase tracking-wide transition ${
                        langMenuTab === 'country'
                          ? 'bg-[#241610] text-white'
                          : 'text-[#6F5E53] hover:text-[#241610]'
                      }`}
                    >
                      Country · {currency.symbol.trim()}
                    </button>
                  </div>

                  {langMenuTab === 'lang' ? (
                    <div className="max-h-72 overflow-y-auto space-y-1 pr-0.5">
                      {LANGUAGES.map((l) => {
                        const active = l.code === lang;
                        return (
                          <button
                            key={l.code}
                            type="button"
                            onClick={() => {
                              setLang(l.code as LangCode);
                              setLangMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                              active
                                ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610]'
                                : 'text-[#241610] hover:bg-[#F5EFE0]'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span className="px-1.5 py-0.5 rounded-md bg-white/80 border border-[#241610]/20 text-[10px] font-extrabold">
                                {l.code.toUpperCase()}
                              </span>
                              <span>{l.label}</span>
                            </span>
                            <span className="flex items-center gap-1.5 text-[11px] text-[#6F5E53]">
                              <span>{l.native}</span>
                              {active && <Check className="w-3.5 h-3.5 text-[#18181B]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="max-h-72 overflow-y-auto space-y-1 pr-0.5">
                      {COUNTRIES.map((c) => {
                        const active = c.code === country;
                        return (
                          <button
                            key={c.code}
                            type="button"
                            onClick={() => {
                              setCountry(c.code as CountryCode);
                              setLangMenuOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-bold transition-colors ${
                              active
                                ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610]'
                                : 'text-[#241610] hover:bg-[#F5EFE0]'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              <span className="text-sm leading-none">{c.flag}</span>
                              <span>{c.country}</span>
                            </span>
                            <span className="flex items-center gap-1 text-[10px] text-[#6F5E53] font-extrabold">
                              <span>{c.currency} ({c.symbol.trim()})</span>
                              {active && <Check className="w-3.5 h-3.5 text-[#18181B]" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
          </div>
        </div>
      </header>

      <AutoTranslator />

      <main className="flex-1">
        <ErrorBoundary label="Storefront">{children}</ErrorBoundary>
      </main>

      {/* Flowing yellow looping ribbon traveling across all secondary storefront pages */}
      {pathname !== '/' && (
        <div className="mt-6">
          <CurvedYellowRibbon
            variant={pathname.startsWith('/explore') || pathname.startsWith('/gallery') ? 'left-loop' : 'right-loop'}
            items={[
              'DIRECT FROM ODISHA VILLAGES',
              'HANDLOOM HERITAGE',
              'CHECKED MAKING STORIES',
              'TRUKALA ARTISANS',
            ]}
          />
        </div>
      )}

      {/* 5-Column Fade-Into-Artwork Footer (On phone, shown ONLY on Home page) */}
      <footer
        className={`${
          pathname !== '/' ? 'hidden md:block ' : ''
        }relative overflow-hidden mt-14 border-t border-[#E7DCCB] bg-gradient-to-br from-[#FBF6EB] via-[#F2E5CE] to-[#3B1E14]`}
      >
        {isValidLiveImageUrl(footerConfig.backgroundImage) && (
          <img
            src={footerConfig.backgroundImage}
            alt={footerConfig.brandName || 'TruKala Odisha Heritage'}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        )}
        <div
          className="absolute inset-0"
          style={{
            background: isValidLiveImageUrl(footerConfig.backgroundImage)
              ? `linear-gradient(to bottom, rgba(253,251,242,${Math.min(1, (footerConfig.overlayOpacity ?? 85) / 100)}), rgba(253,251,242,${Math.min(1, ((footerConfig.overlayOpacity ?? 85) - 10) / 100)}) 55%, rgba(36,22,16,0.88))`
              : 'linear-gradient(to bottom, rgba(253,251,242,0.92), rgba(247,237,219,0.86) 62%, rgba(36,22,16,0.88))',
          }}
        />

        <div className="relative max-w-[1320px] mx-auto px-4 sm:px-8 pt-10 pb-24 md:pb-6 space-y-8 sm:space-y-10">
          <div className="grid grid-cols-2 lg:grid-cols-12 gap-x-4 gap-y-6 sm:gap-6 text-xs text-[#241610]">
            <div className="col-span-2 lg:col-span-4 space-y-2.5 pr-2">
              <div className="flex items-center gap-3">
                <SiteLogo
                  src={siteLogo}
                  alt={footerConfig.brandName || 'TruKala'}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-full border border-[#E7DCCB]"
                />
                <strong className="font-serif-display text-lg sm:text-xl text-[#9C3D24]">
                  {footerConfig.brandName || 'TruKala'}
                </strong>
              </div>
              <p className="text-[#6F5E53] leading-relaxed">
                {footerConfig.description || DEFAULT_FOOTER_CONFIG.description}
              </p>
              <div className="space-y-1 text-[11px] text-[#241610]/80">
                <div>{footerConfig.address || DEFAULT_FOOTER_CONFIG.address}</div>
                <div>{footerConfig.email || DEFAULT_FOOTER_CONFIG.email}</div>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-2.5">
              <div className="font-bold text-sm">Explore</div>
              <div className="flex flex-col gap-1.5 text-[#6F5E53]">
                <Link href="/explore?category=handloom-sarees" className="hover:text-[#9C3D24]">Handloom Sarees</Link>
                <Link href="/explore?category=pattachitra-art" className="hover:text-[#9C3D24]">Pattachitra Art</Link>
                <Link href="/explore?category=dokra-metalcraft" className="hover:text-[#9C3D24]">Dokra Metalcraft</Link>
                <Link href="/explore?category=natural-dyed-stoles" className="hover:text-[#9C3D24]">Natural-Dyed Stoles</Link>
                <Link href="/story/KS-MS-PASAPALLI-01" className="hover:text-[#9C3D24]">{t('makingStories')}</Link>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-2.5">
              <div className="font-bold text-sm">Support</div>
              <div className="flex flex-col gap-1.5 text-[#6F5E53]">
                <Link href="/about" className="hover:text-[#9C3D24]">{t('aboutUs')}</Link>
                <Link href="/faq" className="hover:text-[#9C3D24]">FAQ</Link>
                <Link href="/support" className="hover:text-[#9C3D24]">Help &amp; Support</Link>
                <Link href="/orders" className="hover:text-[#9C3D24]">{t('trackOrders')}</Link>
                <Link href="/seller" className="hover:text-[#9C3D24]">{t('sellerPortal')}</Link>
                <Link href="/login" className="hover:text-[#9C3D24]">{t('signInUp')}</Link>
              </div>
            </div>

            <div className="lg:col-span-2 space-y-2.5">
              <div className="font-bold text-sm">Policies</div>
              <div className="flex flex-col gap-1.5 text-[#6F5E53]">
                <Link href="/about" className="hover:text-[#9C3D24]">Making Story Standard</Link>
                <Link href="/orders" className="hover:text-[#9C3D24]">7-Day Return Policy</Link>
                <Link href="/about" className="hover:text-[#9C3D24]">Privacy &amp; Consent</Link>
                <Link href="/about" className="hover:text-[#9C3D24]">Terms &amp; Conditions</Link>
              </div>
            </div>

            <div className="col-span-1 lg:col-span-2 space-y-2">
              <div className="font-bold text-sm">Stay Updated</div>
              <p className="text-[11px] text-[#4B3D34] leading-snug">
                Get updates on new Odisha weaves and verified makers.
              </p>
              <form
                onSubmit={(e) => e.preventDefault()}
                className="flex flex-col sm:flex-row items-stretch sm:items-center gap-1.5 sm:gap-0 bg-white rounded-2xl sm:rounded-full border border-[#E7DCCB] p-1 shadow-xs"
              >
                <input
                  type="email"
                  placeholder="Your email"
                  className="flex-1 min-w-0 px-2.5 py-1 text-[11px] bg-transparent focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1 rounded-full bg-[#241610] text-white text-[11px] font-semibold hover:bg-[#9C3D24] shrink-0"
                >
                  Subscribe
                </button>
              </form>
            </div>
          </div>

          <div className="pt-5 border-t border-white/25 flex flex-wrap items-center justify-between gap-4 text-[11px] text-[#FDFBF2]">
            <div>{footerConfig.copyrightText || '© 2026 TruKala. All rights reserved.'} · {t('tagline')}</div>
            <div className="flex items-center gap-4 font-medium">
              <span>100% Handmade</span>
              <span>·</span>
              <span>Checked Making Stories</span>
              <span>·</span>
              <span>Odisha, India</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Floating Mobile Bottom Dock (Wider Pill + Separate Profile Circle in TruKala Colors, reveals with page) */}
      <nav
        aria-label="Mobile Navigation"
        className={`md:hidden fixed bottom-3 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-20px)] max-w-[400px] flex items-center justify-center gap-2.5 pb-[env(safe-area-inset-bottom)] transition-opacity duration-300 ${
          hydrated ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <div className="flex-1 flex items-center justify-around gap-1 bg-[#FFFDF9]/95 backdrop-blur-md border-2 border-[#241610] rounded-full px-2.5 py-1.5 shadow-[0_5px_0_#241610]">
          <Link
            href="/"
            aria-label={t('home')}
            title={t('home')}
            className={`flex-1 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 ${
              pathname === '/'
                ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610] shadow-xs'
                : 'text-[#241610]/80 hover:text-[#9C3D24] hover:bg-[#FAF5EC]'
            }`}
          >
            <Home className="w-5 h-5" />
          </Link>
          <Link
            href="/explore"
            aria-label={t('explore')}
            title={t('explore')}
            className={`flex-1 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 ${
              pathname.startsWith('/explore')
                ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610] shadow-xs'
                : 'text-[#241610]/80 hover:text-[#9C3D24] hover:bg-[#FAF5EC]'
            }`}
          >
            <Compass className="w-5 h-5" />
          </Link>
          <Link
            href="/orders"
            aria-label={t('orders')}
            title={t('orders')}
            className={`flex-1 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 ${
              pathname.startsWith('/orders')
                ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610] shadow-xs'
                : 'text-[#241610]/80 hover:text-[#9C3D24] hover:bg-[#FAF5EC]'
            }`}
          >
            <Package className="w-5 h-5" />
          </Link>
          {user?.role === 'SELLER' ? (
            <Link
              href="/seller"
              aria-label="Seller"
              title="Seller"
              className={`flex-1 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 ${
                pathname.startsWith('/seller')
                  ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610] shadow-xs'
                  : 'text-[#241610]/80 hover:text-[#9C3D24] hover:bg-[#FAF5EC]'
              }`}
            >
              <Store className="w-5 h-5" />
            </Link>
          ) : (
            <Link
              href="/cart"
              aria-label={t('cart')}
              title={t('cart')}
              className={`relative flex-1 h-11 rounded-full flex items-center justify-center transition-all duration-200 active:scale-95 ${
                pathname.startsWith('/cart')
                  ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610] shadow-xs'
                  : 'text-[#241610]/80 hover:text-[#9C3D24] hover:bg-[#FAF5EC]'
              }`}
            >
              <ShoppingBag className="w-5 h-5" />
              {cartCount > 0 && (
                <span className="absolute top-1.5 right-2 min-w-[16px] h-[16px] px-1 rounded-full bg-[#9C3D24] text-white text-[9px] font-extrabold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>
          )}
        </div>

        <Link
          href={user ? '/profile' : '/login'}
          aria-label={user ? t('profile') : t('login')}
          title={user ? t('profile') : t('login')}
          className={`shrink-0 w-14 h-14 rounded-full border-2 border-[#241610] shadow-[0_5px_0_#241610] flex items-center justify-center transition-all duration-200 active:scale-95 ${
            pathname.startsWith('/profile') || pathname.startsWith('/login')
              ? 'bg-[#FCD33A] text-[#18181B]'
              : 'bg-[#9C3D24] text-white hover:bg-[#7D2E19]'
          }`}
        >
          <User className="w-5 h-5" />
        </Link>
      </nav>
    </div>
  );
}
