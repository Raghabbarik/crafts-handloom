import { NextRequest, NextResponse } from 'next/server';
import { BuyerReviewItem, readReviews, writeReviews } from '@/lib/reviews-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const productId = req.nextUrl.searchParams.get('productId');
  const includeAll = req.nextUrl.searchParams.get('admin') === '1';
  const list = await readReviews();
  const filtered = list.filter((r) => {
    if (!includeAll && !r.approved) return false;
    if (productId && r.productId !== productId) return false;
    return true;
  });
  return NextResponse.json({ reviews: filtered });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const list = await readReviews();
    const item: BuyerReviewItem = {
      id: `rev-${Date.now()}`,
      productId: String(body.productId || 'general'),
      productName: String(body.productName || 'KalaSetu Craft'),
      buyerName: String(body.buyerName || 'Verified Buyer').trim(),
      location: String(body.location || 'India').trim(),
      rating: Math.min(5, Math.max(1, Number(body.rating || 5))),
      comment: String(body.comment || '').trim(),
      photoUrl: body.photoUrl ? String(body.photoUrl).trim() : undefined,
      videoUrl: body.videoUrl ? String(body.videoUrl).trim() : undefined,
      approved: typeof body.approved === 'boolean' ? body.approved : true,
      featuredOnHome: typeof body.featuredOnHome === 'boolean' ? body.featuredOnHome : true,
      createdAt: new Date().toISOString(),
    };
    if (!item.comment) {
      return NextResponse.json({ error: 'Review comment is required.' }, { status: 400 });
    }
    const next = [item, ...list];
    await writeReviews(next);
    return NextResponse.json({ ok: true, review: item });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to save review' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, approved, featuredOnHome } = body;
    const list = await readReviews();
    const next = list.map((r) => {
      if (r.id !== id) return r;
      return {
        ...r,
        ...(typeof approved === 'boolean' ? { approved } : {}),
        ...(typeof featuredOnHome === 'boolean' ? { featuredOnHome } : {}),
      };
    });
    await writeReviews(next);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update review' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const id = req.nextUrl.searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'Review id required' }, { status: 400 });
    const list = await readReviews();
    await writeReviews(list.filter((r) => r.id !== id));
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to delete review' }, { status: 500 });
  }
}
