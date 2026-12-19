'use client';

import React, { useEffect, useRef, useState } from 'react';

interface ScrollSectionProps {
  children: React.ReactNode;
  className?: string;
  skeletonHeight?: string;
  rootMargin?: string;
  onEnterView?: () => void;
  fallback?: React.ReactNode;
}

/**
 * Progressively mounts and reveals a section only when the user scrolls near it.
 * Keeps initial paint fast and loads page sections smoothly one by one.
 */
export function ScrollSection({
  children,
  className = '',
  skeletonHeight = 'h-48',
  rootMargin = '140px 0px',
  onEnterView,
  fallback,
}: ScrollSectionProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);
  const calledRef = useRef(false);

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      if (!calledRef.current) {
        calledRef.current = true;
        onEnterView?.();
      }
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          setVisible(true);
          if (!calledRef.current) {
            calledRef.current = true;
            onEnterView?.();
          }
          observer.disconnect();
        }
      },
      { rootMargin, threshold: 0.01 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [visible, rootMargin, onEnterView]);

  return (
    <div ref={ref} className={className}>
      {visible ? (
        <div className="ks-scroll-reveal">{children}</div>
      ) : (
        fallback || (
          <div className="max-w-[1320px] mx-auto px-4 sm:px-8">
            <div
              className={`w-full ${skeletonHeight} rounded-3xl bg-[#F5EDE1]/70 border border-[#E7DCCB]/50 animate-pulse`}
            />
          </div>
        )
      )}
    </div>
  );
}

/**
 * Invisible sentinel that triggers loading the next batch of items as the user scrolls down.
 */
export function LoadMoreSentinel({
  hasMore,
  onLoadMore,
  label = 'Loading more crafts…',
}: {
  hasMore: boolean;
  onLoadMore: () => void;
  label?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!hasMore) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin: '220px 0px', threshold: 0.01 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, onLoadMore]);

  if (!hasMore) return null;

  return (
    <div ref={ref} className="py-6 flex items-center justify-center gap-2 text-xs text-[#6F5E53]">
      <span className="w-2 h-2 rounded-full bg-[#9C3D24] animate-bounce" />
      <span className="w-2 h-2 rounded-full bg-[#9C3D24] animate-bounce [animation-delay:120ms]" />
      <span className="w-2 h-2 rounded-full bg-[#9C3D24] animate-bounce [animation-delay:240ms]" />
      <span className="ml-1 font-medium">{label}</span>
    </div>
  );
}
