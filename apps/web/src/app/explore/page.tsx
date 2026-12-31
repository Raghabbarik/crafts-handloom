'use client';

import { ArrowLeft, Search, SlidersHorizontal, X } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ProductCard } from '@/components/ProductCard';
import { LoadMoreSentinel } from '@/components/ScrollSection';
import { PublicPageDisabledNotice } from '@/components/PublicPageDisabledNotice';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { DEFAULT_PUBLIC_PAGES, DEFAULT_SITE_SETTINGS, FeaturedCategoryConfig } from '@/lib/site-settings';

const ODISHA_DISTRICTS = ['Bargarh', 'Puri', 'Dhenkanal', 'Koraput', 'Sonepur', 'Cuttack', 'Khordha'];
const exploreProductsCache = new Map<string, any[]>();
let exploreCatsCache: FeaturedCategoryConfig[] | null = null;

function ExploreInner() {
  const { t, formatPrice } = useApp();
  const searchParams = useSearchParams();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [subcategory, setSubcategory] = useState('');
  const [district, setDistrict] = useState(searchParams.get('district') || 'all');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('newest');
  const [visualCats, setVisualCats] = useState<FeaturedCategoryConfig[]>(
    () => exploreCatsCache || DEFAULT_SITE_SETTINGS.featuredCategories,
  );
  const [products, setProducts] = useState<any[]>([]);
  const [visibleCount, setVisibleCount] = useState(16);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState(true);
  const [exploreCfg, setExploreCfg] = useState(DEFAULT_PUBLIC_PAGES.explore);

  useEffect(() => {
    apiFetch('/site-settings')
      .then((s) => {
        if (Array.isArray(s?.featuredCategories) && s.featuredCategories.length > 0) {
          exploreCatsCache = s.featuredCategories;
          setVisualCats(s.featuredCategories);
        }
        if (s?.pages?.explore) {
          setExploreCfg({ ...DEFAULT_PUBLIC_PAGES.explore, ...s.pages.explore });
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    setQ(searchParams.get('q') || '');
    setCategory((searchParams.get('category') || 'all').trim());
    setSubcategory((searchParams.get('subcategory') || '').trim());
  }, [searchParams]);

  const catClean = category.trim().toLowerCase();
  const activeCategoryObj =
    catClean !== 'all'
      ? visualCats.find(
          (c) =>
            c.slug?.trim().toLowerCase() === catClean ||
            c.label?.trim().toLowerCase() === catClean,
        ) ||
        visualCats.find(
          (c) =>
            c.label?.trim().toLowerCase().includes(catClean) ||
            c.slug?.trim().toLowerCase().includes(catClean),
        ) ||
        null
      : null;

  const resolvedCategorySlug = activeCategoryObj?.slug || category;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(q), 300);
    return () => clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    setVisibleCount(16);
    const params = new URLSearchParams();
    if (debouncedQ.trim()) params.set('q', debouncedQ.trim());
    if (resolvedCategorySlug !== 'all') params.set('category', resolvedCategorySlug);
    if (district !== 'all') params.set('district', district);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (sort) params.set('sort', sort);

    const cacheKey = params.toString();
    const cached = exploreProductsCache.get(cacheKey);
    if (cached) {
      setProducts(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }

    apiFetch(`/products?${cacheKey}`)
      .then((list) => {
        const arr = Array.isArray(list) ? list : [];
        exploreProductsCache.set(cacheKey, arr);
        setProducts(arr);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [debouncedQ, resolvedCategorySlug, district, maxPrice, sort]);

  const defaultCatObj =
    DEFAULT_SITE_SETTINGS.featuredCategories.find(
      (c) =>
        c.slug?.toLowerCase() === resolvedCategorySlug.toLowerCase() ||
        (activeCategoryObj?.label &&
          c.label.toLowerCase().includes(activeCategoryObj.label.toLowerCase().split(' ')[0])),
    ) || null;
  const activeSubcategories =
    activeCategoryObj?.subcategories && activeCategoryObj.subcategories.length > 0
      ? activeCategoryObj.subcategories
      : defaultCatObj?.subcategories || [];

  const displayedProducts = subcategory
    ? products.filter(
        (p) =>
          p.subcategory === subcategory ||
          p.name?.toLowerCase().includes(subcategory.replace(/-/g, ' ')) ||
          p.description?.toLowerCase().includes(subcategory.replace(/-/g, ' ')),
      )
    : products;

  if (exploreCfg.enabled === false) {
    return <PublicPageDisabledNotice pageName="Explore Crafts" />;
  }

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-4 space-y-4">
      {/* Compact Single-Line Sticky Header + Filter Icon Button on Phone */}
      <div className="sticky top-[52px] lg:static z-30 -mx-3 px-3 py-2 lg:mx-0 lg:px-0 lg:py-0 bg-[#FDFBF2]/95 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none flex items-center justify-between gap-2 border-b border-[#E7DCCB]">
        <div className="flex items-center gap-2 min-w-0">
          {category !== 'all' && (
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setSubcategory('');
              }}
              aria-label="All Crafts"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#E7DCCB] text-[11px] font-semibold text-[#9C3D24] hover:bg-[#F5EFE0] shrink-0"
            >
              <ArrowLeft className="w-3 h-3" /> All
            </button>
          )}
          <div className="flex items-baseline gap-2 min-w-0 truncate">
            <h1 className="font-serif-display text-sm sm:text-base font-bold text-[#241610] truncate">
              {category !== 'all' ? activeCategoryObj?.label || category : exploreCfg.title || 'Explore Crafts'}
            </h1>
            <span className="text-[11px] text-[#6F5E53] shrink-0">
              ({displayedProducts.length})
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-label="Toggle filters"
            onClick={() => setDesktopFiltersOpen((v) => !v)}
            className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#DFD1BE] hover:border-[#9C3D24] text-xs font-semibold text-[#241610] shadow-xs"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#9C3D24]" />
            <span>{desktopFiltersOpen ? 'Hide Filters' : 'Filters'}</span>
          </button>
          <button
            type="button"
            aria-label="Open filters"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden w-8 h-8 rounded-full bg-white border border-[#DFD1BE] hover:border-[#9C3D24] flex items-center justify-center text-[#9C3D24] shadow-xs shrink-0"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Mobile Left Drawer Backdrop */}
      {mobileFiltersOpen && (
        <div
          onClick={() => setMobileFiltersOpen(false)}
          className="lg:hidden fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px]"
        />
      )}

      {/* LEFT SIDEBAR FILTERS (Compact Width + Close/Open on Desktop & Mobile) + RIGHT PRODUCTS GRID */}
      <div className="flex flex-col lg:flex-row gap-4 sm:gap-5 items-start">
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-64 max-w-[82vw] bg-white border-r lg:border border-[#DFD1BE] lg:rounded-2xl p-3.5 space-y-4 text-xs overflow-y-auto shadow-2xl lg:shadow-none transition-transform duration-300 ease-out lg:static lg:translate-x-0 lg:w-[225px] lg:shrink-0 lg:sticky lg:top-20 lg:z-auto ${
            mobileFiltersOpen ? 'translate-x-0' : '-translate-x-full'
          } ${desktopFiltersOpen ? 'lg:block' : 'lg:hidden'}`}
        >
          <div className="flex items-center justify-between border-b border-[#F2E8D9] pb-2">
            <span className="font-bold text-xs text-[#241610] inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#9C3D24]" /> Filters
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setQ('');
                  setCategory('all');
                  setSubcategory('');
                  setDistrict('all');
                  setMaxPrice('');
                  setSort('newest');
                }}
                className="text-[11px] font-semibold text-[#9C3D24] hover:underline"
              >
                Clear
              </button>
              <button
                type="button"
                aria-label="Close filters"
                onClick={() => {
                  setMobileFiltersOpen(false);
                  setDesktopFiltersOpen(false);
                }}
                className="w-6 h-6 rounded-full bg-[#FAF5EC] border border-[#DFD1BE] hover:border-[#9C3D24] flex items-center justify-center text-[#241610]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Search */}
          <div className="space-y-1.5">
            <label className="font-semibold text-[#6F5E53]">Search Craft</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6B5B50] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('searchPlaceholder')}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE] focus:outline-none focus:border-[#A33B20]"
              />
            </div>
          </div>

          {/* Category Select */}
          <div className="space-y-1.5">
            <label className="font-semibold text-[#6F5E53]">Category</label>
            <select
              value={activeCategoryObj ? activeCategoryObj.slug : category}
              onChange={(e) => {
                setCategory(e.target.value);
                setSubcategory('');
              }}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
            >
              <option value="all">{t('allCategories')}</option>
              {visualCats.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Subcategories (always shown when a particular category is selected) */}
          {category !== 'all' && (
            <div className="space-y-2">
              <label className="font-semibold text-[#6F5E53]">
                Subcategories ({activeCategoryObj?.label || category})
              </label>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setSubcategory('')}
                  className={`w-full text-left px-3 py-1.5 rounded-lg border transition ${
                    subcategory === ''
                      ? 'bg-[#9C3D24] text-white border-[#9C3D24] font-semibold'
                      : 'bg-[#FAF5EC] border-[#E7DCCB] text-[#241610]'
                  }`}
                >
                  All {activeCategoryObj?.label || 'Items'}
                </button>
                {activeSubcategories.length > 0 ? (
                  activeSubcategories.map((sub) => (
                    <button
                      key={sub.slug}
                      type="button"
                      onClick={() => setSubcategory(sub.slug)}
                      className={`w-full text-left px-3 py-1.5 rounded-lg border transition ${
                        subcategory === sub.slug
                          ? 'bg-[#9C3D24] text-white border-[#9C3D24] font-semibold'
                          : 'bg-[#FAF5EC] border-[#E7DCCB] text-[#241610]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))
                ) : (
                  <div className="text-[11px] text-[#6F5E53] px-1">
                    No subcategories added for this category yet.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Price Filter */}
          <div className="space-y-1.5">
            <label className="font-semibold text-[#6F5E53]">Price Range</label>
            <div className="space-y-1">
              {[
                ['', 'Any Price'],
                ['1500', `Under ${formatPrice(1500)}`],
                ['2500', `Under ${formatPrice(2500)}`],
                ['5000', `Under ${formatPrice(5000)}`],
              ].map(([val, lbl]) => (
                <label key={lbl} className="flex items-center gap-2 cursor-pointer py-0.5">
                  <input
                    type="radio"
                    name="priceFilter"
                    checked={maxPrice === val}
                    onChange={() => setMaxPrice(val)}
                    className="accent-[#9C3D24]"
                  />
                  <span>{lbl}</span>
                </label>
              ))}
            </div>
          </div>

          {/* District Filter */}
          <div className="space-y-1.5">
            <label className="font-semibold text-[#6F5E53]">Craft District</label>
            <select
              value={district}
              onChange={(e) => setDistrict(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
            >
              <option value="all">{t('allDistricts')}</option>
              {ODISHA_DISTRICTS.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          {/* Sort By */}
          <div className="space-y-1.5">
            <label className="font-semibold text-[#6F5E53]">Sort By</label>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
            >
              <option value="newest">Newest First</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
            </select>
          </div>
        </aside>

        <div className="flex-1 min-w-0 w-full">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-60 sm:h-72 rounded-2xl bg-[#F2E8D9] animate-pulse" />
              ))}
            </div>
          ) : displayedProducts.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#DFD1BE] p-10 text-center text-sm text-[#6B5B50]">
              No crafts matched your filters. Try clearing filters.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                {displayedProducts.slice(0, visibleCount).map((p) => (
                  <ProductCard key={p.id} product={p} compact />
                ))}
              </div>
              <LoadMoreSentinel
                hasMore={visibleCount < displayedProducts.length}
                onLoadMore={() => setVisibleCount((n) => n + 8)}
                label="Loading more crafts…"
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="max-w-6xl mx-auto p-6">Loading...</div>}>
      <ExploreInner />
    </Suspense>
  );
}
