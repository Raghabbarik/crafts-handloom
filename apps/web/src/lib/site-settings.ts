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

export interface SiteSettingsConfig {
  announcementText: string;
  heroSlides: HeroSlideConfig[];
  featuredCategories: FeaturedCategoryConfig[];
  promoTitle: string;
  promoSubtitle: string;
}

export const DEFAULT_SITE_SETTINGS: SiteSettingsConfig = {
  announcementText: 'Sign up & get verified Odisha handloom · Direct from weavers (Sample Mode)',
  heroSlides: [
    {
      eyebrow: 'Handcrafted',
      title: 'Odisha Handloom & Heritage Crafts.',
      subtitle:
        'Discover authentic Sambalpuri weaves, Pattachitra scrolls, and Dokra brassware—each with a checked Making Story.',
      image: '/sample-media/hero-odisha-crafts.jpg',
      ctaText: 'Browse Collection',
      ctaHref: '/explore',
    },
    {
      eyebrow: 'Know the hands behind it.',
      title: 'Every Piece Has a Checked Story.',
      subtitle:
        'See the maker’s name, village, natural materials, days taken, and who from KalaSetu verified it in person.',
      image: '/sample-media/pattachitra-tree.svg',
      ctaText: 'View Making Story',
      ctaHref: '/story/KS-MS-PASAPALLI-01',
    },
    {
      eyebrow: 'Direct From Village',
      title: 'Kotpad Natural Dyes & Dokra.',
      subtitle:
        'No warehouse middlemen. Orders ship straight from the artisan workshop with a printed QR story card.',
      image: '/sample-media/stole-kotpad.jpg',
      ctaText: 'Shop Natural Dyes',
      ctaHref: '/explore?category=natural-dyed-stoles',
    },
  ],
  featuredCategories: [
    {
      slug: 'handloom-sarees',
      label: 'Handloom Sarees',
      image: '/sample-media/saree-pasapalli.svg',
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
      image: '/sample-media/pattachitra-tree.svg',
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
      image: '/sample-media/dokra-musician.svg',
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
      image: '/sample-media/stole-kotpad.jpg',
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
      image: '/sample-media/process-tie.svg',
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
