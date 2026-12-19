# Contributing to KalaSetu

## Local Setup

```bash
npm install
npm run dev
```

The web app runs on `http://localhost:3200`.

## Making Changes

1. Keep edits focused inside `apps/web/src/`.
2. Never commit `.env`, `.env.local`, API keys, or SMTP passwords.
3. Prefer reusable components (`ScrollSection`, `SkeletonImage`, `ErrorBoundary`) and keep animations GPU-only (`transform`, `opacity`).
4. Avoid leaving stray `node` processes on port `3200` when testing — use a temporary port (e.g., `3218`) for automated checks.

## Verification Checklist Before Pushing

1. **Clean production build:**
   ```powershell
   cd apps/web
   npm run build
   ```
   (Automatically cleans `.next` before running `next build` to prevent stale webpack chunks.)

2. **Restart local server cleanly (Windows):**
   ```powershell
   taskkill /F /IM node.exe
   npm start
   ```

3. **Verify core flows:**
   - Homepage loads Hero & Categories promptly and reveals sections smoothly on scroll.
   - Explore filters (Category → Subcategory, Price, District, Sort) work on desktop and mobile.
   - Seller can add a product with Category & Subcategory; Admin approval makes it visible on `/` and `/explore` and opens `/products/[id]`.
   - No new TypeScript or console errors.

## Documentation

When adding a new API route, environment variable, or major feature, update the matching file in `docs/` (`API.md`, `ENVIRONMENT.md`, `FEATURES.md`, or `CHANGELOG.md`).
