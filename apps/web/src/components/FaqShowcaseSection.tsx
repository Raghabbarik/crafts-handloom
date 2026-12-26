'use client';

import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

export interface FaqHighlightCard {
  q: string;
  a: string;
}

export interface FaqAccordionItem {
  q: string;
  a: string;
}

const HIGHLIGHT_CARDS: FaqHighlightCard[] = [
  {
    q: 'How does TruKala verify every craft?',
    a: 'Every artisan workshop is field-verified and each piece includes a Making Story with a scannable QR card.',
  },
  {
    q: 'What makes TruKala different from other marketplaces?',
    a: 'We connect you directly with Odisha’s village weavers and artisans with zero middlemen and full maker attribution.',
  },
  {
    q: 'How can I track or scan my craft order?',
    a: 'Track live shipments in Orders and scan the parcel QR Making Story card to meet the maker behind your piece.',
  },
];

const ACCORDION_ITEMS: FaqAccordionItem[] = [
  {
    q: 'How do you verify handmade authenticity and craft origin?',
    a: 'Every listed craft includes verified maker details, village origin, materials used, and crafting duration. Each parcel ships with a QR Making Story Card linking directly to the artisan’s story.',
  },
  {
    q: 'Do you deliver all across India, and how long does it take?',
    a: 'Yes, we ship pan-India from Odisha village workshops. Ready-to-ship orders dispatch in 1–2 business days and typically arrive in 4–7 business days.',
  },
  {
    q: 'What is the return and replacement policy?',
    a: 'We offer a 7-day return window for damaged, defective, or mismatched items. You can submit a return request directly from your Orders page or contact TruKala Support.',
  },
  {
    q: 'How is pricing determined for handloom & handicrafts?',
    a: 'Prices reflect authentic raw materials (Sambalpuri cotton, tussar silk, natural dyes, bell metal) and fair artisan wages, without middleman markups.',
  },
  {
    q: 'Are online payments and user accounts secure?',
    a: 'Yes. Online payments run through Razorpay with idempotency protection, passwords are salted and hashed on the server, and personal data is never shared with other users.',
  },
  {
    q: 'How can artisans or weavers join TruKala as sellers?',
    a: 'Odisha weavers, painters, and handicraft makers can apply from the Seller / Artisan tab on the Login page. After verification, they can list products and manage orders in the Seller Hub.',
  },
];

export function FaqShowcaseSection({
  title = 'Frequently Asked Questions',
  subtitle = 'Clear answers about verified Odisha crafts, delivery timelines, Making Story QR cards, and returns.',
  compact = false,
}: {
  title?: string;
  subtitle?: string;
  compact?: boolean;
}) {
  const [selectedCard, setSelectedCard] = useState<number>(1);
  const [openIdx, setOpenIdx] = useState<number | null>(2);
  const featured = HIGHLIGHT_CARDS[selectedCard] || HIGHLIGHT_CARDS[0];

  return (
    <section
      className={
        compact
          ? 'max-w-[1320px] mx-auto px-4 sm:px-8 py-6'
          : 'min-h-[75vh] bg-[#FDF9F5] py-10 sm:py-14 px-4 sm:px-8'
      }
    >
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <h2 className="font-serif-display text-2xl sm:text-4xl font-extrabold text-[#18181B]">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-[#6F5E53] max-w-xl mx-auto">{subtitle}</p>
        </div>

        <div className="grid lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Left Column: 3 Highlight Summary Cards */}
          <div className="lg:col-span-4 space-y-3.5">
            {HIGHLIGHT_CARDS.map((card, idx) => {
              const active = selectedCard === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedCard(idx)}
                  className={`w-full text-left rounded-2xl p-4 sm:p-5 transition-all duration-200 ${
                    active
                      ? 'bg-[#FF6B35] text-white shadow-[0_12px_28px_rgba(255,107,53,0.28)]'
                      : 'bg-white text-[#18181B] border border-[#EFE5D8] shadow-xs hover:border-[#FF6B35]/50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-[#FFF0EA] text-[#FF6B35]'
                      }`}
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </span>
                    <div className="space-y-1.5 min-w-0">
                      <div className="text-sm font-bold leading-snug">{card.q}</div>
                      <p
                        className={`text-[11px] leading-relaxed ${
                          active ? 'text-white/90' : 'text-[#6F5E53]'
                        }`}
                      >
                        {card.a}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Column: Featured Header + Clean Accordion List */}
          <div className="lg:col-span-8 bg-white rounded-3xl border border-[#EFE5D8] shadow-[0_10px_30px_rgba(36,22,16,0.05)] p-5 sm:p-7 space-y-5">
            {/* Top Featured Highlight Answer */}
            <div className="flex items-start gap-3.5 pb-4 border-b border-[#EFE5D8]">
              <span className="w-8 h-8 rounded-lg bg-[#FFF0EA] text-[#FF6B35] flex items-center justify-center shrink-0 mt-0.5">
                <ArrowUpRight className="w-4 h-4" />
              </span>
              <div className="space-y-1">
                <div className="text-sm sm:text-base font-extrabold text-[#18181B]">
                  {featured.q}
                </div>
                <p className="text-xs text-[#6F5E53] leading-relaxed">{featured.a}</p>
              </div>
            </div>

            {/* Accordion Rows */}
            <div className="divide-y divide-[#EFE5D8]">
              {ACCORDION_ITEMS.map((item, idx) => {
                const isOpen = openIdx === idx;
                return (
                  <div key={idx} className="py-3.5 first:pt-1 last:pb-1">
                    <button
                      type="button"
                      onClick={() => setOpenIdx(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-4 text-left group"
                    >
                      <span className="text-xs sm:text-sm font-bold text-[#18181B] group-hover:text-[#FF6B35] transition-colors">
                        {item.q}
                      </span>
                      <span className="text-[#FF6B35] shrink-0">
                        {isOpen ? (
                          <ArrowDown className="w-4 h-4" />
                        ) : (
                          <ArrowRight className="w-4 h-4" />
                        )}
                      </span>
                    </button>
                    {isOpen && (
                      <p className="mt-2.5 pr-6 text-xs text-[#6F5E53] leading-relaxed">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-[#EFE5D8] flex flex-wrap items-center justify-between gap-2 text-xs text-[#6F5E53]">
              <span>Need help with a specific order or custom craft?</span>
              <Link href="/support" className="font-bold text-[#FF6B35] hover:underline">
                Contact TruKala Support →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
