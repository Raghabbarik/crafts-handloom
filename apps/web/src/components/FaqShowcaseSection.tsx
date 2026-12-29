'use client';

import { ArrowDown, ArrowRight, ArrowUpRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import {
  DEFAULT_FAQ_HIGHLIGHTS,
  DEFAULT_FAQ_ITEMS,
  FaqItemConfig,
} from '@/lib/site-settings';

export function FaqShowcaseSection({
  title = 'Frequently Asked Questions',
  subtitle = 'Clear answers about verified Odisha crafts, delivery timelines, Making Story QR cards, and returns.',
  highlights,
  items,
  compact = false,
}: {
  title?: string;
  subtitle?: string;
  highlights?: FaqItemConfig[];
  items?: FaqItemConfig[];
  compact?: boolean;
}) {
  const highlightCards =
    Array.isArray(highlights) && highlights.length > 0 ? highlights : DEFAULT_FAQ_HIGHLIGHTS;
  const accordionItems =
    Array.isArray(items) && items.length > 0 ? items : DEFAULT_FAQ_ITEMS;

  const [selectedCard, setSelectedCard] = useState<number>(
    highlightCards.length > 1 ? 1 : 0,
  );
  const [openIdx, setOpenIdx] = useState<number | null>(
    accordionItems.length > 2 ? 2 : accordionItems.length > 0 ? 0 : null,
  );
  const safeSelected = Math.min(selectedCard, Math.max(0, highlightCards.length - 1));
  const featured = highlightCards[safeSelected] || highlightCards[0];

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
          {/* Left Column: Highlight Summary Cards */}
          <div className="lg:col-span-4 space-y-3.5">
            {highlightCards.map((card, idx) => {
              const active = safeSelected === idx;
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
            {featured && (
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
            )}

            <div className="divide-y divide-[#EFE5D8]">
              {accordionItems.map((item, idx) => {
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
