import Link from 'next/link';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export function PublicPageDisabledNotice({ pageName }: { pageName: string }) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full bg-white rounded-3xl border-2 border-[#241610] p-8 text-center space-y-4 shadow-[0_6px_0_#241610]">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-amber-100 border border-[#241610] flex items-center justify-center text-[#9C3D24]">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="font-serif-display text-2xl font-bold text-[#241610]">
          {pageName} Temporarily Paused
        </h1>
        <p className="text-sm text-[#6F5E53]">
          This section is currently hidden by KalaSetu Admin while updates are being made.
        </p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FCD33A] border-2 border-[#241610] text-xs font-extrabold text-[#18181B] shadow-[0_3px_0_#241610]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>
      </div>
    </div>
  );
}
