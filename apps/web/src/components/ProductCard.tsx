'use client';

import { Heart, ShoppingBag, Star, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SkeletonImage, isValidLiveImageUrl } from '@/components/SkeletonImage';
import { useApp } from '@/context/AppContext';

export function ProductCard({ product, compact = false }: { product: any; compact?: boolean }) {
  const { addToCart, t, isLiked, toggleWishlist } = useApp();
  const router = useRouter();
  const [added, setAdded] = useState(false);
  const liked = isLiked(product.id);

  const rawImage = product.images?.[0] || '';
  const image = isValidLiveImageUrl(rawImage) ? rawImage : '';
  const story = product.makingStory;
  const seller = product.seller;

  return (
    <div className="group bg-white rounded-2xl border border-[#E7DCCB] overflow-hidden shadow-sm hover:shadow-md transition flex flex-col">
      <div className={`relative ${compact ? 'h-32 sm:h-36' : 'h-40 sm:h-44'} bg-[#F5EDE1] overflow-hidden`}>
        <Link href={`/products/${product.id}`} className="block w-full h-full">
          <SkeletonImage
            src={image}
            alt={product.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            fallbackLabel={product.name.replace('[SAMPLE] ', '')}
          />
        </Link>

        <button
          type="button"
          aria-label="Wishlist"
          onClick={() => toggleWishlist(product)}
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

        <div className="grid grid-cols-2 gap-1.5">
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
            className="w-full py-2 px-1.5 rounded-lg border border-[#D9CBB6] bg-[#FDFBF2] hover:bg-[#F5EDE1] text-[#2C1E16] text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide flex items-center justify-center gap-1 transition whitespace-nowrap"
          >
            <ShoppingBag className="w-3 h-3 shrink-0" />
            <span>{added ? t('added') : 'Add'}</span>
          </button>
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
              router.push('/cart');
            }}
            className="w-full py-2 px-1.5 rounded-lg bg-[#9C3D24] hover:bg-[#7D2E19] text-white text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide flex items-center justify-center gap-1 transition whitespace-nowrap"
          >
            <Zap className="w-3 h-3 shrink-0" />
            <span>Buy Now</span>
          </button>
        </div>
      </div>
    </div>
  );
}
