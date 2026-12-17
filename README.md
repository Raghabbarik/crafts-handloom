# KalaSetu — *"Know the hands behind it."*

Marketplace for Odisha handloom and handicrafts with **checked Making Stories**, multi-seller parcel splitting, test payment & test courier simulation, and multilingual support (English, Hindi, Odia, Bengali).

## Tech Stack
- **Frontend (PWA):** Next.js 15 (App Router) + React 19 + Tailwind CSS v4 (`apps/web`)
- **Backend:** NestJS + Prisma ORM (`apps/api`)
- **Database:** PostgreSQL (`docker-compose.yml` or Amazon RDS / Cloudflare / Neon)
- **Auth:** Phone SMS / Email OTP (Demo OTP `123456` enabled by default) + Admin 2nd-step passcode (`751001`)

## Local Setup

1. **Configure Environment:**
   Copy `.env.example` to `.env` (and `apps/api/.env` if running Prisma CLI directly inside `apps/api`).

2. **Start PostgreSQL:**
   ```bash
   docker compose up -d
   ```
   Or point `DATABASE_URL` to your Amazon RDS / cloud PostgreSQL instance.

3. **Install Dependencies & Initialize Database:**
   ```bash
   npm install
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

4. **Run Both Apps:**
   ```bash
   npm run dev:api
   npm run dev:web
   ```
   - Web PWA: `http://localhost:3000`
   - NestJS API: `http://localhost:4000/api`

## Sample Logins (Demo Mode)
All sample users, products, orders, payments, and courier events are clearly marked **SAMPLE**.
- **Demo OTP:** `123456`
- **Sample Buyer:** `9861000001`
- **Sample Seller:** `9861000011` (Barpali Bandha Looms)
- **Sample Admin:** `9861000099` with Admin Passcode `751001`
