'use client';

import { Heart, ShoppingBag, Star, Zap } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { SkeletonImage, isValidLiveImageUrl } from '@/components/SkeletonImage';
import { useApp } from '@/context/AppContext';

export function ProductCard({ product, compact = false }: { product: any; compact?: boolean }) {
  const { addToCart, t, isLiked, toggleWishlist, formatPrice } = useApp();
  const router = useRouter();
  const [added, setAdded] = useState(false);
  const liked = isLiked(product.id);

  const rawImage = product.images?.[0] || '';
  const image = isValidLiveImageUrl(rawImage) ? rawImage : '';
  const story = product.makingStory;
  const seller = product.seller;

  return (
    <div className="group bg-white rounded-2xl border border-[#E7DCCB] overflow-hidden shadow-sm hover:shadow-md transition flex flex-col">
      <div className={`relative ${compact ? 'h-28 sm:h-36' : 'h-32 sm:h-44'} bg-[#F5EDE1] overflow-hidden`}>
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
          className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-white/95 border border-[#E7DCCB] hover:border-[#8F3518] flex items-center justify-center shadow-sm transition-all duration-200 hover:scale-110 active:scale-90 cursor-pointer"
        >
          <Heart className={`w-4 h-4 transition-transform duration-200 ${liked ? 'fill-[#8F3518] text-[#8F3518] scale-110' : 'text-[#6F5E53]'}`} />
        </button>
      </div>

      <div className={`${compact ? 'p-2 gap-1.5' : 'p-2.5 sm:p-3 gap-1.5 sm:gap-2'} flex-1 flex flex-col justify-between`}>
        <div>
          <Link href={`/products/${product.id}`}>
            <h3 className="font-semibold text-xs sm:text-sm text-[#2C1E16] line-clamp-1 hover:text-[#8F3518]">
              {product.name.replace('[SAMPLE] ', '')}
            </h3>
          </Link>

          <div className="mt-1 flex items-center justify-between gap-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span data-no-translate className="text-xs sm:text-sm font-bold text-[#2C1E16]">
                {formatPrice(product.priceInr)}
              </span>
              <span className="text-[10px] sm:text-[11px] text-emerald-700 font-semibold truncate">
                {story?.daysTaken || 7}{t('handmadeDays')}
              </span>
            </div>
            <div className="flex items-center gap-0.5 text-[10px] sm:text-[11px] font-semibold text-[#241610] shrink-0">
              <Star className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-[#E5A93C] text-[#E5A93C]" />
              <span>5.0</span>
            </div>
          </div>

          <div className="mt-1 text-[10px] sm:text-[11px] text-[#6F5E53] truncate">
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
                shopName: seller?.shopName || 'TruKala Artisan',
                district: product.district,
              });
              setAdded(true);
              setTimeout(() => setAdded(false), 1500);
            }}
            className={`group/add relative overflow-hidden w-full py-2 px-1.5 rounded-lg border text-[10px] sm:text-[11px] font-bold tracking-wide flex items-center justify-center gap-1 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[#241610] hover:shadow-[0_3px_0_#241610] active:translate-y-0 active:shadow-none active:scale-95 whitespace-nowrap cursor-pointer ${
              added
                ? 'bg-[#2BB896] text-[#18181B] border-[#241610]'
                : 'border-[#D9CBB6] bg-[#FDFBF2] hover:bg-[#FCD33A] text-[#2C1E16]'
            }`}
          >
            <ShoppingBag className="w-3 h-3 shrink-0 transition-transform duration-200 group-hover/add:-translate-y-0.5 group-hover/add:scale-110" />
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
                shopName: seller?.shopName || 'TruKala Artisan',
                district: product.district,
              });
              router.push('/cart');
            }}
            className="group/buy relative overflow-hidden w-full py-2 px-1.5 rounded-lg border border-[#241610]/80 bg-[#9C3D24] hover:bg-[#7D2E19] text-white text-[10px] sm:text-[11px] font-bold tracking-wide flex items-center justify-center gap-1 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[#241610] hover:shadow-[0_3px_0_#241610] active:translate-y-0 active:shadow-none active:scale-95 whitespace-nowrap cursor-pointer before:content-[''] before:absolute before:inset-0 before:-translate-x-full hover:before:translate-x-full before:bg-gradient-to-r before:from-transparent before:via-white/30 before:to-transparent before:transition-transform before:duration-500"
          >
            <Zap className="w-3 h-3 shrink-0 relative z-10 transition-transform duration-200 group-hover/buy:scale-125 group-hover/buy:-rotate-12" />
            <span className="relative z-10">Buy Now</span>
          </button>
        </div>
      </div>
    </div>
  );
}
