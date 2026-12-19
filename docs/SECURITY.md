# Security & Hardening Guide

## Authentication & Access Control

- **Role-based portals:** Buyers (`/profile`, `/orders`), Sellers (`/seller`), and Admins (`/admin`) have separate login flows and dashboards.
- **2-step OTP verification:** Both Seller and Admin logins require email OTP verification. OTPs are stored in Redis with an automatic expiration TTL.
- **Forgot password:** Buyer and Seller password resets require email OTP verification before accepting a new password.
- **Rate limiting:** `/api/auth/rate-limit` throttles repeated authentication attempts.
- **Admin section permissions:** Secondary admin accounts can be configured and scoped to specific admin console sections via `/api/admin-accounts`.

## Application Hardening

- **Prototype-pollution protection:** Request payloads in key API routes are sanitized with `stripDangerousKeys()` (`apps/web/src/lib/security.ts`).
- **Admin authorization checks:** Privileged endpoints validate admin authorization via `requireAdmin()`.
- **Media isolation:** Admin public gallery uploads are isolated from seller/buyer image pickers.
- **UUID validation:** Product updates to Supabase validate UUID syntax before querying PostgreSQL to avoid unintended errors on non-UUID IDs.
- **No secrets in source:** Secrets live only in `apps/web/.env.local` (ignored by git) and Vercel Project Environment Variables.

## Recommended Maintenance

1. Rotate any API keys or SMTP credentials immediately if ever exposed outside `.env.local`.
2. Run dependency audits regularly:
   ```bash
   npm audit --omit=dev --workspace=apps/web
   ```
   Review `postcss` overrides in root `package.json` before upgrading major framework versions.
3. Keep `SUPABASE_SERVICE_ROLE_KEY` strictly server-side (never prefix with `NEXT_PUBLIC_`).
4. Monitor `/api/telemetry` and the Admin AI Health Agent for unusual error spikes or slow halts.
