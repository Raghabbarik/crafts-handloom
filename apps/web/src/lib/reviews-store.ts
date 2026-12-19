import { mkdir, readFile, writeFile } from 'fs/promises';
import path from 'path';
import { getDataDir } from '@/lib/data-dir';
import { redisGet, redisSet } from '@/lib/redis';

const KEY = 'kalasetu:buyer_reviews';
const TTL_30_DAYS = 60 * 60 * 24 * 30;
const DATA_DIR = getDataDir();
const DATA_FILE = path.join(DATA_DIR, 'reviews.json');

export interface BuyerReviewItem {
  id: string;
  productId: string;
  productName: string;
  buyerName: string;
  location: string;
  rating: number;
  comment: string;
  photoUrl?: string;
  videoUrl?: string;
  approved: boolean;
  featuredOnHome: boolean;
  createdAt: string;
}

const DEFAULT_REVIEWS: BuyerReviewItem[] = [
  {
    id: 'rev-1',
    productId: 'sample-prod-1',
    productName: 'Sambalpuri Pasapalli Cotton Saree',
    buyerName: 'Ananya Mohanty',
    location: 'Bhubaneswar, Odisha',
    rating: 5,
    comment: 'The Pasapalli weave is crisp and authentic. Scanning the Making Story card inside the parcel made it truly special.',
    approved: true,
    featuredOnHome: true,
    createdAt: '2026-12-10T10:00:00.000Z',
  },
  {
    id: 'rev-2',
    productId: 'sample-prod-2',
    productName: 'Tree of Life Pattachitra Scroll',
    buyerName: 'Ritika Sen',
    location: 'Kolkata, WB',
    rating: 5,
    comment: 'Fine brushwork from Raghurajpur! Packed safely with tamarind-paste canvas details in the story card.',
    approved: true,
    featuredOnHome: true,
    createdAt: '2026-12-11T12:00:00.000Z',
  },
  {
    id: 'rev-3',
    productId: 'sample-prod-3',
    productName: 'Dokra Brass Tribal Musician Pair',
    buyerName: 'Vikramaditya Rao',
    location: 'Hyderabad, TS',
    rating: 5,
    comment: 'Heavy, raw lost-wax brass finish. You can feel the artisan craft from Dhenkanal in every coil.',
    approved: true,
    featuredOnHome: true,
    createdAt: '2026-12-12T09:30:00.000Z',
  },
  {
    id: 'rev-4',
    productId: 'sample-prod-1',
    productName: 'Sambalpuri Pasapalli Cotton Saree',
    buyerName: 'Meera Patnaik',
    location: 'Cuttack, Odisha',
    rating: 5,
    comment: 'Bought for my mother—natural dye colors look even richer in person and arrived straight from Barpali.',
    approved: true,
    featuredOnHome: true,
    createdAt: '2026-12-13T15:20:00.000Z',
  },
  {
    id: 'rev-5',
    productId: 'sample-prod-2',
    productName: 'Tree of Life Pattachitra Scroll',
    buyerName: 'Siddharth Verma',
    location: 'New Delhi',
    rating: 5,
    comment: 'Framed it in our living room. Knowing Subhadra ji painted it over 9 days makes guests ask about it!',
    approved: true,
    featuredOnHome: true,
    createdAt: '2026-12-14T11:45:00.000Z',
  },
  {
    id: 'rev-6',
    productId: 'sample-prod-3',
    productName: 'Dokra Brass Tribal Musician Pair',
    buyerName: 'Priyanka Das',
    location: 'Puri, Odisha',
    rating: 5,
    comment: 'Zero middlemen, fast village dispatch, and genuine Odisha heritage craft.',
    approved: true,
    featuredOnHome: true,
    createdAt: '2026-12-15T16:10:00.000Z',
  },
];

export async function readReviews(): Promise<BuyerReviewItem[]> {
  try {
    const raw = await redisGet(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fall through
  }
  try {
    const fileRaw = await readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(fileRaw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // fall through
  }
  return DEFAULT_REVIEWS;
}

export async function writeReviews(list: BuyerReviewItem[]): Promise<void> {
  const payload = JSON.stringify(list, null, 2);
  await redisSet(KEY, payload, TTL_30_DAYS).catch(() => undefined);
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(DATA_FILE, payload, 'utf8');
  } catch {
    // ignore read-only fs errors
  }
}
