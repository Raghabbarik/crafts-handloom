'use client';

import { useEffect, useRef, useState } from 'react';
import { isRealCompanyLogo, useSiteLogo } from '@/hooks/useSiteLogo';

const loadedLogoCache = new Set<string>();

export function SiteLogo({
  src,
  alt = 'TruKala',
  className = 'w-9 h-9 rounded-full border border-[#E7DCCB] object-cover shrink-0',
}: {
  src?: string | null;
  alt?: string;
  className?: string;
}) {
  const globalLogo = useSiteLogo();
  const effectiveSrc = isRealCompanyLogo(src) ? src!.trim() : isRealCompanyLogo(globalLogo) ? globalLogo : '';
  const [loaded, setLoaded] = useState(() => Boolean(effectiveSrc && loadedLogoCache.has(effectiveSrc)));
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const cached = Boolean(effectiveSrc && loadedLogoCache.has(effectiveSrc));
    setLoaded(cached);
    setFailed(false);
    if (!cached && imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      if (effectiveSrc) loadedLogoCache.add(effectiveSrc);
      setLoaded(true);
    }
  }, [effectiveSrc]);

  const showImage = Boolean(effectiveSrc) && !failed;

  return (
    <span className={`relative inline-flex overflow-hidden shrink-0 ${className}`}>
      {(!showImage || !loaded) && (
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-br from-[#FAF5EC] via-[#E7DCCB] to-[#DDD0BC] animate-pulse"
        />
      )}
      {showImage && (
        <img
          ref={imgRef}
          src={effectiveSrc}
          alt={alt}
          decoding="async"
          onLoad={() => {
            loadedLogoCache.add(effectiveSrc);
            setLoaded(true);
          }}
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover transition-opacity duration-200 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </span>
  );
}
