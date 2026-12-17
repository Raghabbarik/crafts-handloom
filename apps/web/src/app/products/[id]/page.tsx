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
import { ImageUploader } from '@/components/ImageUploader';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';

export default function ProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, addToCart, user } = useApp();
  const [product, setProduct] = useState<any>(null);
  const [activeImage, setActiveImage] = useState<string>('');
  const [showVideo, setShowVideo] = useState(false);
  const [added, setAdded] = useState(false);
  const [loading, setLoading] = useState(true);

  // Local review submission state
  const [reviews, setReviews] = useState<any[]>([]);
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revPhoto, setRevPhoto] = useState('');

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
              buyer: { name: `${r.buyerName}${r.location ? ` (${r.location})` : ''}` },
            }))
          : [];
        setReviews([...mappedStore, ...(data.reviews || [])]);
        setActiveImage(data.images?.[0] || '/sample-media/saree-pasapalli.svg');
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return <div className="max-w-[1140px] mx-auto px-6 sm:px-10 py-8">Loading craft details...</div>;
  }

  if (!product) {
    return <div className="max-w-[1140px] mx-auto px-6 sm:px-10 py-8">Product not found.</div>;
  }

  const story = product.makingStory;
  const seller = product.seller;

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revComment.trim()) return;
    const payload = {
      productId: id,
      productName: product.name,
      buyerName: user?.name || 'KalaSetu Buyer',
      location: user?.city || user?.district || 'India',
      rating: revRating,
      comment: revComment.trim(),
      photoUrl: revPhoto || undefined,
      approved: true,
      featuredOnHome: true,
    };
    await fetch('/api/reviews-store', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => undefined);

    setReviews([
      {
        id: `rev-${Date.now()}`,
        rating: revRating,
        comment: revComment.trim(),
        imageUrl: revPhoto || undefined,
        buyer: { name: payload.buyerName },
      },
      ...reviews,
    ]);
    setRevComment('');
    setRevPhoto('');
  };

  return (
    <div className="max-w-[1140px] mx-auto px-6 sm:px-10 py-6 space-y-7">
      {/* Top Product Section */}
      <div className="grid md:grid-cols-2 gap-8 items-start">
        <div className="space-y-3">
          <div className="relative aspect-[4/3] max-h-[380px] w-full rounded-2xl overflow-hidden bg-[#F5EFE0] border border-[#E7DCCB]">
            <img src={activeImage} alt={product.name} className="w-full h-full object-cover" />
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
                  <img src={img} alt="" className="w-full h-full object-cover" />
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
              ₹{product.priceInr.toLocaleString('en-IN')}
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
            <img
              src={story?.makerPhotoUrl || seller.photoUrl || '/sample-media/maker-weaver.svg'}
              alt={story?.makerName || seller.makerName}
              className="w-11 h-11 rounded-full object-cover border border-[#E7DCCB]"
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
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                <span>
                  {t('checkedBy')}: <strong>{story.checkedBy}</strong>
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
                  <img src={photo} alt={`Step ${idx + 1}`} className="w-full h-full object-cover" />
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

      {/* BUYER REVIEWS WITH MESSAGES & IMAGES */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-serif-display text-xl font-bold">
            Buyer Reviews ({reviews.length})
          </h2>
        </div>

        {/* Review Cards */}
        {reviews.length > 0 ? (
          <div className="grid sm:grid-cols-2 gap-4">
            {reviews.map((rev: any) => (
              <div
                key={rev.id}
                className="bg-white rounded-2xl border border-[#E7DCCB] p-4 flex gap-3.5 items-start shadow-xs"
              >
                {rev.imageUrl && (
                  <img
                    src={rev.imageUrl}
                    alt="Buyer craft photo"
                    className="w-20 h-20 rounded-xl object-cover border border-[#E7DCCB] shrink-0"
                  />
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
            ))}
          </div>
        ) : (
          <div className="text-xs text-[#6F5E53]">No reviews yet. Be the first to review!</div>
        )}

        {/* Add Review Form */}
        <form
          onSubmit={submitReview}
          className="bg-white rounded-2xl border border-[#E7DCCB] p-4 space-y-3 text-xs"
        >
          <div className="font-bold text-sm">Write a Buyer Review</div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={revRating}
              onChange={(e) => setRevRating(Number(e.target.value))}
              className="px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
            >
              <option value={5}>★★★★★ (5/5)</option>
              <option value={4}>★★★★☆ (4/5)</option>
              <option value={3}>★★★☆☆ (3/5)</option>
            </select>
            <input
              value={revComment}
              onChange={(e) => setRevComment(e.target.value)}
              placeholder="Share your experience with this craft..."
              className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
              required
            />
          </div>
          <ImageUploader
            folder="buyer"
            label="Optional: Upload a photo of your craft"
            value={revPhoto}
            onChange={setRevPhoto}
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-[#9C3D24] text-white font-semibold hover:bg-[#7D2E19]"
          >
            Post Review
          </button>
        </form>
      </section>
    </div>
  );
}
