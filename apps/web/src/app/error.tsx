'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'component_error',
        source: 'app/error.tsx',
        message: error?.message || 'Unhandled route error',
      }),
    }).catch(() => undefined);
  }, [error]);

  return (
    <div className="min-h-[70vh] bg-[#FDFBF2] flex items-center justify-center px-4 py-12">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#E7DCCB] p-8 text-center space-y-4 shadow-sm">
        <div className="font-serif-display text-2xl font-bold text-[#241610]">
          Something Went Wrong
        </div>
        <p className="text-xs text-[#6F5E53]">
          KalaSetu caught an unexpected error and logged it for the Admin team.
        </p>
        <div className="flex items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="px-5 py-2.5 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold hover:bg-[#7D2E19]"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-5 py-2.5 rounded-xl border border-[#DFD1BE] bg-[#FAF5EC] text-xs font-semibold text-[#241610]"
          >
            Home
          </Link>
        </div>
      </div>
    </div>
  );
}
