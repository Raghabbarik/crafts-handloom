import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendBrandedEmail } from '@/lib/email';
import { redisGet, redisSet } from '@/lib/redis';
import { requireAdmin, sanitizeEmail } from '@/lib/security';

export const dynamic = 'force-dynamic';

const WALLETS_KEY = 'kalasetu:user_wallets';
const TTL_1_YEAR = 60 * 60 * 24 * 365;

export interface WalletTx {
  id: string;
  type: 'CREDIT' | 'DEBIT';
  amount_inr: number;
  note: string;
  by: string;
  created_at: string;
}

export interface WalletRecord {
  email: string;
  userId?: string;
  name?: string;
  balanceInr: number;
  transactions: WalletTx[];
  updatedAt: string;
}

let memWallets: Record<string, WalletRecord> = {};

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('placeholder')) return null;
  return createClient(url, key);
}

async function readWallets(): Promise<Record<string, WalletRecord>> {
  try {
    const raw = await redisGet(WALLETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        memWallets = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return memWallets;
}

async function writeWallets(next: Record<string, WalletRecord>) {
  memWallets = next;
  await redisSet(WALLETS_KEY, JSON.stringify(next), TTL_1_YEAR).catch(() => undefined);
}

export async function GET(req: NextRequest) {
  const email = (req.nextUrl.searchParams.get('email') || '').trim().toLowerCase();
  const userId = (req.nextUrl.searchParams.get('userId') || '').trim();
  const wallets = await readWallets();

  if (email || userId) {
    const found =
      (email && wallets[email]) ||
      Object.values(wallets).find((w) => userId && w.userId === userId) ||
      null;
    if (!found) {
      return NextResponse.json({ exists: false, balanceInr: 0, transactions: [] });
    }
    return NextResponse.json(
      { exists: true, ...found },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const auth = requireAdmin(req, 'gift-cards');
  if (!auth.ok) return auth.response;

  return NextResponse.json(
    {
      wallets: Object.values(wallets).sort((a, b) =>
        (b.updatedAt || '').localeCompare(a.updatedAt || ''),
      ),
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = sanitizeEmail(body.email);
    const userId = body.userId ? String(body.userId).trim() : undefined;
    const name = body.name ? String(body.name).trim() : undefined;
    const amountRaw = Number(body.amountInr || 0);
    const txType: 'CREDIT' | 'DEBIT' = body.type === 'DEBIT' ? 'DEBIT' : 'CREDIT';
    const note = String(body.note || (txType === 'CREDIT' ? 'Added by KalaSetu Admin' : 'Adjusted by KalaSetu Admin')).trim();
    const by = String(body.by || 'ADMIN').trim();

    if (by === 'ADMIN' || txType === 'DEBIT') {
      const auth = requireAdmin(req, 'gift-cards');
      if (!auth.ok) return auth.response;
    }

    if (!email) {
      return NextResponse.json({ error: 'Valid user email is required.' }, { status: 400 });
    }
    if (!Number.isFinite(amountRaw) || amountRaw <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than ₹0.' }, { status: 400 });
    }

    const wallets = await readWallets();
    const existing: WalletRecord = wallets[email] || {
      email,
      userId,
      name,
      balanceInr: 0,
      transactions: [],
      updatedAt: new Date().toISOString(),
    };

    const nextBalance =
      txType === 'CREDIT'
        ? Math.round(existing.balanceInr + amountRaw)
        : Math.max(0, Math.round(existing.balanceInr - amountRaw));

    const tx: WalletTx = {
      id: `wtx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: txType,
      amount_inr: Math.round(amountRaw),
      note,
      by,
      created_at: new Date().toISOString(),
    };

    const updated: WalletRecord = {
      email,
      userId: userId || existing.userId,
      name: name || existing.name,
      balanceInr: nextBalance,
      transactions: [tx, ...(existing.transactions || [])].slice(0, 100),
      updatedAt: new Date().toISOString(),
    };

    wallets[email] = updated;
    await writeWallets(wallets);

    // Best-effort sync to Supabase wallets table if present
    const supabase = getSupabase();
    if (supabase) {
      try {
        let targetUid = updated.userId;
        if (!targetUid) {
          const { data: prof } = await supabase
            .from('profiles')
            .select('id')
            .eq('email', email)
            .maybeSingle();
          if (prof?.id) targetUid = prof.id;
        }
        if (targetUid) {
          const { data: w } = await supabase
            .from('wallets')
            .upsert({ user_id: targetUid, balance_inr: nextBalance }, { onConflict: 'user_id' })
            .select('id')
            .maybeSingle();
          if (w?.id) {
            await supabase.from('wallet_transactions').insert({
              wallet_id: w.id,
              type: txType,
              amount_inr: Math.round(amountRaw),
              note,
            });
          }
        }
      } catch {
        // non-blocking fallback — Redis store is already updated
      }
    }

    // Optional email notification to user when admin pushes balance
    if (body.notifyEmail && by === 'ADMIN') {
      await sendBrandedEmail({
        to: email,
        recipientName: name || email.split('@')[0],
        subject: `₹${Math.round(amountRaw)} ${txType === 'CREDIT' ? 'added to' : 'adjusted in'} your KalaSetu Wallet`,
        heading:
          txType === 'CREDIT'
            ? `₹${Math.round(amountRaw)} Added to Your Balance!`
            : `Wallet Balance Updated`,
        bodyHtml: `<p><strong>Reason:</strong> ${note}</p><p><strong>New KalaSetu Wallet Balance:</strong> ₹${nextBalance.toLocaleString('en-IN')}</p>`,
        bodyText: `${note}. New KalaSetu Wallet balance: ₹${nextBalance}.`,
        ctaText: 'View My Balance',
        ctaHref: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3200'}/profile`,
      }).catch(() => undefined);
    }

    return NextResponse.json({ ok: true, wallet: { exists: true, ...updated } });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to update user wallet balance.' },
      { status: 500 },
    );
  }
}
