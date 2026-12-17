'use client';

import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    const msg = error?.message || '';
    if (
      typeof window !== 'undefined' &&
      (msg.includes('Loading chunk') || msg.includes('ChunkLoadError'))
    ) {
      const key = 'kalasetu_chunk_reloaded';
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
      }
    }
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-[#FDFBF2] text-[#241610] p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#E7DCCB] p-7 text-center space-y-4">
          <h2 className="text-xl font-bold">KalaSetu Recovered From an Error</h2>
          <p className="text-xs text-[#6F5E53]">
            {error?.message || 'Click below to reload the page safely.'}
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  sessionStorage.removeItem('kalasetu_chunk_reloaded');
                  window.location.href = window.location.pathname;
                } else {
                  reset();
                }
              }}
              className="px-5 py-2.5 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold"
            >
              Reload Page
            </button>
            <a
              href="/"
              className="px-5 py-2.5 rounded-xl border border-[#E7DCCB] text-xs font-semibold text-[#241610]"
            >
              Go Home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
