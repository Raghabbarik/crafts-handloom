'use client';

import { useEffect, useState } from 'react';

const DEFAULT_LOGO = '/icons/icon-192.svg';
let sharedLogoPromise: Promise<string> | null = null;

export function isValidLogoUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/');
}

export function useSiteLogo(): string {
  const [logo, setLogo] = useState<string>(DEFAULT_LOGO);

  useEffect(() => {
    try {
      const cached = localStorage.getItem('kalasetu_site_logo');
      if (isValidLogoUrl(cached)) {
        setLogo(cached!);
      }
    } catch {
      // ignore
    }

    if (!sharedLogoPromise) {
      sharedLogoPromise = fetch('/api/site-settings?fresh=1', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((s) => {
          const resolved = s?.logoUrl || s?.footer?.logoUrl || DEFAULT_LOGO;
          return isValidLogoUrl(resolved) ? resolved : DEFAULT_LOGO;
        })
        .catch(() => DEFAULT_LOGO);
    }

    let active = true;
    sharedLogoPromise.then((resolved) => {
      if (!active) return;
      setLogo(resolved);
      try {
        localStorage.setItem('kalasetu_site_logo', resolved);
      } catch {
        // ignore
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return logo;
}
