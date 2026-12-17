'use client';

import Link from 'next/link';
import { useEffect } from 'react';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[KalaSetu Route Error]', error);
  }, [error]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6 bg-[#FDFBF2]">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#E7DCCB] p-7 text-center space-y-4 shadow-xs">
        <h2 className="font-serif-display text-2xl font-bold text-[#241610]">
          Something went wrong
        </h2>
        <p className="text-xs text-[#6F5E53]">
          A component on this page encountered an unexpected issue. Your session and other pages remain safe.
        </p>
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="px-4 py-2 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold"
          >
            Try Again
          </button>
          <Link
            href="/"
            className="px-4 py-2 rounded-xl border border-[#E7DCCB] text-xs font-semibold text-[#241610]"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
