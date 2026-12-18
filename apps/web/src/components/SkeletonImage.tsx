'use client';

import { useEffect, useRef, useState } from 'react';

export function isValidLiveImageUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/api/upload') ||
    trimmed.startsWith('/sample-media/')
  ) {
    return false;
  }
  return true;
}

export function SkeletonImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  containerClassName = 'relative w-full h-full overflow-hidden',
  fallbackLabel,
  priority = false,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  containerClassName?: string;
  fallbackLabel?: string;
  priority?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [src]);

  const valid = isValidLiveImageUrl(src) && !failed;

  return (
    <div className={`${containerClassName} bg-white/45 backdrop-blur-md`}>
      {(!valid || !loaded) && (
        <div className="absolute inset-0 bg-gradient-to-br from-white/60 via-[#F5EDE1]/65 to-[#E7DCCB]/55 backdrop-blur-md animate-pulse flex items-center justify-center">
          {fallbackLabel && !valid && (
            <span className="text-xs font-semibold text-[#9C3D24]/80 px-2 text-center line-clamp-1">
              {fallbackLabel}
            </span>
          )}
        </div>
      )}
      {valid && (
        <img
          ref={imgRef}
          src={src!}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={priority ? 'high' : 'auto'}
          onLoad={() => setLoaded(true)}
          onError={() => setFailed(true)}
          className={`${className} transition-opacity duration-200 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}
