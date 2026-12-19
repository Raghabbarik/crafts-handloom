import { NextResponse } from 'next/server';
import { upsertBuyerPassword, verifyBuyerLogin } from '@/lib/buyers-store';
import { BUYER_SESSION_COOKIE, signBuyerSession } from '@/lib/security';

export const dynamic = 'force-dynamic';

function attachBuyerCookie(res: NextResponse, buyerId: string) {
  res.cookies.set(BUYER_SESSION_COOKIE, signBuyerSession(buyerId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://'),
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(BUYER_SESSION_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
  return res;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    if (body.action === 'register') {
      const rec = await upsertBuyerPassword(email, password, body.name);
      return attachBuyerCookie(
        NextResponse.json({ ok: true, buyer: { id: rec.id, email: rec.email, name: rec.name } }),
        rec.id,
      );
    }

    if (body.action === 'verify') {
      const buyer = await verifyBuyerLogin(email, password);
      if (!buyer) {
        return NextResponse.json({ error: 'Invalid login credentials' }, { status: 401 });
      }
      return attachBuyerCookie(NextResponse.json({ ok: true, buyer }), buyer.id);
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Buyer auth failed' }, { status: 500 });
  }
}
