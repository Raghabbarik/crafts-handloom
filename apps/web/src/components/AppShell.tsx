'use client';

import {
  ChevronDown,
  Compass,
  Globe,
  Home,
  LayoutDashboard,
  Package,
  Search,
  ShoppingBag,
  Store,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { useEffect, useRef, useState } from 'react';
import { CenteredOfferModal } from '@/components/CenteredOfferModal';
import { CurvedYellowRibbon } from '@/components/CurvedYellowRibbon';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { IntroSplash } from '@/components/IntroSplash';
import { useApp } from '@/context/AppContext';
import { LANGUAGES, LangCode } from '@/i18n/translations';
import { apiFetch } from '@/lib/api';
import {
  AdvertisementConfig,
  AdRotationConfig,
  DEFAULT_AD_ROTATION,
  DEFAULT_FOOTER_CONFIG,
  FooterConfig,
} from '@/lib/site-settings';
import { isValidLiveImageUrl } from '@/components/SkeletonImage';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { lang, setLang, t, user, cart } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [scrolled, setScrolled] = useState(false);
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
  const recordedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    apiFetch('/site-settings')
      .then((s) => {
        if (s?.footer) {
          setFooterConfig({ ...DEFAULT_FOOTER_CONFIG, ...s.footer });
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
    const onScroll = () => setScrolled(window.scrollY > 45);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (pathname.startsWith('/admin') || pathname.startsWith('/login') || pathname.startsWith('/seller')) {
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

      {/* Sticky Header -> Always Fixed at Top on Scroll */}
      <header
        className={`sticky top-0 z-40 transition-all duration-300 ${
          scrolled ? 'pt-2 px-3 sm:px-6' : 'pt-0 px-0'
        }`}
      >
        <div
          className={`mx-auto flex items-center justify-between gap-2 sm:gap-4 transition-all duration-300 overflow-hidden ${
            scrolled
              ? 'max-w-[1260px] bg-white/95 backdrop-blur rounded-full border border-[#E7DCCB] shadow-lg px-3 sm:px-6 h-13'
              : 'max-w-full bg-white/95 backdrop-blur border-b border-[#E7DCCB] px-3 sm:px-10 h-14'
          }`}
        >
          {/* Left Circular Brand Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0 min-w-0">
            <img
              src="/icons/icon-192.svg"
              alt="KalaSetu"
              className="w-8 h-8 rounded-full border border-[#E7DCCB] shrink-0"
            />
            {!scrolled && (
              <span className="font-serif-display font-bold text-lg sm:text-xl tracking-tight text-[#241610] truncate">
                {t('brand')}
              </span>
            )}
          </Link>

          {/* Center Nav Links: Home · Products · Gallery · About */}
          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium text-[#241610]">
            <Link
              href="/"
              className={pathname === '/' ? 'text-[#9C3D24] font-semibold' : 'hover:text-[#9C3D24]'}
            >
              {t('home')}
            </Link>
            <Link
              href="/explore"
              className={pathname.startsWith('/explore') ? 'text-[#9C3D24] font-semibold' : 'hover:text-[#9C3D24]'}
            >
              Products
            </Link>
            <Link
              href="/gallery"
              className={pathname.startsWith('/gallery') ? 'text-[#9C3D24] font-semibold' : 'hover:text-[#9C3D24]'}
            >
              Gallery
            </Link>
            <Link
              href="/about"
              className={pathname === '/about' ? 'text-[#9C3D24] font-semibold' : 'hover:text-[#9C3D24]'}
            >
              {t('about')}
            </Link>
            <Link
              href="/support"
              className={pathname.startsWith('/support') ? 'text-[#9C3D24] font-semibold' : 'hover:text-[#9C3D24]'}
            >
              Support
            </Link>
          </nav>

          {/* Right Controls: Search -> Cart -> Black Pill Profile / Sign In -> Language Pill */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 mr-0 sm:mr-6">
            <button
              type="button"
              aria-label="Search"
              onClick={() => setSearchOpen(!searchOpen)}
              className="w-8 h-8 rounded-full hover:bg-[#F5EFE0] flex items-center justify-center text-[#241610]"
            >
              <Search className="w-4 h-4" />
            </button>

            <Link
              href="/cart"
              aria-label={t('cart')}
              className="relative w-8 h-8 rounded-full hover:bg-[#F5EFE0] flex items-center justify-center text-[#241610]"
            >
              <ShoppingBag className="w-4 h-4" />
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
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-[#18181B] text-amber-400 text-xs font-semibold hover:bg-[#9C3D24] hover:text-white transition whitespace-nowrap"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">Dashboard</span>
                </Link>
              ) : (
                <Link
                  href="/profile"
                  aria-label={t('profile')}
                  title={user.name}
                  className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full bg-[#18181B] text-white text-xs font-semibold hover:bg-[#9C3D24] transition whitespace-nowrap"
                >
                  <User className="w-3.5 h-3.5" />
                  <ChevronDown className="w-3 h-3 opacity-80" />
                </Link>
              )
            ) : (
              <Link
                href="/login"
                className="px-2.5 sm:px-3.5 py-1.5 rounded-full bg-[#18181B] text-white text-[11px] sm:text-xs font-semibold hover:bg-[#9C3D24] transition whitespace-nowrap"
              >
                {t('signInUp')}
              </Link>
            )}

            {/* Language Selector Pill (matches EN | INR pill in Image 1) */}
            <div className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#E7DCCB] shadow-xs text-[11px] font-semibold">
              <Globe className="w-3.5 h-3.5 text-[#2563EB]" />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => setLang(e.target.value as LangCode)}
                className="bg-transparent focus:outline-none cursor-pointer text-[#241610]"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.code.toUpperCase()} | INR
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <div className="max-w-[1260px] mx-auto mt-2 px-2">
            <form
              onSubmit={handleSearchSubmit}
              className="bg-white rounded-2xl border border-[#E7DCCB] p-2 flex gap-2 shadow-md"
            >
              <input
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="flex-1 px-3 py-1.5 text-sm focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold"
              >
                {t('searchBtn')}
              </button>
            </form>
          </div>
        )}
      </header>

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
              'KALASETU ARTISANS',
            ]}
          />
        </div>
      )}

      {/* 5-Column Fade-Into-Artwork Footer */}
      <footer className="relative overflow-hidden mt-14 border-t border-[#E7DCCB] bg-gradient-to-br from-[#FBF6EB] via-[#F2E5CE] to-[#3B1E14]">
        {isValidLiveImageUrl(footerConfig.backgroundImage) && (
          <img
            src={footerConfig.backgroundImage}
            alt={footerConfig.brandName || 'KalaSetu Odisha Heritage'}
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

        <div className="relative max-w-[1320px] mx-auto px-4 sm:px-8 pt-12 pb-6 space-y-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-6 text-xs text-[#241610]">
            <div className="sm:col-span-2 lg:col-span-4 space-y-3 pr-4">
              <div className="flex items-center gap-2">
                <img
                  src="/icons/icon-192.svg"
                  alt={footerConfig.brandName || 'KalaSetu'}
                  className="w-8 h-8 rounded-full border border-[#E7DCCB]"
                />
                <strong className="font-serif-display text-base text-[#9C3D24]">
                  {footerConfig.brandName || 'KalaSetu'}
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

            <div className="lg:col-span-2 space-y-2.5">
              <div className="font-bold text-sm">Stay Updated</div>
              <p className="text-[11px] text-[#6F5E53]">
                Get updates on new Odisha weaves and verified makers.
              </p>
              <form
                onSubmit={(e) => e.preventDefault()}
                className="flex items-center bg-white rounded-full border border-[#E7DCCB] p-1 shadow-xs"
              >
                <input
                  type="email"
                  placeholder="Your email"
                  className="flex-1 min-w-0 px-2.5 py-1 text-[11px] bg-transparent focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1 rounded-full bg-[#241610] text-white text-[11px] font-semibold hover:bg-[#9C3D24]"
                >
                  Subscribe
                </button>
              </form>
            </div>
          </div>

          <div className="pt-5 border-t border-white/25 flex flex-wrap items-center justify-between gap-4 text-[11px] text-[#FDFBF2]">
            <div>{footerConfig.copyrightText || '© 2026 KalaSetu. All rights reserved.'} · {t('tagline')}</div>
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

      {/* Mobile Bottom Navigation (role-aware: Buyers see Cart, Sellers see Seller Dashboard) */}
      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-[#E7DCCB] grid grid-cols-5 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] px-1 text-[10px] sm:text-[11px] max-w-full overflow-hidden"
      >
        <Link
          href="/"
          className={`flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
            pathname === '/' ? 'text-[#9C3D24] font-semibold' : 'text-[#6F5E53]'
          }`}
        >
          <Home className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-full">{t('home')}</span>
        </Link>
        <Link
          href="/explore"
          className={`flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
            pathname.startsWith('/explore') ? 'text-[#9C3D24] font-semibold' : 'text-[#6F5E53]'
          }`}
        >
          <Compass className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-full">{t('explore')}</span>
        </Link>
        <Link
          href="/orders"
          className={`flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
            pathname.startsWith('/orders') ? 'text-[#9C3D24] font-semibold' : 'text-[#6F5E53]'
          }`}
        >
          <Package className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-full">{t('orders')}</span>
        </Link>
        {user?.role === 'SELLER' ? (
          <Link
            href="/seller"
            className={`flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
              pathname.startsWith('/seller') ? 'text-[#9C3D24] font-semibold' : 'text-[#6F5E53]'
            }`}
          >
            <Store className="w-4 h-4 shrink-0" />
            <span className="truncate max-w-full">Seller</span>
          </Link>
        ) : (
          <Link
            href="/cart"
            className={`relative flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
              pathname.startsWith('/cart') ? 'text-[#9C3D24] font-semibold' : 'text-[#6F5E53]'
            }`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" />
            {cartCount > 0 && (
              <span className="absolute top-0 right-2.5 min-w-[15px] h-[15px] px-0.5 rounded-full bg-[#9C3D24] text-white text-[9px] font-bold flex items-center justify-center">
                {cartCount}
              </span>
            )}
            <span className="truncate max-w-full">{t('cart')}</span>
          </Link>
        )}
        <Link
          href={user ? '/profile' : '/login'}
          className={`flex flex-col items-center gap-0.5 px-1 py-1 min-w-0 ${
            pathname.startsWith('/profile') || pathname.startsWith('/login')
              ? 'text-[#9C3D24] font-semibold'
              : 'text-[#6F5E53]'
          }`}
        >
          <User className="w-4 h-4 shrink-0" />
          <span className="truncate max-w-full">{user ? t('profile') : t('login')}</span>
        </Link>
      </nav>
    </div>
  );
}
