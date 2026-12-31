'use client';

import {
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  Layers,
  MapPin,
  Play,
  ShoppingBag,
  Sparkles,
  Star,
} from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { SkeletonImage } from '@/components/SkeletonImage';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, addToCart, formatPrice } = useApp();
  const [product, setProduct] = useState<any>(null);
  const [activeImage, setActiveImage] = useState<string>('');
  const [showVideo, setShowVideo] = useState(false);
  const [added, setAdded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reviews, setReviews] = useState<any[]>([]);

  useEffect(() => {
    Promise.all([
      apiFetch(`/products/${id}`),
      fetch(`/api/reviews-store?productId=${encodeURIComponent(id)}`, { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : { reviews: [] }))
        .catch(() => ({ reviews: [] })),
    ])
      .then(([data, storeRev]) => {
        setProduct(data);
        const mappedStore = Array.isArray(storeRev?.reviews)
          ? storeRev.reviews.map((r: any) => ({
              id: r.id,
              rating: r.rating,
              comment: r.comment,
              imageUrl: r.photoUrl,
              videoUrl: r.videoUrl,
              buyer: { name: `${r.buyerName}${r.location ? ` (${r.location})` : ''}` },
            }))
          : [];
        setReviews([...mappedStore, ...(data.reviews || [])]);
        setActiveImage(data.images?.[0] || '');

        if (data?.id) {
          fetch('/api/analytics', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ productId: data.id, productName: data.name, isView: true, secondsSpent: 0 }),
          }).catch(() => undefined);
        }
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!product?.id) return;
    const enteredAt = Date.now();
    const sendDwell = () => {
      const secs = Math.round((Date.now() - enteredAt) / 1000);
      if (secs <= 0) return;
      const payload = JSON.stringify({
        productId: product.id,
        productName: product.name,
        secondsSpent: secs,
        isView: false,
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/analytics', payload);
      } else {
        fetch('/api/analytics', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true,
        }).catch(() => undefined);
      }
    };
    window.addEventListener('beforeunload', sendDwell);
    return () => {
      window.removeEventListener('beforeunload', sendDwell);
      sendDwell();
    };
  }, [product?.id, product?.name]);

  if (loading) {
    return <div className="max-w-[1140px] mx-auto px-6 sm:px-10 py-8">Loading craft details...</div>;
  }

  if (!product) {
    return <div className="max-w-[1140px] mx-auto px-6 sm:px-10 py-8">Product not found.</div>;
  }

  const story = product.makingStory;
  const seller = product.seller;

  return (
    <div className="max-w-[1140px] mx-auto px-6 sm:px-10 py-6 space-y-7">
      {/* Top Product Section */}
      <div className="grid md:grid-cols-2 gap-8 items-start">
        <div className="space-y-3">
          <div className="relative aspect-[4/3] max-h-[380px] w-full rounded-2xl overflow-hidden bg-[#F5EFE0] border border-[#E7DCCB]">
            <SkeletonImage
              src={activeImage}
              alt={product.name}
              containerClassName="relative w-full h-full overflow-hidden"
              className="w-full h-full object-cover"
              priority
            />
            {product.isSample && (
              <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#1E3557]/90 text-white">
                SAMPLE PRODUCT
              </span>
            )}
          </div>
          {product.images?.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {product.images.map((img: string, idx: number) => (
                <button
                  key={idx}
                  onClick={() => setActiveImage(img)}
                  className={`w-16 h-14 rounded-xl overflow-hidden border-2 shrink-0 ${
                    activeImage === img ? 'border-[#9C3D24]' : 'border-[#E7DCCB]'
                  }`}
                >
                  <SkeletonImage
                    src={img}
                    alt={`${product.name} ${idx + 1}`}
                    containerClassName="relative w-full h-full overflow-hidden"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div>
            <div className="text-xs uppercase tracking-wider text-[#9C3D24] font-semibold">
              {product.district}, Odisha
            </div>
            <h1 className="font-serif-display text-2xl sm:text-3xl font-bold mt-1">{product.name}</h1>
            <div className="mt-2 text-2xl font-bold text-[#9C3D24]">
              <span data-no-translate>{formatPrice(product.priceInr)}</span>
            </div>
            <div className="text-xs text-[#6F5E53] mt-1">
              {product.stock > 0 ? `In stock: ${product.stock} available` : 'Out of stock'} ·{' '}
              {product.dimensions} · {product.weightGrams}g
            </div>
          </div>

          <p className="text-sm text-[#241610] leading-relaxed">{product.description}</p>

          {/* Maker Mini Card */}
          <Link
            href={`/makers/${seller.id}`}
            className="flex items-center gap-3 p-3 rounded-2xl bg-[#F5EFE0]/80 border border-[#E7DCCB] hover:border-[#9C3D24]"
          >
            <SkeletonImage
              src={story?.makerPhotoUrl || seller.photoUrl}
              alt={story?.makerName || seller.makerName}
              containerClassName="relative w-11 h-11 rounded-full overflow-hidden border border-[#E7DCCB] shrink-0"
              className="w-full h-full object-cover"
              fallbackLabel={(story?.makerName || seller.makerName || 'M').slice(0, 2).toUpperCase()}
            />
            <div className="flex-1 min-w-0">
              <div className="text-[11px] text-[#6F5E53]">{t('maker')}</div>
              <div className="font-semibold text-sm truncate">
                {story?.makerName || seller.makerName}
              </div>
              <div className="text-xs text-[#6F5E53] flex items-center gap-1">
                <MapPin className="w-3 h-3 text-[#9C3D24]" />
                {seller.village}, {seller.district} · View Maker Page →
              </div>
            </div>
          </Link>

          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{t('handmadeNotice')}</span>
          </div>

          <button
            disabled={product.stock <= 0}
            onClick={() => {
              addToCart({
                productId: product.id,
                name: product.name,
                priceInr: product.priceInr,
                image: product.images?.[0] || '/sample-media/saree-pasapalli.svg',
                sellerId: seller.id,
                shopName: seller.shopName,
                district: seller.district,
              });
              setAdded(true);
              setTimeout(() => setAdded(false), 2000);
            }}
            className="w-full py-3 rounded-xl bg-[#9C3D24] text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-[#7D2E19] disabled:opacity-50"
          >
            <ShoppingBag className="w-4 h-4" />
            {added ? t('added') : t('addToCart')}
          </button>
        </div>
      </div>

      {/* COMPACT HORIZONTAL MAKING STORY SHOWCASE */}
      {story && (
        <section className="rounded-2xl bg-white border border-[#E7DCCB] p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5EFE0] pb-3">
            <div className="flex items-center gap-3">
              <h2 className="font-serif-display text-lg sm:text-xl font-bold">{t('makingStory')}</h2>
              <Link
                href={`/story/${story.storyCode}`}
                className="text-[11px] font-semibold text-[#9C3D24] underline"
              >
                QR Card: {story.storyCode}
              </Link>
            </div>
            {story.checkedBy && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-emerald-300 text-[11px] text-emerald-900 shadow-xs">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  Verified by <strong>TruKala</strong>
                  {story.checkedOn && (
                    <>
                      {' '}
                      <Calendar className="w-3 h-3 inline ml-1" />{' '}
                      {new Date(story.checkedOn).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </>
                  )}
                </span>
              </div>
            )}
          </div>

          {/* 4 Compact Stat Chips */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
            <div className="px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]">
              <div className="text-[10px] uppercase text-[#6F5E53]">{t('maker')} &amp; {t('village')}</div>
              <div className="font-semibold truncate">{story.makerName} · {story.village}</div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]">
              <div className="text-[10px] uppercase text-[#6F5E53] flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#9C3D24]" /> {t('daysTaken')}
              </div>
              <div className="font-semibold">{story.daysTaken} days</div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]">
              <div className="text-[10px] uppercase text-[#6F5E53] flex items-center gap-1">
                <Layers className="w-3 h-3 text-[#1E3557]" /> {t('material')}
              </div>
              <div className="font-medium truncate" title={story.material}>{story.material}</div>
            </div>
            <div className="px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]">
              <div className="text-[10px] uppercase text-[#6F5E53] flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-[#C98A1E]" /> {t('meaning')}
              </div>
              <div className="font-medium truncate" title={story.meaning}>{story.meaning}</div>
            </div>
          </div>

          {/* Compact Horizontal Process Strip */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-1">
            <div className="flex items-center gap-2.5 overflow-x-auto shrink-0">
              {story.processPhotos?.map((photo: string, idx: number) => (
                <div
                  key={idx}
                  className="w-20 h-14 rounded-xl overflow-hidden border border-[#E7DCCB] bg-[#F5EFE0] shrink-0"
                >
                  <SkeletonImage
                    src={photo}
                    alt={`Step ${idx + 1}`}
                    containerClassName="relative w-full h-full overflow-hidden"
                    className="w-full h-full object-cover"
                  />
                </div>
              ))}
            </div>

            <p className="text-xs text-[#241610] leading-relaxed flex-1">{story.processSummary}</p>

            {story.videoUrl && (
              <div className="shrink-0">
                {!showVideo ? (
                  <button
                    onClick={() => setShowVideo(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1E3557] text-white text-xs font-medium"
                  >
                    <Play className="w-3.5 h-3.5" />
                    {t('watchVideo')}
                  </button>
                ) : (
                  <div className="rounded-xl overflow-hidden border border-[#E7DCCB] bg-black w-56">
                    <video src={story.videoUrl} controls autoPlay className="w-full" />
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* VERIFIED BUYER REVIEWS, UPLOADED PHOTOS & VIDEOS (Read-Only; collected after delivery in My Orders) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif-display text-xl font-bold">
            Verified Buyer Reviews ({reviews.length})
          </h2>
          <span className="text-[11px] text-[#6F5E53]">
            Reviews &amp; photos/videos are collected from buyers after delivery in My Orders.
          </span>
        </div>

        {/* Buyer Uploaded Photos & Videos Gallery for This Product */}
        {reviews.some((r: any) => r.imageUrl || r.videoUrl) && (
          <div className="bg-white rounded-2xl border border-[#E7DCCB] p-4 space-y-2.5">
            <div className="text-xs font-bold text-[#241610]">
              Buyer Uploaded Photos &amp; Videos
            </div>
            <div className="flex gap-3 overflow-x-auto pb-1">
              {reviews.map((rev: any) => (
                <div key={`media-${rev.id}`} className="flex gap-2 shrink-0">
                  {rev.imageUrl && (
                    <a
                      href={rev.imageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="w-24 h-24 rounded-xl overflow-hidden border border-[#E7DCCB] shrink-0 block"
                    >
                      <SkeletonImage src={rev.imageUrl} alt="Buyer uploaded craft" />
                    </a>
                  )}
                  {rev.videoUrl && (
                    <video
                      src={rev.videoUrl}
                      controls
                      className="w-40 h-24 rounded-xl object-cover border border-[#E7DCCB] bg-black shrink-0"
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Review Cards */}
        {reviews.length > 0 ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {reviews.map((rev: any) => (
              <div
                key={rev.id}
                className="bg-white rounded-2xl border border-[#E7DCCB] p-4 flex flex-col gap-3 shadow-xs"
              >
                <div className="flex gap-3.5 items-start">
                  {rev.imageUrl && (
                    <div className="w-20 h-20 rounded-xl overflow-hidden border border-[#E7DCCB] shrink-0">
                      <SkeletonImage src={rev.imageUrl} alt="Buyer craft photo" />
                    </div>
                  )}
                  <div className="flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-[#241610]">
                        {rev.buyer?.name || 'Verified Buyer'}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#C98A1E]">
                        <Star className="w-3.5 h-3.5 fill-current" /> {rev.rating}/5
                      </span>
                    </div>
                    <p className="text-xs text-[#6F5E53] leading-relaxed">{rev.comment}</p>
                  </div>
                </div>
                {rev.videoUrl && (
                  <video
                    src={rev.videoUrl}
                    controls
                    className="w-full max-h-48 rounded-xl border border-[#E7DCCB] bg-black"
                  />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-[#E7DCCB] p-5 text-xs text-[#6F5E53]">
            No verified buyer reviews yet for this craft.
          </div>
        )}
      </section>
    </div>
  );
}
