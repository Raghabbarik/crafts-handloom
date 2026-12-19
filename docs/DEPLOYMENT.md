# Deployment Guide (Vercel)

KalaSetu is configured for Vercel deployment via `vercel.json`.

## Build Configuration (`vercel.json`)

```json
{
  "framework": "nextjs",
  "installCommand": "npm install",
  "buildCommand": "npm run build:web",
  "outputDirectory": "apps/web/.next"
}
```

## Pre-Deploy Checklist

1. **Supabase setup:**
   - Run `supabase/schema.sql` in the Supabase SQL Editor.
   - Confirm `site_settings`, `products`, `sellers`, `making_stories`, `orders`, `reviews`, `wallets`, and `gift_cards` tables exist with appropriate RLS policies.
   - Configure your production domain and `/auth/callback` URL in Supabase Auth → URL Configuration (required for Google OAuth sign-in).

2. **Vercel environment variables:**
   - Add all required variables listed in [ENVIRONMENT.md](ENVIRONMENT.md).
   - Ensure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `REDIS_URL` are set for **Production** (and Preview if testing preview URLs).
   - Add `SUPABASE_SERVICE_ROLE_KEY` so server API routes bypass RLS cleanly when loading/saving `site_settings` and media metadata.

3. **Redeploy after env changes:**
   - Next.js inlines `NEXT_PUBLIC_*` variables at build time. Trigger a fresh deployment whenever you update them.

## Common Troubleshooting

- **Hero/category images missing on deployed site:**
  - Verify `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are configured in Vercel.
  - Check `/api/site-settings` in the browser Network tab — it should return live URLs (not empty strings).
  - `/api/site-settings` no longer caches empty defaults during cold starts, and `api.ts` falls back to direct browser Supabase queries if server reads return empty media.

- **Approved seller products missing across serverless instances:**
  - Ensure `REDIS_URL` is configured in Vercel so `kalasetu:products_store` is shared across serverless functions, and ensure products are persisted in Supabase.

- **Google sign-in redirect fails after deploy:**
  - Confirm `NEXT_PUBLIC_APP_URL` matches your live HTTPS domain and add `https://<your-domain>/auth/callback` to Supabase Auth redirect URLs.
