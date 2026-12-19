# Changelog

## 2026-12-19

### Performance & Progressive Scroll Loading
- Added reusable `ScrollSection` (`IntersectionObserver`) and `LoadMoreSentinel` components in `apps/web/src/components/ScrollSection.tsx`.
- Converted homepage (`/`) to priority-load Hero & Categories first, lazily mount and reveal below-the-fold sections one by one on scroll, lazily fetch `/products` and `/api/reviews-store` as sections enter view, load New Arrivals in batches of 4, and pause Hero auto-rotation when scrolled past or hidden.
- Removed stacked `backdrop-blur-md` overlays behind images in `SkeletonImage` and `ProductCard`, and replaced review-marquee blur side fades with lightweight alpha gradients.
- Replaced per-pixel `setScrollY` state updates in `/gallery` with zero-re-render `requestAnimationFrame` + DOM ref parallax and progressive batch loading (10 images at a time).
- Added progressive batch loading (8 items at a time) on `/explore`.
- Stopped `AppShell` from re-fetching `/api/site-settings` on every route transition.
- Added GPU-composited `will-change: transform` marquee rules, `.ks-scroll-reveal`, and `prefers-reduced-motion` support in `globals.css`.

### Storefront Sync, Seller Form & Deployed Media Fixes
- Added shared Redis + in-memory store (`apps/web/src/lib/products-store.ts`) with cache versioning and single-item lookup (`GET /api/products-store?id=...`).
- Merged live `APPROVED` seller products into `/api/cache/products` and client fallbacks in `api.ts` so approved items appear immediately on `/` and `/explore` and open cleanly on `/products/[id]` and `/story/[code]`.
- Guarded Supabase product/stock updates behind UUID validation so approving Redis-backed `prod-...` IDs never throws UUID cast errors.
- Updated Seller Add Product modal (`apps/web/src/app/seller/page.tsx`) to merge default subcategories when missing, auto-select the first subcategory on load/category switch/reset, require **Subcategory** when available, and display subcategory labels on seller product cards.
- Raised `/api/site-settings` Supabase read timeout to `4500ms`, stopped caching empty `DEFAULT_SITE_SETTINGS` during cold starts, and added direct browser Supabase + `localStorage` fallback when API settings have no live media URLs.

### Documentation
- Updated `README.md` to reflect current Next.js 15 + Supabase + Redis architecture on port `3200`.
- Added `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/ENVIRONMENT.md`, `docs/DEPLOYMENT.md`, `docs/SECURITY.md`, `docs/FEATURES.md`, `CONTRIBUTING.md`, and `CHANGELOG.md`.
