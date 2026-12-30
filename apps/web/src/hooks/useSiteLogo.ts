'use client';

import { useEffect, useState } from 'react';

const PLACEHOLDER_LOGOS = new Set([
  '/icons/icon-192.svg',
  '/icons/icon-512.svg',
  '/icons/kalasetu-logo.png',
]);

export function isRealCompanyLogo(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (PLACEHOLDER_LOGOS.has(trimmed)) return false;
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/api/upload') ||
    trimmed.startsWith('/sample-media/')
  ) {
    return false;
  }
  return trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/') || trimmed.startsWith('data:image/');
}

const DEFAULT_EMPTY = '';
let sharedLogoPromise: Promise<string> | null = null;
let sharedResolvedLogo = DEFAULT_EMPTY;
const listeners = new Set<(url: string) => void>();

export function setSharedSiteLogo(url: string) {
  if (!isRealCompanyLogo(url)) return;
  const clean = url.trim();
  sharedResolvedLogo = clean;
  try {
    localStorage.setItem('kalasetu_site_logo', clean);
  } catch {
    // ignore
  }
  listeners.forEach((fn) => fn(clean));
}

export function clearCachedPlaceholderLogo() {
  try {
    const cached = localStorage.getItem('kalasetu_site_logo');
    if (cached && !isRealCompanyLogo(cached)) {
      localStorage.removeItem('kalasetu_site_logo');
    }
  } catch {
    // ignore
  }
}

export function useSiteLogo(): string {
  const [logo, setLogo] = useState<string>(() => sharedResolvedLogo);

  useEffect(() => {
    listeners.add(setLogo);
    clearCachedPlaceholderLogo();
    try {
      const cached = localStorage.getItem('kalasetu_site_logo');
      if (isRealCompanyLogo(cached)) {
        sharedResolvedLogo = cached!.trim();
        setLogo(cached!.trim());
      }
    } catch {
      // ignore
    }

    if (!sharedLogoPromise) {
      sharedLogoPromise = fetch('/api/site-settings')
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => {
          const resolved = s?.logoUrl || s?.footer?.logoUrl || '';
          if (isRealCompanyLogo(resolved)) {
            const clean = String(resolved).trim();
            sharedResolvedLogo = clean;
            try {
              localStorage.setItem('kalasetu_site_logo', clean);
            } catch {
              // ignore
            }
            return clean;
          }
          // Allow retry on next mount when backend didn't return a real logo yet
          sharedLogoPromise = null;
          return '';
        })
        .catch(() => {
          // Never cache failure or placeholder logo permanently
          sharedLogoPromise = null;
          return '';
        });
    }

    let active = true;
    sharedLogoPromise.then((resolved) => {
      if (!active || !resolved) return;
      setLogo(resolved);
    });

    return () => {
      active = false;
      listeners.delete(setLogo);
    };
  }, []);

  return logo;
}
