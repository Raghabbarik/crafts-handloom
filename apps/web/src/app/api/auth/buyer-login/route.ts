import { NextResponse } from 'next/server';
import { upsertBuyerPassword, verifyBuyerLogin } from '@/lib/buyers-store';

export const dynamic = 'force-dynamic';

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
      return NextResponse.json({ ok: true, buyer: { id: rec.id, email: rec.email, name: rec.name } });
    }

    if (body.action === 'verify') {
      const buyer = await verifyBuyerLogin(email, password);
      if (!buyer) {
        return NextResponse.json({ error: 'Invalid login credentials' }, { status: 401 });
      }
      return NextResponse.json({ ok: true, buyer });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Buyer auth failed' }, { status: 500 });
  }
}
