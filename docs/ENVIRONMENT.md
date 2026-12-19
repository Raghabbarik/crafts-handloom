# Environment Variables

Configure these values locally in `apps/web/.env.local` and in **Vercel Project Settings → Environment Variables**.  
**Never commit `.env.local` or paste secret values into documentation or git.**

## Required for Deployed Storefront & Auth

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase anon/publishable client key |
| `NEXT_PUBLIC_APP_URL` | Public URL of the web app (e.g., `http://localhost:3200` locally or your Vercel domain) |
| `NEXT_PUBLIC_API_URL` | API base URL |

## Recommended for Persistence, Caching & Server Writes

| Variable | Description |
| --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side key allowing API routes (such as `/api/site-settings`) to read/write reliably bypassing RLS |
| `REDIS_URL` | Redis connection URL used for OTP TTL storage, site settings cache, and cross-instance `products-store` persistence on Vercel |
| `NEXT_PUBLIC_SUPABASE_STORAGE_S3_URL` | Supabase S3-compatible storage endpoint (if configured) |

## Admin, Email & OTP

| Variable | Description |
| --- | --- |
| `ADMIN_EMAIL` | Primary admin login email |
| `ADMIN_PASSWORD` | Primary admin login password |
| `ADMIN_OTP_SECRET` | Secret used for admin OTP protection |
| `SMTP_USER` | SMTP / Gmail account email for sending OTP & notification emails |
| `SMTP_PASS` | SMTP / Gmail App Password |

## Payments (Razorpay)

| Variable | Description |
| --- | --- |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Razorpay public key ID (checkout client) |
| `RAZORPAY_KEY_ID` | Razorpay key ID (server) |
| `RAZORPAY_KEY_SECRET` | Razorpay secret key (server signature verification) |

## AI Health Diagnostics

| Variable | Description |
| --- | --- |
| `GEMINI_API_KEY` | Google Gemini API key used by `/api/ai-agent` |
