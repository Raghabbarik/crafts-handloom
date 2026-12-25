'use client';

import { ArrowUpRight, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { LoadMoreSentinel } from '@/components/ScrollSection';
import { PublicPageDisabledNotice } from '@/components/PublicPageDisabledNotice';
import { SkeletonImage, isValidLiveImageUrl } from '@/components/SkeletonImage';
import { DEFAULT_PUBLIC_PAGES } from '@/lib/site-settings';

interface GalleryPhoto {
  id: string;
  url: string;
  title: string;
}

export default function PublicGalleryPage() {
  const [photos, setPhotos] = useState<GalleryPhoto[]>([]);
  const [visibleCount, setVisibleCount] = useState(10);
  const [loading, setLoading] = useState(true);
  const [lightbox, setLightbox] = useState<GalleryPhoto | null>(null);
  const [galleryCfg, setGalleryCfg] = useState(DEFAULT_PUBLIC_PAGES.gallery);
  const colRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    fetch('/api/site-settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s?.pages?.gallery) setGalleryCfg({ ...DEFAULT_PUBLIC_PAGES.gallery, ...s.pages.gallery });
      })
      .catch(() => undefined);

    fetch('/api/gallery?folder=public-gallery', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .catch(() => ({ items: [] }))
      .then((gal) => {
        const list: GalleryPhoto[] = [];
        const seen = new Set<string>();

        for (const it of gal?.items || []) {
          if (isValidLiveImageUrl(it?.url) && !seen.has(it.url)) {
            seen.add(it.url);
            list.push({ id: it.path || it.url, url: it.url, title: it.name || 'TruKala Craft' });
          }
        }
        setPhotos(list);
      })
      .finally(() => setLoading(false));
  }, []);

  // Zero-re-render 60fps parallax via requestAnimationFrame + direct DOM transform
  useEffect(() => {
    const colSpeeds = [0.06, 0.14, 0.22, 0.12, 0.26];
    let rafId = 0;
    const apply = () => {
      rafId = 0;
      const y = window.scrollY || 0;
      colRefs.current.forEach((el, idx) => {
        if (!el) return;
        const offset = Math.min(180, y * colSpeeds[idx]);
        el.style.transform = `translate3d(0, -${offset}px, 0)`;
      });
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [photos.length, visibleCount]);

  const visiblePhotos = photos.slice(0, visibleCount);
  // Split photos into 5 staggered columns matching editorial gallery layout
  const cols: GalleryPhoto[][] = [[], [], [], [], []];
  visiblePhotos.forEach((p, idx) => {
    cols[idx % 5].push(p);
  });

  const colOffsets = ['md:mt-48', 'md:mt-24', 'md:mt-8', 'md:mt-28', 'md:mt-0'];

  if (galleryCfg.enabled === false) {
    return <PublicPageDisabledNotice pageName="Craft Gallery" />;
  }

  return (
    <div className="min-h-screen bg-[#FDFBF2] text-[#241610] overflow-x-clip pb-20">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-8 pt-10 sm:pt-14">
        {/* Top Editorial Intro + Callout Lines */}
        <div className="grid md:grid-cols-12 gap-6 items-end mb-6">
          <div className="md:col-span-6 space-y-4">
            <h1 className="font-serif-display text-4xl sm:text-5xl font-bold leading-[1.08] tracking-tight text-[#18181B]">
              {galleryCfg.title || 'Beyond Craft. Pure Heritage.'}
            </h1>
            <p className="text-xs sm:text-sm text-[#6F5E53] max-w-sm leading-relaxed">
              {galleryCfg.subtitle || 'Timeless Odisha handloom & craft frames from master artisans that speak without words.'}
            </p>
            <div>
              <Link
                href="/explore"
                className="inline-block px-5 py-2.5 rounded-full bg-[#18181B] text-white text-xs font-semibold hover:bg-[#9C3D24] transition"
              >
                See the Crafts
              </Link>
            </div>
          </div>

          <div className="md:col-span-6 flex md:justify-center">
            <div className="space-y-2 text-xs sm:text-sm font-medium text-[#241610]">
              {['Silent stories.', 'Honest frames.', 'Still truth.', 'Quiet depth.'].map((line) => (
                <div key={line} className="flex items-center gap-2">
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#9C3D24]" />
                  <span>{line}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 5-Column Staggered Masonry Grid with Smooth Scroll-Upward Parallax */}
        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-4 pt-6">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-64 rounded-2xl bg-[#F5EDE1] animate-pulse" />
            ))}
          </div>
        ) : photos.length === 0 ? (
          <div className="bg-white rounded-3xl border border-[#E7DCCB] p-12 text-center text-sm text-[#6F5E53] mt-6">
            Curated craft stories and heritage frames are coming soon.
          </div>
        ) : (
          <>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4 items-start">
            {cols.map((col, colIdx) => (
              <div
                key={colIdx}
                ref={(el) => {
                  colRefs.current[colIdx] = el;
                }}
                className={`space-y-3 sm:space-y-4 will-change-transform ${colOffsets[colIdx]}`}
              >
                {col.map((photo, pIdx) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setLightbox(photo)}
                    className={`group relative w-full overflow-hidden rounded-2xl border border-[#E7DCCB] bg-white shadow-xs hover:shadow-lg transition-shadow block text-left ${
                      (colIdx + pIdx) % 2 === 0 ? 'h-48 sm:h-64' : 'h-60 sm:h-80'
                    }`}
                  >
                    <SkeletonImage
                      src={photo.url}
                      alt={photo.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="text-[11px] font-semibold text-white truncate">
                        {photo.title}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ))}
          </div>
          <LoadMoreSentinel
            hasMore={visibleCount < photos.length}
            onLoadMore={() => setVisibleCount((n) => n + 10)}
            label="Loading more gallery frames…"
          />
          </>
        )}
      </div>

      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl w-full bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#E7DCCB]"
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="max-h-[75vh] overflow-hidden bg-zinc-900">
              <SkeletonImage
                src={lightbox.url}
                alt={lightbox.title}
                containerClassName="relative w-full h-[60vh] overflow-hidden"
                className="w-full h-full max-h-[75vh] object-contain mx-auto"
                priority
              />
            </div>
            <div className="p-4 flex items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#241610]">{lightbox.title}</span>
              <Link
                href="/explore"
                className="px-3.5 py-1.5 rounded-xl bg-[#9C3D24] text-white font-semibold"
              >
                Explore Crafts
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
