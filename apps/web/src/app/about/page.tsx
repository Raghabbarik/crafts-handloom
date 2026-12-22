'use client';

import { ArrowRight, CheckCircle2, MapPin, QrCode, ShieldCheck, Truck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CertificationsStrip } from '@/components/CertificationsStrip';
import { PublicPageDisabledNotice } from '@/components/PublicPageDisabledNotice';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { CertificationConfig, DEFAULT_PUBLIC_PAGES } from '@/lib/site-settings';

export default function AboutPage() {
  const { t } = useApp();
  const [certifications, setCertifications] = useState<CertificationConfig[]>([]);
  const [aboutCfg, setAboutCfg] = useState(DEFAULT_PUBLIC_PAGES.about);

  useEffect(() => {
    apiFetch('/site-settings')
      .then((s) => {
        if (Array.isArray(s?.certifications)) setCertifications(s.certifications);
        if (s?.pages?.about) setAboutCfg({ ...DEFAULT_PUBLIC_PAGES.about, ...s.pages.about });
      })
      .catch(() => undefined);
  }, []);

  if (aboutCfg.enabled === false) {
    return <PublicPageDisabledNotice pageName="About KalaSetu" />;
  }

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-8 py-8 space-y-10">
      {/* Hero Intro */}
      <section className="bg-white rounded-3xl border border-[#E7DCCB] p-6 sm:p-10 grid md:grid-cols-12 gap-8 items-center shadow-xs">
        <div className="md:col-span-7 space-y-4">
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-[#F5EFE0] text-[#9C3D24]">
            {aboutCfg.eyebrow || t('aboutEyebrow')}
          </span>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-bold text-[#241610]">
            {aboutCfg.title || t('aboutPageTitle')}
          </h1>
          <p className="text-sm sm:text-base text-[#6F5E53] leading-relaxed">
            {aboutCfg.subtitle || t('aboutPageDesc')}
          </p>
          {aboutCfg.storyBody && (
            <p className="text-xs sm:text-sm text-[#4B3D34] leading-relaxed">
              {aboutCfg.storyBody}
            </p>
          )}
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              href="/explore"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold hover:bg-[#7D2E19]"
            >
              {t('browseCrafts')} <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              href="/story/KS-MS-PASAPALLI-01"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#E7DCCB] text-xs font-semibold hover:border-[#9C3D24]"
            >
              <QrCode className="w-3.5 h-3.5 text-[#9C3D24]" /> {t('viewSampleStory')}
            </Link>
          </div>
        </div>
        <div className="md:col-span-5">
          <div className="w-full rounded-2xl border border-[#E7DCCB] aspect-[4/3] shadow-sm bg-gradient-to-br from-[#241610] via-[#6D2E1B] to-[#C98A1E] p-6 flex flex-col justify-end text-white">
            <div className="text-[11px] uppercase tracking-widest text-amber-200 font-semibold">Odisha Handloom &amp; Craft</div>
            <div className="font-serif-display text-2xl font-bold mt-1">KalaSetu</div>
            <p className="text-xs text-white/85 mt-1">Verified makers, natural dyes, and authentic village heritage.</p>
          </div>
        </div>
      </section>

      {/* Problem & Solution */}
      <section className="space-y-4">
        <h2 className="font-serif-display text-2xl font-bold">{t('whyExists')}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              who: 'Maker Problem',
              title: 'Few buyers outside local markets',
              desc: 'KalaSetu gives weavers & artisans a direct shop reaching buyers across India.',
            },
            {
              who: 'Maker Support',
              title: 'Photos, listing & packing are hard',
              desc: 'Our field team helps with photography, Making Stories, and packing support in Odia.',
            },
            {
              who: 'Buyer Trust',
              title: 'Cannot tell who made a product',
              desc: 'Every product displays the maker’s name, photo, village, days taken, and material.',
            },
            {
              who: 'Authenticity',
              title: 'Fear of fake powerloom imitations',
              desc: 'KalaSetu visits the maker in person before making any claim—removing unverifiable claims.',
            },
          ].map((item, i) => (
            <div key={i} className="bg-white rounded-2xl border border-[#E7DCCB] p-5 space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#8F3518]">
                {item.who}
              </div>
              <div className="font-bold text-sm text-[#2C1E16]">{item.title}</div>
              <p className="text-xs text-[#6F5E53] leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="bg-white rounded-3xl border border-[#E7DCCB] p-6 sm:p-8 space-y-5">
        <h2 className="font-serif-display text-2xl font-bold">{t('howWorks')}</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          {[
            {
              step: '01',
              icon: ShieldCheck,
              title: 'Seller Registers & Verified',
              desc: 'Artisans share identity, bank, and GSTIN/enrolment details for verification.',
            },
            {
              step: '02',
              icon: CheckCircle2,
              title: 'Field Visit & Making Story',
              desc: 'KalaSetu visits the maker, records process photos/video with written consent, and publishes.',
            },
            {
              step: '03',
              icon: Truck,
              title: 'Split Order & QR Parcel',
              desc: 'Multi-seller orders split into one parcel per seller. Each parcel carries a printed QR Making Story card.',
            },
            {
              step: '04',
              icon: MapPin,
              title: '7-Day Window & Payout',
              desc: 'Courier delivers with live tracking. After the 7-day return window, KalaSetu pays the seller.',
            },
          ].map((s) => (
            <div key={s.step} className="p-4 rounded-2xl bg-[#FCF9F4] border border-[#E7DCCB] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#8F3518]">STEP {s.step}</span>
                <s.icon className="w-4 h-4 text-[#8F3518]" />
              </div>
              <div className="font-bold text-sm">{s.title}</div>
              <p className="text-[#6F5E53] leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Platform Comparison */}
      <section className="bg-white rounded-3xl border border-[#E7DCCB] p-6 sm:p-8 space-y-4">
        <h2 className="font-serif-display text-2xl font-bold">{t('howCompares')}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-[#E7DCCB] text-[#6F5E53]">
              <tr>
                <th className="py-3 pr-4">Platform</th>
                <th className="py-3 pr-4">Focus</th>
                <th className="py-3">Key Difference</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EDE1]">
              <tr className="bg-[#FCF9F4] font-semibold">
                <td className="py-3 pr-4 text-[#8F3518]">KalaSetu</td>
                <td className="py-3 pr-4">Odisha handloom &amp; handicrafts</td>
                <td className="py-3">In-person checked Making Story + QR card on every product</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Indiahandmade</td>
                <td className="py-3 pr-4">Government marketplace for artisans</td>
                <td className="py-3 text-[#6F5E53]">Broad national directory without per-product field verification</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">Amazon Karigar &amp; Flipkart Samarth</td>
                <td className="py-3 pr-4">Artisan programmes in mega-marketplaces</td>
                <td className="py-3 text-[#6F5E53]">Mixed with mass-market listings; limited maker storytelling</td>
              </tr>
              <tr>
                <td className="py-3 pr-4">GoCoop</td>
                <td className="py-3 pr-4">Links weavers &amp; cooperatives with buyers</td>
                <td className="py-3 text-[#6F5E53]">General craft stories rather than per-item checked records</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <CertificationsStrip certifications={certifications} />
    </div>
  );
}
