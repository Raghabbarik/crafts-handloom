# KalaSetu — *"Know the hands behind it."*

Marketplace for Odisha handloom and handicrafts featuring **verified Making Stories**, multi-seller workflows, QR story cards, role-based dashboards (Buyer, Seller, Admin), and multilingual support.

## Tech Stack

- **Web App:** Next.js 15 (App Router, port `3200`) + React 19 + Tailwind CSS v4 (`apps/web`)
- **Database & Auth:** Supabase (PostgreSQL, Storage, Auth)
- **Caching & OTP TTL:** Redis (`REDIS_URL`) with graceful in-memory fallback
- **Payments:** Razorpay online payments + Admin-controlled COD toggle
- **Email & Notifications:** Nodemailer SMTP (Gmail App Password / SMTP provider)
- **Diagnostics Agent:** Gemini AI health diagnostics (`GEMINI_API_KEY`)
- **Hosting:** Vercel (`vercel.json`)

## Quick Start

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Create `apps/web/.env.local` using the variable names listed in [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md).

3. **Initialize Supabase schema:**
   Run `supabase/schema.sql` in your Supabase SQL Editor.

4. **Run locally (port `3200`):**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3200`.

5. **Production build & start:**
   ```bash
   npm run build:web
   npm start
   ```
   If port `3200` is already in use on Windows:
   ```powershell
   taskkill /F /IM node.exe
   npm start
   ```

## Scripts (`package.json`)

| Script | Description |
| --- | --- |
| `npm run dev` | Starts Next.js dev server for `apps/web` on port `3200` |
| `npm run dev:web` | Alias for `npm run dev` |
| `npm run build:web` | Cleans `.next` and builds `apps/web` for production |
| `npm start` | Starts the production Next.js server on port `3200` |

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Folder structure, routing, data flow, and performance architecture
- [docs/API.md](docs/API.md) — Complete Next.js API route reference
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) — Required and optional environment variables
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel deployment and Supabase/Redis setup guide
- [docs/SECURITY.md](docs/SECURITY.md) — Auth, OTP TTL, rate limiting, and hardening notes
- [docs/FEATURES.md](docs/FEATURES.md) — Buyer, Seller, and Admin feature overview
- [CONTRIBUTING.md](CONTRIBUTING.md) — Local workflow and contribution guidelines
- [CHANGELOG.md](CHANGELOG.md) — Recent updates and fixes
