import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { readBuyers } from '@/lib/buyers-store';
import { sendBrandedEmail } from '@/lib/email';
import { requireAdmin } from '@/lib/security';
import { readSellers } from '@/lib/sellers-store';

export const dynamic = 'force-dynamic';

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('placeholder')) return null;
  return createClient(url, key);
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;
  const allowed = auth.session.allowedSections || [];
  if (
    !auth.session.isPrimary &&
    !allowed.includes('*') &&
    !allowed.includes('email-campaigns') &&
    !allowed.includes('buyers')
  ) {
    return NextResponse.json(
      { error: 'Forbidden: Your account does not have email campaign access.' },
      { status: 403 },
    );
  }

  const byEmail = new Map<string, { email: string; name: string; role: string }>();

  try {
    const [buyers, sellers] = await Promise.all([
      readBuyers().catch(() => []),
      readSellers().catch(() => []),
    ]);
    for (const b of buyers || []) {
      if (b?.email) {
        byEmail.set(String(b.email).toLowerCase(), {
          email: b.email,
          name: b.name || String(b.email).split('@')[0],
          role: 'BUYER',
        });
      }
    }
    for (const s of sellers || []) {
      if (s?.email) {
        byEmail.set(String(s.email).toLowerCase(), {
          email: s.email,
          name: s.makerName || s.shopName || String(s.email).split('@')[0],
          role: 'SELLER',
        });
      }
    }
  } catch {
    // non-fatal
  }

  const supabase = getSupabase();
  if (supabase) {
    try {
      const [{ data: profiles }, { data: dbSellers }] = await Promise.all([
        supabase.from('profiles').select('name,email,role').then((r) => r, () => ({ data: [] as any[] })),
        supabase.from('sellers').select('maker_name,shop_name,email').then((r) => r, () => ({ data: [] as any[] })),
      ]);
      for (const p of profiles || []) {
        if (p?.email && !byEmail.has(String(p.email).toLowerCase())) {
          byEmail.set(String(p.email).toLowerCase(), {
            email: p.email,
            name: p.name || String(p.email).split('@')[0],
            role: p.role || 'BUYER',
          });
        }
      }
      for (const s of dbSellers || []) {
        if (s?.email) {
          byEmail.set(String(s.email).toLowerCase(), {
            email: s.email,
            name: s.maker_name || s.shop_name || String(s.email).split('@')[0],
            role: 'SELLER',
          });
        }
      }
    } catch {
      // ignore Supabase table/RLS errors so GET never crashes with 500
    }
  }

  return NextResponse.json(
    { recipients: Array.from(byEmail.values()) },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;
  const allowed = auth.session.allowedSections || [];
  if (
    !auth.session.isPrimary &&
    !allowed.includes('*') &&
    !allowed.includes('email-campaigns') &&
    !allowed.includes('buyers')
  ) {
    return NextResponse.json(
      { error: 'Forbidden: Your account does not have permission to send emails.' },
      { status: 403 },
    );
  }

  try {
    const body = await req.json();
    const subject = String(body.subject || '').trim();
    const heading = String(body.heading || subject || 'Message from KalaSetu').trim();
    const messageText = String(body.message || '').trim();
    const imageUrl = body.imageUrl ? String(body.imageUrl).trim() : undefined;
    const senderId = body.senderId ? String(body.senderId).trim() : undefined;
    const ctaText = body.ctaText ? String(body.ctaText).trim() : undefined;
    const ctaHref = body.ctaHref ? String(body.ctaHref).trim() : undefined;
    const recipients: Array<{ email: string; name: string }> = Array.isArray(body.recipients)
      ? body.recipients
      : [];

    if (!subject || !messageText || recipients.length === 0) {
      return NextResponse.json(
        { error: 'Subject, message, and at least one recipient are required.' },
        { status: 400 },
      );
    }

    let sentCount = 0;
    const errors: string[] = [];

    for (const r of recipients) {
      const email = String(r.email || '').trim();
      const name = String(r.name || email.split('@')[0] || 'Valued Member').trim();
      if (!email) continue;
      try {
        await sendBrandedEmail({
          to: email,
          recipientName: name,
          subject,
          heading,
          imageUrl,
          senderId,
          bodyHtml: `<p style="white-space:pre-line;">${messageText
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')}</p>`,
          bodyText: messageText,
          ctaText,
          ctaHref,
          isTransactional: false,
        });
        sentCount += 1;
      } catch (err: any) {
        errors.push(`${email}: ${err?.message || 'failed'}`);
      }
    }

    return NextResponse.json({
      ok: sentCount > 0,
      sentCount,
      failedCount: errors.length,
      errors: errors.slice(0, 5),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to send emails' }, { status: 500 });
  }
}
