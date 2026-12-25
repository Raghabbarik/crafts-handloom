'use client';

import { CheckCircle2, MapPin } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ProductCard } from '@/components/ProductCard';
import { SkeletonImage } from '@/components/SkeletonImage';
import { apiFetch } from '@/lib/api';

export default function MakerPage() {
  const { id } = useParams<{ id: string }>();
  const [maker, setMaker] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch(`/makers/${id}`)
      .then(setMaker)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="max-w-5xl mx-auto p-6">Loading maker profile...</div>;
  if (!maker) return <div className="max-w-5xl mx-auto p-6">Maker not found.</div>;

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-5 space-y-8">
      <div className="bg-white rounded-3xl border border-[#DFD1BE] p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start sm:items-center">
        <SkeletonImage
          src={maker.photoUrl}
          alt={maker.makerName}
          containerClassName="relative w-24 h-24 rounded-full overflow-hidden border-2 border-[#A33B20] shrink-0"
          className="w-full h-full object-cover"
          fallbackLabel={(maker.makerName || 'M').slice(0, 2).toUpperCase()}
        />
        <div className="space-y-2 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold">{maker.makerName}</h1>
            {maker.status === 'VERIFIED' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" /> Verified by TruKala
              </span>
            )}
            {maker.isSample && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1E3557] text-white">
                SAMPLE
              </span>
            )}
          </div>
          <div className="text-sm font-medium text-[#A33B20]">{maker.shopName}</div>
          <div className="text-xs text-[#6B5B50] flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            {maker.village}, {maker.district}, {maker.state}
          </div>
          {maker.bio && <p className="text-sm text-[#2B211B] pt-1">{maker.bio}</p>}
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-xl font-bold">Crafts by {maker.makerName}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {maker.products?.map((p: any) => (
            <ProductCard key={p.id} product={{ ...p, seller: maker }} />
          ))}
        </div>
      </section>
    </div>
  );
}
