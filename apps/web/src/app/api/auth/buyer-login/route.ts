import { NextResponse } from 'next/server';
import { upsertBuyerPassword, verifyBuyerLogin } from '@/lib/buyers-store';
import { checkRateLimit } from '@/lib/redis';
import { BUYER_SESSION_COOKIE, isSecureRequest, signBuyerSession } from '@/lib/security';

export const dynamic = 'force-dynamic';

function attachBuyerCookie(res: NextResponse, buyerId: string, req: Request) {
  res.cookies.set(BUYER_SESSION_COOKIE, signBuyerSession(buyerId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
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
    const ip =
      request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
      request.headers.get('x-real-ip') ||
      'local';
    const ipLimit = await checkRateLimit(`rl:buyer_login_ip:${ip}`, 15, 180);
    if (!ipLimit.allowed) {
      return NextResponse.json(
        { error: `Too many requests. Try again in ${ipLimit.retryAfterSeconds}s.` },
        {
          status: 429,
          headers: {
            'Retry-After': String(ipLimit.retryAfterSeconds),
            'RateLimit-Limit': '15',
            'RateLimit-Remaining': '0',
          },
        },
      );
    }

    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
    }

    const emailLimit = await checkRateLimit(`rl:buyer_login:${email}`, 5, 180);
    if (!emailLimit.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Please wait ${emailLimit.retryAfterSeconds}s.` },
        {
          status: 429,
          headers: {
            'Retry-After': String(emailLimit.retryAfterSeconds),
            'RateLimit-Limit': '5',
            'RateLimit-Remaining': '0',
          },
        },
      );
    }

    if (body.action === 'register') {
      const rec = await upsertBuyerPassword(email, password, body.name);
      return attachBuyerCookie(
        NextResponse.json({ ok: true, buyer: { id: rec.id, email: rec.email, name: rec.name } }),
        rec.id,
        request,
      );
    }

    if (body.action === 'verify') {
      const buyer = await verifyBuyerLogin(email, password);
      if (!buyer) {
        return NextResponse.json({ error: 'Invalid login credentials' }, { status: 401 });
      }
      return attachBuyerCookie(NextResponse.json({ ok: true, buyer }), buyer.id, request);
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Buyer auth failed' }, { status: 500 });
  }
}
