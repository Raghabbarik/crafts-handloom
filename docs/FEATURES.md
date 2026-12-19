# Features Guide

## Buyer Experience (`/`, `/explore`, `/gallery`, `/products/[id]`, `/profile`, `/orders`)

- **Fast progressive storefront:** Instant Hero & Category load, scroll-by-scroll section reveals, batch loading on New Arrivals, Explore, and Gallery.
- **Smart discovery:** Filter by Category, Subcategory, Price Range, Craft District, Search, and Sort from a sticky left sidebar (collapsible on mobile).
- **Making Stories & QR Scanner:** Scan QR story cards delivered with parcels to inspect maker name, village, materials, process, and verification details.
- **Multiple addresses:** Add/manage delivery addresses with GPS current-location autofill and automatic pincode → district/state lookup.
- **Checkout & payments:** Razorpay online payment and Cash on Delivery (controlled by Admin).
- **Wallet & Gift Cards:** Create a buyer wallet, top up, receive/redeem admin-issued gift cards.
- **Wishlist & Orders:** Save liked crafts, view compact order cards with delivery date/status, invoice, and story card access.
- **Support:** Direct social/call channels plus complaint and improvement forms routed to Admin.

## Seller Dashboard (`/seller`)

- **Manual verification & OTP login:** Sign up with craft details, multiple categories/subcategories, and bank details; login requires approval + email OTP.
- **Products & Making Stories:** Add products with required **Category** and **Subcategory** selection, base price, stock, photo (device upload, isolated seller gallery, or URL), and Making Story details. Live approval status shown on each card.
- **Order fulfillment:** Accept/reject forwarded orders and update status (Accepted → Packing → Dispatched).
- **Bank details & payouts:** Select from Indian banks (or enter manually), account number, IFSC, UPI ID, and passbook upload.
- **Admin messages & isolated gallery:** Receive direct messages from Admin and manage seller-only images.

## Admin Console (`/admin`)

- **Dashboard & statistical filters:** Revenue, seller, order, and activity analytics with filters.
- **Seller verification:** View full seller details (including bank details, without exposing passwords), filter by category/subcategory, approve/verify, and message sellers directly.
- **Product approval & pricing:** Review submitted products, adjust final published price (commission/delivery margin), and approve/reject so approved items appear immediately on the storefront.
- **Order management:** Filter by date range and status, forward verified orders to sellers, track fulfillment stages, update out-for-delivery/expected date, and generate invoices & QR story cards.
- **Public Site Editor & Media Gallery:** Manage hero slides, hero overlay opacity, ordered categories & subcategories, trust bar, footer config, curated gallery photos, and isolated website media.
- **Offers, Ads & Certifications:** Manage right-to-left scrolling bars, centered offer modals with per-user frequency caps & rotation intervals, and platform verification certificates.
- **Admin Profile & Multi-Admin Access:** Create/edit additional admin accounts and allocate permitted sections.
- **Payment Controls, Wallet Credits & Email Campaigns:** Toggle Online/COD payments, push wallet balance, and send personalized transactional/offer emails.
- **System Health, Telemetry & Gemini AI Agent:** Live API latency, slow halt detection, runtime error tracking, and AI health reports.
