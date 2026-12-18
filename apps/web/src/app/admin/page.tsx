'use client';

import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Download,
  Edit3,
  Gift,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Package,
  PanelLeftClose,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  ShoppingCart,
  Star,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ImageUploader } from '@/components/ImageUploader';
import { SkeletonImage } from '@/components/SkeletonImage';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { DEFAULT_SITE_SETTINGS, SiteSettingsConfig } from '@/lib/site-settings';
import { createClient } from '@/utils/supabase/client';

type AdminTab =
  | 'dashboard'
  | 'site-editor'
  | 'gallery'
  | 'gift-cards'
  | 'sellers'
  | 'messages'
  | 'products'
  | 'orders'
  | 'problems'
  | 'returns'
  | 'payouts'
  | 'payment-settings'
  | 'reviews';

export default function AdminConsolePage() {
  const { user, refreshMe, logout } = useApp();
  const supabase = createClient();

  // Admin Login Form state (Step 1: Email + Password -> Step 2: 3-min Redis Email OTP)
  const [adminEmail, setAdminEmail] = useState('rraghabbarik@gmail.com');
  const [adminPassword, setAdminPassword] = useState('');
  const [otpStep, setOtpStep] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [adminOtp, setAdminOtp] = useState('');
  const [adminSessionUser, setAdminSessionUser] = useState<any>(null);
  const [authError, setAuthError] = useState('');
  const [authMsg, setAuthMsg] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, []);
  const [refreshing, setRefreshing] = useState(false);
  const [sellers, setSellers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [orders, setOrders] = useState<any[]>([]);
  const [problems, setProblems] = useState<any[]>([]);
  const [returns, setReturns] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [giftCards, setGiftCards] = useState<any[]>([]);
  const [gcEmail, setGcEmail] = useState('');
  const [gcAmount, setGcAmount] = useState(500);
  const [gcMessage, setGcMessage] = useState('A gift from KalaSetu — Know the hands behind it.');
  const [reports, setReports] = useState<any>(null);
  const [siteSettings, setSiteSettings] = useState<SiteSettingsConfig>(DEFAULT_SITE_SETTINGS);
  const [paySettings, setPaySettings] = useState({
    onlineEnabled: true,
    codEnabled: true,
    razorpayKeyId: 'rzp_test_TxJ87ji7k95ncJ',
    razorpayKeySecret: 'sDn86f6zHqhRx7Fjg4TA1DD5',
    mode: 'TEST' as 'TEST' | 'LIVE',
  });
  const [savingPaySettings, setSavingPaySettings] = useState(false);
  const [priceDrafts, setPriceDrafts] = useState<Record<string, number>>({});
  const [adminReviews, setAdminReviews] = useState<any[]>([]);
  const [newRev, setNewRev] = useState({
    buyerName: '',
    location: 'Bhubaneswar, Odisha',
    productName: 'Sambalpuri Cotton Saree',
    rating: 5,
    comment: '',
  });
  const [search, setSearch] = useState('');
  const [sellerFilter, setSellerFilter] = useState('ALL');
  const [sellerDistrict, setSellerDistrict] = useState('ALL');
  const [sellerCategoryFilter, setSellerCategoryFilter] = useState('ALL');
  const [sellerSubcategoryFilter, setSellerSubcategoryFilter] = useState('ALL');
  const [sellerStateFilter, setSellerStateFilter] = useState('ALL');
  const [selectedSellerModal, setSelectedSellerModal] = useState<any>(null);
  const [selectedProductSellerId, setSelectedProductSellerId] = useState('ALL');
  const [sellerMessages, setSellerMessages] = useState<any[]>([]);
  const [msgSellerId, setMsgSellerId] = useState('');
  const [msgText, setMsgText] = useState('');
  const [editingCatIdx, setEditingCatIdx] = useState<number | null>(null);
  const [editingSlideIdx, setEditingSlideIdx] = useState<number | null>(null);
  const [galleryItems, setGalleryItems] = useState<any[]>([]);
  const [galleryFolder, setGalleryFolder] = useState<'admin' | 'icons' | 'logos'>('admin');
  const [galleryFilter, setGalleryFilter] = useState<string>('all');
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [newSubcatName, setNewSubcatName] = useState('');
  const [productFilter, setProductFilter] = useState('ALL');
  const [orderFilter, setOrderFilter] = useState('ALL');
  const [orderFromDate, setOrderFromDate] = useState('');
  const [orderToDate, setOrderToDate] = useState('');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState('ALL');
  const [selectedOrderModal, setSelectedOrderModal] = useState<any>(null);
  const [returnFilter, setReturnFilter] = useState('ALL');
  const [payoutFilter, setPayoutFilter] = useState('ALL');
  const [msg, setMsg] = useState('');

  const exportData = (
    format: 'excel' | 'word' | 'pdf' | 'csv',
    filenameBase: string,
    title: string,
    headers: string[],
    rows: any[][],
  ) => {
    const stamp = new Date().toISOString().slice(0, 10);
    const escHtml = (v: any) =>
      String(v ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    if (format === 'csv') {
      const escCsv = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const csv = [headers.map(escCsv).join(','), ...rows.map((r) => r.map(escCsv).join(','))].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${filenameBase}-${stamp}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const tableHtml = `
      <html><head><meta charset="utf-8"><title>${escHtml(title)}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; color: #18181b; }
        h2 { margin: 0 0 4px; color: #9C3D24; }
        p { margin: 0 0 14px; font-size: 12px; color: #52525b; }
        table { width: 100%; border-collapse: collapse; font-size: 11px; }
        th, td { border: 1px solid #d4d4d8; padding: 6px 8px; text-align: left; }
        th { background: #18181b; color: #fbbf24; font-weight: 700; }
        tr:nth-child(even) td { background: #fafafa; }
      </style></head><body>
      <h2>KalaSetu — ${escHtml(title)}</h2>
      <p>Generated on ${new Date().toLocaleString('en-IN')} · Total records: ${rows.length}</p>
      <table>
        <thead><tr>${headers.map((h) => `<th>${escHtml(h)}</th>`).join('')}</tr></thead>
        <tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${escHtml(c)}</td>`).join('')}</tr>`)
          .join('')}</tbody>
      </table></body></html>
    `;

    if (format === 'pdf') {
      const win = window.open('', '_blank', 'width=960,height=700');
      if (win) {
        win.document.open();
        win.document.write(tableHtml);
        win.document.close();
        win.focus();
        setTimeout(() => win.print(), 300);
      }
      return;
    }

    const mime =
      format === 'excel'
        ? 'application/vnd.ms-excel;charset=utf-8'
        : 'application/msword;charset=utf-8';
    const ext = format === 'excel' ? 'xls' : 'doc';
    const blob = new Blob(['\ufeff' + tableHtml], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenameBase}-${stamp}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const renderExportButtons = (
    filenameBase: string,
    title: string,
    headers: string[],
    rows: any[][],
  ) => (
    <div className="flex flex-wrap items-center gap-1.5">
      {(['pdf', 'excel', 'word', 'csv'] as const).map((fmt) => (
        <button
          key={fmt}
          type="button"
          onClick={() => exportData(fmt, filenameBase, title, headers, rows)}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold hover:bg-zinc-800 uppercase"
        >
          <Download className="w-3 h-3 text-amber-400" />
          {fmt === 'excel' ? 'Excel' : fmt === 'word' ? 'Word' : fmt.toUpperCase()}
        </button>
      ))}
    </div>
  );

  useEffect(() => {
    const saved = sessionStorage.getItem('kalasetu_admin_session');
    if (saved) {
      try {
        setAdminSessionUser(JSON.parse(saved));
      } catch {
        // ignore
      }
    }
    fetch('/api/admin-otp')
      .then((r) => r.json())
      .then((d) => {
        if (d.email) setAdminEmail(d.email);
        if (d.activeOtpTtl > 0) {
          setOtpStep(true);
          setOtpCountdown(d.activeOtpTtl);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (otpCountdown <= 0) return;
    const t = setInterval(() => setOtpCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [otpCountdown]);

  const activeAdmin =
    adminSessionUser ||
    (user && (user.role === 'ADMIN' || user.email?.toLowerCase() === adminEmail.toLowerCase())
      ? { ...user, role: 'ADMIN' }
      : null);

  const loadAll = async (silent = false) => {
    if (!activeAdmin) return;
    try {
      const [s, p, o, prob, r, pay, rep, site, gcs, sMsgs] = await Promise.all([
        apiFetch('/admin/sellers').catch(() => []),
        apiFetch('/admin/products').catch(() => []),
        apiFetch(`/admin/orders${search ? `?search=${encodeURIComponent(search)}` : ''}`).catch(() => []),
        apiFetch('/admin/orders?problemsOnly=true').catch(() => []),
        apiFetch('/admin/returns').catch(() => []),
        apiFetch('/admin/payouts').catch(() => []),
        apiFetch('/admin/reports').catch(() => null),
        apiFetch('/site-settings').catch(() => DEFAULT_SITE_SETTINGS),
        apiFetch('/admin/gift-cards').catch(() => []),
        apiFetch('/admin/seller-messages').catch(() => []),
      ]);
      fetch('/api/payment-settings?admin=1')
        .then((r) => (r.ok ? r.json() : null))
        .then((ps) => {
          if (ps) setPaySettings((prev) => ({ ...prev, ...ps }));
        })
        .catch(() => undefined);
      fetch('/api/reviews-store?admin=1', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((rv) => {
          if (Array.isArray(rv?.reviews)) setAdminReviews(rv.reviews);
        })
        .catch(() => undefined);
      setSellers(s);
      setProducts(p);
      setOrders(o);
      setProblems(prob);
      setReturns(r);
      setPayouts(pay);
      setReports(rep);
      setGiftCards(gcs);
      setSellerMessages(sMsgs);
      if (s.length > 0 && !msgSellerId) setMsgSellerId(s[0].id);
      if (!silent && site?.heroSlides) setSiteSettings(site);
    } catch {
      // ignore
    }
  };

  const loadGallery = async () => {
    setGalleryLoading(true);
    try {
      const res = await fetch('/api/gallery', { cache: 'no-store' });
      const data = await res.json();
      setGalleryItems(Array.isArray(data?.items) ? data.items : []);
    } catch {
      setGalleryItems([]);
    } finally {
      setGalleryLoading(false);
    }
  };

  useEffect(() => {
    loadAll(false);
    loadGallery();
    if (!activeAdmin) return;

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') loadAll(true);
    }, 6000);
    const onFocus = () => loadAll(true);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);

    const channel = supabase
      .channel('admin-live-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'sellers' }, () => loadAll(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, () => loadAll(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => loadAll(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'seller_orders' }, () => loadAll(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'returns' }, () => loadAll(true))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payouts' }, () => loadAll(true))
      .subscribe();

    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
      supabase.removeChannel(channel);
    };
  }, [user, adminSessionUser, search]);

  const parseSafeJson = async (res: Response) => {
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { error: text || res.statusText || 'Server error' };
    }
  };

  const handleSendAdminOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setAuthError('');
    setAuthMsg('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', email: adminEmail, password: adminPassword }),
      });
      const data = await parseSafeJson(res);
      if (!res.ok) throw new Error(data.error || 'Failed to send OTP.');
      setOtpStep(true);
      setOtpCountdown(data.expiresInSeconds || 180);
      setAuthMsg(data.message || `OTP sent to ${adminEmail}`);
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifyAdminOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify', otp: adminOtp }),
      });
      const data = await parseSafeJson(res);
      if (!res.ok) throw new Error(data.error || 'OTP verification failed.');

      sessionStorage.setItem('kalasetu_admin_session', JSON.stringify(data.admin));
      setAdminSessionUser(data.admin);
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  // STANDALONE ADMIN LOGIN GATE (/admin) — Shows configured email, sends 3-min Redis OTP
  if (!activeAdmin) {
    return (
      <div className="min-h-screen bg-[#121214] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#1C1C20] border border-[#2E2E34] rounded-3xl p-7 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold">KalaSetu Admin Portal</h1>
              <p className="text-xs text-zinc-400">Email OTP Verification (3-min expiry) · /admin</p>
            </div>
          </div>

          {!otpStep ? (
            <form onSubmit={handleSendAdminOtp} className="space-y-3 text-sm">
              <div>
                <label className="text-xs text-zinc-400">Admin Email</label>
                <input
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="rraghabbarik@gmail.com"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[#121214] border border-[#2E2E34] text-white focus:outline-none focus:border-amber-400"
                  required
                />
              </div>
              <div>
                <label className="text-xs text-zinc-400">Admin Password</label>
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[#121214] border border-[#2E2E34] text-white focus:outline-none focus:border-amber-400"
                  required
                />
              </div>

              {authError && (
                <div className="text-xs text-red-300 bg-red-950/60 border border-red-800/60 p-2.5 rounded-xl">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={authLoading}
                className="w-full py-3 rounded-xl bg-amber-500 text-black font-bold hover:bg-amber-400 transition"
              >
                {authLoading ? 'Sending Email OTP...' : 'Verify Password & Send Email OTP'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyAdminOtp} className="space-y-3 text-sm">
              {authMsg && (
                <div className="text-xs text-emerald-300 bg-emerald-950/60 border border-emerald-800/60 p-2.5 rounded-xl">
                  {authMsg}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="flex items-center gap-1">
                    <KeyRound className="w-3.5 h-3.5 text-amber-400" /> Enter 6-Digit Email OTP
                  </span>
                  <span className={otpCountdown > 0 ? 'text-amber-400 font-semibold' : 'text-red-400'}>
                    {otpCountdown > 0
                      ? `Expires in ${Math.floor(otpCountdown / 60)}:${String(otpCountdown % 60).padStart(2, '0')}`
                      : 'Expired'}
                  </span>
                </div>
                <input
                  value={adminOtp}
                  onChange={(e) => setAdminOtp(e.target.value)}
                  placeholder="6-digit OTP"
                  maxLength={6}
                  className="mt-1.5 w-full px-3.5 py-2.5 rounded-xl bg-[#121214] border border-[#2E2E34] text-white tracking-widest text-center text-lg font-bold focus:outline-none focus:border-amber-400"
                  required
                />
              </div>

              {authError && (
                <div className="text-xs text-red-300 bg-red-950/60 border border-red-800/60 p-2.5 rounded-xl">
                  {authError}
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleSendAdminOtp()}
                  className="px-4 py-3 rounded-xl border border-zinc-700 text-xs text-zinc-300 hover:border-amber-400"
                >
                  New OTP
                </button>
                <button
                  type="submit"
                  disabled={authLoading || otpCountdown === 0}
                  className="flex-1 py-3 rounded-xl bg-amber-500 text-black font-bold hover:bg-amber-400 transition disabled:opacity-50"
                >
                  {authLoading ? 'Verifying...' : 'Verify OTP & Enter Admin'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    );
  }

  const verifySeller = async (id: string, status: 'VERIFIED' | 'REJECTED') => {
    const target = sellers.find((s) => s.id === id);
    await apiFetch(`/admin/sellers/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        userId: target?.userId || target?.user_id,
        email: target?.email,
        shopName: target?.shopName,
        makerName: target?.makerName,
      }),
    });
    setMsg(`Seller updated to ${status}.`);
    loadAll();
  };

  const approveProduct = async (id: string, status: 'APPROVED' | 'REJECTED', priceInr?: number) => {
    await apiFetch(`/admin/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        checkedBy: activeAdmin.name,
        ...(priceInr && priceInr > 0 ? { priceInr } : {}),
      }),
    });
    setMsg(
      status === 'APPROVED' && priceInr
        ? `Product & Making Story published at ₹${priceInr.toLocaleString('en-IN')}!`
        : `Product & Making Story marked ${status}.`,
    );
    loadAll();
  };

  const updateReturn = async (id: string, status: string) => {
    await apiFetch(`/admin/returns/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setMsg(`Return updated to ${status}.`);
    loadAll();
  };

  const paySeller = async (id: string) => {
    await apiFetch(`/admin/payouts/${id}/pay`, {
      method: 'PATCH',
      body: JSON.stringify({ bankReference: `TEST-NEFT-${Date.now().toString().slice(-6)}` }),
    });
    setMsg('Payout marked PAID with test bank reference.');
    loadAll();
  };

  const saveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/site-settings', {
        method: 'PATCH',
        body: JSON.stringify(siteSettings),
      });
      setMsg('Public storefront updated! Changes are live on Home.');
    } catch (err: any) {
      setMsg(err?.message || 'Failed to save public storefront settings.');
    }
  };

  const navItems: Array<{ key: AdminTab; label: string; icon: any }> = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'site-editor', label: 'Public Site Editor', icon: Edit3 },
    { key: 'gallery', label: 'Media Gallery', icon: ImageIcon },
    { key: 'gift-cards', label: 'Gift Cards', icon: Gift },
    { key: 'sellers', label: 'Verify Sellers', icon: ShieldCheck },
    { key: 'messages', label: 'Message Sellers', icon: MessageSquare },
    { key: 'products', label: 'Approve Stories', icon: ClipboardCheck },
    { key: 'orders', label: 'All Orders', icon: Package },
    { key: 'problems', label: `Problems (${problems.length})`, icon: AlertTriangle },
    { key: 'returns', label: 'Returns & Refunds', icon: RotateCcw },
    { key: 'payouts', label: 'Payouts', icon: Wallet },
    { key: 'reviews', label: 'Buyer Reviews', icon: Star },
    { key: 'payment-settings', label: 'Payment Controls', icon: CreditCard },
  ];

  const gmv = reports?.summary?.gmvInr ?? 6210;
  const totalOrders = orders.length;
  const verifiedSellers = sellers.filter((s) => s.status === 'VERIFIED').length;
  const approvedProducts = products.filter((p) => p.status === 'APPROVED').length;

  const activeNav = navItems.find((n) => n.key === tab) || navItems[0];
  const ActiveSectionIcon = activeNav.icon;
  const sectionSubtitles: Record<AdminTab, string> = {
    dashboard: 'Live marketplace overview, revenue, and artisan activity',
    'site-editor': 'Compact editor for hero slides, categories, and storefront banners',
    gallery: 'Upload and manage Images, Icons, and Logos in Supabase Storage',
    'gift-cards': 'Issue and track KalaSetu buyer gift cards',
    sellers: 'Review artisan applications, bank/GST details, and verify sellers',
    messages: 'Send direct announcements and verification notes to sellers',
    products: 'Inspect submitted crafts and Making Stories before publishing',
    orders: 'Monitor all buyer orders and split seller sub-orders',
    problems: 'Resolve delayed, disputed, or flagged seller orders',
    returns: 'Review buyer return requests and process refunds',
    payouts: 'Manage artisan settlements and bank payout releases',
    reviews: 'Approve, hide, feature on Home, or delete buyer product reviews',
    'payment-settings': 'Control Razorpay online payments, API keys, and Cash on Delivery',
  };

  return (
    <div className="min-h-screen flex bg-[#F5F6F8] text-zinc-900 overflow-x-hidden">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/40 z-20 md:hidden"
        />
      )}
      {/* COLLAPSIBLE FIXED DARK SIDEBAR */}
      <aside
        className={`fixed top-0 left-0 h-screen z-30 overflow-y-auto bg-[#121214] text-zinc-300 flex flex-col justify-between transition-all duration-300 ${
          sidebarOpen ? 'w-60' : 'w-[72px]'
        }`}
      >
        <div>
          {sidebarOpen ? (
            <div className="h-16 px-4 flex items-center justify-between border-b border-zinc-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg bg-amber-500 text-black font-extrabold flex items-center justify-center text-sm shrink-0">
                  KS
                </div>
                <div className="truncate">
                  <div className="font-bold text-white text-sm leading-none">KalaSetu</div>
                  <div className="text-[10px] text-amber-400 mt-0.5">Admin Console</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                title="Close sidebar"
                aria-label="Close sidebar"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#232328]"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="h-16 flex items-center justify-center border-b border-zinc-800">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                title="Open sidebar (KalaSetu)"
                aria-label="Open sidebar"
                className="w-10 h-10 rounded-xl bg-amber-500 text-black font-extrabold flex items-center justify-center text-sm hover:bg-amber-400 shadow-sm"
              >
                KS
              </button>
            </div>
          )}

          <nav className="p-3 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setTab(item.key)}
                  title={item.label}
                  className={`w-full flex items-center ${
                    sidebarOpen ? 'gap-2.5 px-3' : 'justify-center px-2'
                  } py-2.5 rounded-xl text-xs font-medium transition ${
                    active
                      ? 'bg-[#232328] text-amber-400 font-semibold'
                      : 'text-zinc-400 hover:bg-[#1C1C20] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {sidebarOpen && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-3 border-t border-zinc-800 space-y-2">
          {sidebarOpen && (
            <div className="px-1 text-xs text-white font-semibold truncate">{activeAdmin.name}</div>
          )}
          <button
            onClick={() => {
              sessionStorage.removeItem('kalasetu_admin_session');
              setAdminSessionUser(null);
              logout();
            }}
            title="Sign Out"
            className={`w-full flex items-center ${
              sidebarOpen ? 'gap-2 px-3' : 'justify-center px-2'
            } py-2 rounded-xl bg-[#1C1C20] hover:bg-zinc-800 text-xs text-zinc-300`}
          >
            <LogOut className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            {sidebarOpen && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          sidebarOpen ? 'ml-[72px] md:ml-60' : 'ml-[72px]'
        }`}
      >
        {/* SECTION HEADER BAR (shown for every section) */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-zinc-200 px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-700 flex items-center justify-center shrink-0">
              <ActiveSectionIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-zinc-900 truncate">{activeNav.label}</h2>
              <p className="text-[11px] text-zinc-500 truncate">{sectionSubtitles[tab]}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                setRefreshing(true);
                await loadAll();
                setTimeout(() => setRefreshing(false), 350);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-xs font-semibold text-zinc-700"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
              {activeAdmin.name}
            </span>
          </div>
        </header>

        <div className="p-6 space-y-5 overflow-y-auto">
          {msg && (
            <div className="ks-save-toast p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2 shadow-xs">
              <span className="inline-flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                {msg}
              </span>
              <button onClick={() => setMsg('')} className="underline">Dismiss</button>
            </div>
          )}

          {/* DASHBOARD TAB (matches Image 2 Quantro layout) */}
          {tab === 'dashboard' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-2xl font-bold">Sales &amp; Craft Dashboard</h1>
                  <p className="text-xs text-zinc-500">
                    Track marketplace revenue, Making Story approvals, and artisan payouts.
                  </p>
                </div>
                <button
                  onClick={() => setTab('site-editor')}
                  className="px-4 py-2 rounded-xl bg-[#18181B] text-white text-xs font-semibold hover:bg-zinc-800"
                >
                  + Edit Public Storefront
                </button>
              </div>

              {/* 4 KPI CARDS (1st dark, 3 white) */}
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-[#18181B] text-white p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span>Total GMV</span>
                    <Wallet className="w-4 h-4 text-amber-400" />
                  </div>
                  <div className="text-2xl font-bold">₹{gmv.toLocaleString('en-IN')}</div>
                  <div className="text-[11px] text-emerald-400">+12.5% from last month</div>
                </div>

                <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>Total Seller Parcels</span>
                    <ShoppingCart className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-bold">{totalOrders}</div>
                  <div className="text-[11px] text-emerald-600">Split per seller automatically</div>
                </div>

                <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>Verified Sellers</span>
                    <Users className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-bold">{verifiedSellers}</div>
                  <div className="text-[11px] text-emerald-600">Odisha weavers &amp; artisans</div>
                </div>

                <div className="rounded-2xl bg-white border border-zinc-200 p-5 space-y-3">
                  <div className="flex items-center justify-between text-xs text-zinc-500">
                    <span>Approved Stories</span>
                    <TrendingUp className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="text-2xl font-bold">{approvedProducts}</div>
                  <div className="text-[11px] text-emerald-600">100% field-checked</div>
                </div>
              </div>

              {/* CHARTS ROW */}
              <div className="grid lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="font-bold text-sm">Revenue Overview</h2>
                      <p className="text-[11px] text-zinc-500">15% platform commission + 0.5% TCS</p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#18181B] text-white text-[11px] font-semibold">
                      This month
                    </span>
                  </div>
                  <svg viewBox="0 0 600 170" className="w-full h-44">
                    <defs>
                      <linearGradient id="amberGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path
                      d="M0 140 Q 80 110, 150 120 T 300 75 T 450 95 T 600 35 L 600 170 L 0 170 Z"
                      fill="url(#amberGrad)"
                    />
                    <path
                      d="M0 140 Q 80 110, 150 120 T 300 75 T 450 95 T 600 35"
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="3"
                    />
                  </svg>
                </div>

                <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
                  <h2 className="font-bold text-sm">Sales by Craft Category</h2>
                  <div className="flex items-center gap-4">
                    <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0">
                      <circle cx="60" cy="60" r="44" fill="none" stroke="#e4e4e7" strokeWidth="16" />
                      <circle
                        cx="60"
                        cy="60"
                        r="44"
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="16"
                        strokeDasharray="130 276"
                      />
                      <circle
                        cx="60"
                        cy="60"
                        r="44"
                        fill="none"
                        stroke="#18181b"
                        strokeWidth="16"
                        strokeDasharray="70 276"
                        strokeDashoffset="-130"
                      />
                    </svg>
                    <div className="text-xs space-y-1.5">
                      <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Handloom 48%</div>
                      <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-zinc-900" /> Pattachitra 28%</div>
                      <div className="flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-zinc-300" /> Dokra 24%</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* LIVE PRODUCTS IN SMALL BOXES */}
              <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-sm">Live Products ({products.length})</h2>
                  <button
                    onClick={() => setTab('products')}
                    className="text-xs font-semibold text-amber-700 hover:underline"
                  >
                    Manage All →
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {products.map((p) => (
                    <div key={p.id} className="rounded-xl border border-zinc-200 bg-zinc-50 overflow-hidden flex flex-col">
                      <SkeletonImage
                        src={p.images?.[0]}
                        alt={p.name}
                        containerClassName="relative w-full h-24 overflow-hidden bg-white"
                        className="w-full h-24 object-cover"
                        fallbackLabel={p.name.replace('[SAMPLE] ', '')}
                      />
                      <div className="p-2.5 space-y-1 text-[11px] flex-1 flex flex-col justify-between">
                        <div className="font-semibold line-clamp-1">{p.name.replace('[SAMPLE] ', '')}</div>
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-zinc-900">₹{p.priceInr}</span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                              p.status === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {p.status === 'APPROVED' ? 'LIVE' : 'PENDING'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* PUBLIC SITE EDITOR TAB (Compact Small Boxes) */}
          {tab === 'site-editor' && (
            <form onSubmit={saveSiteSettings} className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">Public Site Editor</h2>
                  <p className="text-[11px] text-zinc-500">
                    Edit storefront boxes, hero slides, and categories. Click Save &amp; Publish when done.
                  </p>
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-black text-xs font-bold hover:bg-amber-400"
                >
                  <Save className="w-4 h-4" /> Save &amp; Publish
                </button>
              </div>

              {/* Compact Top Boxes: Announcement + Promo Banner */}
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                  <label className="font-semibold text-zinc-700">Announcement Bar</label>
                  <input
                    value={siteSettings.announcementText}
                    onChange={(e) => setSiteSettings({ ...siteSettings, announcementText: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                  />
                </div>
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                  <label className="font-semibold text-zinc-700">Promo Banner Title</label>
                  <input
                    value={siteSettings.promoTitle}
                    onChange={(e) => setSiteSettings({ ...siteSettings, promoTitle: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                  />
                </div>
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                  <label className="font-semibold text-zinc-700">Promo Banner Subtitle</label>
                  <input
                    value={siteSettings.promoSubtitle}
                    onChange={(e) => setSiteSettings({ ...siteSettings, promoSubtitle: e.target.value })}
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                  />
                </div>
              </div>

              {/* Compact Small Boxes for Hero Slides */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Hero Slides ({siteSettings.heroSlides.length})
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = siteSettings.heroSlides.length;
                      setSiteSettings({
                        ...siteSettings,
                        heroSlides: [
                          ...siteSettings.heroSlides,
                          {
                            eyebrow: 'Handcrafted',
                            title: 'New Hero Slide',
                            subtitle: 'Authentic Odisha crafts.',
                            image: '',
                            ctaText: 'Browse Collection',
                            ctaHref: '/explore',
                          },
                        ],
                      });
                      setEditingSlideIdx(nextIdx);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold"
                  >
                    + Add Slide
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {siteSettings.heroSlides.map((sl, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl bg-zinc-50 border border-zinc-200 p-2.5 flex flex-col justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 font-bold text-[10px]">
                          Slide #{idx + 1}
                        </span>
                        <span className="text-[10px] text-zinc-500 truncate max-w-[110px]">
                          {sl.eyebrow}
                        </span>
                      </div>
                      <div className="h-20 rounded-lg overflow-hidden bg-white border border-zinc-200">
                        <SkeletonImage src={sl.image} alt={sl.title} fallbackLabel="Hero Slide" />
                      </div>
                      <div className="font-bold truncate">{sl.title}</div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingSlideIdx(editingSlideIdx === idx ? null : idx)}
                          className="flex-1 py-1 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold"
                        >
                          {editingSlideIdx === idx ? 'Done' : 'Edit'}
                        </button>
                        {siteSettings.heroSlides.length > 1 && (
                          <button
                            type="button"
                            onClick={() => {
                              setSiteSettings({
                                ...siteSettings,
                                heroSlides: siteSettings.heroSlides.filter((_, i) => i !== idx),
                              });
                              if (editingSlideIdx === idx) setEditingSlideIdx(null);
                            }}
                            className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[11px]"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {editingSlideIdx !== null && siteSettings.heroSlides[editingSlideIdx] && (
                  <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 grid sm:grid-cols-2 gap-3 text-xs">
                    <div className="sm:col-span-2 font-bold text-zinc-800">
                      Editing Slide #{editingSlideIdx + 1}
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Eyebrow Text</label>
                      <input
                        value={siteSettings.heroSlides[editingSlideIdx].eyebrow}
                        onChange={(e) => {
                          const next = [...siteSettings.heroSlides];
                          next[editingSlideIdx] = { ...next[editingSlideIdx], eyebrow: e.target.value };
                          setSiteSettings({ ...siteSettings, heroSlides: next });
                        }}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Slide Headline</label>
                      <input
                        value={siteSettings.heroSlides[editingSlideIdx].title}
                        onChange={(e) => {
                          const next = [...siteSettings.heroSlides];
                          next[editingSlideIdx] = { ...next[editingSlideIdx], title: e.target.value };
                          setSiteSettings({ ...siteSettings, heroSlides: next });
                        }}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <ImageUploader
                        folder="admin"
                        label="Slide Image (Upload, Choose from Gallery, or Paste URL)"
                        value={siteSettings.heroSlides[editingSlideIdx].image}
                        onChange={(url) => {
                          const next = [...siteSettings.heroSlides];
                          next[editingSlideIdx] = { ...next[editingSlideIdx], image: url };
                          setSiteSettings({ ...siteSettings, heroSlides: next });
                        }}
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Button Text</label>
                      <input
                        value={siteSettings.heroSlides[editingSlideIdx].ctaText}
                        onChange={(e) => {
                          const next = [...siteSettings.heroSlides];
                          next[editingSlideIdx] = { ...next[editingSlideIdx], ctaText: e.target.value };
                          setSiteSettings({ ...siteSettings, heroSlides: next });
                        }}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Button Link</label>
                      <input
                        value={siteSettings.heroSlides[editingSlideIdx].ctaHref}
                        onChange={(e) => {
                          const next = [...siteSettings.heroSlides];
                          next[editingSlideIdx] = { ...next[editingSlideIdx], ctaHref: e.target.value };
                          setSiteSettings({ ...siteSettings, heroSlides: next });
                        }}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="font-semibold text-zinc-700">Slide Subtitle</label>
                      <textarea
                        value={siteSettings.heroSlides[editingSlideIdx].subtitle}
                        onChange={(e) => {
                          const next = [...siteSettings.heroSlides];
                          next[editingSlideIdx] = { ...next[editingSlideIdx], subtitle: e.target.value };
                          setSiteSettings({ ...siteSettings, heroSlides: next });
                        }}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                        rows={2}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="text-xs font-bold uppercase tracking-wider text-zinc-500">
                    Featured Categories (Scalloped Cards on Home)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx = siteSettings.featuredCategories.length;
                      setSiteSettings({
                        ...siteSettings,
                        featuredCategories: [
                          ...siteSettings.featuredCategories,
                          {
                            slug: `craft-${Date.now().toString().slice(-4)}`,
                            label: 'New Craft Category',
                            image: '',
                            gradientFrom: '#D99473',
                            gradientTo: '#7A3E24',
                            tall: false,
                            subcategories: [],
                          },
                        ],
                      });
                      setEditingCatIdx(nextIdx);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold"
                  >
                    + Add Category
                  </button>
                </div>

                {/* Small Compact Category Boxes with 1st/2nd/3rd Reorder, Edit & Delete */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                  {siteSettings.featuredCategories.map((cat, idx) => (
                    <div
                      key={`${cat.slug}-${idx}`}
                      className="rounded-xl bg-zinc-50 border border-zinc-200 p-2.5 flex flex-col justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 font-bold text-[10px]">
                          #{idx + 1}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            title="Move earlier"
                            onClick={() => {
                              if (idx === 0) return;
                              const next = [...siteSettings.featuredCategories];
                              [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                              setSiteSettings({ ...siteSettings, featuredCategories: next });
                              if (editingCatIdx === idx) setEditingCatIdx(idx - 1);
                              else if (editingCatIdx === idx - 1) setEditingCatIdx(idx);
                            }}
                            className="px-1.5 py-0.5 rounded border border-zinc-300 bg-white text-[10px] font-bold disabled:opacity-30"
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            disabled={idx === siteSettings.featuredCategories.length - 1}
                            title="Move later"
                            onClick={() => {
                              if (idx === siteSettings.featuredCategories.length - 1) return;
                              const next = [...siteSettings.featuredCategories];
                              [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                              setSiteSettings({ ...siteSettings, featuredCategories: next });
                              if (editingCatIdx === idx) setEditingCatIdx(idx + 1);
                              else if (editingCatIdx === idx + 1) setEditingCatIdx(idx);
                            }}
                            className="px-1.5 py-0.5 rounded border border-zinc-300 bg-white text-[10px] font-bold disabled:opacity-30"
                          >
                            →
                          </button>
                        </div>
                      </div>
                      <div className="h-20 rounded-lg overflow-hidden bg-white border border-zinc-200 flex items-center justify-center p-1.5">
                        <img
                          src={cat.image}
                          alt={cat.label}
                          className="w-16 h-16 object-cover rounded-lg shadow-xs"
                        />
                      </div>
                      <div>
                        <div className="font-bold truncate">{cat.label}</div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          {cat.subcategories?.length || 0} subcategories
                        </div>
                      </div>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatIdx(editingCatIdx === idx ? null : idx);
                            setNewSubcatName('');
                          }}
                          className="flex-1 py-1 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold"
                        >
                          {editingCatIdx === idx ? 'Done' : 'Edit'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSiteSettings({
                              ...siteSettings,
                              featuredCategories: siteSettings.featuredCategories.filter(
                                (_, i) => i !== idx,
                              ),
                            });
                            if (editingCatIdx === idx) setEditingCatIdx(null);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[11px]"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Inline Edit Panel for Selected Category Box */}
                {editingCatIdx !== null && siteSettings.featuredCategories[editingCatIdx] && (
                  <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200 grid sm:grid-cols-4 gap-3 text-xs items-end">
                    <div>
                      <label className="font-semibold text-zinc-700">Category Name</label>
                      <input
                        value={siteSettings.featuredCategories[editingCatIdx].label}
                        onChange={(e) => {
                          const next = [...siteSettings.featuredCategories];
                          next[editingCatIdx] = { ...next[editingCatIdx], label: e.target.value };
                          setSiteSettings({ ...siteSettings, featuredCategories: next });
                        }}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Slug</label>
                      <input
                        value={siteSettings.featuredCategories[editingCatIdx].slug}
                        onChange={(e) => {
                          const next = [...siteSettings.featuredCategories];
                          next[editingCatIdx] = { ...next[editingCatIdx], slug: e.target.value };
                          setSiteSettings({ ...siteSettings, featuredCategories: next });
                        }}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <ImageUploader
                        folder="admin"
                        label="Category Image"
                        value={siteSettings.featuredCategories[editingCatIdx].image}
                        onChange={(url) => {
                          const next = [...siteSettings.featuredCategories];
                          next[editingCatIdx] = { ...next[editingCatIdx], image: url };
                          setSiteSettings({ ...siteSettings, featuredCategories: next });
                        }}
                      />
                    </div>
                    <div className="flex items-center gap-2 sm:col-span-4">
                      <span className="text-zinc-600 font-semibold">Colors:</span>
                      <input
                        type="color"
                        value={siteSettings.featuredCategories[editingCatIdx].gradientFrom}
                        onChange={(e) => {
                          const next = [...siteSettings.featuredCategories];
                          next[editingCatIdx] = {
                            ...next[editingCatIdx],
                            gradientFrom: e.target.value,
                          };
                          setSiteSettings({ ...siteSettings, featuredCategories: next });
                        }}
                        className="w-8 h-8 rounded border border-zinc-300"
                      />
                      <input
                        type="color"
                        value={siteSettings.featuredCategories[editingCatIdx].gradientTo}
                        onChange={(e) => {
                          const next = [...siteSettings.featuredCategories];
                          next[editingCatIdx] = {
                            ...next[editingCatIdx],
                            gradientTo: e.target.value,
                          };
                          setSiteSettings({ ...siteSettings, featuredCategories: next });
                        }}
                        className="w-8 h-8 rounded border border-zinc-300"
                      />
                      <label className="flex items-center gap-1.5 ml-2">
                        <input
                          type="checkbox"
                          checked={Boolean(siteSettings.featuredCategories[editingCatIdx].tall)}
                          onChange={(e) => {
                            const next = [...siteSettings.featuredCategories];
                            next[editingCatIdx] = {
                              ...next[editingCatIdx],
                              tall: e.target.checked,
                            };
                            setSiteSettings({ ...siteSettings, featuredCategories: next });
                          }}
                        />
                        Tall Center Card
                      </label>
                    </div>
                    <div className="sm:col-span-4 border-t border-amber-200/80 pt-3 space-y-2">
                      <div className="font-semibold text-zinc-800">
                        Subcategories inside &ldquo;{siteSettings.featuredCategories[editingCatIdx].label}&rdquo;
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(siteSettings.featuredCategories[editingCatIdx].subcategories || []).map(
                          (sub, sIdx) => (
                            <span
                              key={`${sub.slug}-${sIdx}`}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-amber-300 text-[11px] font-medium"
                            >
                              {sub.label}
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...siteSettings.featuredCategories];
                                  const currentSubs = next[editingCatIdx].subcategories || [];
                                  next[editingCatIdx] = {
                                    ...next[editingCatIdx],
                                    subcategories: currentSubs.filter((_, i) => i !== sIdx),
                                  };
                                  setSiteSettings({ ...siteSettings, featuredCategories: next });
                                }}
                                className="text-red-600 font-bold hover:text-red-800"
                              >
                                ×
                              </button>
                            </span>
                          ),
                        )}
                      </div>
                      <div className="flex gap-2 max-w-md">
                        <input
                          value={newSubcatName}
                          onChange={(e) => setNewSubcatName(e.target.value)}
                          placeholder="Add subcategory (e.g. Sambalpuri Ikat)"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-zinc-300 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const label = newSubcatName.trim();
                            if (!label) return;
                            const slug = label
                              .toLowerCase()
                              .replace(/[^a-z0-9]+/g, '-')
                              .replace(/(^-|-$)/g, '');
                            const next = [...siteSettings.featuredCategories];
                            const currentSubs = next[editingCatIdx].subcategories || [];
                            next[editingCatIdx] = {
                              ...next[editingCatIdx],
                              subcategories: [...currentSubs, { slug: slug || `sub-${Date.now()}`, label }],
                            };
                            setSiteSettings({ ...siteSettings, featuredCategories: next });
                            setNewSubcatName('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white font-semibold text-[11px]"
                        >
                          + Add Subcategory
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end border-t border-zinc-200">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 text-black text-xs font-bold hover:bg-amber-400"
                >
                  <Save className="w-4 h-4" /> Save &amp; Publish Changes
                </button>
              </div>
            </form>
          )}

          {/* ADMIN MEDIA GALLERY TAB (Images, Icons, Logos stored in Supabase Storage) */}
          {tab === 'gallery' && (
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Supabase Media Gallery</h2>
                  <p className="text-[11px] text-zinc-500">
                    Upload Images, Icons, and Logos here so you can reuse them anywhere in Public Site Editor &amp; Products.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={galleryFolder}
                    onChange={(e) => setGalleryFolder(e.target.value as 'admin' | 'icons' | 'logos')}
                    className="px-2.5 py-2 rounded-xl border border-zinc-300 bg-zinc-50 text-xs font-semibold"
                  >
                    <option value="admin">Folder: Images</option>
                    <option value="icons">Folder: Icons</option>
                    <option value="logos">Folder: Logos</option>
                  </select>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold cursor-pointer hover:bg-[#7D2E19]">
                    <span>+ Upload File</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const fd = new FormData();
                        fd.append('file', file);
                        fd.append('folder', galleryFolder);
                        const res = await fetch('/api/gallery', { method: 'POST', body: fd });
                        const data = await res.json();
                        if (res.ok && data?.ok) {
                          setMsg(`Uploaded to ${galleryFolder} gallery!`);
                          loadGallery();
                        } else {
                          setMsg(data?.error || 'Gallery upload failed');
                        }
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 text-xs">
                {[
                  ['all', 'All'],
                  ['admin', 'Images'],
                  ['icons', 'Icons'],
                  ['logos', 'Logos'],
                ].map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setGalleryFilter(k)}
                    className={`px-3 py-1 rounded-full font-semibold border ${
                      galleryFilter === k
                        ? 'bg-zinc-900 text-white border-zinc-900'
                        : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {galleryLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="h-28 rounded-xl bg-zinc-100 animate-pulse" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                  {(galleryFilter === 'all'
                    ? galleryItems
                    : galleryItems.filter((it) => it.folder === galleryFilter)
                  ).map((item) => (
                    <div
                      key={item.path}
                      className="rounded-xl border border-zinc-200 bg-zinc-50 p-2 flex flex-col justify-between gap-1.5 text-[11px]"
                    >
                      <div className="h-20 rounded-lg overflow-hidden bg-white border border-zinc-200">
                        <SkeletonImage src={item.url} alt={item.name} />
                      </div>
                      <div className="truncate font-medium text-zinc-700" title={item.name}>
                        {item.folder} · {item.name}
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(item.url);
                            setMsg('Image URL copied to clipboard!');
                          }}
                          className="flex-1 py-1 rounded-lg bg-zinc-900 text-white text-[10px] font-semibold"
                        >
                          Copy URL
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(`/api/gallery?path=${encodeURIComponent(item.path)}`, {
                              method: 'DELETE',
                            });
                            loadGallery();
                          }}
                          className="px-2 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[10px]"
                        >
                          Del
                        </button>
                      </div>
                    </div>
                  ))}
                  {galleryItems.length === 0 && (
                    <div className="col-span-full py-10 text-center text-xs text-zinc-500">
                      No media uploaded to Supabase Storage yet. Upload your first image, icon, or logo above.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* GIFT CARDS TAB */}
          {tab === 'gift-cards' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const created = await apiFetch('/admin/gift-cards', {
                    method: 'POST',
                    body: JSON.stringify({
                      recipientEmail: gcEmail,
                      amountInr: Number(gcAmount),
                      message: gcMessage,
                    }),
                  });
                  setMsg(`Gift Card ${created.code} (₹${created.amount_inr}) sent to ${created.recipient_email}!`);
                  setGcEmail('');
                  loadAll();
                }}
                className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-4"
              >
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <Gift className="w-5 h-5 text-amber-500" /> Send Gift Card to Buyer
                </h2>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="font-semibold text-zinc-700">Buyer Email *</label>
                    <input
                      type="email"
                      value={gcEmail}
                      onChange={(e) => setGcEmail(e.target.value)}
                      placeholder="buyer@example.com"
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-zinc-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Gift Card Amount (₹) *</label>
                    <input
                      type="number"
                      min={50}
                      value={gcAmount}
                      onChange={(e) => setGcAmount(Number(e.target.value))}
                      placeholder="Amount ₹"
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-zinc-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Personal Message</label>
                    <input
                      value={gcMessage}
                      onChange={(e) => setGcMessage(e.target.value)}
                      placeholder="Personal message"
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl border border-zinc-300"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-500 text-black text-xs font-bold hover:bg-amber-400"
                >
                  Generate &amp; Send Gift Card
                </button>
              </form>

              <div className="space-y-2.5">
                {giftCards.map((gc) => (
                  <div key={gc.id} className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <code className="font-bold text-sm text-amber-700">{gc.code}</code>
                      <div className="text-zinc-500">To: {gc.recipient_email} · {gc.message}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-sm">₹{gc.amount_inr}</div>
                      <span className="px-2 py-0.5 rounded-full bg-zinc-100 font-semibold">{gc.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* VERIFY SELLERS (with Status + District + Search Filter Toolbar) */}
          {tab === 'sellers' && (() => {
            const selectedCatObj = siteSettings.featuredCategories.find(
              (c) => c.slug === sellerCategoryFilter || c.label === sellerCategoryFilter,
            );
            const subOptions = selectedCatObj?.subcategories || [];
            const uniqueDistricts = Array.from(new Set(sellers.map((s) => s.district).filter(Boolean)));
            const uniqueStates = Array.from(new Set(sellers.map((s) => s.state).filter(Boolean)));
            const filteredSellers = sellers
              .filter((s) => sellerFilter === 'ALL' || s.status === sellerFilter)
              .filter((s) => sellerDistrict === 'ALL' || s.district === sellerDistrict)
              .filter((s) => sellerStateFilter === 'ALL' || s.state === sellerStateFilter)
              .filter((s) => {
                if (sellerCategoryFilter === 'ALL') return true;
                const catStr = `${s.craftCategory || ''} ${s.craft_category || ''}`.toLowerCase();
                const catLabel = (selectedCatObj?.label || sellerCategoryFilter).toLowerCase();
                return catStr.includes(catLabel) || catStr.includes(sellerCategoryFilter.toLowerCase());
              })
              .filter((s) => {
                if (sellerSubcategoryFilter === 'ALL') return true;
                const catStr = `${s.craftCategory || ''} ${s.craft_category || ''}`.toLowerCase();
                return catStr.includes(sellerSubcategoryFilter.toLowerCase());
              })
              .filter(
                (s) =>
                  !search.trim() ||
                  s.shopName?.toLowerCase().includes(search.toLowerCase()) ||
                  s.makerName?.toLowerCase().includes(search.toLowerCase()) ||
                  s.email?.toLowerCase().includes(search.toLowerCase()) ||
                  s.phone?.toLowerCase().includes(search.toLowerCase()) ||
                  s.district?.toLowerCase().includes(search.toLowerCase()),
              );

            return (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2 text-xs font-semibold">
                    {['ALL', 'PENDING', 'VERIFIED', 'REJECTED'].map((st) => (
                      <button
                        key={st}
                        onClick={() => setSellerFilter(st)}
                        className={`px-3 py-1.5 rounded-xl border ${
                          sellerFilter === st
                            ? 'bg-[#18181B] text-amber-400 border-[#18181B]'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                  {renderExportButtons(
                    'kalasetu-sellers',
                    'Verified & Pending Sellers Report',
                    ['Shop Name', 'Maker Name', 'Email', 'Phone', 'Categories', 'Village', 'District', 'State', 'PIN', 'GSTIN', 'Bank Account', 'Account No', 'IFSC', 'UPI', 'Status'],
                    filteredSellers.map((s) => [
                      s.shopName,
                      s.makerName,
                      s.email || '',
                      s.phone || '',
                      s.craftCategory || '',
                      s.village,
                      s.district,
                      s.state,
                      s.pincode,
                      s.gstinOrEnrolment,
                      s.bankAccountName || '',
                      s.bankAccountNumber || '',
                      s.bankIfsc || '',
                      s.upiId || '',
                      s.status,
                    ]),
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                  <select
                    value={sellerCategoryFilter}
                    onChange={(e) => {
                      setSellerCategoryFilter(e.target.value);
                      setSellerSubcategoryFilter('ALL');
                    }}
                    className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50"
                  >
                    <option value="ALL">All Categories</option>
                    {siteSettings.featuredCategories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={sellerSubcategoryFilter}
                    onChange={(e) => setSellerSubcategoryFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50"
                  >
                    <option value="ALL">All Subcategories</option>
                    {subOptions.map((sub) => (
                      <option key={sub.slug} value={sub.label}>
                        {sub.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={sellerStateFilter}
                    onChange={(e) => setSellerStateFilter(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50"
                  >
                    <option value="ALL">All States</option>
                    {uniqueStates.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <select
                    value={sellerDistrict}
                    onChange={(e) => setSellerDistrict(e.target.value)}
                    className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50"
                  >
                    <option value="ALL">All Districts</option>
                    {uniqueDistricts.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search shop, maker, phone..."
                    className="col-span-2 sm:col-span-1 px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50"
                  />
                </div>
              </div>
              {filteredSellers.map((s) => (
                  <div key={s.id} className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-sm">{s.shopName} ({s.makerName})</div>
                      <div className="text-xs text-zinc-500">
                        {s.village}, {s.district} · {s.gstinOrEnrolment} · Status: <strong>{s.status}</strong>
                      </div>
                      {s.craftCategory && (
                        <div className="text-[11px] text-[#9C3D24] font-medium mt-0.5">
                          Categories: {s.craftCategory}
                        </div>
                      )}
                      <div className="text-[11px] text-zinc-600 mt-0.5 flex flex-wrap items-center gap-2">
                        <span>
                          <strong>Bank Name:</strong> {s.bankAccountName || '—'} · Acct: <code>{s.bankAccountNumber || '—'}</code> · IFSC: <code>{s.bankIfsc || '—'}</code>
                          {s.upiId ? ` · UPI: ${s.upiId}` : ''}
                        </span>
                        {s.passbookUrl && (
                          <a
                            href={s.passbookUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold hover:bg-amber-200"
                          >
                            View Passbook
                          </a>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => setSelectedSellerModal(s)}
                        className="px-3 py-2 rounded-xl border border-zinc-300 text-zinc-700 text-xs font-semibold hover:bg-zinc-50"
                      >
                        View More
                      </button>
                      {s.status !== 'VERIFIED' && (
                        <button
                          onClick={() => verifySeller(s.id, 'VERIFIED')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                        >
                          Verify Seller
                        </button>
                      )}
                      {s.status === 'PENDING' && (
                        <button
                          onClick={() => verifySeller(s.id, 'REJECTED')}
                          className="px-3.5 py-2 rounded-xl border border-red-300 text-red-700 text-xs font-semibold"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              {filteredSellers.length === 0 && (
                <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center text-xs text-zinc-500">
                  No sellers match the selected filters.
                </div>
              )}
            </div>
            );
          })()}

          {/* MESSAGE SELLERS DIRECTLY */}
          {tab === 'messages' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const target = sellers.find((x) => x.id === msgSellerId);
                  if (!target || !msgText.trim()) return;
                  await apiFetch('/admin/seller-messages', {
                    method: 'POST',
                    body: JSON.stringify({
                      sellerId: target.id,
                      sellerName: target.shopName,
                      message: msgText.trim(),
                    }),
                  });
                  setMsg(`Message sent to ${target.shopName}!`);
                  setMsgText('');
                  loadAll();
                }}
                className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-4"
              >
                <h2 className="text-lg font-bold flex items-center gap-2">
                  <MessageSquare className="w-5 h-5 text-amber-500" /> Send Direct Message to Seller
                </h2>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <select
                    value={msgSellerId}
                    onChange={(e) => setMsgSellerId(e.target.value)}
                    className="px-3.5 py-2.5 rounded-xl border border-zinc-300 bg-zinc-50"
                    required
                  >
                    {sellers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shopName} ({s.makerName})
                      </option>
                    ))}
                  </select>
                  <input
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder="Type message to seller (e.g. Please upload clearer loom photos)..."
                    className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-zinc-300"
                    required
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-500 text-black text-xs font-bold hover:bg-amber-400"
                >
                  Send Message
                </button>
              </form>

              <div className="space-y-2.5">
                {sellerMessages.map((m) => (
                  <div key={m.id} className="bg-white rounded-2xl border border-zinc-200 p-4 flex justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold">To: {m.seller_name}</div>
                      <div className="text-zinc-600 mt-0.5">{m.message}</div>
                    </div>
                    <span className="text-zinc-400 shrink-0">
                      {new Date(m.created_at).toLocaleString('en-IN')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* APPROVE PRODUCTS & MAKING STORIES (with Select Seller + Status Filter + Approve/Reject) */}
          {tab === 'products' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  {['ALL', 'PENDING_APPROVAL', 'APPROVED', 'REJECTED'].map((st) => (
                    <button
                      key={st}
                      onClick={() => setProductFilter(st)}
                      className={`px-3.5 py-1.5 rounded-xl border ${
                        productFilter === st
                          ? 'bg-[#18181B] text-amber-400 border-[#18181B]'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                      }`}
                    >
                      {st.replaceAll('_', ' ')}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedProductSellerId}
                    onChange={(e) => setSelectedProductSellerId(e.target.value)}
                    className="px-3 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold"
                  >
                    <option value="ALL">All Sellers</option>
                    {sellers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.shopName}
                      </option>
                    ))}
                  </select>
                  {(() => {
                    const filteredProds = products
                      .filter((p) => productFilter === 'ALL' || p.status === productFilter)
                      .filter((p) => selectedProductSellerId === 'ALL' || p.sellerId === selectedProductSellerId);
                    return renderExportButtons(
                      'kalasetu-products',
                      'Products & Making Stories Report',
                      ['Name', 'Category', 'District', 'Price INR', 'Stock', 'Maker', 'Village', 'Status'],
                      filteredProds.map((p) => [
                        p.name,
                        p.category,
                        p.district,
                        p.priceInr,
                        p.stock,
                        p.makingStory?.makerName || '',
                        p.makingStory?.village || '',
                        p.status,
                      ]),
                    );
                  })()}
                </div>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {products
                  .filter((p) => productFilter === 'ALL' || p.status === productFilter)
                  .filter((p) => selectedProductSellerId === 'ALL' || p.sellerId === selectedProductSellerId)
                  .filter(
                    (p) =>
                      !search.trim() ||
                      p.name?.toLowerCase().includes(search.toLowerCase()) ||
                      p.makingStory?.makerName?.toLowerCase().includes(search.toLowerCase()),
                  )
                  .map((p) => {
                    const draftPrice = priceDrafts[p.id] ?? p.priceInr;
                    return (
                    <div key={p.id} className="bg-white rounded-2xl border border-zinc-200 p-3.5 space-y-2.5 flex flex-col justify-between">
                      <div className="flex gap-3">
                        <SkeletonImage
                          src={p.images?.[0]}
                          alt={p.name}
                          containerClassName="relative w-16 h-16 rounded-xl overflow-hidden border border-zinc-200 shrink-0"
                          className="w-16 h-16 object-cover"
                          fallbackLabel="Craft"
                        />
                        <div className="min-w-0">
                          <div className="font-bold text-xs line-clamp-2">{p.name}</div>
                          <div className="text-xs font-bold text-amber-700 mt-0.5">Seller Base: ₹{p.priceInr} · Stock {p.stock}</div>
                          <div className="text-[11px] text-zinc-500 truncate">
                            {p.makingStory?.makerName} ({p.makingStory?.village})
                          </div>
                        </div>
                      </div>

                      <div className="bg-zinc-50 rounded-xl p-2 border border-zinc-200/80 space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-zinc-700">Publish Price (₹):</span>
                          <input
                            type="number"
                            min={1}
                            value={draftPrice}
                            onChange={(e) =>
                              setPriceDrafts((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))
                            }
                            className="w-24 px-2 py-1 rounded-lg border border-zinc-300 bg-white font-bold text-right"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPriceDrafts((prev) => ({
                              ...prev,
                              [p.id]: Math.round(p.priceInr * 1.15) + 80,
                            }))
                          }
                          className="text-[10px] font-semibold text-[#9C3D24] hover:underline"
                        >
                          + Add 15% Commission &amp; ₹80 Delivery (₹{Math.round(p.priceInr * 1.15) + 80})
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-zinc-100">{p.status}</span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => approveProduct(p.id, 'APPROVED', draftPrice)}
                            className="px-2.5 py-1 rounded-lg bg-emerald-700 text-white text-[11px] font-semibold"
                          >
                            {p.status === 'APPROVED' ? 'Update Price' : 'Approve & Publish'}
                          </button>
                          {p.status !== 'REJECTED' && (
                            <button
                              onClick={() => approveProduct(p.id, 'REJECTED')}
                              className="px-2.5 py-1 rounded-lg border border-red-300 text-red-700 text-[11px] font-semibold"
                            >
                              Reject
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* ORDERS / PROBLEMS (with Status Filter, Full Details, Forward to Seller & Seller Activity) */}
          {(tab === 'orders' || tab === 'problems') && (() => {
            const rawOrders = tab === 'problems' ? problems : orders;
            const filteredOrders = rawOrders
              .filter((so) => tab === 'problems' || orderFilter === 'ALL' || so.status === orderFilter)
              .filter((so) => {
                if (orderPaymentFilter === 'ALL') return true;
                const pm = so.order?.paymentMethod || '';
                if (orderPaymentFilter === 'COD') return pm === 'CASH_ON_DELIVERY';
                return pm !== 'CASH_ON_DELIVERY';
              })
              .filter((so) => {
                if (!orderFromDate && !orderToDate) return true;
                const dt = so.createdAt || so.order?.createdAt;
                if (!dt) return true;
                const dStr = new Date(dt).toISOString().slice(0, 10);
                if (orderFromDate && dStr < orderFromDate) return false;
                if (orderToDate && dStr > orderToDate) return false;
                return true;
              })
              .filter((so) => {
                if (!search.trim()) return true;
                const q = search.toLowerCase();
                return (
                  so.subOrderNumber?.toLowerCase().includes(q) ||
                  so.order?.buyer?.name?.toLowerCase().includes(q) ||
                  so.order?.buyer?.mobile?.toLowerCase().includes(q) ||
                  so.seller?.shopName?.toLowerCase().includes(q)
                );
              });

            return (
            <div className="space-y-4">
              {tab === 'orders' && (
                <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
                      {[
                        'ALL',
                        'PENDING_ADMIN_VERIFY',
                        'PLACED_AND_PAID',
                        'ACCEPTED',
                        'PACKED',
                        'SHIPPED',
                        'DELIVERED',
                        'CANCELLED',
                      ].map((st) => (
                        <button
                          key={st}
                          onClick={() => setOrderFilter(st)}
                          className={`px-3 py-1.5 rounded-xl border ${
                            orderFilter === st
                              ? 'bg-[#18181B] text-amber-400 border-[#18181B]'
                              : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                          }`}
                        >
                          {st === 'PENDING_ADMIN_VERIFY'
                            ? `Pending (${orders.filter((o) => o.status === 'PENDING_ADMIN_VERIFY').length})`
                            : st === 'PLACED_AND_PAID'
                              ? 'Forwarded to Seller'
                              : st.replaceAll('_', ' ')}
                        </button>
                      ))}
                    </div>
                    {renderExportButtons(
                      'kalasetu-orders',
                      'Orders Report',
                      [
                        'Sub-Order #',
                        'Date',
                        'Status',
                        'Amount INR',
                        'Payment Method',
                        'Buyer Name',
                        'Buyer Phone',
                        'Delivery Address',
                        'City',
                        'State',
                        'PIN',
                        'Seller Shop',
                        'Tracking #',
                      ],
                      filteredOrders.map((so) => [
                        so.subOrderNumber,
                        so.createdAt ? new Date(so.createdAt).toLocaleDateString('en-IN') : '',
                        so.status,
                        so.amountInr,
                        so.order?.paymentMethod || '',
                        so.order?.buyer?.name || '',
                        so.order?.buyer?.mobile || '',
                        so.order?.deliveryAddress?.addressLine || '',
                        so.order?.deliveryAddress?.city || '',
                        so.order?.deliveryAddress?.state || '',
                        so.order?.deliveryAddress?.pincode || '',
                        so.seller?.shopName || '',
                        so.shipment?.trackingNumber || '',
                      ]),
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    <div>
                      <label className="text-[10px] font-semibold text-zinc-500">From Date</label>
                      <input
                        type="date"
                        value={orderFromDate}
                        onChange={(e) => setOrderFromDate(e.target.value)}
                        className="mt-0.5 w-full px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-zinc-500">To Date</label>
                      <input
                        type="date"
                        value={orderToDate}
                        onChange={(e) => setOrderToDate(e.target.value)}
                        className="mt-0.5 w-full px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-zinc-500">Payment Method</label>
                      <select
                        value={orderPaymentFilter}
                        onChange={(e) => setOrderPaymentFilter(e.target.value)}
                        className="mt-0.5 w-full px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50"
                      >
                        <option value="ALL">All Payments</option>
                        <option value="ONLINE">Online Payment</option>
                        <option value="COD">Cash on Delivery (COD)</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-semibold text-zinc-500">Search Order / Buyer / Phone</label>
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Order #, buyer, phone, seller..."
                        className="mt-0.5 w-full px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50"
                      />
                    </div>
                  </div>
                </div>
              )}
              {filteredOrders.map((so) => {
                  const isPendingVerify = so.status === 'PENDING_ADMIN_VERIFY';
                  const isForwarded = so.status !== 'PENDING_ADMIN_VERIFY';
                  const isConfirmed = ['ACCEPTED', 'PACKED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(so.status);
                  const isPacked = ['PACKED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(so.status);
                  const isDelivered = so.status === 'DELIVERED';
                  const payMethodLabel =
                    so.order?.paymentMethod === 'CASH_ON_DELIVERY'
                      ? 'Cash on Delivery (COD)'
                      : so.order?.paymentMethod === 'TEST_CARD'
                        ? 'Online Card'
                        : so.order?.paymentMethod === 'TEST_UPI'
                          ? 'Online UPI'
                          : 'Online Payment';
                  const addr = so.order?.deliveryAddress;

                  return (
                    <div key={so.id} className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3 text-xs shadow-xs">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-sm">{so.subOrderNumber}</span>
                            <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-700 font-semibold">
                              ₹{so.amountInr?.toLocaleString('en-IN')}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full font-semibold ${
                                isPendingVerify
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : isDelivered
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : 'bg-blue-50 text-blue-800 border border-blue-200'
                              }`}
                            >
                              {isPendingVerify ? 'Pending Admin Verification' : so.status.replaceAll('_', ' ')}
                            </span>
                          </div>
                          {so.items && so.items.length > 0 && (
                            <div className="text-zinc-700 font-medium mt-1">
                              {so.items.map((it: any) => `${it.productName} × ${it.quantity}`).join(', ')}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedOrderModal(so)}
                            className="px-3 py-2 rounded-xl border border-zinc-300 text-zinc-700 font-semibold hover:bg-zinc-50"
                          >
                            View Full Order
                          </button>
                          {isPendingVerify && (
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/admin/orders/${so.id}/verify`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({ confirmPayment: false }),
                                });
                                setMsg(`Order ${so.subOrderNumber} verified and forwarded to ${so.seller?.shopName || 'seller'}!`);
                                await loadAll();
                              }}
                              className="px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold shadow-xs"
                            >
                              Verify &amp; Forward to Seller
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-3 gap-3 bg-zinc-50 rounded-xl p-3 border border-zinc-200/80">
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Buyer &amp; Delivery Address</div>
                          <div className="font-semibold text-zinc-900 mt-0.5">
                            {so.order?.buyer?.name || 'Buyer'} ({so.order?.buyer?.mobile || '—'})
                          </div>
                          {addr && (
                            <div className="text-zinc-600 mt-0.5">
                              {addr.addressLine}, {addr.city}, {addr.state} - {addr.pincode}
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Seller Details</div>
                          <div className="font-semibold text-zinc-900 mt-0.5">{so.seller?.shopName || '—'}</div>
                          <div className="text-zinc-600 mt-0.5">
                            {so.seller?.makerName} · {so.seller?.village}, {so.seller?.district}
                          </div>
                          <div className="text-zinc-500 mt-0.5">
                            Tracking: <code>{so.shipment?.trackingNumber || '—'}</code>
                          </div>
                        </div>

                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">Payment &amp; Confirmation</div>
                          <div className="font-semibold text-zinc-900 mt-0.5">{payMethodLabel}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                so.order?.paymentStatus === 'PAID'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {so.order?.paymentStatus === 'PAID' ? 'Payment Confirmed' : so.order?.paymentStatus || 'PENDING'}
                            </span>
                            {so.order?.gatewayReference && (
                              <span className="text-[10px] text-zinc-500">Ref: {so.order.gatewayReference}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Seller Activity Stepper */}
                      <div className="pt-1">
                        <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold mb-1.5">
                          Order &amp; Seller Activity
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px]">
                          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                            ✓ Placed
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span
                            className={`px-2.5 py-1 rounded-full border font-medium ${
                              isForwarded
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {isForwarded ? '✓ Admin Forwarded' : '⏳ Awaiting Admin Verify'}
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span
                            className={`px-2.5 py-1 rounded-full border font-medium ${
                              isConfirmed
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                            }`}
                          >
                            {isConfirmed ? '✓ Seller Confirmed' : 'Seller Confirm'}
                            {so.acceptedAt ? ` (${new Date(so.acceptedAt).toLocaleDateString('en-IN')})` : ''}
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span
                            className={`px-2.5 py-1 rounded-full border font-medium ${
                              isPacked
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                            }`}
                          >
                            {isPacked ? '✓ Order Packed' : 'Order Packed'}
                            {so.packedAt ? ` (${new Date(so.packedAt).toLocaleDateString('en-IN')})` : ''}
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span
                            className={`px-2.5 py-1 rounded-full border font-medium ${
                              isDelivered
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                            }`}
                          >
                            {isDelivered ? '✓ Delivered' : 'Delivered'}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              {filteredOrders.length === 0 && (
                <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center text-xs text-zinc-500">
                  No orders match the selected filters.
                </div>
              )}
            </div>
            );
          })()}

          {/* RETURNS (with Filter & CSV Download) */}
          {tab === 'returns' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <div className="flex flex-wrap gap-2">
                  {['ALL', 'REQUESTED', 'APPROVED', 'REFUNDED'].map((st) => (
                    <button
                      key={st}
                      onClick={() => setReturnFilter(st)}
                      className={`px-3.5 py-1.5 rounded-xl border ${
                        returnFilter === st
                          ? 'bg-[#18181B] text-amber-400 border-[#18181B]'
                          : 'bg-white border-zinc-200 text-zinc-700'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                {(() => {
                  const fr = returns.filter((r) => returnFilter === 'ALL' || r.status === returnFilter);
                  return renderExportButtons(
                    'kalasetu-returns',
                    'Returns & Refunds Report',
                    ['Product', 'Reason', 'Buyer Note', 'Status', 'Refund Amount'],
                    fr.map((r) => [
                      r.orderItem?.product?.name || '',
                      r.reason,
                      r.buyerNote,
                      r.status,
                      r.refundAmountInr || 0,
                    ]),
                  );
                })()}
              </div>
              {returns
                .filter((r) => returnFilter === 'ALL' || r.status === returnFilter)
                .map((r) => (
                  <div key={r.id} className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-sm">{r.orderItem?.product?.name} · {r.reason}</div>
                      <div className="text-zinc-500">{r.buyerNote}</div>
                    </div>
                    <div className="flex gap-2">
                      {r.status === 'REQUESTED' && (
                        <button onClick={() => updateReturn(r.id, 'APPROVED')} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold">
                          Approve
                        </button>
                      )}
                      {r.status === 'APPROVED' && (
                        <button onClick={() => updateReturn(r.id, 'REFUNDED')} className="px-3 py-1.5 rounded-lg bg-amber-500 text-black font-semibold">
                          Issue Refund
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* PAYOUTS (with Filter & CSV Download) */}
          {tab === 'payouts' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
                <div className="flex flex-wrap gap-2">
                  {['ALL', 'ON_HOLD_RETURN_WINDOW', 'READY_FOR_PAYOUT', 'PAID'].map((st) => (
                    <button
                      key={st}
                      onClick={() => setPayoutFilter(st)}
                      className={`px-3.5 py-1.5 rounded-xl border ${
                        payoutFilter === st
                          ? 'bg-[#18181B] text-amber-400 border-[#18181B]'
                          : 'bg-white border-zinc-200 text-zinc-700'
                      }`}
                    >
                      {st.replaceAll('_', ' ')}
                    </button>
                  ))}
                </div>
                {(() => {
                  const fp = payouts.filter((p) => payoutFilter === 'ALL' || p.status === payoutFilter);
                  return renderExportButtons(
                    'kalasetu-payouts',
                    'Seller Payouts Report',
                    ['Sub-Order #', 'Seller Shop', 'Net Payable INR', 'Status', 'Bank Ref'],
                    fp.map((p) => [
                      p.sellerOrder?.subOrderNumber || '',
                      p.seller?.shopName || '',
                      p.netPayableInr,
                      p.status,
                      p.bankReference || '',
                    ]),
                  );
                })()}
              </div>
              {payouts
                .filter((p) => payoutFilter === 'ALL' || p.status === payoutFilter)
                .map((p) => (
                  <div key={p.id} className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <div className="font-bold text-sm">{p.sellerOrder?.subOrderNumber} · {p.seller?.shopName}</div>
                      <div className="text-zinc-500">Net Payable: ₹{p.netPayableInr} (after 15% comm + 0.5% TCS)</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-zinc-100">{p.status}</span>
                      {p.status !== 'PAID' && (
                        <button onClick={() => paySeller(p.id)} className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold">
                          Release Payout
                        </button>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* PAYMENT CONTROLS (RAZORPAY + COD ENABLE/DISABLE) */}
          {tab === 'payment-settings' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingPaySettings(true);
                try {
                  const res = await fetch('/api/payment-settings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(paySettings),
                  });
                  if (!res.ok) throw new Error('Failed to save payment settings');
                  setMsg('Payment controls & Razorpay settings saved!');
                } catch (err: any) {
                  setMsg(err?.message || 'Error saving payment settings');
                } finally {
                  setSavingPaySettings(false);
                }
              }}
              className="max-w-2xl bg-white rounded-2xl border border-zinc-200 p-6 space-y-5 text-xs shadow-xs"
            >
              <div>
                <h3 className="text-base font-bold text-zinc-900">Checkout Payment Methods</h3>
                <p className="text-zinc-500 mt-0.5">
                  Enable or disable Online Payment (Razorpay) and Cash on Delivery for all buyers at checkout.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-between p-4 rounded-xl border border-zinc-200 bg-zinc-50 cursor-pointer">
                  <div>
                    <div className="font-bold text-sm text-zinc-900">Online Payment (Razorpay)</div>
                    <div className="text-[11px] text-zinc-500">UPI, Cards, Netbanking via Razorpay</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={paySettings.onlineEnabled}
                    onChange={(e) => setPaySettings({ ...paySettings, onlineEnabled: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>

                <label className="flex items-center justify-between p-4 rounded-xl border border-zinc-200 bg-zinc-50 cursor-pointer">
                  <div>
                    <div className="font-bold text-sm text-zinc-900">Cash on Delivery (COD)</div>
                    <div className="text-[11px] text-zinc-500">Pay cash when parcel is delivered</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={paySettings.codEnabled}
                    onChange={(e) => setPaySettings({ ...paySettings, codEnabled: e.target.checked })}
                    className="w-4 h-4 accent-emerald-600"
                  />
                </label>
              </div>

              <div className="border-t border-zinc-200 pt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-zinc-900">Razorpay API Credentials</h4>
                  <select
                    value={paySettings.mode}
                    onChange={(e) =>
                      setPaySettings({ ...paySettings, mode: e.target.value === 'LIVE' ? 'LIVE' : 'TEST' })
                    }
                    className="px-3 py-1 rounded-lg border border-zinc-200 bg-zinc-50 font-semibold"
                  >
                    <option value="TEST">TEST Mode</option>
                    <option value="LIVE">LIVE Mode</option>
                  </select>
                </div>

                <div>
                  <label className="text-zinc-600 font-medium">Razorpay Public Key ID</label>
                  <input
                    value={paySettings.razorpayKeyId}
                    onChange={(e) => setPaySettings({ ...paySettings, razorpayKeyId: e.target.value })}
                    placeholder="rzp_test_..."
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="text-zinc-600 font-medium">Razorpay Secret Key</label>
                  <input
                    type="password"
                    value={paySettings.razorpayKeySecret}
                    onChange={(e) => setPaySettings({ ...paySettings, razorpayKeySecret: e.target.value })}
                    placeholder="Secret key"
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 font-mono"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingPaySettings}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#18181B] text-white font-semibold hover:bg-zinc-800 disabled:opacity-60"
              >
                <Save className="w-4 h-4 text-amber-400" />
                {savingPaySettings ? 'Saving...' : 'Save Payment Controls'}
              </button>
            </form>
          )}

          {/* BUYER REVIEWS CONTROL */}
          {tab === 'reviews' && (
            <div className="space-y-5">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await fetch('/api/reviews-store', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ ...newRev, approved: true, featuredOnHome: true }),
                  });
                  setNewRev({ buyerName: '', location: 'Bhubaneswar, Odisha', productName: 'Sambalpuri Cotton Saree', rating: 5, comment: '' });
                  setMsg('Buyer review added and published!');
                  await loadAll();
                }}
                className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3 text-xs"
              >
                <h3 className="text-sm font-bold">Add / Curate Buyer Review</h3>
                <div className="grid sm:grid-cols-4 gap-2">
                  <input
                    value={newRev.buyerName}
                    onChange={(e) => setNewRev({ ...newRev, buyerName: e.target.value })}
                    placeholder="Buyer Name *"
                    className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                    required
                  />
                  <input
                    value={newRev.location}
                    onChange={(e) => setNewRev({ ...newRev, location: e.target.value })}
                    placeholder="City, State"
                    className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  />
                  <input
                    value={newRev.productName}
                    onChange={(e) => setNewRev({ ...newRev, productName: e.target.value })}
                    placeholder="Product Name"
                    className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  />
                  <select
                    value={newRev.rating}
                    onChange={(e) => setNewRev({ ...newRev, rating: Number(e.target.value) })}
                    className="px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  >
                    <option value={5}>5 Stars</option>
                    <option value={4}>4 Stars</option>
                    <option value={3}>3 Stars</option>
                  </select>
                </div>
                <div className="flex gap-2">
                  <input
                    value={newRev.comment}
                    onChange={(e) => setNewRev({ ...newRev, comment: e.target.value })}
                    placeholder="Buyer review message *"
                    className="flex-1 px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                    required
                  />
                  <button type="submit" className="px-4 py-2 rounded-xl bg-[#18181B] text-white font-semibold">
                    + Add Review
                  </button>
                </div>
              </form>

              <div className="space-y-2.5">
                {adminReviews.map((r) => (
                  <div key={r.id} className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="space-y-1 max-w-2xl">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm">{r.buyerName}</span>
                        <span className="text-zinc-500">({r.location})</span>
                        <span className="text-amber-500 font-bold">{'★'.repeat(r.rating || 5)}</span>
                        <span className="px-2 py-0.5 rounded-full bg-zinc-100 text-[10px]">{r.productName}</span>
                      </div>
                      <p className="text-zinc-700">&ldquo;{r.comment}&rdquo;</p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch('/api/reviews-store', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: r.id, approved: !r.approved }),
                          });
                          await loadAll();
                        }}
                        className={`px-3 py-1.5 rounded-lg font-semibold ${
                          r.approved ? 'bg-emerald-700 text-white' : 'bg-zinc-200 text-zinc-700'
                        }`}
                      >
                        {r.approved ? 'Approved' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch('/api/reviews-store', {
                            method: 'PATCH',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ id: r.id, featuredOnHome: !r.featuredOnHome }),
                          });
                          await loadAll();
                        }}
                        className={`px-3 py-1.5 rounded-lg border font-semibold ${
                          r.featuredOnHome ? 'border-amber-400 bg-amber-50 text-amber-900' : 'border-zinc-200 text-zinc-600'
                        }`}
                      >
                        {r.featuredOnHome ? 'On Home' : 'Product Only'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch(`/api/reviews-store?id=${encodeURIComponent(r.id)}`, { method: 'DELETE' });
                          await loadAll();
                        }}
                        className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* SELLER FULL DETAILS MODAL */}
      {selectedSellerModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-zinc-200 max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{selectedSellerModal.shopName}</h3>
              <button onClick={() => setSelectedSellerModal(null)} className="text-xs underline">
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-zinc-50 p-4 rounded-2xl border border-zinc-200">
              <div><strong>Maker Name:</strong> {selectedSellerModal.makerName}</div>
              <div><strong>Status:</strong> {selectedSellerModal.status}</div>
              <div><strong>Email:</strong> {selectedSellerModal.email || '—'}</div>
              <div><strong>Phone Number:</strong> {selectedSellerModal.phone || selectedSellerModal.mobile || '—'}</div>
              <div><strong>Village / District:</strong> {selectedSellerModal.village}, {selectedSellerModal.district}</div>
              <div><strong>State &amp; PIN:</strong> {selectedSellerModal.state || 'Odisha'} - {selectedSellerModal.pincode || '—'}</div>
              <div><strong>Category:</strong> {selectedSellerModal.craftCategory || 'Handloom / Craft'}</div>
              <div><strong>Monthly Capacity:</strong> {selectedSellerModal.monthlyCapacity || '—'}</div>
              <div><strong>Price Range:</strong> {selectedSellerModal.priceRange || '—'}</div>
              <div><strong>GSTIN / Enrolment:</strong> {selectedSellerModal.gstinOrEnrolment || '—'}</div>
              <div className="col-span-2 space-y-2">
                <div>
                  <strong>Bank Name:</strong> {selectedSellerModal.bankAccountName || '—'} ·{' '}
                  <strong>Account No:</strong> {selectedSellerModal.bankAccountNumber || '—'} ·{' '}
                  <strong>IFSC:</strong> {selectedSellerModal.bankIfsc || '—'}
                  {selectedSellerModal.upiId ? ` · UPI: ${selectedSellerModal.upiId}` : ''}
                </div>
                {selectedSellerModal.passbookUrl && (
                  <div>
                    <div className="font-semibold text-zinc-700 mb-1">Bank Passbook Image:</div>
                    <a href={selectedSellerModal.passbookUrl} target="_blank" rel="noreferrer" className="block w-48 h-28 rounded-xl overflow-hidden border border-zinc-200">
                      <SkeletonImage src={selectedSellerModal.passbookUrl} alt="Bank Passbook" />
                    </a>
                  </div>
                )}
              </div>
              {selectedSellerModal.bio && (
                <div className="col-span-2">
                  <strong>Workshop Bio:</strong> {selectedSellerModal.bio}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {selectedSellerModal.status !== 'VERIFIED' && (
                <button
                  onClick={() => {
                    verifySeller(selectedSellerModal.id, 'VERIFIED');
                    setSelectedSellerModal(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-emerald-700 text-white text-xs font-bold"
                >
                  Confirm &amp; Verify Seller
                </button>
              )}
              {selectedSellerModal.status !== 'REJECTED' && (
                <button
                  onClick={() => {
                    verifySeller(selectedSellerModal.id, 'REJECTED');
                    setSelectedSellerModal(null);
                  }}
                  className="px-4 py-2.5 rounded-xl border border-red-300 text-red-700 text-xs font-bold"
                >
                  Reject
                </button>
              )}
              <button
                onClick={() => {
                  setMsgSellerId(selectedSellerModal.id);
                  setSelectedSellerModal(null);
                  setTab('messages');
                }}
                className="px-4 py-2.5 rounded-xl bg-amber-500 text-black text-xs font-bold"
              >
                Send Message
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL ORDER DETAILS MODAL */}
      {selectedOrderModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 space-y-4 shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <div>
                <h3 className="text-lg font-bold">{selectedOrderModal.subOrderNumber}</h3>
                <p className="text-xs text-zinc-500">
                  Placed:{' '}
                  {selectedOrderModal.createdAt
                    ? new Date(selectedOrderModal.createdAt).toLocaleString('en-IN')
                    : '—'}{' '}
                  · Status: <strong>{selectedOrderModal.status?.replaceAll('_', ' ')}</strong>
                </p>
              </div>
              <button
                onClick={() => setSelectedOrderModal(null)}
                className="text-xs underline text-zinc-600"
              >
                Close
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 text-xs bg-zinc-50 rounded-2xl p-4 border border-zinc-200">
              <div>
                <div className="text-[10px] font-bold uppercase text-zinc-500">Buyer &amp; Phone Number</div>
                <div className="font-semibold text-zinc-900 mt-0.5">
                  {selectedOrderModal.order?.buyer?.name || 'Buyer'}
                </div>
                <div className="text-[#9C3D24] font-semibold">
                  Phone: {selectedOrderModal.order?.buyer?.mobile || '—'}
                </div>
                <div className="text-zinc-600">
                  Email: {selectedOrderModal.order?.buyer?.email || '—'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-zinc-500">Delivery Address</div>
                {selectedOrderModal.order?.deliveryAddress ? (
                  <div className="text-zinc-800 mt-0.5 space-y-0.5">
                    <div>{selectedOrderModal.order.deliveryAddress.addressLine}</div>
                    <div>
                      {selectedOrderModal.order.deliveryAddress.city},{' '}
                      {selectedOrderModal.order.deliveryAddress.state} -{' '}
                      {selectedOrderModal.order.deliveryAddress.pincode}
                    </div>
                  </div>
                ) : (
                  <div className="text-zinc-500 mt-0.5">—</div>
                )}
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-zinc-500">Seller &amp; Workshop</div>
                <div className="font-semibold text-zinc-900 mt-0.5">
                  {selectedOrderModal.seller?.shopName || '—'}
                </div>
                <div className="text-zinc-600">
                  {selectedOrderModal.seller?.makerName} · {selectedOrderModal.seller?.village},{' '}
                  {selectedOrderModal.seller?.district}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-zinc-500">Payment &amp; Tracking</div>
                <div className="font-semibold text-zinc-900 mt-0.5">
                  {selectedOrderModal.order?.paymentMethod || 'ONLINE'} (
                  {selectedOrderModal.order?.paymentStatus || 'PENDING'})
                </div>
                {selectedOrderModal.order?.gatewayReference && (
                  <div className="text-zinc-600">Ref: {selectedOrderModal.order.gatewayReference}</div>
                )}
                <div className="text-zinc-600">
                  Tracking: <code>{selectedOrderModal.shipment?.trackingNumber || 'Not generated'}</code>
                </div>
              </div>
            </div>

            {selectedOrderModal.items && selectedOrderModal.items.length > 0 && (
              <div className="space-y-1.5 text-xs">
                <div className="font-bold text-zinc-800">Ordered Items</div>
                {selectedOrderModal.items.map((it: any, idx: number) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  >
                    <span>
                      {it.productName} × {it.quantity}
                    </span>
                    <span className="font-bold">₹{(it.priceInr * it.quantity).toLocaleString('en-IN')}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-200 text-xs">
              <span className="font-bold text-sm">
                Total Amount: ₹{selectedOrderModal.amountInr?.toLocaleString('en-IN')}
              </span>
              <button
                type="button"
                onClick={() => setSelectedOrderModal(null)}
                className="px-4 py-2 rounded-xl bg-zinc-900 text-white font-semibold"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
