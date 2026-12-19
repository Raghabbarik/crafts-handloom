# API Route Reference

All backend routes are Next.js App Router Route Handlers located under `apps/web/src/app/api/`.

## Auth & Verification

| Route | Purpose |
| --- | --- |
| `/api/auth/buyer-login` | Buyer email/password login handler |
| `/api/auth/forgot-password` | OTP-verified forgot/reset password flow |
| `/api/auth/rate-limit` | Authentication rate limiting |
| `/api/admin-otp` | Admin 2-step login OTP generation & verification (Redis TTL) |
| `/api/seller-otp` | Seller 2-step login OTP generation & verification (Redis TTL) |
| `/api/admin-accounts` | Manage additional admin credentials & section permissions |

## Storefront & Catalog

| Route | Purpose |
| --- | --- |
| `/api/site-settings` | `GET` / `POST` hero slides, featured categories & subcategories, trust bar, ads, ad rotation, certifications, footer config, hero overlay opacity |
| `/api/products-store` | `GET` (supports `id`, `sellerId`, `email`, `status`), `POST` new seller products, `PATCH` status/price/stock |
| `/api/cache/products` | `GET` filtered public catalog merging approved `products-store` items first; `DELETE` bumps cache version |
| `/api/sellers-store` | Store and sync seller registration, KYC, and bank details |
| `/api/reviews-store` | Fetch and submit approved buyer reviews |
| `/api/gallery` | Upload/list curated public gallery and isolated seller/admin media |
| `/api/upload` | Image upload handler |
| `/api/wishlist` | Persist buyer liked/wishlisted products |

## Checkout, Payments & Wallet

| Route | Purpose |
| --- | --- |
| `/api/payment-settings` | Admin toggle for online payment vs Cash on Delivery |
| `/api/razorpay/create-order` | Create Razorpay order |
| `/api/razorpay/verify` | Verify Razorpay payment signature |
| `/api/admin-wallet` | Buyer wallet balance, top-ups, and admin wallet credits |

## Location, Support & Communications

| Route | Purpose |
| --- | --- |
| `/api/pincode` | Lookup city/district/state from Indian pincode |
| `/api/geocode` | Reverse geocode current browser GPS location |
| `/api/support` | Submit and manage complaints & improvement messages |
| `/api/admin-email` | Send transactional, offer, and campaign emails via SMTP |

## Observability & AI Diagnostics

| Route | Purpose |
| --- | --- |
| `/api/analytics` | Product views, engagement, and buyer analytics |
| `/api/telemetry` | Live API latency, halt (>1s), and error tracking |
| `/api/ai-agent` | Gemini-powered health diagnostics reading live telemetry |
