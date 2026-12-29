import { NextRequest, NextResponse } from 'next/server';
import { sendBrandedEmail, sendSupportTicketEmail } from '@/lib/email';
import { checkRateLimit, redisGet, redisSet } from '@/lib/redis';
import { containsSensitiveUserDataQuery, requireAdmin, sanitizeEmail, stripDangerousKeys } from '@/lib/security';
import { sendSupportWhatsAppNotifications } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

const TICKETS_KEY = 'kalasetu:support_tickets';
const CHANNELS_KEY = 'kalasetu:support_channels';
const TTL_1_YEAR = 60 * 60 * 24 * 365;

export type SupportStatus = 'PENDING' | 'IN_PROCESS' | 'SOLVED';
export type SupportType = 'COMPLAINT' | 'IMPROVEMENT' | 'ORDER_HELP' | 'GENERAL';

export interface SupportTicket {
  id: string;
  ticketCode: string;
  type: SupportType;
  status: SupportStatus;
  name: string;
  email: string;
  phone: string;
  orderNumber?: string;
  subject: string;
  message: string;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportChannelsConfig {
  phone: string;
  whatsapp: string;
  telegram: string;
  instagram: string;
  email: string;
  facebook: string;
  youtube: string;
  hours: string;
}

const DEFAULT_CHANNELS: SupportChannelsConfig = {
  phone: '+91 90000 00000',
  whatsapp: 'https://wa.me/919000000000',
  telegram: 'https://t.me/kalasetu_odisha',
  instagram: 'https://instagram.com/kalasetu.odisha',
  email: 'artisanhand2026@gmail.com',
  facebook: 'https://facebook.com/kalasetu.odisha',
  youtube: 'https://youtube.com/@kalasetu',
  hours: 'Mon–Sat · 9:00 AM – 7:00 PM IST',
};

let memTickets: SupportTicket[] = [];
let memChannels: SupportChannelsConfig = DEFAULT_CHANNELS;

async function readTickets(): Promise<SupportTicket[]> {
  try {
    const raw = await redisGet(TICKETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        memTickets = parsed;
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return memTickets;
}

async function writeTickets(list: SupportTicket[]) {
  memTickets = list;
  await redisSet(TICKETS_KEY, JSON.stringify(list), TTL_1_YEAR).catch(() => undefined);
}

async function readChannels(): Promise<SupportChannelsConfig> {
  try {
    const raw = await redisGet(CHANNELS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        memChannels = { ...DEFAULT_CHANNELS, ...parsed };
        return memChannels;
      }
    }
  } catch {
    // ignore
  }
  return memChannels;
}

async function writeChannels(next: SupportChannelsConfig) {
  memChannels = next;
  await redisSet(CHANNELS_KEY, JSON.stringify(next), TTL_1_YEAR).catch(() => undefined);
}

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get('mode') || '';
  const isAdminQuery = req.nextUrl.searchParams.get('admin') === '1';
  const ticketCode = (req.nextUrl.searchParams.get('ticketCode') || '').trim().toUpperCase();
  const emailParam = sanitizeEmail(req.nextUrl.searchParams.get('email'));

  if (mode === 'channels') {
    const channels = await readChannels();
    return NextResponse.json(
      { channels },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' } },
    );
  }

  if (isAdminQuery) {
    const auth = requireAdmin(req, 'support');
    if (!auth.ok) return auth.response;
    const [tickets, channels] = await Promise.all([readTickets(), readChannels()]);
    return NextResponse.json(
      { tickets, channels },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  // Public ticket lookup by exact Ticket ID or Email
  if (ticketCode || emailParam) {
    const tickets = await readTickets();
    const matched = tickets.filter(
      (t) =>
        (ticketCode && t.ticketCode.toUpperCase() === ticketCode) ||
        (emailParam && t.email.toLowerCase() === emailParam),
    );
    return NextResponse.json(
      {
        tickets: matched.map((t) => ({
          ticketCode: t.ticketCode,
          type: t.type,
          status: t.status,
          subject: t.subject,
          message: t.message,
          adminNote: t.adminNote || '',
          createdAt: t.createdAt,
          updatedAt: t.updatedAt,
        })),
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const channels = await readChannels();
  return NextResponse.json({ channels });
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
    const rl = await checkRateLimit(`rl:support_post:${ip}`, 10, 300);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Please wait ${rl.retryAfterSeconds}s before submitting another message.` },
        { status: 429 },
      );
    }

    const body = stripDangerousKeys(await req.json());
    const name = String(body.name || '').trim().slice(0, 120);
    const email = sanitizeEmail(body.email);
    const phone = String(body.phone || '').trim().slice(0, 25);
    const orderNumber = String(body.orderNumber || '').trim().slice(0, 40);
    const subject = String(body.subject || '').trim().slice(0, 160);
    const message = String(body.message || '').trim().slice(0, 2000);
    const rawType = String(body.type || 'COMPLAINT').toUpperCase();
    const type: SupportType = ['COMPLAINT', 'IMPROVEMENT', 'ORDER_HELP', 'GENERAL'].includes(rawType)
      ? (rawType as SupportType)
      : 'COMPLAINT';

    if (!name || !subject || !message) {
      return NextResponse.json(
        { error: 'Please fill in your name, subject, and message.' },
        { status: 400 },
      );
    }
    if (containsSensitiveUserDataQuery(`${subject} ${message}`)) {
      return NextResponse.json(
        {
          error:
            'Restricted: For privacy and security, TruKala cannot share other users’ passwords, OTPs, or personal details.',
        },
        { status: 403 },
      );
    }
    if (!email && !phone) {
      return NextResponse.json(
        { error: 'Please provide either your email address or phone number so we can reply.' },
        { status: 400 },
      );
    }

    const now = new Date().toISOString();
    const codeSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const ticket: SupportTicket = {
      id: `sup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ticketCode: `KS-SUP-${codeSuffix}`,
      type,
      status: 'PENDING',
      name,
      email: email || '',
      phone,
      ...(orderNumber ? { orderNumber } : {}),
      subject,
      message,
      adminNote: '',
      createdAt: now,
      updatedAt: now,
    };

    const list = await readTickets();
    await writeTickets([ticket, ...list].slice(0, 500));

    // Send Support Ticket Confirmation Email (Template 4) if email provided
    if (ticket.email) {
      sendSupportTicketEmail({
        to: ticket.email,
        recipientName: ticket.name,
        ticketNumber: ticket.ticketCode,
        subject: ticket.subject,
      }).catch(() => undefined);
    }

    sendSupportWhatsAppNotifications({
      ticketCode: ticket.ticketCode,
      name: ticket.name,
      phone: ticket.phone,
      subject: ticket.subject,
      type: ticket.type,
    }).catch(() => undefined);

    return NextResponse.json({ ok: true, ticket });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to submit support message.' },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  const auth = requireAdmin(req, 'support');
  if (!auth.ok) return auth.response;

  try {
    const body = stripDangerousKeys(await req.json());

    if (body.action === 'save-channels') {
      const prev = await readChannels();
      const next: SupportChannelsConfig = {
        phone: String(body.phone ?? prev.phone).trim().slice(0, 40),
        whatsapp: String(body.whatsapp ?? prev.whatsapp).trim().slice(0, 200),
        telegram: String(body.telegram ?? prev.telegram).trim().slice(0, 200),
        instagram: String(body.instagram ?? prev.instagram).trim().slice(0, 200),
        email: String(body.email ?? prev.email).trim().slice(0, 120),
        facebook: String(body.facebook ?? prev.facebook).trim().slice(0, 200),
        youtube: String(body.youtube ?? prev.youtube).trim().slice(0, 200),
        hours: String(body.hours ?? prev.hours).trim().slice(0, 100),
      };
      await writeChannels(next);
      return NextResponse.json({ ok: true, channels: next });
    }

    const id = String(body.id || '').trim();
    const rawStatus = String(body.status || '').toUpperCase();
    const nextStatus: SupportStatus | null = ['PENDING', 'IN_PROCESS', 'SOLVED'].includes(rawStatus)
      ? (rawStatus as SupportStatus)
      : null;

    if (!id || !nextStatus) {
      return NextResponse.json({ error: 'Valid ticket id and status are required.' }, { status: 400 });
    }

    const list = await readTickets();
    const idx = list.findIndex((t) => t.id === id);
    if (idx < 0) {
      return NextResponse.json({ error: 'Support ticket not found.' }, { status: 404 });
    }

    const updated: SupportTicket = {
      ...list[idx],
      status: nextStatus,
      adminNote:
        body.adminNote !== undefined
          ? String(body.adminNote).trim().slice(0, 1000)
          : list[idx].adminNote || '',
      updatedAt: new Date().toISOString(),
    };

    list[idx] = updated;
    await writeTickets(list);

    if (body.notifyEmail && updated.email) {
      await sendBrandedEmail({
        to: updated.email,
        recipientName: updated.name,
        subject: `[${updated.ticketCode}] Support Status: ${updated.status.replace('_', ' ')}`,
        heading: `Support Ticket Update: ${updated.status.replace('_', ' ')}`,
        bodyHtml: `
          <p>Your support request (<strong>${updated.ticketCode}</strong> — ${updated.subject}) has been updated to <strong>${updated.status.replace('_', ' ')}</strong>.</p>
          ${updated.adminNote ? `<div style="padding:12px;border-left:4px solid #9C3D24;background:#FDFBF2;margin:12px 0;"><strong>Admin Note:</strong> ${updated.adminNote}</div>` : ''}
        `,
        bodyText: `Your ticket ${updated.ticketCode} is now ${updated.status}. ${updated.adminNote || ''}`,
        ctaText: 'Track Your Ticket',
        ctaHref: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3200'}/support`,
      }).catch(() => undefined);
    }

    return NextResponse.json({ ok: true, ticket: updated });
  } catch (err: any) {
    return NextResponse.json(
      { ok: false, error: err?.message || 'Failed to update support ticket.' },
      { status: 500 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const auth = requireAdmin(req, 'support');
  if (!auth.ok) return auth.response;

  const id = req.nextUrl.searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'Ticket id required.' }, { status: 400 });
  const list = await readTickets();
  await writeTickets(list.filter((t) => t.id !== id));
  return NextResponse.json({ ok: true });
}
