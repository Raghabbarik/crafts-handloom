'use client';

import {
  CheckCircle2,
  Clock,
  HeadphonesIcon,
  Instagram,
  Mail,
  MessageCircle,
  MessageSquarePlus,
  Phone,
  Search,
  Send,
  Share2,
  Youtube,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { PublicPageDisabledNotice } from '@/components/PublicPageDisabledNotice';
import { useApp } from '@/context/AppContext';
import { DEFAULT_PUBLIC_PAGES } from '@/lib/site-settings';

interface SupportChannels {
  phone: string;
  whatsapp: string;
  telegram: string;
  instagram: string;
  email: string;
  facebook: string;
  youtube: string;
  hours: string;
}

const DEFAULT_CHANNELS: SupportChannels = {
  phone: '+91 90000 00000',
  whatsapp: 'https://wa.me/919000000000',
  telegram: 'https://t.me/kalasetu_odisha',
  instagram: 'https://instagram.com/kalasetu.odisha',
  email: 'artisanhand2026@gmail.com',
  facebook: 'https://facebook.com/kalasetu.odisha',
  youtube: 'https://youtube.com/@kalasetu',
  hours: 'Mon–Sat · 9:00 AM – 7:00 PM IST',
};

export default function SupportPage() {
  const { user } = useApp();
  const [channels, setChannels] = useState<SupportChannels>(DEFAULT_CHANNELS);
  const [form, setForm] = useState({
    type: 'COMPLAINT' as 'COMPLAINT' | 'IMPROVEMENT' | 'ORDER_HELP' | 'GENERAL',
    name: '',
    email: '',
    phone: '',
    orderNumber: '',
    subject: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submittedTicket, setSubmittedTicket] = useState<any>(null);
  const [formErr, setFormErr] = useState('');

  // Ticket tracker
  const [trackQuery, setTrackQuery] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackedTickets, setTrackedTickets] = useState<any[] | null>(null);
  const [supportCfg, setSupportCfg] = useState(DEFAULT_PUBLIC_PAGES.support);

  useEffect(() => {
    fetch('/api/site-settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s?.pages?.support) setSupportCfg({ ...DEFAULT_PUBLIC_PAGES.support, ...s.pages.support });
      })
      .catch(() => undefined);

    fetch('/api/support?mode=channels', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.channels) setChannels({ ...DEFAULT_CHANNELS, ...d.channels });
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!user) return;
    setForm((prev) => ({
      ...prev,
      name: prev.name || user.name || '',
      email: prev.email || user.email || '',
      phone: prev.phone || user.mobile || '',
    }));
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr('');
    setSubmittedTicket(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit your message.');
      setSubmittedTicket(data.ticket);
      setForm((prev) => ({
        ...prev,
        orderNumber: '',
        subject: '',
        message: '',
      }));
    } catch (err: any) {
      setFormErr(err?.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = trackQuery.trim();
    if (!q) return;
    setTrackLoading(true);
    try {
      const param = q.includes('@')
        ? `email=${encodeURIComponent(q)}`
        : `ticketCode=${encodeURIComponent(q)}`;
      const res = await fetch(`/api/support?${param}`, { cache: 'no-store' });
      const data = await res.json();
      setTrackedTickets(Array.isArray(data?.tickets) ? data.tickets : []);
    } catch {
      setTrackedTickets([]);
    } finally {
      setTrackLoading(false);
    }
  };

  const phoneHref = `tel:${channels.phone.replace(/[^\d+]/g, '')}`;

  const socialPlatforms = [
    {
      name: 'Call Us',
      desc: channels.phone,
      href: phoneHref,
      icon: Phone,
      accent: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:border-emerald-500',
      external: false,
    },
    {
      name: 'WhatsApp',
      desc: 'Chat directly on WhatsApp',
      href: channels.whatsapp,
      icon: MessageCircle,
      accent: 'bg-green-50 text-green-700 border-green-200 hover:border-green-500',
      external: true,
    },
    {
      name: 'Telegram',
      desc: 'Join or message on Telegram',
      href: channels.telegram,
      icon: Send,
      accent: 'bg-sky-50 text-sky-700 border-sky-200 hover:border-sky-500',
      external: true,
    },
    {
      name: 'Instagram',
      desc: 'DM us on Instagram',
      href: channels.instagram,
      icon: Instagram,
      accent: 'bg-pink-50 text-pink-700 border-pink-200 hover:border-pink-500',
      external: true,
    },
    {
      name: 'Email',
      desc: channels.email,
      href: `mailto:${channels.email}`,
      icon: Mail,
      accent: 'bg-amber-50 text-amber-800 border-amber-200 hover:border-amber-500',
      external: false,
    },
    {
      name: 'Facebook',
      desc: 'Message on Facebook',
      href: channels.facebook,
      icon: Share2,
      accent: 'bg-blue-50 text-blue-700 border-blue-200 hover:border-blue-500',
      external: true,
    },
    {
      name: 'YouTube',
      desc: 'Watch artisan stories',
      href: channels.youtube,
      icon: Youtube,
      accent: 'bg-red-50 text-red-700 border-red-200 hover:border-red-500',
      external: true,
    },
  ].filter((p) => Boolean(p.href && !p.href.endsWith('mailto:')));

  const statusBadge = (status: string) => {
    if (status === 'SOLVED') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (status === 'IN_PROCESS') return 'bg-amber-100 text-amber-800 border-amber-200';
    return 'bg-red-50 text-red-700 border-red-200';
  };

  if (supportCfg.enabled === false) {
    return <PublicPageDisabledNotice pageName="Customer Support" />;
  }

  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-10 space-y-10 text-[#241610]">
      {/* Hero Header */}
      <section className="text-center space-y-3 max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F5EFE0] border border-[#E7DCCB] text-[11px] font-bold text-[#9C3D24] uppercase tracking-wider">
          <HeadphonesIcon className="w-3.5 h-3.5" /> KalaSetu Support Center
        </div>
        <h1 className="font-serif-display text-3xl sm:text-4xl font-bold">
          We&apos;re Here to Help You
        </h1>
        <p className="text-xs sm:text-sm text-[#6F5E53]">
          Reach us directly on Phone, WhatsApp, Telegram, Instagram, and more — or send a complaint or improvement suggestion straight to our team.
        </p>
        <div className="inline-flex items-center gap-1.5 text-[11px] text-[#6F5E53] font-medium">
          <Clock className="w-3.5 h-3.5 text-[#9C3D24]" />
          <span>Support Hours: {channels.hours}</span>
        </div>
      </section>

      {/* Social & Direct Platform Contact Grid */}
      <section className="space-y-4">
        <h2 className="font-serif-display text-xl font-bold">Connect on Your Preferred Platform</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
          {socialPlatforms.map((plat) => {
            const Icon = plat.icon;
            if (supportCfg.enabled === false) {
    return <PublicPageDisabledNotice pageName="Customer Support" />;
  }

  return (
              <a
                key={plat.name}
                href={plat.href}
                target={plat.external ? '_blank' : undefined}
                rel={plat.external ? 'noopener noreferrer' : undefined}
                className={`p-4 rounded-2xl border bg-white shadow-xs transition flex items-start gap-3 ${plat.accent}`}
              >
                <div className="w-9 h-9 rounded-xl bg-white/90 border border-current/15 flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#241610]">{plat.name}</div>
                  <div className="text-[11px] text-[#6F5E53] truncate">{plat.desc}</div>
                </div>
              </a>
            );
          })}
        </div>
        <p className="text-[11px] text-[#6F5E53]">
          Messages sent on WhatsApp, Telegram, Instagram, Facebook, or YouTube are answered directly inside those platforms.
        </p>
      </section>

      {/* Direct Complaint / Improvement Form + Ticket Status Tracker */}
      <section className="grid lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white rounded-3xl border border-[#E7DCCB] p-6 sm:p-7 space-y-4 shadow-xs text-xs"
        >
          <div className="space-y-1">
            <h2 className="font-serif-display text-xl font-bold flex items-center gap-2">
              <MessageSquarePlus className="w-5 h-5 text-[#9C3D24]" />
              Submit a Complaint or Improvement Message
            </h2>
            <p className="text-[#6F5E53]">
              Goes directly to our team dashboard. You&apos;ll receive a Ticket ID to track when it is Pending, In Process, or Solved.
            </p>
          </div>

          <div className="grid sm:grid-cols-4 gap-2">
            {(
              [
                ['COMPLAINT', 'Complaint'],
                ['IMPROVEMENT', 'Improvement'],
                ['ORDER_HELP', 'Order Help'],
                ['GENERAL', 'General'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setForm({ ...form, type: k })}
                className={`py-2 px-3 rounded-xl font-bold border transition ${
                  form.type === k
                    ? 'bg-[#9C3D24] text-white border-[#9C3D24]'
                    : 'bg-[#FDFBF2] text-[#6F5E53] border-[#E7DCCB] hover:border-[#9C3D24]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-[#6F5E53]">Your Name *</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Full Name"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                required
              />
            </div>
            <div>
              <label className="font-semibold text-[#6F5E53]">Email Address *</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="you@example.com"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
              />
            </div>
            <div>
              <label className="font-semibold text-[#6F5E53]">Phone Number</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="10-digit mobile number"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
              />
            </div>
            <div>
              <label className="font-semibold text-[#6F5E53]">Order Number (Optional)</label>
              <input
                value={form.orderNumber}
                onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
                placeholder="e.g. KS558"
                className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-[#6F5E53]">Subject *</label>
            <input
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              placeholder={
                form.type === 'IMPROVEMENT'
                  ? 'Idea to improve KalaSetu...'
                  : 'Briefly describe your issue...'
              }
              className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
              required
            />
          </div>

          <div>
            <label className="font-semibold text-[#6F5E53]">Message *</label>
            <textarea
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder="Share full details so we can resolve this quickly..."
              className="mt-1 w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
              required
            />
          </div>

          {formErr && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-medium">
              {formErr}
            </div>
          )}

          {submittedTicket && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
              <div className="font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                Message Sent! Ticket ID: <code>{submittedTicket.ticketCode}</code>
              </div>
              <div className="text-[11px]">
                Current status: <strong>PENDING</strong>. Save your Ticket ID or use your email to track progress anytime.
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl bg-[#9C3D24] hover:bg-[#7D2E19] text-white font-bold text-sm transition disabled:opacity-60"
          >
            {submitting ? 'Sending...' : 'Send Message to Support'}
          </button>
        </form>

        {/* Track Ticket Status Panel */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-[#E7DCCB] p-6 space-y-4 shadow-xs text-xs">
          <div>
            <h3 className="font-serif-display text-lg font-bold">Track Ticket Status</h3>
            <p className="text-[#6F5E53] mt-0.5">
              Enter your Ticket ID (e.g. <code>KS-SUP-1234</code>) or email address to check if it is Pending, In Process, or Solved.
            </p>
          </div>
          <form onSubmit={handleTrack} className="flex gap-2">
            <input
              value={trackQuery}
              onChange={(e) => setTrackQuery(e.target.value)}
              placeholder="KS-SUP-XXXX or your email"
              className="flex-1 px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
            />
            <button
              type="submit"
              disabled={trackLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#241610] text-white font-bold hover:bg-[#9C3D24]"
            >
              <Search className="w-3.5 h-3.5" />
              {trackLoading ? '...' : 'Track'}
            </button>
          </form>

          {trackedTickets !== null && (
            <div className="space-y-2.5 pt-2">
              {trackedTickets.length === 0 ? (
                <div className="p-4 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] text-center text-[#6F5E53]">
                  No tickets matched your search.
                </div>
              ) : (
                trackedTickets.map((t) => (
                  <div
                    key={t.ticketCode}
                    className="p-3.5 rounded-2xl bg-[#FDFBF2] border border-[#E7DCCB] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <code className="font-bold text-[#9C3D24]">{t.ticketCode}</code>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusBadge(t.status)}`}
                      >
                        {t.status.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="font-bold text-[#241610]">{t.subject}</div>
                    <div className="text-[#6F5E53]">{t.message}</div>
                    {t.adminNote && (
                      <div className="p-2.5 rounded-xl bg-white border border-emerald-200 text-emerald-900">
                        <strong>Support Reply:</strong> {t.adminNote}
                      </div>
                    )}
                    <div className="text-[10px] text-[#6F5E53]">
                      Updated {new Date(t.updatedAt).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
