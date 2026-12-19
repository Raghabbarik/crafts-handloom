# Architecture Overview

KalaSetu runs as an npm workspace with the Next.js 15 App Router application in `apps/web`.

## Repository Layout

```text
D:\enovate
├── apps/
│   └── web/
│       └── src/
│           ├── app/            # Pages & Next.js Route Handlers (app/api/**)
│           ├── components/     # Reusable UI, ScrollSection, SkeletonImage, modals
│           ├── context/        # AppContext (auth, cart, wishlist, language)
│           ├── i18n/           # Translations (English, Hindi, Odia, Bengali)
│           └── lib/            # api.ts, redis.ts, email.ts, security.ts, stores
├── docs/                       # Project documentation
├── supabase/
│   └── schema.sql              # Database tables & policies
├── docker-compose.yml          # Optional local Postgres setup
├── package.json                # Workspace scripts & overrides
└── vercel.json                 # Vercel build & output config
```

## Public & Portal Routes

| Route | Purpose |
| --- | --- |
| `/` | Storefront home (Hero, Trust bar, Categories, lazy-loaded New Arrivals, How KalaSetu Works, About, QR Banner, Reviews, Certifications) |
| `/explore` | Product catalog with left-sidebar filters (Category, Subcategory, Price, District, Sort) and progressive scroll loading |
| `/gallery` | Curated public gallery with 5-column staggered masonry & `requestAnimationFrame` parallax |
| `/products/[id]` | Product detail page, Making Story, buyer review showcase |
| `/story/[code]` | QR-linked Making Story verification page |
| `/makers/[id]` | Artisan maker profile & product showcase |
| `/about` | About KalaSetu story page |
| `/cart` | Cart, delivery address check, Razorpay / COD checkout |
| `/orders` | Buyer orders, invoices, story card access |
| `/profile` | Buyer profile, multiple addresses (GPS/pincode autofill), wallet, gift cards, wishlist, settings |
| `/support` | Support channels, complaint form, improvement feedback |
| `/login` | Role-aware sign-in / sign-up (Email/Password, Google OAuth, OTP verification, Forgot Password) |
| `/seller` | Seller dashboard (orders, products & stories, bank details, gallery, payouts, admin messages) |
| `/admin` | Admin console (dashboard analytics, sellers, products approval & pricing, orders, public site editor, media gallery, ads, certifications, wallets, support, AI health agent, telemetry, payment controls) |

## Data Flow & Fallbacks

1. **Client API Layer (`apps/web/src/lib/api.ts`)**
   - Public storefront settings read `/api/site-settings` first. If the API returns no live media URLs, it falls back to direct Supabase `site_settings` reads and persists real settings in `localStorage`.
   - Public product listings read `/api/cache/products`, which merges live `APPROVED` seller items from `kalasetu:products_store` ahead of Supabase/fallback records and invalidates via versioned cache keys.
   - Single-item detail (`/products/[id]`) checks `/api/products-store?id=...` first before querying Supabase.
   - UUID checks guard Supabase updates so Redis-backed IDs (`prod-...`) never cause PostgreSQL UUID cast errors.

2. **Caching & Resilience (`apps/web/src/lib/redis.ts`, `products-store.ts`)**
   - Redis operations use bounded timeouts and a circuit breaker so a slow or unreachable Redis instance never stalls API routes.
   - `site-settings` never caches empty `DEFAULT_SITE_SETTINGS` during transient cold-start timeouts.

## Performance & Progressive Loading

- **Above-the-fold priority:** `/` fetches `site-settings` first to render the Hero and Category strip immediately.
- **Scroll-by-scroll sections (`ScrollSection.tsx`):** Below-the-fold sections mount and reveal one by one via `IntersectionObserver` with skeleton placeholders, lazily fetching `/products` and `/api/reviews-store` as the user scrolls.
- **Batch loading (`LoadMoreSentinel`):** `/` New Arrivals (4 at a time), `/explore` (8 at a time), and `/gallery` (10 at a time) load additional items automatically on scroll.
- **60fps rendering:** Zero-re-render `requestAnimationFrame` parallax on `/gallery`, GPU-only `transform`/`opacity` animations with `will-change: transform`, and removal of stacked `backdrop-blur-md` overlays behind images.
