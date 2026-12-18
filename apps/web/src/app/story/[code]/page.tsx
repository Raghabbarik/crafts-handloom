'use client';

import { CheckCircle2, Clock, Layers, MapPin, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SkeletonImage } from '@/components/SkeletonImage';
import { apiFetch } from '@/lib/api';

export default function PublicStoryCardPage() {
  const { code } = useParams<{ code: string }>();
  const [story, setStory] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch(`/stories/${code}`)
      .then(setStory)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [code]);

  if (loading) return <div className="max-w-2xl mx-auto p-6">Loading Making Story...</div>;
  if (!story) return <div className="max-w-2xl mx-auto p-6">Story card not found.</div>;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="bg-white rounded-3xl border-2 border-[#A33B20]/30 p-6 sm:p-8 space-y-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#A33B20]">
              KalaSetu · Know the hands behind it.
            </div>
            <h1 className="text-2xl font-bold mt-1">{story.product?.name}</h1>
          </div>
          {story.isSample && (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-[#1E3557] text-white">
              SAMPLE
            </span>
          )}
        </div>

        {story.product?.images?.[0] && (
          <div className="h-52 rounded-2xl overflow-hidden border border-[#DFD1BE]">
            <SkeletonImage src={story.product.images[0]} alt={story.product?.name || 'Craft'} />
          </div>
        )}

        <div className="flex items-center gap-4 p-4 rounded-2xl bg-[#FAF5EC] border border-[#DFD1BE]">
          <SkeletonImage
            src={story.makerPhotoUrl}
            alt={story.makerName}
            containerClassName="relative w-16 h-16 rounded-full overflow-hidden border border-[#A33B20] shrink-0"
            className="w-full h-full object-cover"
            fallbackLabel={story.makerName?.slice(0, 2).toUpperCase()}
          />
          <div>
            <div className="font-bold text-lg">{story.makerName}</div>
            <div className="text-xs text-[#6B5B50] flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-[#A33B20]" />
              {story.village}, {story.district}, Odisha
            </div>
          </div>
        </div>

        <p className="text-sm leading-relaxed">{story.processSummary}</p>

        <div className="grid sm:grid-cols-3 gap-3 text-sm">
          <div className="p-3 rounded-xl bg-[#F2E8D9]/70">
            <div className="text-xs text-[#6B5B50] flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> Days Taken
            </div>
            <div className="font-bold mt-0.5">{story.daysTaken} days</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F2E8D9]/70">
            <div className="text-xs text-[#6B5B50] flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" /> Materials / Ingredients Used
            </div>
            <div className="font-medium mt-0.5">{story.material}</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F2E8D9]/70">
            <div className="text-xs text-[#6B5B50] flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Meaning
            </div>
            <div className="font-medium mt-0.5">{story.meaning}</div>
          </div>
        </div>

        {story.checkedBy && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            <span>
              Checked by <strong>{story.checkedBy}</strong> on{' '}
              {story.checkedOn ? new Date(story.checkedOn).toLocaleDateString('en-IN') : 'verified'}
            </span>
          </div>
        )}

        <Link
          href={`/products/${story.productId}`}
          className="block text-center py-3 rounded-xl bg-[#A33B20] text-white font-semibold text-sm"
        >
          View Full Product Page
        </Link>
      </div>
    </div>
  );
}
