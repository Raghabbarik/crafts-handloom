import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { readBuyers } from '@/lib/buyers-store';
import { requireAdmin } from '@/lib/security';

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

export interface RegisteredBuyerItem {
  id: string;
  name: string;
  email: string;
  mobile: string;
  role: string;
  city: string;
  district: string;
  state: string;
  pincode: string;
  avatarUrl: string;
  source: 'STORE' | 'SUPABASE' | 'ORDER';
  ordersCount: number;
  totalSpentInr: number;
  lastOrderAt: string | null;
  joinedAt: string | null;
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;
  const allowed = auth.session.allowedSections || [];
  if (
    !auth.session.isPrimary &&
    !allowed.includes('*') &&
    !allowed.includes('buyers') &&
    !allowed.includes('email-campaigns')
  ) {
    return NextResponse.json(
      { error: 'Forbidden: Your account does not have access to Registered Buyers.' },
      { status: 403 },
    );
  }

  const byEmail = new Map<string, RegisteredBuyerItem>();
  const byId = new Map<string, string>(); // user_id -> lowercase email

  // 1) Local/Redis/Encrypted-Supabase buyer auth records (never exposes passwordHash)
  const storedBuyers = await readBuyers().catch(() => []);
  for (const b of storedBuyers) {
    const email = String(b?.email || '').trim().toLowerCase();
    if (!email) continue;
    const item: RegisteredBuyerItem = {
      id: b.id || `buyer-${email}`,
      name: b.name || email.split('@')[0],
      email,
      mobile: b.mobile || '',
      role: 'BUYER',
      city: '',
      district: '',
      state: '',
      pincode: '',
      avatarUrl: '',
      source: 'STORE',
      ordersCount: 0,
      totalSpentInr: 0,
      lastOrderAt: null,
      joinedAt: b.updatedAt || null,
    };
    byEmail.set(email, item);
    if (b.id) byId.set(b.id, email);
  }

  // 2) Supabase profiles + orders summary
  const supabase = getSupabase();
  if (supabase) {
    try {
      const [{ data: profiles }, { data: orders }] = await Promise.all([
        supabase
          .from('profiles')
          .select('id,name,email,mobile,role,city,district,state,pincode,avatar_url,created_at')
          .order('created_at', { ascending: false })
          .then((r) => r, () => ({ data: [] as any[] })),
        supabase
          .from('orders')
          .select('buyer_id,recipient_name,recipient_mobile,city,state,pincode,total_inr,created_at')
          .order('created_at', { ascending: false })
          .then((r) => r, () => ({ data: [] as any[] })),
      ]);

      for (const p of profiles || []) {
        const role = String(p?.role || 'BUYER').toUpperCase();
        // Exclude sellers/admins so this section lists buyers/users
        if (role === 'SELLER' || role === 'ADMIN') continue;
        const email = String(p?.email || '').trim().toLowerCase();
        if (!email) continue;
        const existing = byEmail.get(email);
        const merged: RegisteredBuyerItem = {
          id: p.id || existing?.id || `prof-${email}`,
          name: p.name || existing?.name || email.split('@')[0],
          email,
          mobile: p.mobile || existing?.mobile || '',
          role,
          city: p.city || existing?.city || '',
          district: p.district || existing?.district || '',
          state: p.state || existing?.state || '',
          pincode: p.pincode || existing?.pincode || '',
          avatarUrl: p.avatar_url || existing?.avatarUrl || '',
          source: existing ? existing.source : 'SUPABASE',
          ordersCount: existing?.ordersCount || 0,
          totalSpentInr: existing?.totalSpentInr || 0,
          lastOrderAt: existing?.lastOrderAt || null,
          joinedAt: p.created_at || existing?.joinedAt || null,
        };
        byEmail.set(email, merged);
        if (p.id) byId.set(p.id, email);
      }

      // Attach order counts, spend totals & fallback contact details
      for (const o of orders || []) {
        const email = o?.buyer_id ? byId.get(o.buyer_id) : undefined;
        if (!email) continue;
        const target = byEmail.get(email);
        if (!target) continue;
        target.ordersCount += 1;
        target.totalSpentInr += Number(o.total_inr || 0);
        if (!target.lastOrderAt && o.created_at) target.lastOrderAt = o.created_at;
        if (!target.mobile && o.recipient_mobile) target.mobile = o.recipient_mobile;
        if (!target.city && o.city) target.city = o.city;
        if (!target.state && o.state) target.state = o.state;
        if (!target.pincode && o.pincode) target.pincode = o.pincode;
      }
    } catch {
      // ignore RLS/timeout gracefully
    }
  }

  const buyers = Array.from(byEmail.values()).sort((a, b) => {
    const ta = a.joinedAt ? new Date(a.joinedAt).getTime() : 0;
    const tb = b.joinedAt ? new Date(b.joinedAt).getTime() : 0;
    return tb - ta;
  });

  return NextResponse.json(
    { buyers },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
