'use client';

import { Plus, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

interface FaqItem {
  q: string;
  a: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'How does TruKala verify that every craft is handmade?',
    a: 'Every artisan and workshop on TruKala is verified before listing. Each product includes a Making Story documenting the maker, village, materials used, and days taken, and every parcel ships with a scannable QR Making Story Card.',
  },
  {
    q: 'How do you determine pricing for handloom & handicrafts?',
    a: 'Prices are set directly with the artisan workshop based on raw materials (such as Sambalpuri cotton, tussar silk, natural dyes, or bell metal), weaving or crafting hours, and fair artisan wages without middleman markups.',
  },
  {
    q: 'How long will my order take to be crafted and delivered?',
    a: 'Ready-to-ship pieces are packed by the artisan within 1–2 business days and typically arrive within 4–7 business days across India. Custom or made-to-order weaves include the exact crafting days on the product page.',
  },
  {
    q: 'Can I return or exchange an item if I am not satisfied?',
    a: 'Yes. TruKala offers a 7-day return window for damaged, defective, or mismatched items. You can request a return directly from your Orders page or reach out to our Support Desk with your order number.',
  },
  {
    q: 'How do I scan the Making Story QR code on my parcel?',
    a: 'Every TruKala parcel includes a printed Making Story Card with a QR code. Open your phone camera or use the QR Scanner inside the Orders page to view the artisan’s full profile, village origin, and crafting story.',
  },
  {
    q: 'Is my payment and account information kept private and secure?',
    a: 'Yes. Online payments are processed via Razorpay with idempotency protection, passwords are salted and hashed on the server, and TruKala never shares your personal details, phone, or password with other users.',
  },
  {
    q: 'How can artisans or weavers sell their crafts on TruKala?',
    a: 'Weavers, painters, and handicraft makers from Odisha can register via the Seller / Artisan tab on the login page. Once our team verifies your workshop details, you can list crafts and manage orders from the Seller Hub.',
  },
];

export default function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(2);

  return (
    <div className="min-h-[70vh] bg-white py-12 sm:py-16 px-4 sm:px-8 border-r-[8px] border-[#F59E0B]">
      <div className="max-w-2xl mx-auto">
        <div className="text-center space-y-3 mb-10 sm:mb-12">
          <h1 className="font-serif-display text-3xl sm:text-5xl font-extrabold text-[#18181B] leading-[1.08] tracking-tight">
            Frequently
            <br />
            Asked Question?
          </h1>
          <p className="text-xs sm:text-sm text-[#52525B] max-w-md mx-auto leading-relaxed">
            Explore our collection of frequently asked questions to find clear answers about
            TruKala’s handmade crafts, delivery timelines, and artisan stories.
          </p>
        </div>

        <div className="divide-y divide-[#241610]/20 border-t border-b border-[#241610]/20">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div key={idx} className="py-4 sm:py-5">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="w-full flex items-center justify-between gap-4 text-left group"
                >
                  <span className="text-sm sm:text-base font-extrabold text-[#18181B] group-hover:text-[#9C3D24] transition-colors">
                    {item.q}
                  </span>
                  <span
                    className={`w-7 h-7 rounded-full border border-[#241610]/40 flex items-center justify-center shrink-0 transition-transform duration-200 ${
                      isOpen ? 'bg-[#F59E0B] text-[#18181B] rotate-90' : 'bg-[#F59E0B] text-[#18181B]'
                    }`}
                  >
                    {isOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  </span>
                </button>
                {isOpen && (
                  <p className="mt-3 pr-10 text-xs sm:text-sm text-[#52525B] leading-relaxed">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-10 text-center text-xs text-[#52525B]">
          Still have questions?{' '}
          <Link href="/support" className="font-bold text-[#9C3D24] underline hover:text-[#6E111B]">
            Contact TruKala Support
          </Link>
        </div>
      </div>
    </div>
  );
}
