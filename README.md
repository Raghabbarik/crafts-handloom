# TruKala — *"Traditional & Handmade from Odisha"*

Marketplace for Odisha handloom and handicrafts featuring **verified Making Stories**, multi-seller workflows, QR story cards, role-based dashboards (Buyer, Seller, Employee, Sub-Admin, Super Admin), and multilingual support.

---

## Tech Stack

- **Frontend & API Server:** Next.js 15 (App Router, port `3200`) + React 19 + Tailwind CSS v4 (`apps/web`)
- **Database & Storage:** Supabase (PostgreSQL, Storage, OAuth)
- **Caching, OTPs & Rate Limits:** Redis (`redis:7-alpine` via `REDIS_URL`) with graceful in-memory fallback + circuit breaker
- **Payments:** Razorpay online payments (with Redis idempotency keys) + Admin-controlled COD toggle
- **Shipping:** Shiprocket courier integration + live tracking webhook
- **Email & Notifications:** Nodemailer SMTP with TruKala Maroon & Cream transactional/campaign templates
- **Diagnostics Agent:** Gemini AI health diagnostics (`GEMINI_API_KEY`)
- **Hosting (Split Architecture):**
  - **Frontend:** Vercel (`odishacraftshandloom.vercel.app`)
  - **Backend + Redis + Postgres:** Hostinger VPS via Docker (`Dockerfile`, `docker-compose.yml`)

---

## Key Features & Recent Upgrades

### 1. Portals & Access Control
- **Buyer Storefront:** `/` (compact single-row categories, desktop/mobile hero, New Arrivals), `/explore` (300ms debounced search, filters), `/gallery`, `/cart`, `/orders`, `/profile`, `/support`, `/story/[code]`
- **Seller Hub:** `/seller` (OTP login, product & Making Story submission, approval status, order fulfillment)
- **Employee Portal:** `/ks-desk-7319` *(private route; `/employe` returns `404`)* — onboarding guidelines, live status heartbeat, allocated work & profile
- **Super Admin & Sub-Admin Console:** `/ks-ctrl-9482` *(private route; `/admin` returns `404`)* — 2-step password + 3-min Redis Email OTP, RBAC `allowedSections`, separate **Employees** sidebar group (Live Employees, Allocate Employees & Works, Employee Categories, Welcome & Policies), **Admin Profile** (with quick access to **Public Site Editor**, **Website Logo** uploader, **Certifications**, **AI Health & Agent**, **System Health & APIs**, and **Payment Controls**), and persistent draft saving in **Public Site Editor**

### 2. Performance & UX
- **Redis Caching & Health:** Hot caches for `/api/site-settings`, `/api/cache/products`, `/api/gallery`, orders, sellers, employees, and `/api/health/redis`
- **API Pagination:** `GET /api/cache/products?page=1&limit=24` returns `products` + `pagination` (`page`, `limit`, `total`, `totalPages`, `hasMore`) with case/slug-insensitive category matching
- **Debounced Search:** 300ms debounce in `/explore`
- **Client-Side WebP Conversion:** `ImageUploader` automatically converts uploaded JPEG/PNG/BMP/TIFF images to WebP (`max 1600px`, quality `0.84`) before upload
- **Lazy Loading & Compression:** `loading="lazy"` + `decoding="async"` on images, `compress: true` in `next.config.ts`, skeleton loaders, optimistic UI, and smooth page transitions

### 3. Security & Reliability
- **Atomic Redis Rate Limiting:** `INCR` + `EXPIRE` + `TTL` limits across Admin OTP, Seller OTP, Buyer Signup OTP, Buyer Login, Employee Login, Password Reset, and Support endpoints
- **Password Hashing & Cookies:** `crypto.scryptSync` salted hashes, timing-safe comparison, HMAC-signed `httpOnly` / `sameSite: 'lax'` / `secure` cookies, parameterized queries, and `stripDangerousKeys()`
- **Resilience (`apps/web/src/lib/resilience.ts`):**
  - API timeouts (`withTimeout` + `AbortSignal.timeout(8000)`)
  - Circuit breakers (`withCircuitBreaker`)
  - Redis-backed payment idempotency keys (`withIdempotency` on `/api/razorpay/create-order`)
  - Redis-backed background job queue (`enqueueBackgroundJob`)
  - Structured JSON logging (`logStructured`) & W3C `x-trace-id` request tracing (`createTraceId` / `withSpan`)
  - **p50 / p95 API Latency Monitoring:** `GET /api/telemetry` tracks rolling latency samples and reports `p50Ms` and `p95Ms`

### 4. TruKala Email System (`apps/web/src/lib/email.ts`)
- Unified Maroon & Cream templates:
  1. **Login / Verification OTP** (`sendOtpEmail`)
  2. **Welcome Email** (`sendWelcomeEmail` — auto-sent on buyer signup verification)
  3. **Order Confirmation** (`sendOrderConfirmationEmail` — auto-sent on order placement)
  4. **Support Ticket Confirmation** (`sendSupportTicketEmail` — auto-sent on support submission)
  5. **Special Offer Campaign** (`sendOfferCampaignEmail` — admin buyer & campaign mailers)
- Transactional emails (`isTransactional: true`) omit bulk `List-Unsubscribe` headers and promotional link farms for Primary Inbox placement.

---

## Quick Start (Local)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Create `apps/web/.env.local` using [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md).
3. **Initialize Supabase schema:**
   Run `supabase/schema.sql` in your Supabase SQL Editor.
4. **Run locally (port `3200`):**
   ```bash
   npm run dev
   ```
5. **Production build & integration tests:**
   ```bash
   npm run build:web
   npm --workspace=apps/web test
   ```

---

## Docker Deployment (Hostinger VPS Backend + Redis + Vercel Frontend)

1. **On Hostinger VPS (`/opt/kalasetu`):**
   Create `apps/web/.env.local` with `REDIS_URL=redis://redis:6379` and production secrets, then build & start:
   ```bash
   git pull && docker compose up -d --build && docker image prune -f
   curl http://127.0.0.1:3200/api/health/redis
   ```
2. **Connect Vercel (`*.vercel.app`) to Hostinger:**
   - `apps/web/next.config.ts` uses `beforeFiles` rewrites to proxy `/api/:path*` to `BACKEND_PROXY_ORIGIN` when running on Vercel (`VERCEL === '1'`).
   - `apps/web/src/middleware.ts` excludes `/api/` so API requests route directly to the Hostinger Docker backend.
3. **Automated Backups (`scripts/backup-docker.sh`):**
   Schedule via cron on Hostinger VPS (`0 2 * * * /opt/kalasetu/scripts/backup-docker.sh`) to dump PostgreSQL + Redis `dump.rdb` with 14-day retention.

---

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts Next.js dev server for `apps/web` on port `3200` |
| `npm run build:web` | Cleans `.next` and builds `apps/web` for production |
| `npm start` | Starts the production Next.js server on port `3200` |
| `npm --workspace=apps/web test` | Runs API & route integration tests (`scripts/integration-test.mjs`) |

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Folder structure, routing, data flow, and performance architecture
- [docs/API.md](docs/API.md) — Complete Next.js API route reference
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) — Required and optional environment variables
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel & Docker deployment guide
- [docs/SECURITY.md](docs/SECURITY.md) — Auth, OTP TTL, rate limiting, and hardening notes
- [docs/FEATURES.md](docs/FEATURES.md) — Buyer, Seller, Employee, and Admin feature overview
- [CONTRIBUTING.md](CONTRIBUTING.md) — Local workflow and contribution guidelines
- [CHANGELOG.md](CHANGELOG.md) — Recent updates and fixes
