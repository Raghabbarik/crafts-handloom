'use client';

import { useEffect, useState } from 'react';
import { FaqShowcaseSection } from '@/components/FaqShowcaseSection';
import { PublicPageDisabledNotice } from '@/components/PublicPageDisabledNotice';
import { apiFetch } from '@/lib/api';

export default function FaqPage() {
  const [faqCfg, setFaqCfg] = useState<{ enabled: boolean; title: string; subtitle: string }>({
    enabled: true,
    title: 'Frequently Asked Questions',
    subtitle:
      'Clear answers about verified Odisha crafts, delivery timelines, Making Story QR cards, and returns.',
  });

  useEffect(() => {
    apiFetch('/site-settings')
      .then((s) => {
        if (s?.pages?.faq) {
          setFaqCfg((prev) => ({ ...prev, ...s.pages.faq }));
        }
      })
      .catch(() => undefined);
  }, []);

  if (faqCfg.enabled === false) {
    return <PublicPageDisabledNotice pageName="FAQ" />;
  }

  return <FaqShowcaseSection title={faqCfg.title} subtitle={faqCfg.subtitle} />;
}
