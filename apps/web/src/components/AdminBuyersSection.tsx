'use client';

import {
  CheckSquare,
  Mail,
  Megaphone,
  RefreshCw,
  Search,
  Send,
  ShoppingBag,
  Square,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AdvertisementConfig } from '@/lib/site-settings';

interface RegisteredBuyer {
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

export function AdminBuyersSection({
  ads,
  onMessage,
}: {
  ads: AdvertisementConfig[];
  onMessage: (msg: string) => void;
}) {
  const [buyers, setBuyers] = useState<RegisteredBuyer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [activityFilter, setActivityFilter] = useState<'ALL' | 'WITH_ORDERS' | 'NO_ORDERS' | 'HIGH_SPEND'>('ALL');
  const [sourceFilter, setSourceFilter] = useState<'ALL' | 'STORE' | 'SUPABASE'>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'spend_desc' | 'orders_desc' | 'name_asc'>('newest');

  // Selection + Offer/Ad Email Composer
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [showMailer, setShowMailer] = useState(false);
  const [selectedAdId, setSelectedAdId] = useState('');
  const [emailKind, setEmailKind] = useState<'Offer' | 'Advertisement' | 'Announcement'>('Offer');
  const [subject, setSubject] = useState('');
  const [heading, setHeading] = useState('');
  const [messageText, setMessageText] = useState('');
  const [ctaText, setCtaText] = useState('Shop Now');
  const [ctaHref, setCtaHref] = useState('/explore');
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState('');

  const loadBuyers = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/admin-buyers', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load registered buyers.');
      setBuyers(Array.isArray(data?.buyers) ? data.buyers : []);
    } catch (err: any) {
      setError(err?.message || 'Could not load registered buyers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBuyers();
  }, []);

  const availableStates = useMemo(() => {
    const s = new Set<string>();
    buyers.forEach((b) => {
      if (b.state?.trim()) s.add(b.state.trim());
    });
    return Array.from(s).sort();
  }, [buyers]);

  const filteredBuyers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = buyers.filter((b) => {
      if (stateFilter !== 'ALL' && b.state.trim().toLowerCase() !== stateFilter.toLowerCase()) {
        return false;
      }
      if (activityFilter === 'WITH_ORDERS' && b.ordersCount <= 0) return false;
      if (activityFilter === 'NO_ORDERS' && b.ordersCount > 0) return false;
      if (activityFilter === 'HIGH_SPEND' && b.totalSpentInr < 2000) return false;
      if (sourceFilter !== 'ALL' && b.source !== sourceFilter) return false;
      if (q) {
        const hay = `${b.name} ${b.email} ${b.mobile} ${b.city} ${b.district} ${b.state}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'spend_desc') list.sort((a, b) => b.totalSpentInr - a.totalSpentInr);
    else if (sortBy === 'orders_desc') list.sort((a, b) => b.ordersCount - a.ordersCount);
    else if (sortBy === 'name_asc') list.sort((a, b) => a.name.localeCompare(b.name));
    else {
      list.sort(
        (a, b) =>
          (b.joinedAt ? new Date(b.joinedAt).getTime() : 0) -
          (a.joinedAt ? new Date(a.joinedAt).getTime() : 0),
      );
    }
    return list;
  }, [buyers, search, stateFilter, activityFilter, sourceFilter, sortBy]);

  const allFilteredSelected =
    filteredBuyers.length > 0 && filteredBuyers.every((b) => selectedEmails.includes(b.email));

  const toggleSelect = (email: string) => {
    setSelectedEmails((prev) =>
      prev.includes(email) ? prev.filter((e) => e !== email) : [...prev, email],
    );
  };

  const toggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      const filteredSet = new Set(filteredBuyers.map((b) => b.email));
      setSelectedEmails((prev) => prev.filter((e) => !filteredSet.has(e)));
    } else {
      setSelectedEmails((prev) => Array.from(new Set([...prev, ...filteredBuyers.map((b) => b.email)])));
    }
  };

  const openSingleOffer = (buyer: RegisteredBuyer) => {
    setSelectedEmails([buyer.email]);
    setShowMailer(true);
    setSendResult('');
  };

  const applyAdTemplate = (adId: string) => {
    setSelectedAdId(adId);
    const ad = ads.find((a) => a.id === adId);
    if (!ad) return;
    setEmailKind(ad.badge ? 'Offer' : 'Advertisement');
    setSubject(`${ad.badge ? `[${ad.badge}] ` : ''}${ad.title}`);
    setHeading(ad.title);
    setMessageText(
      [
        ad.title,
        ad.description || '',
        ad.couponCode ? `Use Promo Code: ${ad.couponCode}` : '',
        ad.endAt ? `Valid until: ${ad.endAt}` : '',
      ]
        .filter(Boolean)
        .join('\n\n'),
    );
    setCtaText(ad.ctaText || 'Explore Offer');
    setCtaHref(ad.ctaHref || '/explore');
  };

  const handleSendEmails = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendResult('');
    const recipients = selectedEmails
      .map((email) => {
        const found = buyers.find((b) => b.email === email);
        return { email, name: found?.name || email.split('@')[0] };
      })
      .filter((r) => r.email);

    if (recipients.length === 0) {
      setSendResult('Please select at least one registered buyer.');
      return;
    }

    setSending(true);
    try {
      const appOrigin = typeof window !== 'undefined' ? window.location.origin : '';
      const resolvedHref =
        ctaHref.startsWith('http://') || ctaHref.startsWith('https://')
          ? ctaHref
          : `${appOrigin}${ctaHref.startsWith('/') ? ctaHref : `/${ctaHref}`}`;

      const res = await fetch('/api/admin-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: subject.trim(),
          heading: heading.trim() || `${emailKind} from KalaSetu`,
          message: messageText.trim(),
          ctaText: ctaText.trim() || undefined,
          ctaHref: resolvedHref || undefined,
          recipients,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send emails.');
      const summary = `Sent ${data.sentCount} ${emailKind.toLowerCase()} email(s)${
        data.failedCount ? ` (${data.failedCount} failed)` : ''
      }!`;
      setSendResult(summary);
      onMessage(summary);
    } catch (err: any) {
      setSendResult(err?.message || 'Email sending failed.');
    } finally {
      setSending(false);
    }
  };

  const buyersWithOrders = buyers.filter((b) => b.ordersCount > 0).length;
  const totalRevenue = buyers.reduce((s, b) => s + Number(b.totalSpentInr || 0), 0);

  return (
    <div className="space-y-4 text-xs">
      {/* KPI SUMMARY CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white rounded-2xl border border-zinc-200 p-4">
          <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#9C3D24]" /> Registered Buyers
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-1">{buyers.length}</div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4">
          <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" /> Buyers With Orders
          </div>
          <div className="text-2xl font-bold text-zinc-900 mt-1">{buyersWithOrders}</div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4">
          <div className="text-[11px] text-zinc-500">Total Buyer Spend</div>
          <div className="text-2xl font-bold text-[#9C3D24] mt-1">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4">
          <div className="text-[11px] text-zinc-500 flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-amber-600" /> Selected Buyers
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-1">{selectedEmails.length}</div>
        </div>
      </div>

      {/* FILTERS & ACTION BAR */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search buyer name, email, phone, city or district..."
              className="w-full pl-8 pr-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 focus:outline-none focus:border-[#9C3D24]"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadBuyers}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 font-semibold text-zinc-700"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <button
              type="button"
              onClick={() => {
                setSendResult('');
                setShowMailer((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9C3D24] text-white font-bold hover:bg-[#7D2E19]"
            >
              <Megaphone className="w-3.5 h-3.5" />
              Send Offers / Ads ({selectedEmails.length})
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <select
            value={stateFilter}
            onChange={(e) => setStateFilter(e.target.value)}
            className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
          >
            <option value="ALL">All States</option>
            {availableStates.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            value={activityFilter}
            onChange={(e) => setActivityFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
          >
            <option value="ALL">All Activity</option>
            <option value="WITH_ORDERS">Has Orders</option>
            <option value="NO_ORDERS">No Orders Yet</option>
            <option value="HIGH_SPEND">High Spend (₹2,000+)</option>
          </select>

          <select
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
          >
            <option value="ALL">All Sources</option>
            <option value="SUPABASE">Supabase Profile</option>
            <option value="STORE">Direct Sign-Up</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
          >
            <option value="newest">Newest Joined</option>
            <option value="spend_desc">Highest Spend</option>
            <option value="orders_desc">Most Orders</option>
            <option value="name_asc">Name (A–Z)</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-zinc-500">
          <span>
            Showing <strong className="text-zinc-800">{filteredBuyers.length}</strong> of{' '}
            {buyers.length} registered buyers
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSelectAllFiltered}
              className="font-semibold text-[#9C3D24] hover:underline"
            >
              {allFilteredSelected ? 'Deselect Filtered' : `Select All Filtered (${filteredBuyers.length})`}
            </button>
            {selectedEmails.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedEmails([])}
                className="font-semibold text-zinc-600 hover:underline"
              >
                Clear Selection
              </button>
            )}
          </div>
        </div>
      </div>

      {/* OFFER / ADVERTISEMENT EMAIL COMPOSER */}
      {showMailer && (
        <form
          onSubmit={handleSendEmails}
          className="bg-amber-50/70 rounded-2xl border-2 border-amber-400 p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
                <Megaphone className="w-4 h-4 text-[#9C3D24]" /> Send Offer / Advertisement Email
              </h3>
              <p className="text-[11px] text-zinc-600">
                Select one of your configured Ads/Offers or write a custom promotional email for the selected buyers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMailer(false)}
              className="p-1 rounded-lg hover:bg-amber-100 text-zinc-600"
              aria-label="Close mailer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Selected Recipient Chips */}
          <div className="space-y-1">
            <div className="text-[11px] font-semibold text-zinc-700">
              Recipients ({selectedEmails.length})
            </div>
            {selectedEmails.length === 0 ? (
              <div className="text-[11px] text-amber-800 bg-white border border-amber-200 rounded-xl px-3 py-2">
                Select one or more buyers from the table below (or click &ldquo;Select All Filtered&rdquo;).
              </div>
            ) : (
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2 rounded-xl bg-white border border-amber-200">
                {selectedEmails.map((em) => (
                  <span
                    key={em}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-100 border border-zinc-200 text-[11px]"
                  >
                    {em}
                    <button
                      type="button"
                      onClick={() => toggleSelect(em)}
                      className="text-zinc-500 hover:text-red-600"
                      aria-label={`Remove ${em}`}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-zinc-700">Choose Existing Offer / Ad Template</label>
              <select
                value={selectedAdId}
                onChange={(e) => applyAdTemplate(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-zinc-300"
              >
                <option value="">-- Custom Offer / Advertisement --</option>
                {ads.map((ad) => (
                  <option key={ad.id} value={ad.id}>
                    {ad.badge ? `[${ad.badge}] ` : ''}
                    {ad.title}
                    {ad.active ? ' (Active)' : ' (Paused)'}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="font-semibold text-zinc-700">Email Type</label>
              <select
                value={emailKind}
                onChange={(e) => setEmailKind(e.target.value as any)}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-zinc-300"
              >
                <option value="Offer">Special Offer / Discount</option>
                <option value="Advertisement">Product Advertisement</option>
                <option value="Announcement">Marketplace Announcement</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-zinc-700">Email Subject *</label>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Festive 15% Off Handloom Sarees!"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-zinc-300"
                required
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700">Banner Heading</label>
              <input
                value={heading}
                onChange={(e) => setHeading(e.target.value)}
                placeholder="Heading shown inside the email"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-zinc-300"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-zinc-700">Offer / Advertisement Message *</label>
            <textarea
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              rows={3}
              placeholder="Write your personalized offer details, coupon code, or featured craft announcement..."
              className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-zinc-300"
              required
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-zinc-700">Button Text (optional)</label>
              <input
                value={ctaText}
                onChange={(e) => setCtaText(e.target.value)}
                placeholder="Shop Now"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-zinc-300"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700">Button Link (optional)</label>
              <input
                value={ctaHref}
                onChange={(e) => setCtaHref(e.target.value)}
                placeholder="/explore"
                className="mt-1 w-full px-3 py-2 rounded-xl bg-white border border-zinc-300"
              />
            </div>
          </div>

          {sendResult && (
            <div className="p-2.5 rounded-xl bg-white border border-zinc-300 text-xs font-semibold text-zinc-800">
              {sendResult}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowMailer(false)}
              className="px-4 py-2 rounded-xl border border-zinc-300 bg-white font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sending || selectedEmails.length === 0}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#9C3D24] text-white font-bold hover:bg-[#7D2E19] disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? 'Sending Emails...' : `Send to ${selectedEmails.length} Buyer(s)`}
            </button>
          </div>
        </form>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-semibold">
          {error}
        </div>
      )}

      {/* BUYERS LIST (Desktop Table + Mobile Stacked Cards) */}
      <div className="bg-white rounded-2xl border border-zinc-200 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-zinc-500">Loading registered buyers...</div>
        ) : filteredBuyers.length === 0 ? (
          <div className="p-8 text-center text-zinc-500">
            No registered buyers matched your filters.
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-zinc-50 border-b border-zinc-200 text-[11px] uppercase tracking-wider text-zinc-500">
                  <tr>
                    <th className="p-3 w-10">
                      <button
                        type="button"
                        onClick={toggleSelectAllFiltered}
                        aria-label="Toggle select all"
                        className="text-zinc-600"
                      >
                        {allFilteredSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#9C3D24]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="p-3">Buyer</th>
                    <th className="p-3">Phone</th>
                    <th className="p-3">Location</th>
                    <th className="p-3">Orders</th>
                    <th className="p-3">Total Spend</th>
                    <th className="p-3">Joined</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {filteredBuyers.map((b) => {
                    const checked = selectedEmails.includes(b.email);
                    return (
                      <tr key={b.email} className={checked ? 'bg-amber-50/60' : 'hover:bg-zinc-50'}>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={() => toggleSelect(b.email)}
                            aria-label={`Select ${b.email}`}
                          >
                            {checked ? (
                              <CheckSquare className="w-4 h-4 text-[#9C3D24]" />
                            ) : (
                              <Square className="w-4 h-4 text-zinc-400" />
                            )}
                          </button>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-zinc-900">{b.name}</div>
                          <div className="text-[11px] text-zinc-500">{b.email}</div>
                        </td>
                        <td className="p-3 text-zinc-700">{b.mobile || '—'}</td>
                        <td className="p-3 text-zinc-700">
                          {[b.city, b.district, b.state].filter(Boolean).join(', ') || '—'}
                        </td>
                        <td className="p-3 font-semibold">{b.ordersCount}</td>
                        <td className="p-3 font-bold text-[#9C3D24]">
                          ₹{b.totalSpentInr.toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-zinc-500">
                          {b.joinedAt ? new Date(b.joinedAt).toLocaleDateString('en-IN') : '—'}
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => openSingleOffer(b)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 text-white hover:bg-[#9C3D24] font-semibold text-[11px]"
                          >
                            <Mail className="w-3 h-3" /> Send Offer
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Cards */}
            <div className="md:hidden divide-y divide-zinc-100">
              {filteredBuyers.map((b) => {
                const checked = selectedEmails.includes(b.email);
                return (
                  <div key={b.email} className={`p-3 space-y-2 ${checked ? 'bg-amber-50/60' : ''}`}>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => toggleSelect(b.email)}
                        className="flex items-start gap-2 text-left min-w-0"
                      >
                        {checked ? (
                          <CheckSquare className="w-4 h-4 text-[#9C3D24] shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-400 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="font-bold text-zinc-900 truncate">{b.name}</div>
                          <div className="text-[11px] text-zinc-500 truncate">{b.email}</div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => openSingleOffer(b)}
                        className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-[10px] font-semibold shrink-0"
                      >
                        Send Offer
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-zinc-600 pl-6">
                      <span>{b.mobile || 'No phone'}</span>
                      <span>{[b.city, b.state].filter(Boolean).join(', ') || 'No location'}</span>
                      <span className="font-semibold text-[#9C3D24]">
                        {b.ordersCount} orders · ₹{b.totalSpentInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
