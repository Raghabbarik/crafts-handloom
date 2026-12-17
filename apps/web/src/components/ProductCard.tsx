'use client';

import { Heart, ShoppingBag, Star } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { useApp } from '@/context/AppContext';

export function ProductCard({ product, compact = false }: { product: any; compact?: boolean }) {
  const { addToCart, t } = useApp();
  const [liked, setLiked] = useState(false);
  const [added, setAdded] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const rawImage = product.images?.[0] || '';
  const image =
    rawImage && !rawImage.startsWith('/uploads/') && !rawImage.startsWith('/api/upload')
      ? rawImage
      : '';
  const story = product.makingStory;
  const seller = product.seller;

  return (
    <div className="group bg-white rounded-2xl border border-[#E7DCCB] overflow-hidden shadow-sm hover:shadow-md transition flex flex-col">
      <div className={`relative ${compact ? 'h-32 sm:h-36' : 'h-40 sm:h-44'} bg-white/45 backdrop-blur-md overflow-hidden`}>
        {image && !imgFailed ? (
          <>
            {!imgLoaded && (
              <div className="absolute inset-0 bg-white/45 backdrop-blur-md animate-pulse" />
            )}
            <Link href={`/products/${product.id}`} className="block w-full h-full">
              <img
                src={image}
                alt={product.name}
                onLoad={() => setImgLoaded(true)}
                onError={() => setImgFailed(true)}
                className={`w-full h-full object-cover group-hover:scale-105 transition duration-300 ${
                  imgLoaded ? 'opacity-100' : 'opacity-0'
                }`}
              />
            </Link>
          </>
        ) : (
          <Link
            href={`/products/${product.id}`}
            className="w-full h-full bg-gradient-to-br from-white/60 via-[#F7EFE4]/55 to-[#E7DCCB]/50 backdrop-blur-md border-b border-white/60 flex flex-col items-center justify-center p-3 text-center"
          >
            <span className="font-serif-display font-bold text-sm text-[#9C3D24] line-clamp-1">
              {product.name.replace('[SAMPLE] ', '')}
            </span>
            <span className="text-[10px] text-[#6F5E53] mt-0.5">KalaSetu Craft</span>
          </Link>
        )}

        <button
          type="button"
          aria-label="Wishlist"
          onClick={() => setLiked(!liked)}
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/90 border border-[#E7DCCB] flex items-center justify-center shadow-sm"
        >
          <Heart className={`w-4 h-4 ${liked ? 'fill-[#8F3518] text-[#8F3518]' : 'text-[#6F5E53]'}`} />
        </button>
      </div>

      <div className={`${compact ? 'p-2.5 gap-1.5' : 'p-3 gap-2'} flex-1 flex flex-col justify-between`}>
        <div>
          <Link href={`/products/${product.id}`}>
            <h3 className="font-semibold text-sm text-[#2C1E16] line-clamp-1 hover:text-[#8F3518]">
              {product.name.replace('[SAMPLE] ', '')}
            </h3>
          </Link>

          <div className="mt-1 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-[#2C1E16]">
                ₹{product.priceInr.toLocaleString('en-IN')}
              </span>
              <span className="text-[11px] text-emerald-700 font-semibold">
                {story?.daysTaken || 7}{t('handmadeDays')}
              </span>
            </div>
            <div className="flex items-center gap-0.5 text-[11px] font-semibold text-[#241610]">
              <Star className="w-3.5 h-3.5 fill-[#E5A93C] text-[#E5A93C]" />
              <span>5.0</span>
            </div>
          </div>

          <div className="mt-1 text-[11px] text-[#6F5E53] truncate">
            {t('byMaker')} {story?.makerName || seller?.makerName} · {story?.village || seller?.village}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            addToCart({
              productId: product.id,
              name: product.name,
              priceInr: product.priceInr,
              image,
              sellerId: seller?.id || product.sellerId,
              shopName: seller?.shopName || 'KalaSetu Artisan',
              district: product.district,
            });
            setAdded(true);
            setTimeout(() => setAdded(false), 1500);
          }}
          className="w-full py-2 rounded-lg border border-[#D9CBB6] bg-[#FDFBF2] hover:bg-[#9C3D24] hover:text-white hover:border-[#9C3D24] text-xs font-semibold uppercase tracking-wide flex items-center justify-center gap-1.5 transition"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          {added ? t('added') : t('addToCart')}
        </button>
      </div>
    </div>
  );
}
