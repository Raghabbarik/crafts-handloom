export interface HeroSlideConfig {
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string;
  ctaText: string;
  ctaHref: string;
}

export interface SubCategoryConfig {
  slug: string;
  label: string;
}

export interface FeaturedCategoryConfig {
  slug: string;
  label: string;
  image: string;
  gradientFrom: string;
  gradientTo: string;
  tall?: boolean;
  subcategories?: SubCategoryConfig[];
}

export interface AdvertisementConfig {
  id: string;
  title: string;
  badge: string;
  description?: string;
  imageUrl?: string;
  couponCode?: string;
  ctaText?: string;
  ctaHref?: string;
  maxImpressionsPerUser: number;
  cooldownMinutes: number;
  displaySeconds?: number;
  showInCenter?: boolean;
  startAt?: string;
  endAt?: string;
  active: boolean;
}

export interface AdRotationConfig {
  enabled: boolean;
  intervalMinutes: number; // e.g., 5 or 30 minutes between centered ads
  defaultDisplaySeconds: number; // how long each centered offer stays visible (0 = manual close)
}

export interface CertificationConfig {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  issuer?: string;
  certificateCode?: string;
}

export interface InvoiceConfig {
  companyName: string;
  tagline: string;
  gstin: string;
  pan: string;
  registeredAddress: string;
  stateName: string;
  stateCode: string;
  supportEmail: string;
  supportPhone: string;
  invoicePrefix: string;
  defaultHsn: string;
  gstPercent: number;
  signatoryName: string;
  footerNote: string;
}

export interface FooterConfig {
  backgroundImage: string;
  brandName: string;
  description: string;
  address: string;
  email: string;
  copyrightText: string;
  overlayOpacity: number;
  logoUrl?: string;
}

export interface FaqItemConfig {
  q: string;
  a: string;
}

export interface PublicPagesConfig {
  explore: {
    enabled: boolean;
    title: string;
    subtitle: string;
  };
  gallery: {
    enabled: boolean;
    title: string;
    subtitle: string;
  };
  about: {
    enabled: boolean;
    eyebrow: string;
    title: string;
    subtitle: string;
    storyBody: string;
  };
  support: {
    enabled: boolean;
    title: string;
    subtitle: string;
    phone: string;
    whatsapp: string;
    telegram: string;
    instagram: string;
  };
  orders: {
    enabled: boolean;
    title: string;
    subtitle: string;
  };
  cart: {
    enabled: boolean;
    title: string;
    subtitle: string;
  };
  faq?: {
    enabled: boolean;
    title: string;
    subtitle: string;
    highlights?: FaqItemConfig[];
    items?: FaqItemConfig[];
  };
}

export interface HomeSectionsConfig {
  showCategories: boolean;
  showNewArrivals: boolean;
  showArtisanJourney: boolean;
  journeyBadge: string;
  journeyTitle: string;
  journeySubtitle: string;
  showHowItWorks: boolean;
  howItWorksTitle: string;
  howItWorksSubtitle: string;
  showReviews: boolean;
  reviewsTitle: string;
  reviewsSubtitle: string;
  showCertifications: boolean;
  showFaq?: boolean;
  showFooter: boolean;
}

export interface SiteSettingsConfig {
  logoUrl?: string;
  announcementText: string;
  heroSlides: HeroSlideConfig[];
  featuredCategories: FeaturedCategoryConfig[];
  promoTitle: string;
  promoSubtitle: string;
  heroOverlayOpacity?: number;
  trustItems?: string[];
  ads?: AdvertisementConfig[];
  adRotation?: AdRotationConfig;
  certifications?: CertificationConfig[];
  footer?: FooterConfig;
  invoice?: InvoiceConfig;
  pages?: PublicPagesConfig;
  homeSections?: HomeSectionsConfig;
}

export const DEFAULT_AD_ROTATION: AdRotationConfig = {
  enabled: true,
  intervalMinutes: 30,
  defaultDisplaySeconds: 15,
};

