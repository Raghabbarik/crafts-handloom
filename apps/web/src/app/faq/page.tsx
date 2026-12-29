'use client';

import { useEffect, useState } from 'react';
import { FaqShowcaseSection } from '@/components/FaqShowcaseSection';
import { PublicPageDisabledNotice } from '@/components/PublicPageDisabledNotice';
import { apiFetch } from '@/lib/api';
import {
  DEFAULT_FAQ_HIGHLIGHTS,
  DEFAULT_FAQ_ITEMS,
  FaqItemConfig,
} from '@/lib/site-settings';

export default function FaqPage() {
  const [faqCfg, setFaqCfg] = useState<{
    enabled: boolean;
    title: string;
    subtitle: string;
    highlights: FaqItemConfig[];
    items: FaqItemConfig[];
  }>({
    enabled: true,
    title: 'Frequently Asked Questions',
    subtitle:
      'Clear answers about verified Odisha crafts, delivery timelines, Making Story QR cards, and returns.',
    highlights: DEFAULT_FAQ_HIGHLIGHTS,
    items: DEFAULT_FAQ_ITEMS,
  });

  useEffect(() => {
    apiFetch('/site-settings')
      .then((s) => {
        if (s?.pages?.faq) {
          setFaqCfg((prev) => ({
            ...prev,
            ...s.pages.faq,
            highlights:
              Array.isArray(s.pages.faq.highlights) && s.pages.faq.highlights.length > 0
                ? s.pages.faq.highlights
                : prev.highlights,
            items:
              Array.isArray(s.pages.faq.items) && s.pages.faq.items.length > 0
                ? s.pages.faq.items
                : prev.items,
          }));
        }
      })
      .catch(() => undefined);
  }, []);

  if (faqCfg.enabled === false) {
    return <PublicPageDisabledNotice pageName="FAQ" />;
  }

  return (
    <FaqShowcaseSection
      title={faqCfg.title}
      subtitle={faqCfg.subtitle}
      highlights={faqCfg.highlights}
      items={faqCfg.items}
    />
  );
}
