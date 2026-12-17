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
import React, { useEffect, useState } from 'react';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { useApp } from '@/context/AppContext';
import { LANGUAGES, LangCode } from '@/i18n/translations';
import { apiFetch } from '@/lib/api';
import { DEFAULT_SITE_SETTINGS } from '@/lib/site-settings';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { lang, setLang, t, user, cart } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [announcement, setAnnouncement] = useState(DEFAULT_SITE_SETTINGS.announcementText);

  useEffect(() => {
    apiFetch('/site-settings')
      .then((s) => {
        if (s?.announcementText) setAnnouncement(s.announcementText);
      })
      .catch(() => undefined);
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 45);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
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
    <div className="min-h-screen flex flex-col bg-[#FDFBF2] text-[#241610] overflow-x-hidden">
      {/* Top Announcement Bar */}
      <div className="bg-[#241610] text-[#FDFBF2] text-[11px] px-4 sm:px-8 py-1.5">
        <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-2">
          <div className="flex-1 text-center truncate">{announcement}</div>
          {installPrompt && (
            <button
              onClick={async () => {
                installPrompt.prompt();
                await installPrompt.userChoice;
                setInstallPrompt(null);
              }}
              className="text-[10px] px-2 py-0.5 rounded bg-[#C98A1E] text-[#241610] font-bold shrink-0"
            >
              {t('installApp')}
            </button>
          )}
        </div>
      </div>

      {/* Sticky Header -> Morphs into Floating Pill Bar on Scroll (matches Image 1) */}
      <header
        className={`sticky z-30 transition-all duration-300 ${
          scrolled ? 'top-3 px-3 sm:px-6' : 'top-0 px-0'
        }`}
      >
        <div
          className={`mx-auto flex items-center justify-between gap-4 transition-all duration-300 ${
            scrolled
              ? 'max-w-[1260px] bg-white/95 backdrop-blur rounded-full border border-[#E7DCCB] shadow-lg px-4 sm:px-6 h-13'
              : 'max-w-full bg-white/95 backdrop-blur border-b border-[#E7DCCB] px-4 sm:px-10 h-14'
          }`}
        >
          {/* Left Circular Brand Logo */}
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <img
              src="/icons/icon-192.svg"
              alt="KalaSetu"
              className="w-8 h-8 rounded-full border border-[#E7DCCB]"
            />
            {!scrolled && (
              <span className="font-serif-display font-bold text-xl tracking-tight text-[#241610]">
                {t('brand')}
              </span>
            )}
          </Link>

          {/* Center Nav Links */}
          <nav className="hidden lg:flex items-center gap-6 text-[13px] font-medium text-[#241610]">
            <Link
              href="/"
              className={pathname === '/' ? 'text-[#9C3D24] font-semibold' : 'hover:text-[#9C3D24]'}
            >
              {t('home')}
            </Link>
            <Link href="/explore?category=handloom-sarees" className="hover:text-[#9C3D24]">
              {t('handloomSarees')}
            </Link>
            <Link href="/explore?category=pattachitra-art" className="hover:text-[#9C3D24]">
              {t('pattachitra')}
            </Link>
            <Link href="/explore?category=dokra-metalcraft" className="hover:text-[#9C3D24]">
              {t('dokraCraft')}
            </Link>
            <Link href="/story/KS-MS-PASAPALLI-01" className="hover:text-[#9C3D24]">
              {t('makingStories')}
            </Link>
            <Link
              href="/about"
              className={pathname === '/about' ? 'text-[#9C3D24] font-semibold' : 'hover:text-[#9C3D24]'}
            >
              {t('about')}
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#18181B] text-amber-400 text-xs font-semibold hover:bg-[#9C3D24] hover:text-white transition"
                >
                  <LayoutDashboard className="w-3.5 h-3.5" />
                  <span>Dashboard</span>
                </Link>
              ) : (
                <Link
                  href="/profile"
                  aria-label={t('profile')}
                  title={user.name}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#18181B] text-white text-xs font-semibold hover:bg-[#9C3D24] transition"
                >
                  <User className="w-3.5 h-3.5" />
                  <ChevronDown className="w-3 h-3 opacity-80" />
                </Link>
              )
            ) : (
              <Link
                href="/login"
                className="px-3.5 py-1.5 rounded-full bg-[#18181B] text-white text-xs font-semibold hover:bg-[#9C3D24] transition"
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

      {/* 5-Column Fade-Into-Artwork Footer */}
      <footer className="hidden md:block relative overflow-hidden mt-14 border-t border-[#E7DCCB]">
        <img
          src="/sample-media/footer-art.jpg"
          alt="KalaSetu Odisha Heritage"
          className="absolute inset-0 w-full h-full object-cover object-bottom"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#FDFBF2] via-[#FDFBF2]/85 to-[#241610]/85" />

        <div className="relative max-w-[1320px] mx-auto px-4 sm:px-8 pt-12 pb-6 space-y-10">
          <div className="grid grid-cols-12 gap-6 text-xs text-[#241610]">
            <div className="col-span-4 space-y-3 pr-4">
              <div className="flex items-center gap-2">
                <img
                  src="/icons/icon-192.svg"
                  alt="KalaSetu"
                  className="w-8 h-8 rounded-full border border-[#E7DCCB]"
                />
                <strong className="font-serif-display text-base text-[#9C3D24]">KalaSetu</strong>
              </div>
              <p className="text-[#6F5E53] leading-relaxed">
                Your trusted marketplace for authentic Odisha handloom and handicrafts. Every piece carries a field-checked Making Story.
              </p>
              <div className="space-y-1 text-[11px] text-[#241610]/80">
                <div>Bhubaneswar — 751001, Odisha</div>
                <div>artisanhand2026@gmail.com</div>
              </div>
            </div>

            <div className="col-span-2 space-y-2.5">
              <div className="font-bold text-sm">Explore</div>
              <div className="flex flex-col gap-1.5 text-[#6F5E53]">
                <Link href="/explore?category=handloom-sarees" className="hover:text-[#9C3D24]">Handloom Sarees</Link>
                <Link href="/explore?category=pattachitra-art" className="hover:text-[#9C3D24]">Pattachitra Art</Link>
                <Link href="/explore?category=dokra-metalcraft" className="hover:text-[#9C3D24]">Dokra Metalcraft</Link>
                <Link href="/explore?category=natural-dyed-stoles" className="hover:text-[#9C3D24]">Natural-Dyed Stoles</Link>
                <Link href="/story/KS-MS-PASAPALLI-01" className="hover:text-[#9C3D24]">{t('makingStories')}</Link>
              </div>
            </div>

            <div className="col-span-2 space-y-2.5">
              <div className="font-bold text-sm">Support</div>
              <div className="flex flex-col gap-1.5 text-[#6F5E53]">
                <Link href="/about" className="hover:text-[#9C3D24]">{t('aboutUs')}</Link>
                <Link href="/orders" className="hover:text-[#9C3D24]">{t('trackOrders')}</Link>
                <Link href="/seller" className="hover:text-[#9C3D24]">{t('sellerPortal')}</Link>
                <Link href="/login" className="hover:text-[#9C3D24]">{t('signInUp')}</Link>
              </div>
            </div>

            <div className="col-span-2 space-y-2.5">
              <div className="font-bold text-sm">Policies</div>
              <div className="flex flex-col gap-1.5 text-[#6F5E53]">
                <Link href="/about" className="hover:text-[#9C3D24]">Making Story Standard</Link>
                <Link href="/orders" className="hover:text-[#9C3D24]">7-Day Return Policy</Link>
                <Link href="/about" className="hover:text-[#9C3D24]">Privacy &amp; Consent</Link>
                <Link href="/about" className="hover:text-[#9C3D24]">Terms &amp; Conditions</Link>
              </div>
            </div>

            <div className="col-span-2 space-y-2.5">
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
            <div>© 2026 KalaSetu. All rights reserved. · {t('tagline')}</div>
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

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E7DCCB] flex justify-around py-1.5 text-[11px]">
        <Link href="/" className="flex flex-col items-center gap-0.5 px-2 py-1">
          <Home className="w-4 h-4 text-[#9C3D24]" />
          <span>{t('home')}</span>
        </Link>
        <Link href="/explore" className="flex flex-col items-center gap-0.5 px-2 py-1">
          <Compass className="w-4 h-4" />
          <span>{t('explore')}</span>
        </Link>
        <Link href="/orders" className="flex flex-col items-center gap-0.5 px-2 py-1">
          <Package className="w-4 h-4" />
          <span>{t('orders')}</span>
        </Link>
        <Link href="/seller" className="flex flex-col items-center gap-0.5 px-2 py-1">
          <Store className="w-4 h-4" />
          <span>Seller</span>
        </Link>
        <Link href={user ? '/profile' : '/login'} className="flex flex-col items-center gap-0.5 px-2 py-1">
          <User className="w-4 h-4" />
          <span>{user ? t('profile') : t('login')}</span>
        </Link>
      </nav>
    </div>
  );
}