export const DEFAULT_INVOICE_CONFIG: InvoiceConfig = {
  companyName: 'TruKala',
  tagline: 'Know the hands behind it. · Odisha Handloom & Handicrafts',
  gstin: 'Pending GSTIN',
  pan: '',
  registeredAddress: 'Bhubaneswar — 751001, Odisha, India',
  stateName: 'Odisha',
  stateCode: '21',
  supportEmail: 'artisanhand2026@gmail.com',
  supportPhone: '+91 90000 00000',
  invoicePrefix: 'KS-INV',
  defaultHsn: '5007 / 6204',
  gstPercent: 5,
  signatoryName: 'Authorized Signatory — TruKala',
  footerNote:
    'Thank you for supporting Odisha’s master weavers & artisans · Every parcel includes a QR Making Story Card.',
};

export const DEFAULT_FOOTER_CONFIG: FooterConfig = {
  backgroundImage: '',
  brandName: 'TruKala',
  description:
    'Your trusted marketplace for authentic Odisha handloom and handicrafts. Every piece carries a field-checked Making Story.',
  address: 'Bhubaneswar — 751001, Odisha',
  email: 'artisanhand2026@gmail.com',
  copyrightText: '© 2026 TruKala. All rights reserved.',
  overlayOpacity: 85,
};

export const DEFAULT_TRUST_ITEMS = [
  'FLAT SECURE TEST PAYMENTS',
  'AUTHENTIC & CHECKED MAKING STORIES',
  'DIRECT VILLAGE DELIVERY',
];

