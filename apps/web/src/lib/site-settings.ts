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

export interface FooterConfig {
  backgroundImage: string;
  brandName: string;
  description: string;
  address: string;
  email: string;
  copyrightText: string;
  overlayOpacity: number;
}

export interface SiteSettingsConfig {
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
}

export const DEFAULT_AD_ROTATION: AdRotationConfig = {
  enabled: true,
  intervalMinutes: 30,
  defaultDisplaySeconds: 15,
};

export const DEFAULT_FOOTER_CONFIG: FooterConfig = {
  backgroundImage: '',
  brandName: 'KalaSetu',
  description:
    'Your trusted marketplace for authentic Odisha handloom and handicrafts. Every piece carries a field-checked Making Story.',
  address: 'Bhubaneswar — 751001, Odisha',
  email: 'artisanhand2026@gmail.com',
  copyrightText: '© 2026 KalaSetu. All rights reserved.',
  overlayOpacity: 85,
};

export const DEFAULT_TRUST_ITEMS = [
  'FLAT SECURE TEST PAYMENTS',
  'AUTHENTIC & CHECKED MAKING STORIES',
  'DIRECT VILLAGE DELIVERY',
];

export const DEFAULT_SITE_SETTINGS: SiteSettingsConfig = {
  announcementText: '',
  heroOverlayOpacity: 88,
  trustItems: DEFAULT_TRUST_ITEMS,
  ads: [],
  adRotation: DEFAULT_AD_ROTATION,
  certifications: [],
  footer: DEFAULT_FOOTER_CONFIG,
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
        'See the maker’s name, village, natural materials, days taken, and who from KalaSetu verified it in person.',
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