export const DEFAULT_FAQ_HIGHLIGHTS: FaqItemConfig[] = [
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

export const DEFAULT_FAQ_ITEMS: FaqItemConfig[] = [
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

export const DEFAULT_PUBLIC_PAGES: PublicPagesConfig = {
  explore: {
    enabled: true,
    title: 'Explore Authentic Odisha Crafts',
    subtitle: 'Handloom sarees, Pattachitra scrolls, Dokra brassware & natural-dyed textiles.',
  },
  gallery: {
    enabled: true,
    title: 'TruKala Craft Gallery',
    subtitle: 'A curated visual showcase of Odisha village workshops, looms, and artisan craft.',
  },
  about: {
    enabled: true,
    eyebrow: 'About TruKala · Know the hands behind it.',
    title: 'Bringing Verified Odisha Craft Stories to Every Home.',
    subtitle:
      'Direct from verified Odisha village workshops to your home — every weave, scroll, and brassware carries a field-checked Making Story.',
    storyBody:
      'TruKala connects rural weavers, painters, and brass artisans directly with buyers across India. Every listed craft includes maker attribution, village origin, materials used, and a printed QR Making Story card inside each parcel.',
  },
  support: {
    enabled: true,
    title: 'TruKala Customer Support',
    subtitle: 'Reach us directly or submit a complaint / suggestion to the TruKala Admin Desk.',
    phone: '+91 90000 00000',
    whatsapp: 'https://wa.me/919000000000',
    telegram: 'https://t.me/kalasetu_support',
    instagram: 'https://instagram.com/kalasetu',
  },
  orders: {
    enabled: true,
    title: 'My Purchases & Order Tracking',
    subtitle: 'Track your artisan orders, download invoices, and scan parcel QR Making Story cards.',
  },
  cart: {
    enabled: true,
    title: 'Your Craft Cart',
    subtitle: 'Review your selected handcrafted pieces before checkout.',
  },
  faq: {
    enabled: true,
    title: 'Frequently Asked Questions',
    subtitle: 'Clear answers about verified Odisha crafts, delivery timelines, Making Story QR cards, and returns.',
    highlights: DEFAULT_FAQ_HIGHLIGHTS,
    items: DEFAULT_FAQ_ITEMS,
  },
};

export const DEFAULT_HOME_SECTIONS: HomeSectionsConfig = {
  showCategories: true,
  showNewArrivals: true,
  showArtisanJourney: true,
  journeyBadge: 'Transparent Artisan Journey',
  journeyTitle: 'Welcome to TruKala!',
  journeySubtitle:
    'Direct from verified Odisha village workshops to your home — every weave, scroll, and brassware carries a field-checked Making Story.',
  showHowItWorks: true,
  howItWorksTitle: 'How TruKala Works',
  howItWorksSubtitle:
    'Click any step to expand — from artisan verification to packed parcel & delivery',
  showReviews: true,
  reviewsTitle: 'What Our Customers Say',
  reviewsSubtitle: 'Verified reviews from buyers across India',
  showCertifications: true,
  showFaq: true,
  showFooter: true,
};

export const DEFAULT_SITE_SETTINGS: SiteSettingsConfig = {
  announcementText: '',
  heroOverlayOpacity: 88,
  trustItems: DEFAULT_TRUST_ITEMS,
  ads: [],
  adRotation: DEFAULT_AD_ROTATION,
  certifications: [],
  footer: DEFAULT_FOOTER_CONFIG,
  invoice: DEFAULT_INVOICE_CONFIG,
  pages: DEFAULT_PUBLIC_PAGES,
  homeSections: DEFAULT_HOME_SECTIONS,
  heroSlides: [
    {
      eyebrow: 'Handcrafted',
      title: 'Odisha Handloom & Heritage Crafts.',
      subtitle:
        'Discover authentic Sambalpuri weaves, Pattachitra scrolls, and Dokra brassware—each with a checked Making Story.',
      image: '',
      ctaText: 'Browse Collection',
      ctaHref: '/explore',
    },
    {
      eyebrow: 'Know the hands behind it.',
      title: 'Every Piece Has a Checked Story.',
      subtitle:
        'See the maker’s name, village, natural materials, days taken, and who from TruKala verified it in person.',
      image: '',
      ctaText: 'View Making Story',
      ctaHref: '/story/KS-MS-PASAPALLI-01',
    },
    {
      eyebrow: 'Direct From Village',
      title: 'Kotpad Natural Dyes & Dokra.',
      subtitle:
        'No warehouse middlemen. Orders ship straight from the artisan workshop with a printed QR story card.',
      image: '',
      ctaText: 'Shop Natural Dyes',
      ctaHref: '/explore?category=natural-dyed-stoles',
    },
  ],
  featuredCategories: [
    {
      slug: 'handloom-sarees',
      label: 'Handloom Sarees',
      image: '',
      gradientFrom: '#D99473',
      gradientTo: '#7A3E24',
      tall: false,
      subcategories: [
        { slug: 'sambalpuri-ikat', label: 'Sambalpuri Ikat' },
        { slug: 'bomkai-silk', label: 'Bomkai Silk' },
        { slug: 'kotpad-cotton', label: 'Kotpad Cotton' },
      ],
    },
    {
      slug: 'pattachitra-art',
      label: 'Pattachitra Art',
      image: '',
      gradientFrom: '#D8BAC7',
      gradientTo: '#7C4B63',
      tall: true,
      subcategories: [
        { slug: 'tussar-scroll', label: 'Tussar Scroll' },
        { slug: 'palm-leaf-etching', label: 'Palm Leaf Etching' },
        { slug: 'wall-plates', label: 'Wall Plates' },
      ],
    },
    {
      slug: 'dokra-metalcraft',
      label: 'Dokra Metalcraft',
      image: '',
      gradientFrom: '#EEAA16',
      gradientTo: '#633400',
      tall: false,
      subcategories: [
        { slug: 'tribal-figurines', label: 'Tribal Figurines' },
        { slug: 'lamps-diyas', label: 'Lamps & Diyas' },
        { slug: 'brass-decor', label: 'Brass Home Decor' },
      ],
    },
    {
      slug: 'natural-dyed-stoles',
      label: 'Natural-Dyed Stoles',
      image: '',
      gradientFrom: '#E8140C',
      gradientTo: '#570000',
      tall: false,
      subcategories: [
        { slug: 'aal-root-dyed', label: 'Aal-Root Dyed' },
        { slug: 'indigo-cotton', label: 'Indigo Cotton' },
        { slug: 'tussar-stoles', label: 'Tussar Stoles' },
      ],
    },
    {
      slug: 'applique-chandua',
      label: 'Applique (Chandua)',
      image: '',
      gradientFrom: '#D6CCC0',
      gradientTo: '#7E7061',
      tall: false,
      subcategories: [
        { slug: 'wall-hangings', label: 'Wall Hangings' },
        { slug: 'garden-umbrellas', label: 'Garden Umbrellas' },
        { slug: 'torans-cushions', label: 'Torans & Cushions' },
      ],
    },
  ],
  promoTitle: 'Every Parcel Includes a Printed QR Making Story Card',
  promoSubtitle:
    'Scan the card inside your parcel to see the maker, village, process photos, and field verification record.',
};
