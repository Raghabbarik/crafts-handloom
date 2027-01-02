'use client';

import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Award,
  BarChart3,
  Bell,
  Bot,
  Briefcase,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Download,
  Edit3,
  Gift,
  Headphones,
  Image as ImageIcon,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Mail,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Star,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { AdminBuyersSection } from '@/components/AdminBuyersSection';
import { AdminDashboardCharts } from '@/components/AdminDashboardCharts';
import { AdminEmployeesSection, EmployeeSubTab } from '@/components/AdminEmployeesSection';
import { AdminWhatsAppSection } from '@/components/AdminWhatsAppSection';
import { BestSellingAnalytics } from '@/components/BestSellingAnalytics';
import { NeoDashboardOverview } from '@/components/NeoDashboardOverview';
import { ImageUploader } from '@/components/ImageUploader';
import { SkeletonImage } from '@/components/SkeletonImage';
import { useApp } from '@/context/AppContext';
import { SiteLogo } from '@/components/SiteLogo';
import { isRealCompanyLogo, setSharedSiteLogo, useSiteLogo } from '@/hooks/useSiteLogo';
import { apiFetch } from '@/lib/api';
import { openOrderInvoicePrint, openStoryCardPrint } from '@/lib/order-documents';
import {
  ADMIN_SECTION_OPTIONS,
  ALL_ADMIN_SECTION_KEYS,
} from '@/lib/admin-sections';
import {
  AdvertisementConfig,
  DEFAULT_AD_ROTATION,
  DEFAULT_FAQ_HIGHLIGHTS,
  DEFAULT_FAQ_ITEMS,
  DEFAULT_FOOTER_CONFIG,
  DEFAULT_HOME_SECTIONS,
  DEFAULT_INVOICE_CONFIG,
  DEFAULT_PUBLIC_PAGES,
  DEFAULT_SITE_SETTINGS,
  DEFAULT_TRUST_ITEMS,
  FaqItemConfig,
  SiteSettingsConfig,
} from '@/lib/site-settings';
import { createClient } from '@/utils/supabase/client';

type AdminTab =
  | 'dashboard'
  | 'site-editor'
  | 'ads'
  | 'certifications'
  | 'gallery'
  | 'gift-cards'
  | 'buyers'
  | 'employees'
  | 'sellers'
  | 'messages'
  | 'products'
  | 'orders'
  | 'problems'
  | 'returns'
  | 'payouts'
  | 'payment-settings'
  | 'email-campaigns'
  | 'whatsapp'
  | 'system-health'
  | 'buyer-analytics'
  | 'support'
  | 'admin-profile'
  | 'ai-agent'
  | 'reviews';

export default function AdminConsolePage() {
  const { user, refreshMe, logout } = useApp();
  const liveSiteLogo = useSiteLogo();
  const supabase = createClient();

  // Admin Login Form state (Step 1: Email + Password -> Step 2: 3-min Redis Email OTP)
  const [adminEmail, setAdminEmail] = useState('');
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
  const [dashboardSlide, setDashboardSlide] = useState<0 | 1 | 2>(0);
  const [dashTouchStartX, setDashTouchStartX] = useState<number | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [adminMenuHover, setAdminMenuHover] = useState(false);
  const [adminMenuPinned, setAdminMenuPinned] = useState(false);
  const [employeesSubTab, setEmployeesSubTab] = useState<EmployeeSubTab>('live');
  const [employeesMenuHover, setEmployeesMenuHover] = useState(false);
  const [employeesMenuPinned, setEmployeesMenuPinned] = useState(false);
  // AI Health & Performance Agent state
  const [aiSubSection, setAiSubSection] = useState<'all' | 'user_seller' | 'admin_subadmin'>('all');
  const [newAlertEmail, setNewAlertEmail] = useState('');
  const [aiAgentData, setAiAgentData] = useState<{
    config: {
      autoEmailEnabled: boolean;
      alertEmail: string;
      alertEmails?: string[];
      errorThreshold: number;
      haltThreshold: number;
      geminiConfigured: boolean;
    };
    metrics: any;
    reports: any[];
    memory?: any;
  }>({
    config: {
      autoEmailEnabled: true,
      alertEmail: 'rraghabbarik@gmail.com',
      alertEmails: ['rraghabbarik@gmail.com'],
      errorThreshold: 1,
      haltThreshold: 2,
      geminiConfigured: true,
    },
    metrics: null,
    reports: [],
    memory: null,
  });
  const [aiLoading, setAiLoading] = useState(false);
  const [aiRunning, setAiRunning] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiSavingCfg, setAiSavingCfg] = useState(false);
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
  const [gcMessage, setGcMessage] = useState('A gift from TruKala — Know the hands behind it.');
  const [reports, setReports] = useState<any>(null);
  const [siteSettings, _setSiteSettings] = useState<SiteSettingsConfig>(DEFAULT_SITE_SETTINGS);
  const [siteSettingsDirty, setSiteSettingsDirty] = useState(false);
  const setSiteSettings = (
    next: SiteSettingsConfig | ((prev: SiteSettingsConfig) => SiteSettingsConfig),
  ) => {
    setSiteSettingsDirty(true);
    _setSiteSettings((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      try {
        sessionStorage.setItem('kalasetu_admin_site_draft', JSON.stringify(resolved));
      } catch {
        // ignore storage quota errors
      }
      return resolved;
    });
  };
  const [paySettings, setPaySettings] = useState({
    onlineEnabled: true,
    codEnabled: true,
    razorpayKeyId: '',
    razorpayKeySecret: '',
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
  const [publicGalleryItems, setPublicGalleryItems] = useState<any[]>([]);
  const [galleryFolder, setGalleryFolder] = useState<'admin' | 'icons' | 'logos' | 'public-gallery'>('admin');
  const [galleryFilter, setGalleryFilter] = useState<string>('all');
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [galleryTitleInput, setGalleryTitleInput] = useState('');
  const [newSubcatName, setNewSubcatName] = useState('');
  const [productFilter, setProductFilter] = useState('ALL');
  const [productSlide, setProductSlide] = useState<0 | 1>(0);
  const [prodTouchStartX, setProdTouchStartX] = useState<number | null>(null);
  const [unapprovedFilters, setUnapprovedFilters] = useState({
    query: '',
    sellerId: 'ALL',
    category: 'ALL',
    subcategory: 'ALL',
    district: 'ALL',
    status: 'ALL',
    sort: 'NEWEST',
  });
  const [approvedFilters, setApprovedFilters] = useState({
    query: '',
    sellerId: 'ALL',
    category: 'ALL',
    subcategory: 'ALL',
    district: 'ALL',
    stock: 'ALL',
    sort: 'NEWEST',
  });
  const [orderFilter, setOrderFilter] = useState('ALL');
  const [orderFromDate, setOrderFromDate] = useState('');
  const [orderToDate, setOrderToDate] = useState('');
  const [orderPaymentFilter, setOrderPaymentFilter] = useState('ALL');
  const [selectedOrderModal, setSelectedOrderModal] = useState<any>(null);
  const [returnFilter, setReturnFilter] = useState('ALL');
  const [payoutFilter, setPayoutFilter] = useState('ALL');
  const [orderStatusDrafts, setOrderStatusDrafts] = useState<Record<string, { status: string; expectedDate: string }>>({});
  const [adminAccounts, setAdminAccounts] = useState<any[]>([]);
  // Admin Push User Balance / Wallet Management state
  const [adminWallets, setAdminWallets] = useState<any[]>([]);
  const [walletForm, setWalletForm] = useState({
    email: '',
    name: '',
    amountInr: 250,
    type: 'CREDIT' as 'CREDIT' | 'DEBIT',
    note: 'Bonus balance from TruKala Admin',
    notifyEmail: true,
  });
  const [pushingWallet, setPushingWallet] = useState(false);
  // Support Tickets & Social Channels state
  const [supportTickets, setSupportTickets] = useState<any[]>([]);
  const [supportStatusFilter, setSupportStatusFilter] = useState<'ALL' | 'PENDING' | 'IN_PROCESS' | 'SOLVED'>('ALL');
  const [supportTypeFilter, setSupportTypeFilter] = useState<string>('ALL');
  const [supportNoteDrafts, setSupportNoteDrafts] = useState<Record<string, string>>({});
  const [supportChannels, setSupportChannels] = useState({
    phone: '+91 90000 00000',
    whatsapp: 'https://wa.me/919000000000',
    telegram: 'https://t.me/kalasetu_odisha',
    instagram: 'https://instagram.com/kalasetu.odisha',
    email: 'artisanhand2026@gmail.com',
    facebook: 'https://facebook.com/kalasetu.odisha',
    youtube: 'https://youtube.com/@kalasetu',
    hours: 'Mon–Sat · 9:00 AM – 7:00 PM IST',
  });
  const [savingChannels, setSavingChannels] = useState(false);
  const [showAddAdminForm, setShowAddAdminForm] = useState(false);
  const [newAdminForm, setNewAdminForm] = useState({
    name: '',
    email: '',
    password: '',
    roleLabel: 'Sub-Admin',
    allowedSections: ['dashboard', 'orders', 'products', 'sellers'] as string[],
  });
  const [editingAdmin, setEditingAdmin] = useState<{
    id: string;
    name: string;
    email: string;
    roleLabel: string;
    password: string;
    allowedSections: string[];
  } | null>(null);
  const [emailRecipientsList, setEmailRecipientsList] = useState<any[]>([]);
  const [emailMode, setEmailMode] = useState<'INDIVIDUAL' | 'ALL_BUYERS' | 'ALL_SELLERS' | 'SELECTED'>('INDIVIDUAL');
  const [customRecipient, setCustomRecipient] = useState({ name: '', email: '' });
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [emailCampaign, setEmailCampaign] = useState({
    category: 'New Offer',
    subject: '',
    heading: '',
    message: '',
    imageUrl: '',
    ctaText: 'Explore TruKala',
    ctaHref: 'https://kalasetu.vercel.app/explore',
  });
  const [emailSenders, setEmailSenders] = useState<any[]>([]);
  const [defaultEnvSenderEmail, setDefaultEnvSenderEmail] = useState('artisanhand2026@gmail.com');
  const [selectedSenderId, setSelectedSenderId] = useState('');
  const [showAddSenderForm, setShowAddSenderForm] = useState(false);
  const [newSender, setNewSender] = useState({
    label: '',
    companyName: 'TruKala',
    email: '',
    appPassword: '',
    isDefault: true,
  });
  const [savingSender, setSavingSender] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [telemetryData, setTelemetryData] = useState<any>(null);
  const [analyticsData, setAnalyticsData] = useState<any>(null);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(''), 3000);
    return () => clearTimeout(t);
  }, [msg]);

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
      <h2>TruKala — ${escHtml(title)}</h2>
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
    const t = setInterval(() => {
      setOtpCountdown((c) => {
        if (c <= 1) {
          // Immediately delete expired OTP from Redis, memory store, and httpOnly cookie
          if (adminEmail) {
            fetch('/api/admin-otp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'expire', email: adminEmail }),
            }).catch(() => undefined);
          }
          setAdminOtp('');
          setAuthMsg('');
          setAuthError('OTP expired and deleted after 3 minutes. Click New OTP to generate a fresh code.');
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [otpCountdown, adminEmail]);

  // Strictly require sessionStorage OTP verification so closing the tab & reopening /admin requires fresh OTP
  const activeAdmin = adminSessionUser;

  const loadAllInFlightRef = useRef(false);

  const loadAll = async (silent = false) => {
    if (!activeAdmin) return;
    if (silent && loadAllInFlightRef.current) return;
    loadAllInFlightRef.current = true;
    try {
      const [s, p, o, prob, r, pay, rep, site, gcs, sMsgs] = await Promise.all([
        apiFetch('/admin/sellers').catch(() => null),
        apiFetch('/admin/products').catch(() => null),
        apiFetch(`/admin/orders${search ? `?search=${encodeURIComponent(search)}` : ''}`).catch(() => null),
        apiFetch('/admin/orders?problemsOnly=true').catch(() => null),
        apiFetch('/admin/returns').catch(() => null),
        apiFetch('/admin/payouts').catch(() => null),
        apiFetch('/admin/reports').catch(() => null),
        apiFetch('/site-settings').catch(() => null),
        apiFetch('/admin/gift-cards').catch(() => null),
        apiFetch('/admin/seller-messages').catch(() => null),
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
      fetch('/api/admin-accounts', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.admins)) setAdminAccounts(d.admins);
        })
        .catch(() => undefined);
      fetch('/api/admin-email', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.recipients)) setEmailRecipientsList(d.recipients);
        })
        .catch(() => undefined);
      fetch('/api/telemetry', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.summary) setTelemetryData(d);
        })
        .catch(() => undefined);
      fetch('/api/analytics', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setAnalyticsData(d);
        })
        .catch(() => undefined);
      if (Array.isArray(s)) setSellers(s);
      if (Array.isArray(p)) setProducts(p);
      if (Array.isArray(o)) {
        const sortedO = [...o].sort((a: any, b: any) => {
          const diff = new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime();
          if (diff !== 0) return diff;
          return String(a?.id || '').localeCompare(String(b?.id || ''));
        });
        setOrders(sortedO);
      }
      if (Array.isArray(prob)) {
        const sortedProb = [...prob].sort((a: any, b: any) => {
          const diff = new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime();
          if (diff !== 0) return diff;
          return String(a?.id || '').localeCompare(String(b?.id || ''));
        });
        setProblems(sortedProb);
      }
      if (Array.isArray(r)) setReturns(r);
      if (Array.isArray(pay)) setPayouts(pay);
      if (rep) setReports(rep);
      if (Array.isArray(gcs)) setGiftCards(gcs);
      if (Array.isArray(sMsgs)) setSellerMessages(sMsgs);
      if (Array.isArray(s) && s.length > 0 && !msgSellerId) setMsgSellerId(s[0].id);
      const hasDraft =
        siteSettingsDirty ||
        (typeof window !== 'undefined' && Boolean(sessionStorage.getItem('kalasetu_admin_site_draft')));
      if (!silent && !hasDraft && site?.heroSlides) _setSiteSettings(site);
    } catch {
      // ignore
    } finally {
      loadAllInFlightRef.current = false;
    }
  };

  const loadGallery = async () => {
    setGalleryLoading(true);
    try {
      const [adminRes, pubRes] = await Promise.all([
        fetch('/api/gallery', { cache: 'no-store' }),
        fetch('/api/gallery?folder=public-gallery', { cache: 'no-store' }),
      ]);
      const adminData = await adminRes.json();
      const pubData = await pubRes.json();
      setGalleryItems(Array.isArray(adminData?.items) ? adminData.items : []);
      setPublicGalleryItems(Array.isArray(pubData?.items) ? pubData.items : []);
    } catch {
      setGalleryItems([]);
      setPublicGalleryItems([]);
    } finally {
      setGalleryLoading(false);
    }
  };

  const loadEmailSenders = async () => {
    try {
      const res = await fetch('/api/admin-email-senders', { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data?.senders)) {
        setEmailSenders(data.senders);
        const def = data.senders.find((s: any) => s.isDefault) || data.senders[0];
        if (def && !selectedSenderId) setSelectedSenderId(def.id);
      }
      if (data?.defaultEnvEmail) setDefaultEnvSenderEmail(data.defaultEnvEmail);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    try {
      const rawDraft = sessionStorage.getItem('kalasetu_admin_site_draft');
      if (rawDraft) {
        const parsed = JSON.parse(rawDraft);
        if (parsed && Array.isArray(parsed.featuredCategories)) {
          _setSiteSettings(parsed);
          setSiteSettingsDirty(true);
        }
      }
      const rawEditIdx = sessionStorage.getItem('kalasetu_admin_edit_cat_idx');
      if (rawEditIdx !== null && rawEditIdx !== '') {
        const n = Number(rawEditIdx);
        if (Number.isInteger(n) && n >= 0) setEditingCatIdx(n);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    try {
      if (editingCatIdx === null) {
        sessionStorage.removeItem('kalasetu_admin_edit_cat_idx');
      } else {
        sessionStorage.setItem('kalasetu_admin_edit_cat_idx', String(editingCatIdx));
      }
    } catch {
      // ignore
    }
  }, [editingCatIdx]);

  useEffect(() => {
    loadAll(false);
    loadGallery();
    loadEmailSenders();
    if (!activeAdmin) return;

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') loadAll(true);
    }, 30000);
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

  const loadAiAgent = async () => {
    setAiLoading(true);
    try {
      const res = await fetch('/api/ai-agent', { cache: 'no-store' });
      const data = await res.json();
      if (data?.config) setAiAgentData(data);
    } catch {
      // ignore
    } finally {
      setAiLoading(false);
    }
  };

  const loadAdminWallets = async () => {
    try {
      const res = await fetch('/api/admin-wallet', { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data?.wallets)) setAdminWallets(data.wallets);
    } catch {
      // ignore
    }
  };

  const loadAdminSupport = async () => {
    try {
      const res = await fetch('/api/support?admin=1', { cache: 'no-store' });
      const data = await res.json();
      if (Array.isArray(data?.tickets)) setSupportTickets(data.tickets);
      if (data?.channels) setSupportChannels((prev) => ({ ...prev, ...data.channels }));
    } catch {
      // ignore
    }
  };

  // Hooks MUST always live before any early return (fixes /admin React Error #310 crash!)
  useEffect(() => {
    if (!activeAdmin) return;
    if (tab === 'ai-agent') loadAiAgent();
    if (tab === 'gift-cards') loadAdminWallets();
    if (tab === 'support') loadAdminSupport();
  }, [tab, adminSessionUser]);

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
    if (!adminEmail.trim() || !adminPassword) {
      setOtpStep(false);
      setOtpCountdown(0);
      setAdminOtp('');
      setAuthError('Please enter your email and password to generate a new OTP.');
      return;
    }
    setAuthLoading(true);
    try {
      const res = await fetch('/api/admin-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'send', email: adminEmail, password: adminPassword }),
      });
      const data = await parseSafeJson(res);
      if (!res.ok) throw new Error(data.error || 'Failed to send OTP.');
      setAdminOtp('');
      setOtpStep(true);
      setOtpCountdown(data.expiresInSeconds || 180);
      setAuthMsg(data.message || `OTP sent to ${adminEmail}`);
    } catch (err: any) {
      const msgText = String(err?.message || '');
      setAuthError(
        msgText === 'Failed to fetch'
          ? 'Cannot reach backend API server. Please ensure the Hostinger Docker backend & HTTPS tunnel/Nginx are running.'
          : msgText,
      );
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
        body: JSON.stringify({ action: 'verify', email: adminEmail, otp: adminOtp }),
      });
      const data = await parseSafeJson(res);
      if (!res.ok) throw new Error(data.error || 'OTP verification failed.');

      sessionStorage.setItem('kalasetu_admin_session', JSON.stringify(data.admin));
      setAdminOtp('');
      setOtpStep(false);
      setOtpCountdown(0);
      setAuthMsg('');
      setAuthError('');
      setAdminPassword('');
      setAdminSessionUser(data.admin);
    } catch (err: any) {
      const msgText = String(err?.message || '');
      setAuthError(
        msgText === 'Failed to fetch'
          ? 'Cannot reach backend API server. Please ensure the Hostinger Docker backend & HTTPS tunnel/Nginx are running.'
          : msgText,
      );
    } finally {
      setAuthLoading(false);
    }
  };

  // STANDALONE ADMIN LOGIN GATE (/admin) — Shows configured email, sends 3-min Redis OTP
  if (!activeAdmin) {
    return (
      <div className="min-h-screen bg-[#121214] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#1C1C20] border border-[#2E2E34] rounded-3xl p-7 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <SiteLogo
                src={liveSiteLogo}
                alt="TruKala Logo"
                className="w-10 h-10 rounded-full border border-amber-500/40 bg-white shrink-0"
              />
              <div>
                <h1 className="text-xl font-bold">TruKala Admin Portal</h1>
                <p className="text-xs text-zinc-400">Restricted Portal · 2-Step Email OTP</p>
              </div>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#27272D] hover:bg-[#32323A] border border-[#3A3A44] text-xs font-semibold text-zinc-200 shrink-0 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
            </Link>
          </div>

          {!otpStep ? (
            <form onSubmit={handleSendAdminOtp} className="space-y-3 text-sm">
              <div>
                <label className="text-xs text-zinc-400">Admin Email</label>
                <input
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@domain.com"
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
        checkedBy: 'TruKala',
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

  const persistSiteSettings = async (overrideSettings?: SiteSettingsConfig, closeCatAfter = false) => {
    const payload = overrideSettings || siteSettings;
    try {
      const saved = await apiFetch('/admin/site-settings', {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (saved?.featuredCategories) {
        _setSiteSettings((prev) => ({ ...prev, ...saved }));
      }
      setSiteSettingsDirty(false);
      try {
        sessionStorage.removeItem('kalasetu_admin_site_draft');
        if (saved?.logoUrl) {
          localStorage.setItem('kalasetu_site_logo', saved.logoUrl);
        } else if (payload?.logoUrl) {
          localStorage.setItem('kalasetu_site_logo', payload.logoUrl);
        }
      } catch {
        // ignore
      }
      if (closeCatAfter) setEditingCatIdx(null);
      setMsg('Public storefront updated! Category & changes are saved and live.');
    } catch (err: any) {
      setMsg(err?.message || 'Failed to save public storefront settings.');
    }
  };

  const saveSiteSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistSiteSettings();
  };

  const navItems: Array<{ key: AdminTab; label: string; icon: any }> = (
    [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { key: 'ads', label: 'Ads & Offers', icon: Megaphone },
      { key: 'gallery', label: 'Media Gallery', icon: ImageIcon },
      { key: 'gift-cards', label: 'Gift Cards', icon: Gift },
      { key: 'buyers', label: 'Registered Buyers', icon: Users },
      { key: 'sellers', label: 'Verify Sellers', icon: ShieldCheck },
      { key: 'messages', label: 'Message Sellers', icon: MessageSquare },
      { key: 'products', label: 'Approve Stories', icon: ClipboardCheck },
      { key: 'orders', label: 'All Orders', icon: Package },
      { key: 'problems', label: `Problems (${problems.length})`, icon: AlertTriangle },
      { key: 'returns', label: 'Returns & Refunds', icon: RotateCcw },
      { key: 'payouts', label: 'Payouts', icon: Wallet },
      { key: 'reviews', label: 'Buyer Reviews', icon: Star },
      { key: 'buyer-analytics', label: 'Buyer Analytics', icon: BarChart3 },
      { key: 'support', label: `Support (${supportTickets.filter((t) => t.status === 'PENDING').length})`, icon: Headphones },
      { key: 'email-campaigns', label: 'Email Campaigns', icon: Mail },
    ] as Array<{ key: AdminTab; label: string; icon: any }>
  ).filter((item) => {
    const perms: string[] = Array.isArray(activeAdmin?.allowedSections)
      ? activeAdmin.allowedSections
      : ['*'];
    return Boolean(activeAdmin?.isPrimary || perms.includes('*') || perms.includes(item.key));
  });

  const adminProfileSubItems: Array<{ key: AdminTab; label: string; icon: any; desc: string }> = (
    [
      { key: 'admin-profile', label: 'Admin Profile', icon: UserPlus, desc: 'Active session & admin accounts' },
      { key: 'certifications', label: 'Certifications', icon: Award, desc: 'Platform verification certificates & badges' },
      { key: 'ai-agent', label: 'AI Health & Agent', icon: Bot, desc: 'Performance, improvements & Gemini email alerts' },
      { key: 'whatsapp', label: 'WhatsApp Gateway', icon: MessageSquare, desc: 'OpenWA alerts for buyers, sellers & admins' },
      { key: 'site-editor', label: 'Public Site Editor', icon: Edit3, desc: 'Hero slides, categories & footer editor' },
      { key: 'system-health', label: 'System Health & APIs', icon: Activity, desc: 'Live API calls, halts & error logs' },
      { key: 'payment-settings', label: 'Payment Controls', icon: CreditCard, desc: 'Razorpay & Cash on Delivery controls' },
    ] as Array<{ key: AdminTab; label: string; icon: any; desc: string }>
  ).filter((item) => {
    const perms: string[] = Array.isArray(activeAdmin?.allowedSections)
      ? activeAdmin.allowedSections
      : ['*'];
    return Boolean(activeAdmin?.isPrimary || perms.includes('*') || perms.includes(item.key));
  });

  const canAccessCurrentTab = Boolean(
    activeAdmin?.isPrimary ||
      !Array.isArray(activeAdmin?.allowedSections) ||
      activeAdmin.allowedSections.includes('*') ||
      activeAdmin.allowedSections.includes(tab),
  );

  const isInAdminProfileGroup = adminProfileSubItems.some((s) => s.key === tab);

  const canAccessEmployees = Boolean(
    activeAdmin?.isPrimary ||
      !Array.isArray(activeAdmin?.allowedSections) ||
      activeAdmin.allowedSections.includes('*') ||
      activeAdmin.allowedSections.includes('employees'),
  );

  const employeesSubItems: Array<{ subKey: EmployeeSubTab; label: string; icon: any; desc: string }> = [
    { subKey: 'live', label: 'Live Employees', icon: Activity, desc: 'Real-time /employe dashboard & progress' },
    { subKey: 'allocate', label: 'Allocate Employees & Works', icon: Users, desc: 'Create credentials, sections & tasks' },
    { subKey: 'categories', label: 'Employee Categories', icon: Briefcase, desc: 'Manage employee roles & categories' },
    { subKey: 'onboarding', label: 'Welcome & Policies', icon: ShieldCheck, desc: 'Company welcome, guidelines & policies' },
  ];

  const isInEmployeesGroup = tab === 'employees';

  const gmv = reports?.summary?.gmvInr ?? 6210;
  const totalOrders = orders.length;
  const verifiedSellers = sellers.filter((s) => s.status === 'VERIFIED').length;
  const approvedProducts = products.filter((p) => p.status === 'APPROVED').length;

  const activeNav =
    navItems.find((n) => n.key === tab) ||
    adminProfileSubItems.find((n) => n.key === tab) ||
    (tab === 'employees'
      ? (() => {
          const activeEmpSub = employeesSubItems.find((s) => s.subKey === employeesSubTab) || employeesSubItems[0];
          return { key: 'employees' as AdminTab, label: `Employees · ${activeEmpSub.label}`, icon: activeEmpSub.icon };
        })()
      : undefined) ||
    navItems[0];
  const ActiveSectionIcon = activeNav.icon;
  const sectionSubtitles: Record<AdminTab, string> = {
    dashboard: 'Live marketplace overview, revenue, and artisan activity',
    'site-editor': 'Compact editor for hero slides, trust strip, categories, banners, and footer',
    ads: 'Centered offer templates, one-by-one ad rotation (5m/30m) & per-user frequency caps',
    certifications: 'Add platform verification certificates, names, badges & authenticity descriptions',
    gallery: 'Manage admin-only media and dedicated Public Gallery (/gallery) photos',
    'gift-cards': 'Issue and track TruKala buyer gift cards',
    buyers: 'View all registered buyers with filters & send offer/advertisement emails directly',
    employees: 'Allocate employees, categories, work sections, onboarding policies & view live status',
    sellers: 'Review artisan applications, bank/GST details, and verify sellers',
    messages: 'Send direct announcements and verification notes to sellers',
    products: 'Inspect submitted crafts and Making Stories before publishing',
    orders: 'Monitor all buyer orders and split seller sub-orders',
    problems: 'Resolve delayed, disputed, or flagged seller orders',
    returns: 'Review buyer return requests and process refunds',
    payouts: 'Manage artisan settlements and bank payout releases',
    reviews: 'Approve, hide, feature on Home, or delete buyer product reviews',
    'buyer-analytics': 'See top-selling products and where buyers spend the most time',
    support: 'Manage user complaints, improvement messages (Pending / In Process / Solved) & social links',
    'system-health': 'Live API traffic, slow halts (>5s), component crashes, and API failures',
    'email-campaigns': 'Send individual or bulk personalized emails for offers, ads & updates',
    whatsapp: 'Connect your OpenMessage/OpenWA gateway to message buyers, sellers & admins on WhatsApp',
    'payment-settings': 'Control Razorpay online payments, API keys, and Cash on Delivery',
    'admin-profile': 'View your admin profile and create new Admin login credentials (with 2-step OTP)',
    'ai-agent': 'Gemini AI monitor for site performance, activity, errors, improvements & automated email alerts',
  };

  return (
    <div className="min-h-screen flex bg-[#FAF6EE] text-[#18181B] overflow-x-hidden">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/40 z-20 md:hidden"
        />
      )}
      {/* COLLAPSIBLE DUTY-DOCK PILL SIDEBAR (slides fully off-screen on phone when closed) */}
      <aside
        className={`fixed top-0 left-0 h-screen z-30 overflow-hidden bg-[#FFFDF9] border-r-2 border-[#241610] text-[#241610] flex flex-col transition-all duration-300 ${
          sidebarOpen
            ? 'w-60 translate-x-0'
            : 'w-60 -translate-x-full md:w-[76px] md:translate-x-0'
        }`}
      >
        <div className="flex-1 min-h-0 flex flex-col">
          {sidebarOpen ? (
            <div className="h-16 shrink-0 px-4 flex items-center justify-between border-b-2 border-[#241610] bg-[#FFFDF9]">
              <div className="flex items-center gap-2.5 min-w-0">
                <SiteLogo
                  src={isRealCompanyLogo(siteSettings.logoUrl) ? siteSettings.logoUrl : liveSiteLogo}
                  alt="TruKala"
                  className="w-8 h-8 rounded-full border border-[#241610] shrink-0 bg-white"
                />
                <div className="truncate">
                  <div className="font-extrabold text-[#18181B] text-sm leading-none">TruKala</div>
                  <div className="text-[10px] font-bold text-[#FF7A59] mt-0.5">
                    {activeAdmin.isPrimary ? 'Admin Console' : 'Sub-Admin Console'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                title="Close sidebar"
                aria-label="Close sidebar"
                className="p-1.5 rounded-full text-[#241610] hover:bg-[#F6EE3A] border border-transparent hover:border-[#241610]"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="h-16 shrink-0 flex items-center justify-center border-b-2 border-[#241610] bg-[#FFFDF9]">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                title="Open sidebar (TruKala)"
                aria-label="Open sidebar"
                className="w-10 h-10 rounded-full p-0.5 bg-white border-2 border-[#241610] hover:bg-[#F6EE3A] transition shadow-[0_2px_0_#241610] flex items-center justify-center overflow-hidden"
              >
                <SiteLogo
                  src={isRealCompanyLogo(siteSettings.logoUrl) ? siteSettings.logoUrl : liveSiteLogo}
                  alt="TruKala"
                  className="w-full h-full rounded-full"
                />
              </button>
            </div>
          )}

          <nav className="flex-1 overflow-y-auto p-3 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    setTab(item.key);
                    if (typeof window !== 'undefined' && window.innerWidth < 768) {
                      setSidebarOpen(false);
                    }
                  }}
                  title={item.label}
                  className={`w-full flex items-center ${
                    sidebarOpen ? 'gap-2.5 px-3.5' : 'justify-center px-2'
                  } py-2 rounded-full border border-[#241610] text-xs font-bold transition ${
                    active
                      ? 'bg-[#FF7A59] text-white shadow-[0_2px_0_#241610]'
                      : 'bg-white text-[#241610] hover:bg-[#F6EE3A]/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {sidebarOpen && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}

            {/* EMPLOYEES SEPARATE HOVER/EXPANDABLE GROUP (Live, Allocate, Categories, Welcome & Policies) */}
            {canAccessEmployees && (
            <div
              className="pt-2 mt-2 border-t border-[#241610]/20 relative"
              onMouseEnter={() => setEmployeesMenuHover(true)}
              onMouseLeave={() => setEmployeesMenuHover(false)}
            >
              <button
                type="button"
                onClick={() => {
                  if (!isInEmployeesGroup) setTab('employees');
                  setEmployeesMenuPinned((v) => !v);
                }}
                title="Employees (Hover for Live Employees, Allocate Works, Categories & Policies)"
                className={`w-full flex items-center ${
                  sidebarOpen ? 'justify-between px-3.5' : 'justify-center px-2'
                } py-2 rounded-full border border-[#241610] text-xs font-bold transition ${
                  isInEmployeesGroup
                    ? 'bg-[#FF7A59] text-white shadow-[0_2px_0_#241610]'
                    : 'bg-white text-[#241610] hover:bg-[#F6EE3A]/60'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Briefcase className="w-4 h-4 shrink-0" />
                  {sidebarOpen && <span className="truncate">Employees</span>}
                </span>
                {sidebarOpen && (
                  <ChevronRight
                    className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                      employeesMenuHover || employeesMenuPinned || isInEmployeesGroup ? 'rotate-90' : 'text-[#241610]/70'
                    }`}
                  />
                )}
              </button>

              {/* Inline expanded submenu when sidebar is open */}
              {sidebarOpen && (employeesMenuHover || employeesMenuPinned || isInEmployeesGroup) && (
                <div className="mt-1.5 ml-3 pl-2.5 border-l-2 border-[#241610]/25 space-y-1">
                  {employeesSubItems.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = tab === 'employees' && employeesSubTab === sub.subKey;
                    return (
                      <button
                        key={sub.subKey}
                        type="button"
                        onClick={() => {
                          setTab('employees');
                          setEmployeesSubTab(sub.subKey);
                          if (typeof window !== 'undefined' && window.innerWidth < 768) {
                            setSidebarOpen(false);
                          }
                        }}
                        className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-bold transition ${
                          subActive
                            ? 'bg-[#F6EE3A] border-[#241610] text-[#18181B]'
                            : 'bg-white/70 border-transparent hover:border-[#241610] text-[#241610]'
                        }`}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Floating flyout popover when sidebar is collapsed */}
              {!sidebarOpen && employeesMenuHover && (
                <div className="fixed left-[72px] bottom-28 z-50 w-64 bg-[#18181B] border border-zinc-700 rounded-2xl p-2 shadow-2xl space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-400 border-b border-zinc-800">
                    Employees &amp; Operations
                  </div>
                  {employeesSubItems.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = tab === 'employees' && employeesSubTab === sub.subKey;
                    return (
                      <button
                        key={sub.subKey}
                        type="button"
                        onClick={() => {
                          setTab('employees');
                          setEmployeesSubTab(sub.subKey);
                          setEmployeesMenuHover(false);
                        }}
                        className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left transition ${
                          subActive
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                        }`}
                      >
                        <SubIcon className="w-4 h-4 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{sub.label}</div>
                          <div className="text-[10px] text-zinc-400 truncate">{sub.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            )}

            {/* ADMIN PROFILE HOVER/EXPANDABLE GROUP (Contains AI Agent, Public Site Editor, System Health & APIs, Payment Controls) */}
            {adminProfileSubItems.length > 0 && (
            <div
              className="pt-2 mt-2 border-t border-[#241610]/20 relative"
              onMouseEnter={() => setAdminMenuHover(true)}
              onMouseLeave={() => setAdminMenuHover(false)}
            >
              <button
                type="button"
                onClick={() => {
                  if (!isInAdminProfileGroup) setTab('admin-profile');
                  setAdminMenuPinned((v) => !v);
                }}
                title="Admin Profile (Hover for System Health, Payments, Public Site Editor & AI Agent)"
                className={`w-full flex items-center ${
                  sidebarOpen ? 'justify-between px-3.5' : 'justify-center px-2'
                } py-2 rounded-full border border-[#241610] text-xs font-bold transition ${
                  isInAdminProfileGroup
                    ? 'bg-[#FF7A59] text-white shadow-[0_2px_0_#241610]'
                    : 'bg-white text-[#241610] hover:bg-[#F6EE3A]/60'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <UserPlus className="w-4 h-4 shrink-0" />
                  {sidebarOpen && <span className="truncate">Admin Profile</span>}
                </span>
                {sidebarOpen && (
                  <ChevronRight
                    className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                      adminMenuHover || adminMenuPinned || isInAdminProfileGroup ? 'rotate-90' : 'text-[#241610]/70'
                    }`}
                  />
                )}
              </button>

              {/* Inline expanded submenu when sidebar is open */}
              {sidebarOpen && (adminMenuHover || adminMenuPinned || isInAdminProfileGroup) && (
                <div className="mt-1.5 ml-3 pl-2.5 border-l-2 border-[#241610]/25 space-y-1">
                  {adminProfileSubItems.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = tab === sub.key;
                    return (
                      <button
                        key={sub.key}
                        type="button"
                        onClick={() => {
                          setTab(sub.key);
                          if (typeof window !== 'undefined' && window.innerWidth < 768) {
                            setSidebarOpen(false);
                          }
                        }}
                        className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-full border text-[11px] font-bold transition ${
                          subActive
                            ? 'bg-[#F6EE3A] border-[#241610] text-[#18181B]'
                            : 'bg-white/70 border-transparent hover:border-[#241610] text-[#241610]'
                        }`}
                      >
                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Floating flyout popover when sidebar is collapsed */}
              {!sidebarOpen && adminMenuHover && (
                <div className="fixed left-[72px] bottom-16 z-50 w-60 bg-[#18181B] border border-zinc-700 rounded-2xl p-2 shadow-2xl space-y-1">
                  <div className="px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-amber-400 border-b border-zinc-800">
                    Admin Profile &amp; Controls
                  </div>
                  {adminProfileSubItems.map((sub) => {
                    const SubIcon = sub.icon;
                    const subActive = tab === sub.key;
                    return (
                      <button
                        key={sub.key}
                        type="button"
                        onClick={() => {
                          setTab(sub.key);
                          setAdminMenuHover(false);
                        }}
                        className={`w-full flex items-start gap-2.5 px-2.5 py-2 rounded-xl text-left transition ${
                          subActive
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
                        }`}
                      >
                        <SubIcon className="w-4 h-4 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{sub.label}</div>
                          <div className="text-[10px] text-zinc-400 truncate">{sub.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            )}
          </nav>
        </div>

        <div className="p-3 border-t-2 border-[#241610] space-y-2">
          {sidebarOpen && (
            <div className="px-2 text-xs text-[#18181B] font-extrabold truncate">{activeAdmin.name}</div>
          )}
          <button
            onClick={async () => {
              await fetch('/api/admin-otp', { method: 'DELETE' }).catch(() => undefined);
              sessionStorage.removeItem('kalasetu_admin_session');
              setAdminSessionUser(null);
              setOtpStep(false);
              setAdminOtp('');
              setOtpCountdown(0);
              setAdminPassword('');
              setAuthMsg('');
              setAuthError('');
              logout();
            }}
            title="Sign Out"
            className={`w-full flex items-center ${
              sidebarOpen ? 'gap-2 px-3.5' : 'justify-center px-2'
            } py-2 rounded-full bg-white border border-[#241610] hover:bg-[#FF7A59] hover:text-white text-xs font-bold text-[#241610]`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {sidebarOpen && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT (full 100% width on phone when drawer is closed) */}
      <div
        className={`flex-1 flex flex-col min-w-0 max-w-full overflow-x-hidden transition-all duration-300 ${
          sidebarOpen ? 'ml-0 md:ml-60' : 'ml-0 md:ml-[76px]'
        }`}
      >
        {/* SECTION HEADER BAR (STRICTLY FIXED TOP POSITION across all Admin sections) */}
        <header
          className={`fixed top-0 right-0 z-20 h-16 bg-[#FFFDF9]/95 backdrop-blur border-b-2 border-[#241610] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 transition-all duration-300 ${
            sidebarOpen ? 'left-0 md:left-60' : 'left-0 md:left-[76px]'
          }`}
        >
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="md:hidden w-9 h-9 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-center shrink-0 text-zinc-700"
            >
              <Menu className="w-4 h-4" />
            </button>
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
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
              <span>{activeAdmin.name}</span>
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-200/80 text-emerald-900 text-[9px] font-bold uppercase">
                {activeAdmin.isPrimary ? 'Admin' : 'Sub-Admin'}
              </span>
            </span>
          </div>
        </header>

        <div className="pt-[76px] px-3 sm:px-6 pb-6 space-y-4 sm:space-y-5 overflow-x-hidden">
          {msg && (
            <div className="ks-save-toast fixed bottom-4 right-4 z-50 max-w-xs px-3.5 py-2.5 rounded-2xl bg-[#ECFCCB] border-2 border-[#3F6212] text-xs text-[#1A2E05] flex items-center justify-between gap-2.5 shadow-[0_4px_0_#3F6212]">
              <span className="inline-flex items-center gap-2 font-bold leading-snug">
                <CheckCircle2 className="w-4 h-4 text-[#4D7C0F] shrink-0" />
                {msg}
              </span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setMsg('')}
                className="w-5 h-5 rounded-full bg-[#D9F99D] hover:bg-[#BEF264] text-[#1A2E05] font-bold flex items-center justify-center shrink-0"
              >
                ×
              </button>
            </div>
          )}

          {/* DASHBOARD TAB — 2 SMOOTH SLIDES: Slide 1 = Analytics & Charts | Slide 2 = New Pastel Pill Dashboard UI */}
          {tab === 'dashboard' && (() => {
            const deliveredOrders = orders.filter((o) =>
              o.status === 'DELIVERED' ||
              (o.sellerOrders || []).every((so: any) => so.status === 'DELIVERED'),
            ).length;
            const pendingSellers = sellers.filter((s) => s.status !== 'VERIFIED').length;
            const pendingProducts = products.filter((p) => p.status !== 'APPROVED').length;
            const openTickets = supportTickets.filter((t) => t.status === 'PENDING').length;
            const ongoingCount = Math.max(0, totalOrders - deliveredOrders - problems.length);
            return (
              <div
                className="space-y-4 overflow-hidden"
                onTouchStart={(e) => setDashTouchStartX(e.touches[0]?.clientX ?? null)}
                onTouchEnd={(e) => {
                  if (dashTouchStartX === null) return;
                  const endX = e.changedTouches[0]?.clientX ?? dashTouchStartX;
                  const delta = endX - dashTouchStartX;
                  if (delta < -50 && dashboardSlide < 2) setDashboardSlide((s) => (s + 1) as 0 | 1 | 2);
                  else if (delta > 50 && dashboardSlide > 0) setDashboardSlide((s) => (s - 1) as 0 | 1 | 2);
                  setDashTouchStartX(null);
                }}
              >
                {/* Slide Switcher Bar (Slide right→left or click tabs/arrows) */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFDF9] rounded-full border border-[#241610] px-2 py-1.5 shadow-[0_2px_0_#241610]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDashboardSlide(0)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold border transition ${
                        dashboardSlide === 0
                          ? 'bg-[#18181B] text-[#FDE047] border-[#241610]'
                          : 'bg-white text-[#241610] border-transparent hover:border-[#241610]'
                      }`}
                    >
                      1 · Analytics &amp; Charts
                    </button>
                    <button
                      type="button"
                      onClick={() => setDashboardSlide(1)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold border transition ${
                        dashboardSlide === 1
                          ? 'bg-[#FF7A59] text-white border-[#241610]'
                          : 'bg-white text-[#241610] border-transparent hover:border-[#241610]'
                      }`}
                    >
                      2 · Operations UI
                    </button>
                    <button
                      type="button"
                      onClick={() => setDashboardSlide(2)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold border transition ${
                        dashboardSlide === 2
                          ? 'bg-[#9C3D24] text-white border-[#241610]'
                          : 'bg-white text-[#241610] border-transparent hover:border-[#241610]'
                      }`}
                    >
                      3 · Best-Selling Products
                    </button>
                  </div>

                  <div className="flex items-center gap-2 pr-1">
                    <div className="flex items-center gap-1">
                      <span
                        className={`h-2 rounded-full transition-all ${
                          dashboardSlide === 0 ? 'w-5 bg-[#241610]' : 'w-2 bg-zinc-300'
                        }`}
                      />
                      <span
                        className={`h-2 rounded-full transition-all ${
                          dashboardSlide === 1 ? 'w-5 bg-[#FF7A59]' : 'w-2 bg-zinc-300'
                        }`}
                      />
                      <span
                        className={`h-2 rounded-full transition-all ${
                          dashboardSlide === 2 ? 'w-5 bg-[#9C3D24]' : 'w-2 bg-zinc-300'
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      aria-label="Previous dashboard slide"
                      disabled={dashboardSlide === 0}
                      onClick={() => setDashboardSlide((s) => Math.max(0, s - 1) as 0 | 1 | 2)}
                      className="w-7 h-7 rounded-full border border-[#241610] bg-white hover:bg-[#F6EE3A] flex items-center justify-center disabled:opacity-40"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next dashboard slide"
                      disabled={dashboardSlide === 2}
                      onClick={() => setDashboardSlide((s) => Math.min(2, s + 1) as 0 | 1 | 2)}
                      className="w-7 h-7 rounded-full border border-[#241610] bg-white hover:bg-[#FF7A59] hover:text-white flex items-center justify-center disabled:opacity-40"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Sliding 3-Panel Track */}
                <div className="w-full overflow-hidden">
                  <div
                    className="flex w-[300%] items-start transition-transform duration-500 ease-in-out"
                    style={{ transform: `translateX(-${dashboardSlide * 33.3333}%)` }}
                  >
                    {/* SLIDE 1: Statistical Charts & Live Products */}
                    <div className="w-1/3 shrink-0 pr-0.5 space-y-5 min-w-0">
                      <AdminDashboardCharts
                        orders={orders}
                        sellers={sellers}
                        products={products}
                        returns={returns}
                        problems={problems}
                        categories={siteSettings.featuredCategories || []}
                        onNavigate={(nextTab) => setTab(nextTab as AdminTab)}
                      />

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

                    {/* SLIDE 2: New Pastel Pill Operations Dashboard UI */}
                    <div className="w-1/3 shrink-0 px-0.5 min-w-0">
                      <NeoDashboardOverview
                        mode="admin"
                        primaryCtaLabel="Verify Sellers"
                        onPrimaryCta={() => setTab('sellers')}
                        quickTabs={[
                          { label: 'Overview', onClick: () => setDashboardSlide(0) },
                          { label: 'Operations', onClick: () => setDashboardSlide(1), active: true },
                          { label: 'Orders', onClick: () => setTab('orders') },
                          { label: 'Buyers', onClick: () => setTab('buyers') },
                          { label: 'Approve Stories', onClick: () => setTab('products') },
                          { label: 'Ads & Offers', onClick: () => setTab('ads') },
                        ]}
                        kpis={[
                          {
                            label: 'Verified Sellers',
                            value: `${verifiedSellers} / ${sellers.length}`,
                            sub: `${pendingSellers} awaiting approval`,
                            tone: 'blue',
                            icon: 'store',
                          },
                          {
                            label: 'Marketplace GMV',
                            value: `₹${Number(gmv || 0).toLocaleString('en-IN')}`,
                            sub: `${totalOrders} total orders`,
                            tone: 'yellow',
                            icon: 'trending',
                          },
                          {
                            label: 'Live Crafts',
                            value: `${approvedProducts} / ${products.length}`,
                            sub: `${pendingProducts} pending review`,
                            tone: 'teal',
                            icon: 'package',
                          },
                        ]}
                        progressStats={{
                          total: totalOrders,
                          completed: deliveredOrders,
                          delayed: problems.length,
                          ongoing: ongoingCount,
                          label: 'Overall Progress',
                        }}
                        tableTitle="Marketplace Orders & Fulfillment"
                        tableActionLabel="All Orders"
                        onTableAction={() => setTab('orders')}
                        rows={orders.slice(0, 6).map((o) => {
                          const hasProblem = problems.some((pr) => pr.id === o.id);
                          const isDone =
                            o.status === 'DELIVERED' ||
                            (Array.isArray(o.sellerOrders) &&
                              o.sellerOrders.length > 0 &&
                              o.sellerOrders.every((so: any) => so.status === 'DELIVERED'));
                          const status: 'Complete' | 'On going' | 'Pending' = isDone
                            ? 'Complete'
                            : hasProblem
                              ? 'Pending'
                              : 'On going';
                          const progress = isDone ? 100 : hasProblem ? 25 : 62;
                          return {
                            id: o.id,
                            title: o.orderNumber || `Order ${String(o.id).slice(0, 6)}`,
                            subtitle: `${o.recipientName || o.buyer?.name || 'Buyer'} · ₹${Number(o.totalInr || 0).toLocaleString('en-IN')}`,
                            date: o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN') : 'Today',
                            status,
                            statusLabel: isDone ? 'Complete' : hasProblem ? 'Delayed' : 'On going',
                            progress,
                            avatarText: String(o.recipientName || o.buyer?.name || 'B').slice(0, 2).toUpperCase(),
                          };
                        })}
                        tasksTitle="Priority Admin Actions"
                        tasks={[
                          {
                            id: 'adm-sellers',
                            title: `Review ${pendingSellers} seller application(s)`,
                            meta: 'Verify artisan details & bank account before listing',
                            priority: pendingSellers > 0 ? 'High' : 'Low',
                            status: pendingSellers > 0 ? 'Pending' : 'Complete',
                            done: pendingSellers === 0,
                            onClick: () => setTab('sellers'),
                          },
                          {
                            id: 'adm-products',
                            title: `Approve ${pendingProducts} craft & Making Story submission(s)`,
                            meta: 'Set final price with commission & publish to storefront',
                            priority: pendingProducts > 0 ? 'High' : 'Low',
                            status: pendingProducts > 0 ? 'In review' : 'Complete',
                            done: pendingProducts === 0,
                            onClick: () => setTab('products'),
                          },
                          {
                            id: 'adm-support',
                            title: `Resolve ${openTickets} open support ticket(s)`,
                            meta: 'Buyer complaints & platform improvement messages',
                            priority: openTickets > 0 ? 'Medium' : 'Low',
                            status: openTickets > 0 ? 'Pending' : 'Complete',
                            done: openTickets === 0,
                            onClick: () => setTab('support'),
                          },
                          {
                            id: 'adm-buyers',
                            title: 'Send targeted Offers & Ads to Registered Buyers',
                            meta: 'Filter buyers by spend/location & email directly',
                            priority: 'Medium',
                            status: 'In review',
                            done: false,
                            onClick: () => setTab('buyers'),
                          },
                        ]}
                        feedTitle="Live Marketplace Activity"
                        feed={[
                          ...orders.slice(0, 5).map((o: any) => ({
                            id: `ao-${o.id}`,
                            name: o.recipientName || o.buyer?.name || 'Buyer',
                            text: `${o.orderNumber} · ₹${Number(o.totalInr || 0).toLocaleString('en-IN')} (${o.paymentStatus || 'NEW'})`,
                            time: o.createdAt ? new Date(o.createdAt).toLocaleDateString('en-IN') : 'Now',
                            type: 'Orders' as const,
                            avatarText: String(o.recipientName || 'B').slice(0, 2).toUpperCase(),
                            avatarBg: 'bg-[#2BB896]',
                          })),
                          ...sellerMessages.slice(0, 4).map((m: any) => ({
                            id: `am-${m.id}`,
                            name: 'Seller Message',
                            text: m.message || 'Sent update',
                            time: m.created_at ? new Date(m.created_at).toLocaleDateString('en-IN') : 'Now',
                            type: 'Messages' as const,
                            avatarText: 'MS',
                            avatarBg: 'bg-[#F6EE3A]',
                          })),
                          ...supportTickets.slice(0, 3).map((tk: any) => ({
                            id: `at-${tk.id}`,
                            name: tk.name || 'Support Ticket',
                            text: tk.message || tk.subject || 'New inquiry',
                            time: tk.createdAt ? new Date(tk.createdAt).toLocaleDateString('en-IN') : 'Now',
                            type: 'Messages' as const,
                            avatarText: 'SP',
                            avatarBg: 'bg-[#93AEFA]',
                          })),
                        ]}
                      />
                    </div>

                    {/* SLIDE 3: Best-Selling Products Analytics with Date Filters */}
                    <div className="w-1/3 shrink-0 pl-0.5 min-w-0">
                      <BestSellingAnalytics orders={orders} products={products} role="admin" />
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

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

              {/* Website Logo Control (Header Bar, Footer, Admin Sidebar & Intro Splash) */}
              <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-200 space-y-2.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <SiteLogo
                      src={isRealCompanyLogo(siteSettings.logoUrl) ? siteSettings.logoUrl : liveSiteLogo}
                      alt="Website Logo"
                      className="w-10 h-10 rounded-full border border-[#241610]/20 bg-white shrink-0"
                    />
                    <div>
                      <div className="font-bold text-zinc-900">Website Logo (Header, Footer &amp; Loading Screen)</div>
                      <div className="text-[11px] text-zinc-500">
                        Upload or paste a logo URL to update the brand logo across the entire website.
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => persistSiteSettings(siteSettings)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 text-black font-bold hover:bg-amber-400"
                    >
                      <Save className="w-3.5 h-3.5" /> Save Logo
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = { ...siteSettings, logoUrl: '' };
                        setSiteSettings(next);
                        persistSiteSettings(next);
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 font-semibold"
                    >
                      Clear Logo
                    </button>
                  </div>
                </div>
                <ImageUploader
                  folder="admin"
                  label="Logo Image (Upload, Gallery, or URL)"
                  value={siteSettings.logoUrl || ''}
                  onChange={(url) => {
                    setSiteSettings({ ...siteSettings, logoUrl: url });
                    if (isRealCompanyLogo(url)) setSharedSiteLogo(url);
                  }}
                />
              </div>

              {/* Compact Top Boxes: Hero Transparency + Promo Banner */}
              <div className="grid sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-zinc-700">Hero Overlay Transparency</label>
                    <span className="font-bold text-amber-800">{siteSettings.heroOverlayOpacity ?? 88}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={siteSettings.heroOverlayOpacity ?? 88}
                    onChange={(e) =>
                      setSiteSettings({ ...siteSettings, heroOverlayOpacity: Number(e.target.value) })
                    }
                    className="mt-2 w-full accent-[#9C3D24]"
                  />
                  <div className="text-[10px] text-zinc-500 mt-0.5">
                    0% = Full clear photo · 100% = Solid light backdrop
                  </div>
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

              {/* Editable Trust Marquee Strip (Green/Terracotta Bar below Hero) */}
              <div className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-zinc-700">
                    Trust Marquee Strip Items (Scrolling Bar Below Hero)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setSiteSettings({
                        ...siteSettings,
                        trustItems: [...(siteSettings.trustItems || DEFAULT_TRUST_ITEMS), 'NEW TRUST HIGHLIGHT'],
                      })
                    }
                    className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-[11px] font-semibold"
                  >
                    + Add Item
                  </button>
                </div>
                <div className="grid sm:grid-cols-3 gap-2">
                  {(siteSettings.trustItems || DEFAULT_TRUST_ITEMS).map((item, tIdx) => (
                    <div key={tIdx} className="flex gap-1.5 items-center">
                      <input
                        value={item}
                        onChange={(e) => {
                          const next = [...(siteSettings.trustItems || DEFAULT_TRUST_ITEMS)];
                          next[tIdx] = e.target.value;
                          setSiteSettings({ ...siteSettings, trustItems: next });
                        }}
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                      />
                      {(siteSettings.trustItems || DEFAULT_TRUST_ITEMS).length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = (siteSettings.trustItems || DEFAULT_TRUST_ITEMS).filter((_, i) => i !== tIdx);
                            setSiteSettings({ ...siteSettings, trustItems: next });
                          }}
                          className="px-2 py-1.5 rounded-lg border border-red-200 text-red-700 text-[11px]"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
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
                      key={`cat-${idx}`}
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
                    <div className="sm:col-span-4 flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/80 pb-2">
                      <div className="font-bold text-zinc-900">
                        Editing Category #{editingCatIdx + 1}: {siteSettings.featuredCategories[editingCatIdx].label}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => persistSiteSettings(siteSettings, true)}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-amber-500 text-black hover:bg-amber-400 font-bold text-[11px]"
                        >
                          <Save className="w-3.5 h-3.5" /> Save Category &amp; Done
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingCatIdx(null)}
                          className="px-2.5 py-1 rounded-lg border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-100 font-semibold text-[11px]"
                        >
                          Close
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Category Name</label>
                      <input
                        value={siteSettings.featuredCategories[editingCatIdx].label}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.preventDefault();
                        }}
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
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.preventDefault();
                        }}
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
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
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
                            }
                          }}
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

              {/* FOOTER SECTION EDITOR */}
              <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-3 text-xs">
                <div>
                  <h3 className="text-sm font-bold text-zinc-900">Footer Section Editor</h3>
                  <p className="text-[11px] text-zinc-500">
                    Customize the website footer background image, overlay transparency, brand bio, contact info, and copyright line.
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <ImageUploader
                      folder="admin"
                      label="Footer Background Image (Upload, Admin Gallery, or Paste URL)"
                      value={siteSettings.footer?.backgroundImage || ''}
                      onChange={(url) =>
                        setSiteSettings({
                          ...siteSettings,
                          footer: { ...DEFAULT_FOOTER_CONFIG, ...(siteSettings.footer || {}), backgroundImage: url },
                        })
                      }
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label className="font-semibold text-zinc-700">Footer Overlay Opacity</label>
                      <span className="font-bold text-amber-800">
                        {siteSettings.footer?.overlayOpacity ?? DEFAULT_FOOTER_CONFIG.overlayOpacity}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={98}
                      value={siteSettings.footer?.overlayOpacity ?? DEFAULT_FOOTER_CONFIG.overlayOpacity}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          footer: {
                            ...DEFAULT_FOOTER_CONFIG,
                            ...(siteSettings.footer || {}),
                            overlayOpacity: Number(e.target.value),
                          },
                        })
                      }
                      className="mt-2 w-full accent-[#9C3D24]"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-zinc-700">Brand Name</label>
                    <input
                      value={siteSettings.footer?.brandName ?? DEFAULT_FOOTER_CONFIG.brandName}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          footer: { ...DEFAULT_FOOTER_CONFIG, ...(siteSettings.footer || {}), brandName: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-semibold text-zinc-700">Footer Description</label>
                    <textarea
                      rows={2}
                      value={siteSettings.footer?.description ?? DEFAULT_FOOTER_CONFIG.description}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          footer: { ...DEFAULT_FOOTER_CONFIG, ...(siteSettings.footer || {}), description: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-zinc-700">Address</label>
                    <input
                      value={siteSettings.footer?.address ?? DEFAULT_FOOTER_CONFIG.address}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          footer: { ...DEFAULT_FOOTER_CONFIG, ...(siteSettings.footer || {}), address: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-zinc-700">Contact Email</label>
                    <input
                      value={siteSettings.footer?.email ?? DEFAULT_FOOTER_CONFIG.email}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          footer: { ...DEFAULT_FOOTER_CONFIG, ...(siteSettings.footer || {}), email: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-semibold text-zinc-700">Copyright Text</label>
                    <input
                      value={siteSettings.footer?.copyrightText ?? DEFAULT_FOOTER_CONFIG.copyrightText}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          footer: { ...DEFAULT_FOOTER_CONFIG, ...(siteSettings.footer || {}), copyrightText: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* FAQ PAGE & HOMEPAGE FAQ EDITOR */}
              {(() => {
                const faqState = {
                  ...DEFAULT_PUBLIC_PAGES.faq!,
                  ...(siteSettings.pages?.faq || {}),
                  highlights:
                    Array.isArray(siteSettings.pages?.faq?.highlights) &&
                    siteSettings.pages!.faq!.highlights!.length > 0
                      ? siteSettings.pages!.faq!.highlights!
                      : DEFAULT_FAQ_HIGHLIGHTS,
                  items:
                    Array.isArray(siteSettings.pages?.faq?.items) &&
                    siteSettings.pages!.faq!.items!.length > 0
                      ? siteSettings.pages!.faq!.items!
                      : DEFAULT_FAQ_ITEMS,
                };
                const updateFaq = (patch: Partial<typeof faqState>) => {
                  setSiteSettings({
                    ...siteSettings,
                    pages: {
                      ...DEFAULT_PUBLIC_PAGES,
                      ...(siteSettings.pages || {}),
                      faq: { ...faqState, ...patch },
                    },
                  });
                };
                return (
                  <div className="bg-orange-50/40 rounded-xl border border-orange-200 p-4 space-y-4 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-zinc-900">FAQ Page Editor (/faq &amp; Homepage)</div>
                        <p className="text-[11px] text-zinc-500">
                          Edit the FAQ heading, left coral highlight cards, and right accordion Q&amp;As directly from Admin.
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <label className="flex items-center gap-1.5 font-semibold text-zinc-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={faqState.enabled !== false}
                            onChange={(e) => updateFaq({ enabled: e.target.checked })}
                          />
                          Enable /faq Page
                        </label>
                        <button
                          type="button"
                          onClick={() => persistSiteSettings(siteSettings)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FF6B35] text-white font-bold hover:bg-[#E55825]"
                        >
                          <Save className="w-3.5 h-3.5" /> Save FAQ &amp; Publish
                        </button>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="font-semibold text-zinc-700">FAQ Title</label>
                        <input
                          value={faqState.title}
                          onChange={(e) => updateFaq({ title: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-zinc-700">FAQ Subtitle</label>
                        <input
                          value={faqState.subtitle}
                          onChange={(e) => updateFaq({ subtitle: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                        />
                      </div>
                    </div>

                    {/* Left Highlight Cards Editor */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-zinc-800">
                          Left Highlight Cards ({faqState.highlights.length})
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateFaq({
                              highlights: [
                                ...faqState.highlights,
                                { q: 'New highlight question?', a: 'Short helpful answer shown in the coral card.' },
                              ],
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white font-semibold text-[11px]"
                        >
                          + Add Highlight Card
                        </button>
                      </div>
                      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {faqState.highlights.map((card: FaqItemConfig, idx: number) => (
                          <div key={`faq-hl-${idx}`} className="bg-white rounded-xl border border-orange-200 p-2.5 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold text-[#FF6B35]">Card #{idx + 1}</span>
                              <button
                                type="button"
                                onClick={() =>
                                  updateFaq({
                                    highlights: faqState.highlights.filter((_: any, i: number) => i !== idx),
                                  })
                                }
                                className="text-[10px] font-bold text-red-600 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                            <input
                              value={card.q}
                              onChange={(e) => {
                                const next = [...faqState.highlights];
                                next[idx] = { ...next[idx], q: e.target.value };
                                updateFaq({ highlights: next });
                              }}
                              placeholder="Card Question"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 text-xs font-semibold"
                            />
                            <textarea
                              rows={2}
                              value={card.a}
                              onChange={(e) => {
                                const next = [...faqState.highlights];
                                next[idx] = { ...next[idx], a: e.target.value };
                                updateFaq({ highlights: next });
                              }}
                              placeholder="Short Answer"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 text-[11px]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Right Accordion Q&A Items Editor */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="font-bold text-zinc-800">
                          Accordion Questions &amp; Answers ({faqState.items.length})
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            updateFaq({
                              items: [
                                ...faqState.items,
                                { q: 'New FAQ question?', a: 'Write the detailed answer here.' },
                              ],
                            })
                          }
                          className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white font-semibold text-[11px]"
                        >
                          + Add FAQ Item
                        </button>
                      </div>
                      <div className="space-y-2">
                        {faqState.items.map((item: FaqItemConfig, idx: number) => (
                          <div key={`faq-item-${idx}`} className="bg-white rounded-xl border border-zinc-200 p-3 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold text-zinc-500">FAQ #{idx + 1}</span>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => {
                                    const next = [...faqState.items];
                                    [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                                    updateFaq({ items: next });
                                  }}
                                  className="px-1.5 py-0.5 rounded border border-zinc-300 text-[10px] disabled:opacity-30"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === faqState.items.length - 1}
                                  onClick={() => {
                                    const next = [...faqState.items];
                                    [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                                    updateFaq({ items: next });
                                  }}
                                  className="px-1.5 py-0.5 rounded border border-zinc-300 text-[10px] disabled:opacity-30"
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateFaq({
                                      items: faqState.items.filter((_: any, i: number) => i !== idx),
                                    })
                                  }
                                  className="text-[10px] font-bold text-red-600 hover:underline"
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                            <input
                              value={item.q}
                              onChange={(e) => {
                                const next = [...faqState.items];
                                next[idx] = { ...next[idx], q: e.target.value };
                                updateFaq({ items: next });
                              }}
                              placeholder="Question"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 text-xs font-semibold"
                            />
                            <textarea
                              rows={2}
                              value={item.a}
                              onChange={(e) => {
                                const next = [...faqState.items];
                                next[idx] = { ...next[idx], a: e.target.value };
                                updateFaq({ items: next });
                              }}
                              placeholder="Answer"
                              className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 text-[11px]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* ALL PUBLIC PAGES & HOME SECTIONS CONTROL */}
              <div className="bg-zinc-50 rounded-xl border border-zinc-200 p-4 space-y-4">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-zinc-700">
                    All Public Pages &amp; Sections Control
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Show/hide any public page or homepage section and edit its live heading, subtitle, or story from Admin.
                  </p>
                </div>

                {/* Homepage Section Toggles */}
                <div className="bg-white rounded-xl border border-zinc-200 p-3 space-y-2.5">
                  <div className="text-[11px] font-bold text-zinc-700">Homepage Sections</div>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                    {[
                      { key: 'showCategories', label: 'Categories Grid' },
                      { key: 'showNewArrivals', label: 'New Arrivals' },
                      { key: 'showArtisanJourney', label: 'Artisan Journey Banner' },
                      { key: 'showHowItWorks', label: 'How TruKala Works' },
                      { key: 'showReviews', label: 'Buyer Reviews' },
                      { key: 'showCertifications', label: 'Certifications' },
                      { key: 'showFaq', label: 'FAQ Section' },
                      { key: 'showFooter', label: 'Website Footer' },
                    ].map((sec) => {
                      const hs = { ...DEFAULT_HOME_SECTIONS, ...(siteSettings.homeSections || {}) };
                      const checked = Boolean((hs as any)[sec.key]);
                      return (
                        <label
                          key={sec.key}
                          className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-zinc-200 bg-zinc-50 cursor-pointer font-semibold text-zinc-700"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSiteSettings({
                                ...siteSettings,
                                homeSections: { ...hs, [sec.key]: e.target.checked },
                              })
                            }
                          />
                          {sec.label}
                        </label>
                      );
                    })}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5 text-xs pt-1">
                    <div>
                      <label className="font-semibold text-zinc-600">Artisan Journey Title</label>
                      <input
                        value={siteSettings.homeSections?.journeyTitle ?? DEFAULT_HOME_SECTIONS.journeyTitle}
                        onChange={(e) =>
                          setSiteSettings({
                            ...siteSettings,
                            homeSections: {
                              ...DEFAULT_HOME_SECTIONS,
                              ...(siteSettings.homeSections || {}),
                              journeyTitle: e.target.value,
                            },
                          })
                        }
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-600">Reviews Section Title</label>
                      <input
                        value={siteSettings.homeSections?.reviewsTitle ?? DEFAULT_HOME_SECTIONS.reviewsTitle}
                        onChange={(e) =>
                          setSiteSettings({
                            ...siteSettings,
                            homeSections: {
                              ...DEFAULT_HOME_SECTIONS,
                              ...(siteSettings.homeSections || {}),
                              reviewsTitle: e.target.value,
                            },
                          })
                        }
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Individual Public Pages Control */}
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  {(
                    [
                      { key: 'explore', label: 'Explore Page (/explore)' },
                      { key: 'gallery', label: 'Gallery Page (/gallery)' },
                      { key: 'about', label: 'About Page (/about)' },
                      { key: 'support', label: 'Support Page (/support)' },
                      { key: 'orders', label: 'Orders Page (/orders)' },
                      { key: 'cart', label: 'Cart Page (/cart)' },
                    ] as const
                  ).map(({ key, label }) => {
                    const pagesState = { ...DEFAULT_PUBLIC_PAGES, ...(siteSettings.pages || {}) };
                    const pg = pagesState[key] as any;
                    return (
                      <div key={key} className="bg-white rounded-xl border border-zinc-200 p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-zinc-800">{label}</span>
                          <label className="inline-flex items-center gap-1.5 cursor-pointer font-semibold text-[11px]">
                            <input
                              type="checkbox"
                              checked={pg.enabled !== false}
                              onChange={(e) =>
                                setSiteSettings({
                                  ...siteSettings,
                                  pages: {
                                    ...pagesState,
                                    [key]: { ...pg, enabled: e.target.checked },
                                  },
                                })
                              }
                            />
                            {pg.enabled !== false ? 'Visible' : 'Paused'}
                          </label>
                        </div>
                        <input
                          value={pg.title || ''}
                          onChange={(e) =>
                            setSiteSettings({
                              ...siteSettings,
                              pages: { ...pagesState, [key]: { ...pg, title: e.target.value } },
                            })
                          }
                          placeholder="Page heading"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                        />
                        <input
                          value={pg.subtitle || ''}
                          onChange={(e) =>
                            setSiteSettings({
                              ...siteSettings,
                              pages: { ...pagesState, [key]: { ...pg, subtitle: e.target.value } },
                            })
                          }
                          placeholder="Page subtitle"
                          className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                        />
                        {key === 'about' && (
                          <textarea
                            rows={2}
                            value={pg.storyBody || ''}
                            onChange={(e) =>
                              setSiteSettings({
                                ...siteSettings,
                                pages: { ...pagesState, [key]: { ...pg, storyBody: e.target.value } },
                              })
                            }
                            placeholder="About page story paragraph"
                            className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* WEBSITE INVOICE DETAILS */}
              <div className="bg-zinc-50 rounded-xl border border-zinc-200 p-4 space-y-3">
                <div>
                  <div className="text-xs font-bold uppercase tracking-wide text-zinc-700">
                    Website Invoice Details (Tax / Order Invoice)
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Used on every downloadable/printable customer order invoice across TruKala.
                  </p>
                </div>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="font-semibold text-zinc-700">Legal / Company Name</label>
                    <input
                      value={siteSettings.invoice?.companyName ?? DEFAULT_INVOICE_CONFIG.companyName}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          invoice: { ...DEFAULT_INVOICE_CONFIG, ...(siteSettings.invoice || {}), companyName: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">GSTIN</label>
                    <input
                      value={siteSettings.invoice?.gstin ?? DEFAULT_INVOICE_CONFIG.gstin}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          invoice: { ...DEFAULT_INVOICE_CONFIG, ...(siteSettings.invoice || {}), gstin: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">PAN (Optional)</label>
                    <input
                      value={siteSettings.invoice?.pan ?? DEFAULT_INVOICE_CONFIG.pan}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          invoice: { ...DEFAULT_INVOICE_CONFIG, ...(siteSettings.invoice || {}), pan: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-semibold text-zinc-700">Registered Office Address</label>
                    <input
                      value={siteSettings.invoice?.registeredAddress ?? DEFAULT_INVOICE_CONFIG.registeredAddress}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          invoice: { ...DEFAULT_INVOICE_CONFIG, ...(siteSettings.invoice || {}), registeredAddress: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Invoice Prefix</label>
                    <input
                      value={siteSettings.invoice?.invoicePrefix ?? DEFAULT_INVOICE_CONFIG.invoicePrefix}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          invoice: { ...DEFAULT_INVOICE_CONFIG, ...(siteSettings.invoice || {}), invoicePrefix: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Default HSN Code</label>
                    <input
                      value={siteSettings.invoice?.defaultHsn ?? DEFAULT_INVOICE_CONFIG.defaultHsn}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          invoice: { ...DEFAULT_INVOICE_CONFIG, ...(siteSettings.invoice || {}), defaultHsn: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">GST % (0 if exempt)</label>
                    <input
                      type="number"
                      min={0}
                      max={28}
                      value={siteSettings.invoice?.gstPercent ?? DEFAULT_INVOICE_CONFIG.gstPercent}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          invoice: { ...DEFAULT_INVOICE_CONFIG, ...(siteSettings.invoice || {}), gstPercent: Number(e.target.value || 0) },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Authorized Signatory</label>
                    <input
                      value={siteSettings.invoice?.signatoryName ?? DEFAULT_INVOICE_CONFIG.signatoryName}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          invoice: { ...DEFAULT_INVOICE_CONFIG, ...(siteSettings.invoice || {}), signatoryName: e.target.value },
                        })
                      }
                      className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-2 flex justify-end border-t border-zinc-200">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-amber-500 text-black text-xs font-bold hover:bg-amber-400"
                >
                  <Save className="w-4 h-4" /> Save &amp; Publish Changes
                </button>
              </div>

              {siteSettingsDirty && (
                <div className="sticky bottom-3 z-30 flex items-center justify-between gap-3 rounded-2xl border-2 border-[#241610] bg-[#FEF9E6] px-4 py-2.5 shadow-xl">
                  <span className="text-xs font-bold text-[#241610]">
                    You have unsaved changes in Public Site Editor.
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-black text-xs font-bold hover:bg-amber-400 shrink-0"
                  >
                    <Save className="w-4 h-4" /> Save &amp; Publish Changes
                  </button>
                </div>
              )}
            </form>
          )}

          {/* ADVERTISEMENTS & OFFERS TAB (Centered Offer Template + One-by-One Rotation) */}
          {tab === 'ads' && (
            <form onSubmit={saveSiteSettings} className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">Advertisements &amp; Offers Manager</h2>
                  <p className="text-[11px] text-zinc-500">
                    Shows centered Offer Popup Templates one-by-one (never repeats the same ad back-to-back) and scrolls active offers in the top bar.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const newAd: AdvertisementConfig = {
                        id: `ad-${Date.now()}`,
                        title: 'Festive Handloom Offer — Extra 10% OFF',
                        badge: 'FESTIVE OFFER',
                        description: 'Enjoy 10% off authentic Sambalpuri weaves & Pattachitra scrolls this week.',
                        couponCode: 'KALA10',
                        imageUrl: '',
                        ctaText: 'Shop Now',
                        ctaHref: '/explore',
                        maxImpressionsPerUser: 3,
                        cooldownMinutes: 30,
                        displaySeconds: 15,
                        showInCenter: true,
                        active: true,
                      };
                      setSiteSettings({
                        ...siteSettings,
                        ads: [newAd, ...(siteSettings.ads || [])],
                      });
                    }}
                    className="px-3.5 py-2 rounded-xl bg-zinc-900 text-white text-xs font-semibold"
                  >
                    + Add Offer / Ad Template
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-black text-xs font-bold hover:bg-amber-400"
                  >
                    <Save className="w-4 h-4" /> Save &amp; Publish Ads
                  </button>
                </div>
              </div>

              {/* GLOBAL ONE-BY-ONE ROTATION SCHEDULE (e.g., 5 min or 30 min) */}
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 grid sm:grid-cols-3 gap-3 text-xs items-center">
                <label className="flex items-center gap-2 font-bold text-zinc-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={siteSettings.adRotation?.enabled ?? DEFAULT_AD_ROTATION.enabled}
                    onChange={(e) =>
                      setSiteSettings({
                        ...siteSettings,
                        adRotation: {
                          ...DEFAULT_AD_ROTATION,
                          ...(siteSettings.adRotation || {}),
                          enabled: e.target.checked,
                        },
                      })
                    }
                    className="w-4 h-4 accent-[#9C3D24]"
                  />
                  Show Centered Offer Popup
                </label>
                <div>
                  <label className="font-semibold text-zinc-700">Show Next Ad Every (Minutes)</label>
                  <div className="flex items-center gap-1.5 mt-1">
                    <input
                      type="number"
                      min={1}
                      value={siteSettings.adRotation?.intervalMinutes ?? DEFAULT_AD_ROTATION.intervalMinutes}
                      onChange={(e) =>
                        setSiteSettings({
                          ...siteSettings,
                          adRotation: {
                            ...DEFAULT_AD_ROTATION,
                            ...(siteSettings.adRotation || {}),
                            intervalMinutes: Math.max(1, Number(e.target.value) || 1),
                          },
                        })
                      }
                      className="w-20 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white font-bold"
                    />
                    {[5, 15, 30].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() =>
                          setSiteSettings({
                            ...siteSettings,
                            adRotation: {
                              ...DEFAULT_AD_ROTATION,
                              ...(siteSettings.adRotation || {}),
                              intervalMinutes: m,
                            },
                          })
                        }
                        className={`px-2 py-1 rounded-lg border text-[10px] font-bold ${
                          (siteSettings.adRotation?.intervalMinutes ?? 30) === m
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-white text-zinc-600 border-zinc-300'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-zinc-700">Default Display Duration (Seconds)</label>
                  <input
                    type="number"
                    min={0}
                    value={siteSettings.adRotation?.defaultDisplaySeconds ?? DEFAULT_AD_ROTATION.defaultDisplaySeconds}
                    onChange={(e) =>
                      setSiteSettings({
                        ...siteSettings,
                        adRotation: {
                          ...DEFAULT_AD_ROTATION,
                          ...(siteSettings.adRotation || {}),
                          defaultDisplaySeconds: Math.max(0, Number(e.target.value) || 0),
                        },
                      })
                    }
                    className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white font-semibold"
                  />
                  <div className="text-[10px] text-zinc-500 mt-0.5">0 = stays open until user closes</div>
                </div>
              </div>

              {(siteSettings.ads || []).length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-300 rounded-2xl">
                  No advertisements or offers configured. Click <strong>+ Add Offer / Ad Template</strong> to create one.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  {(siteSettings.ads || []).map((ad, idx) => (
                    <div key={ad.id} className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-900 font-bold text-[10px]">
                          Offer #{idx + 1}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="inline-flex items-center gap-1 font-semibold cursor-pointer text-[11px]">
                            <input
                              type="checkbox"
                              checked={ad.showInCenter !== false}
                              onChange={(e) => {
                                const next = [...(siteSettings.ads || [])];
                                next[idx] = { ...ad, showInCenter: e.target.checked };
                                setSiteSettings({ ...siteSettings, ads: next });
                              }}
                            />
                            Center Popup
                          </label>
                          <label className="inline-flex items-center gap-1 font-semibold cursor-pointer text-[11px]">
                            <input
                              type="checkbox"
                              checked={ad.active}
                              onChange={(e) => {
                                const next = [...(siteSettings.ads || [])];
                                next[idx] = { ...ad, active: e.target.checked };
                                setSiteSettings({ ...siteSettings, ads: next });
                              }}
                            />
                            {ad.active ? 'Active' : 'Paused'}
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setSiteSettings({
                                ...siteSettings,
                                ads: (siteSettings.ads || []).filter((_, i) => i !== idx),
                              })
                            }
                            className="px-2 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[10px]"
                          >
                            Delete
                          </button>
                        </div>
                      </div>

                      <ImageUploader
                        folder="admin"
                        label="Offer Banner Image (Optional — Upload, Gallery, or URL)"
                        value={ad.imageUrl || ''}
                        onChange={(url) => {
                          const next = [...(siteSettings.ads || [])];
                          next[idx] = { ...ad, imageUrl: url };
                          setSiteSettings({ ...siteSettings, ads: next });
                        }}
                      />

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="font-semibold text-zinc-700">Badge</label>
                          <input
                            value={ad.badge}
                            onChange={(e) => {
                              const next = [...(siteSettings.ads || [])];
                              next[idx] = { ...ad, badge: e.target.value };
                              setSiteSettings({ ...siteSettings, ads: next });
                            }}
                            placeholder="OFFER / AD"
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="font-semibold text-zinc-700">Offer Headline *</label>
                          <input
                            value={ad.title}
                            onChange={(e) => {
                              const next = [...(siteSettings.ads || [])];
                              next[idx] = { ...ad, title: e.target.value };
                              setSiteSettings({ ...siteSettings, ads: next });
                            }}
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                            required
                          />
                        </div>
                      </div>

                      <div>
                        <label className="font-semibold text-zinc-700">Offer Details / Description</label>
                        <textarea
                          rows={2}
                          value={ad.description || ''}
                          onChange={(e) => {
                            const next = [...(siteSettings.ads || [])];
                            next[idx] = { ...ad, description: e.target.value };
                            setSiteSettings({ ...siteSettings, ads: next });
                          }}
                          placeholder="Full offer details shown in the centered popup template..."
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                        />
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="font-semibold text-zinc-700">Coupon Code</label>
                          <input
                            value={ad.couponCode || ''}
                            onChange={(e) => {
                              const next = [...(siteSettings.ads || [])];
                              next[idx] = { ...ad, couponCode: e.target.value.toUpperCase() };
                              setSiteSettings({ ...siteSettings, ads: next });
                            }}
                            placeholder="KALA10"
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white font-mono"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-zinc-700">Display (Sec)</label>
                          <input
                            type="number"
                            min={0}
                            value={ad.displaySeconds ?? siteSettings.adRotation?.defaultDisplaySeconds ?? 15}
                            onChange={(e) => {
                              const next = [...(siteSettings.ads || [])];
                              next[idx] = { ...ad, displaySeconds: Math.max(0, Number(e.target.value) || 0) };
                              setSiteSettings({ ...siteSettings, ads: next });
                            }}
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-zinc-700">Max Views</label>
                          <input
                            type="number"
                            min={1}
                            value={ad.maxImpressionsPerUser}
                            onChange={(e) => {
                              const next = [...(siteSettings.ads || [])];
                              next[idx] = { ...ad, maxImpressionsPerUser: Math.max(1, Number(e.target.value)) };
                              setSiteSettings({ ...siteSettings, ads: next });
                            }}
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="font-semibold text-zinc-700">Repeat After (Min)</label>
                          <input
                            type="number"
                            min={0}
                            value={ad.cooldownMinutes}
                            onChange={(e) => {
                              const next = [...(siteSettings.ads || [])];
                              next[idx] = { ...ad, cooldownMinutes: Math.max(0, Number(e.target.value)) };
                              setSiteSettings({ ...siteSettings, ads: next });
                            }}
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-zinc-700">Start Date</label>
                          <input
                            type="date"
                            value={ad.startAt || ''}
                            onChange={(e) => {
                              const next = [...(siteSettings.ads || [])];
                              next[idx] = { ...ad, startAt: e.target.value };
                              setSiteSettings({ ...siteSettings, ads: next });
                            }}
                            className="mt-1 w-full px-2 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-zinc-700">End Date</label>
                          <input
                            type="date"
                            value={ad.endAt || ''}
                            onChange={(e) => {
                              const next = [...(siteSettings.ads || [])];
                              next[idx] = { ...ad, endAt: e.target.value };
                              setSiteSettings({ ...siteSettings, ads: next });
                            }}
                            className="mt-1 w-full px-2 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="font-semibold text-zinc-700">Button Text (Optional)</label>
                          <input
                            value={ad.ctaText || ''}
                            onChange={(e) => {
                              const next = [...(siteSettings.ads || [])];
                              next[idx] = { ...ad, ctaText: e.target.value };
                              setSiteSettings({ ...siteSettings, ads: next });
                            }}
                            placeholder="Shop Now"
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-zinc-700">Button Link</label>
                          <input
                            value={ad.ctaHref || ''}
                            onChange={(e) => {
                              const next = [...(siteSettings.ads || [])];
                              next[idx] = { ...ad, ctaHref: e.target.value };
                              setSiteSettings({ ...siteSettings, ads: next });
                            }}
                            placeholder="/explore"
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </form>
          )}

          {/* PLATFORM VERIFICATION CERTIFICATIONS TAB */}
          {tab === 'certifications' && (
            <form onSubmit={saveSiteSettings} className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-600" /> Platform Verification Certifications
                  </h2>
                  <p className="text-[11px] text-zinc-500">
                    Add official certificates, logos/scans, names, and a short description line. Displayed live on Home &amp; About pages.
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSiteSettings({
                        ...siteSettings,
                        certifications: [
                          ...(siteSettings.certifications || []),
                          {
                            id: `cert-${Date.now()}`,
                            name: 'Handloom Mark Certified',
                            description: 'Verified genuine handloom weave crafted directly by Odisha artisans.',
                            imageUrl: '',
                            issuer: 'Ministry of Textiles',
                            certificateCode: '',
                          },
                        ],
                      });
                    }}
                    className="px-3.5 py-2 rounded-xl bg-zinc-900 text-white text-xs font-semibold"
                  >
                    + Add Certificate
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 text-black text-xs font-bold hover:bg-amber-400"
                  >
                    <Save className="w-4 h-4" /> Save &amp; Publish
                  </button>
                </div>
              </div>

              {(siteSettings.certifications || []).length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-300 rounded-2xl">
                  No certifications added yet. Click <strong>+ Add Certificate</strong> to upload your platform certificates.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  {(siteSettings.certifications || []).map((cert, idx) => (
                    <div key={cert.id} className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          Certificate #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setSiteSettings({
                              ...siteSettings,
                              certifications: (siteSettings.certifications || []).filter((_, i) => i !== idx),
                            })
                          }
                          className="px-2 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[10px]"
                        >
                          Delete
                        </button>
                      </div>

                      <ImageUploader
                        folder="admin"
                        label="Certificate Image / Badge (Upload, Gallery, or URL)"
                        value={cert.imageUrl}
                        onChange={(url) => {
                          const next = [...(siteSettings.certifications || [])];
                          next[idx] = { ...cert, imageUrl: url };
                          setSiteSettings({ ...siteSettings, certifications: next });
                        }}
                      />

                      <div>
                        <label className="font-semibold text-zinc-700">Certificate Name *</label>
                        <input
                          value={cert.name}
                          onChange={(e) => {
                            const next = [...(siteSettings.certifications || [])];
                            next[idx] = { ...cert, name: e.target.value };
                            setSiteSettings({ ...siteSettings, certifications: next });
                          }}
                          placeholder="e.g. Handloom Mark / GI Tag Verified"
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          required
                        />
                      </div>

                      <div>
                        <label className="font-semibold text-zinc-700">Short Line About This Certificate *</label>
                        <textarea
                          rows={2}
                          value={cert.description}
                          onChange={(e) => {
                            const next = [...(siteSettings.certifications || [])];
                            next[idx] = { ...cert, description: e.target.value };
                            setSiteSettings({ ...siteSettings, certifications: next });
                          }}
                          placeholder="One short line explaining what this certificate verifies..."
                          className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          required
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label className="font-semibold text-zinc-700">Issuer (Optional)</label>
                          <input
                            value={cert.issuer || ''}
                            onChange={(e) => {
                              const next = [...(siteSettings.certifications || [])];
                              next[idx] = { ...cert, issuer: e.target.value };
                              setSiteSettings({ ...siteSettings, certifications: next });
                            }}
                            placeholder="e.g. Ministry of Textiles"
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="font-semibold text-zinc-700">Certificate ID (Optional)</label>
                          <input
                            value={cert.certificateCode || ''}
                            onChange={(e) => {
                              const next = [...(siteSettings.certifications || [])];
                              next[idx] = { ...cert, certificateCode: e.target.value };
                              setSiteSettings({ ...siteSettings, certifications: next });
                            }}
                            placeholder="e.g. HM-OD-2026-01"
                            className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </form>
          )}

          {/* ADMIN MEDIA GALLERY TAB (Images, Icons, Logos stored in Supabase Storage) */}
          {tab === 'gallery' && (
            <div className="bg-white rounded-2xl border border-zinc-200 p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold">Admin Media &amp; Public Gallery</h2>
                  <p className="text-[11px] text-zinc-500">
                    Admin-only library (Images, Icons, Logos) is strictly hidden from Sellers &amp; Buyers. Select <strong>Public Gallery Page (/gallery)</strong> to manage photos displayed exclusively on <code>/gallery</code>.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={galleryFolder}
                    onChange={(e) =>
                      setGalleryFolder(
                        e.target.value as 'admin' | 'icons' | 'logos' | 'public-gallery',
                      )
                    }
                    className="px-2.5 py-2 rounded-xl border border-zinc-300 bg-zinc-50 text-xs font-semibold"
                  >
                    <option value="public-gallery">Folder: Public Gallery Page (/gallery)</option>
                    <option value="admin">Folder: Admin Images</option>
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
                        if (galleryTitleInput.trim()) fd.append('title', galleryTitleInput.trim());
                        const res = await fetch('/api/gallery', { method: 'POST', body: fd });
                        const data = await res.json();
                        if (res.ok && data?.ok) {
                          setMsg(`Uploaded to ${galleryFolder}!`);
                          setGalleryTitleInput('');
                          if (galleryFolder === 'public-gallery') setGalleryFilter('public-gallery');
                          loadGallery();
                        } else {
                          setMsg(data?.error || 'Gallery upload failed');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 items-center bg-zinc-50 border border-zinc-200 rounded-xl p-3 text-xs">
                <input
                  value={galleryTitleInput}
                  onChange={(e) => setGalleryTitleInput(e.target.value)}
                  placeholder="Title / caption (e.g. Sambalpuri Loom)"
                  className="px-3 py-1.5 rounded-lg border border-zinc-300 bg-white sm:w-52"
                />
                <input
                  value={galleryUrlInput}
                  onChange={(e) => setGalleryUrlInput(e.target.value)}
                  placeholder="Or paste Image URL (https://...) to add to selected folder"
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-zinc-300 bg-white"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!galleryUrlInput.trim()) return;
                    const res = await fetch('/api/gallery', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        url: galleryUrlInput.trim(),
                        name: galleryTitleInput.trim() || 'Gallery Photo',
                        folder: galleryFolder,
                      }),
                    });
                    const data = await res.json();
                    if (res.ok && data?.ok) {
                      setMsg(`Added URL to ${galleryFolder}!`);
                      setGalleryUrlInput('');
                      setGalleryTitleInput('');
                      if (galleryFolder === 'public-gallery') setGalleryFilter('public-gallery');
                      loadGallery();
                    } else {
                      setMsg(data?.error || 'Could not add URL');
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-zinc-900 text-white font-semibold"
                >
                  + Add URL
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 text-xs">
                {[
                  ['all', `Admin All (${galleryItems.length})`],
                  ['public-gallery', `Public Gallery Page (/gallery) (${publicGalleryItems.length})`],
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
                        ? k === 'public-gallery'
                          ? 'bg-[#9C3D24] text-white border-[#9C3D24]'
                          : 'bg-zinc-900 text-white border-zinc-900'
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
                  {(galleryFilter === 'public-gallery'
                    ? publicGalleryItems
                    : galleryFilter === 'all'
                      ? galleryItems
                      : galleryItems.filter((it) => it.folder === galleryFilter)
                  ).map((item) => (
                    <div
                      key={item.path || item.url}
                      className="rounded-xl border border-zinc-200 bg-zinc-50 p-2 flex flex-col justify-between gap-1.5 text-[11px]"
                    >
                      <div className="h-20 rounded-lg overflow-hidden bg-white border border-zinc-200">
                        <SkeletonImage src={item.url} alt={item.name} />
                      </div>
                      <div className="truncate font-medium text-zinc-700" title={item.name}>
                        {item.folder === 'public-gallery' ? 'Public' : item.folder} · {item.name}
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
                            const fQuery =
                              item.folder === 'public-gallery' ? '&folder=public-gallery' : '';
                            await fetch(
                              `/api/gallery?path=${encodeURIComponent(item.path || '')}&url=${encodeURIComponent(item.url)}${fQuery}`,
                              { method: 'DELETE' },
                            );
                            loadGallery();
                          }}
                          className="px-2 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[10px]"
                        >
                          Del
                        </button>
                      </div>
                    </div>
                  ))}
                  {(galleryFilter === 'public-gallery' ? publicGalleryItems : galleryItems).length === 0 && (
                    <div className="col-span-full py-10 text-center text-xs text-zinc-500">
                      {galleryFilter === 'public-gallery'
                        ? 'No separate Public Gallery images added yet. Select "Public Gallery Page (/gallery)" above and upload or add a URL.'
                        : 'No media uploaded to Supabase Storage yet. Upload your first image, icon, or logo above.'}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* GIFT CARDS & PUSH USER BALANCE (WALLET) TAB */}
          {tab === 'gift-cards' && (
            <div className="space-y-5">
              {/* PUSH BALANCE TO USER'S "MY BALANCE / WALLET" */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setPushingWallet(true);
                  setMsg('');
                  try {
                    const res = await fetch('/api/admin-wallet', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        email: walletForm.email,
                        name: walletForm.name,
                        amountInr: Number(walletForm.amountInr),
                        type: walletForm.type,
                        note: walletForm.note,
                        notifyEmail: walletForm.notifyEmail,
                        by: 'ADMIN',
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || 'Failed to push balance');
                    setMsg(
                      `${walletForm.type === 'CREDIT' ? 'Pushed' : 'Adjusted'} ₹${walletForm.amountInr} for ${walletForm.email}. New balance: ₹${data.wallet?.balanceInr?.toLocaleString('en-IN')}`,
                    );
                    setWalletForm((prev) => ({ ...prev, email: '', name: '', amountInr: 250 }));
                    loadAdminWallets();
                  } catch (err: any) {
                    setMsg(err?.message || 'Could not update wallet balance');
                  } finally {
                    setPushingWallet(false);
                  }
                }}
                className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold flex items-center gap-2">
                      <Wallet className="w-5 h-5 text-emerald-600" /> Push User My Balance (Wallet)
                    </h2>
                    <p className="text-[11px] text-zinc-500">
                      Instantly credit or adjust any buyer&apos;s wallet balance. Updates live in their Profile → My Balance / Wallet.
                    </p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="font-semibold text-zinc-700">User Email *</label>
                    <input
                      type="email"
                      value={walletForm.email}
                      onChange={(e) => setWalletForm({ ...walletForm, email: e.target.value })}
                      placeholder="buyer@example.com"
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-zinc-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Action</label>
                    <select
                      value={walletForm.type}
                      onChange={(e) =>
                        setWalletForm({ ...walletForm, type: e.target.value as 'CREDIT' | 'DEBIT' })
                      }
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-zinc-300 bg-white font-semibold"
                    >
                      <option value="CREDIT">+ Credit (Push Balance)</option>
                      <option value="DEBIT">− Debit (Deduct Balance)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Amount (₹) *</label>
                    <input
                      type="number"
                      min={1}
                      value={walletForm.amountInr}
                      onChange={(e) =>
                        setWalletForm({ ...walletForm, amountInr: Number(e.target.value) })
                      }
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-zinc-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Reason / Note</label>
                    <input
                      value={walletForm.note}
                      onChange={(e) => setWalletForm({ ...walletForm, note: e.target.value })}
                      placeholder="Cashback / Refund / Festive Bonus"
                      className="mt-1 w-full px-3 py-2 rounded-xl border border-zinc-300"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-zinc-600 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={walletForm.notifyEmail}
                      onChange={(e) => setWalletForm({ ...walletForm, notifyEmail: e.target.checked })}
                    />
                    Email user about this wallet update
                  </label>
                  <button
                    type="submit"
                    disabled={pushingWallet}
                    className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {pushingWallet ? 'Updating...' : 'Push Balance to User'}
                  </button>
                </div>

                {adminWallets.length > 0 && (
                  <div className="pt-3 border-t border-zinc-200 space-y-2">
                    <div className="font-bold text-zinc-700">Active User Wallets ({adminWallets.length})</div>
                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {adminWallets.map((w) => (
                        <div
                          key={w.email}
                          className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-zinc-900 truncate">{w.email}</div>
                            <div className="text-[10px] text-zinc-500">
                              {w.transactions?.length || 0} txns · Updated{' '}
                              {w.updatedAt ? new Date(w.updatedAt).toLocaleDateString() : ''}
                            </div>
                          </div>
                          <div className="font-bold text-emerald-700 shrink-0">
                            ₹{Number(w.balanceInr || 0).toLocaleString('en-IN')}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </form>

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

          {/* REGISTERED BUYERS & DIRECT OFFER/AD MAILER */}
          {tab === 'buyers' && canAccessCurrentTab && (
            <AdminBuyersSection
              ads={siteSettings.ads || []}
              onMessage={(text) => setMsg(text)}
            />
          )}

          {/* EMPLOYEES MANAGEMENT (Live Status, Allocate Employees & Works, Categories, Welcome & Policies) */}
          {tab === 'employees' && canAccessCurrentTab && (
            <AdminEmployeesSection
              onToast={(text) => setMsg(text)}
              activeSubTab={employeesSubTab}
              onSubTabChange={setEmployeesSubTab}
            />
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

          {/* APPROVE PRODUCTS & MAKING STORIES (2-Slide Carousel: Slide 1 = Unapproved, Slide 2 = Approved, Full Filters on Both) */}
          {tab === 'products' && (() => {
            const unapprovedAll = products.filter((p) => p.status !== 'APPROVED');
            const approvedAll = products.filter((p) => p.status === 'APPROVED');

            const allDistricts = Array.from(
              new Set(products.map((p) => String(p.district || '').trim()).filter(Boolean)),
            ).sort();

            const featuredCats = siteSettings.featuredCategories || [];
            const extraCatSlugs = Array.from(
              new Set(
                products
                  .map((p) => String(p.category || '').trim())
                  .filter((c) => c && !featuredCats.some((fc) => fc.slug === c || fc.label.toLowerCase() === c.toLowerCase())),
              ),
            );

            const applyProductFilters = (
              list: any[],
              f: {
                query: string;
                sellerId: string;
                category: string;
                subcategory: string;
                district: string;
                status?: string;
                stock?: string;
                sort: string;
              },
            ) => {
              const q = f.query.trim().toLowerCase();
              const selectedCatObj = featuredCats.find((c) => c.slug === f.category || c.label === f.category);
              const filtered = list.filter((p) => {
                if (f.status && f.status !== 'ALL' && p.status !== f.status) return false;
                if (f.stock === 'IN_STOCK' && Number(p.stock ?? 0) <= 0) return false;
                if (f.stock === 'OUT_OF_STOCK' && Number(p.stock ?? 0) > 0) return false;
                if (f.sellerId !== 'ALL') {
                  const pSellerId = p.sellerId || p.seller?.id || '';
                  const pSellerEmail = String(p.sellerEmail || p.seller?.email || '').toLowerCase();
                  const selObj = sellers.find((s) => s.id === f.sellerId);
                  const selEmail = String(selObj?.email || '').toLowerCase();
                  if (pSellerId !== f.sellerId && (!selEmail || pSellerEmail !== selEmail)) return false;
                }
                if (f.category !== 'ALL') {
                  const pCat = String(p.category || '').toLowerCase();
                  const catSlug = (selectedCatObj?.slug || f.category).toLowerCase();
                  const catLabel = (selectedCatObj?.label || f.category).toLowerCase();
                  if (pCat !== catSlug && pCat !== catLabel && !pCat.includes(catSlug) && !pCat.includes(catLabel)) {
                    return false;
                  }
                }
                if (f.subcategory !== 'ALL') {
                  const pSub = String(p.subcategory || p.subCategory || '').toLowerCase();
                  const subObj = (selectedCatObj?.subcategories || []).find(
                    (s) => s.slug === f.subcategory || s.label === f.subcategory,
                  );
                  const subSlug = (subObj?.slug || f.subcategory).toLowerCase();
                  const subLabel = (subObj?.label || f.subcategory).toLowerCase();
                  if (pSub !== subSlug && pSub !== subLabel && !pSub.includes(subSlug) && !pSub.includes(subLabel)) {
                    return false;
                  }
                }
                if (f.district !== 'ALL') {
                  const pDist = String(p.district || p.makingStory?.district || '').trim().toLowerCase();
                  if (pDist !== f.district.toLowerCase()) return false;
                }
                if (q) {
                  const hay = [
                    p.name,
                    p.category,
                    p.subcategory,
                    p.subCategory,
                    p.district,
                    p.makingStory?.makerName,
                    p.makingStory?.village,
                    p.makingStory?.storyCode,
                    p.seller?.shopName,
                    p.sellerEmail,
                  ]
                    .filter(Boolean)
                    .join(' ')
                    .toLowerCase();
                  if (!hay.includes(q)) return false;
                }
                return true;
              });

              return [...filtered].sort((a, b) => {
                if (f.sort === 'PRICE_ASC') return Number(a.priceInr || 0) - Number(b.priceInr || 0);
                if (f.sort === 'PRICE_DESC') return Number(b.priceInr || 0) - Number(a.priceInr || 0);
                if (f.sort === 'STOCK_ASC') return Number(a.stock || 0) - Number(b.stock || 0);
                const ta = new Date(a.createdAt || 0).getTime();
                const tb = new Date(b.createdAt || 0).getTime();
                return tb - ta;
              });
            };

            const filteredUnapproved = applyProductFilters(unapprovedAll, unapprovedFilters);
            const filteredApproved = applyProductFilters(approvedAll, approvedFilters);

            const renderProductCard = (p: any) => {
              const draftPrice = priceDrafts[p.id] ?? p.priceInr;
              const sellerShop =
                p.seller?.shopName ||
                sellers.find((s) => s.id === p.sellerId || (p.sellerEmail && s.email?.toLowerCase() === p.sellerEmail.toLowerCase()))?.shopName ||
                'TruKala Artisan';
              return (
                <div key={p.id} className="bg-white rounded-2xl border border-zinc-200 p-3.5 space-y-2.5 flex flex-col justify-between shadow-sm">
                  <div className="flex gap-3">
                    <SkeletonImage
                      src={p.images?.[0]}
                      alt={p.name}
                      containerClassName="relative w-16 h-16 rounded-xl overflow-hidden border border-zinc-200 shrink-0"
                      className="w-16 h-16 object-cover"
                      fallbackLabel="Craft"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="font-bold text-xs line-clamp-2">{p.name}</div>
                        <span
                          className={`shrink-0 text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                            p.status === 'APPROVED'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : p.status === 'REJECTED'
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                          }`}
                        >
                          {p.status === 'PENDING_APPROVAL' ? 'PENDING' : p.status}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-amber-700 mt-0.5">
                        {p.basePriceInr && p.basePriceInr !== p.priceInr
                          ? `Base ₹${p.basePriceInr} → Live ₹${p.priceInr}`
                          : `Seller Base: ₹${p.priceInr}`}{' '}
                        · Stock {p.stock}
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate">
                        {sellerShop} · {p.makingStory?.makerName || 'Artisan'} ({p.makingStory?.village || p.district})
                      </div>
                      <div className="text-[10px] text-zinc-400 truncate mt-0.5">
                        {p.category}
                        {(p.subcategory || p.subCategory) ? ` / ${p.subcategory || p.subCategory}` : ''} · {p.district}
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
                          [p.id]: Math.round(Number(p.basePriceInr || p.priceInr) * 1.15) + 80,
                        }))
                      }
                      className="text-[10px] font-semibold text-[#9C3D24] hover:underline"
                    >
                      + Add 15% Commission &amp; ₹80 Delivery (₹{Math.round(Number(p.basePriceInr || p.priceInr) * 1.15) + 80})
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                    <span className="text-[10px] font-mono text-zinc-400 truncate">{p.makingStory?.storyCode || p.id}</span>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={() => approveProduct(p.id, 'APPROVED', draftPrice)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold"
                      >
                        {p.status === 'APPROVED' ? 'Update Price' : 'Approve & Publish'}
                      </button>
                      {p.status !== 'REJECTED' && (
                        <button
                          onClick={() => approveProduct(p.id, 'REJECTED')}
                          className="px-2.5 py-1 rounded-lg border border-red-300 hover:bg-red-50 text-red-700 text-[11px] font-semibold"
                        >
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            };

            const renderFilterBar = (
              slideKey: 'unapproved' | 'approved',
              f: any,
              setF: (updater: (prev: any) => any) => void,
              filteredList: any[],
              resetObj: any,
            ) => {
              const selectedCatObj = featuredCats.find((c) => c.slug === f.category || c.label === f.category);
              const subOptions = selectedCatObj
                ? selectedCatObj.subcategories || []
                : featuredCats.flatMap((c) => c.subcategories || []);
              return (
                <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
                      <input
                        type="text"
                        value={f.query}
                        onChange={(e) => setF((prev) => ({ ...prev, query: e.target.value }))}
                        placeholder="Search product, maker, village, story code..."
                        className="px-3 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-medium min-w-[220px] flex-1 max-w-xs"
                      />
                      <select
                        value={f.sellerId}
                        onChange={(e) => setF((prev) => ({ ...prev, sellerId: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold"
                      >
                        <option value="ALL">All Sellers</option>
                        {sellers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.shopName}
                          </option>
                        ))}
                      </select>
                      <select
                        value={f.category}
                        onChange={(e) =>
                          setF((prev) => ({ ...prev, category: e.target.value, subcategory: 'ALL' }))
                        }
                        className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold"
                      >
                        <option value="ALL">All Categories</option>
                        {featuredCats.map((c) => (
                          <option key={c.slug} value={c.slug}>
                            {c.label}
                          </option>
                        ))}
                        {extraCatSlugs.map((slug) => (
                          <option key={slug} value={slug}>
                            {slug}
                          </option>
                        ))}
                      </select>
                      <select
                        value={f.subcategory}
                        onChange={(e) => setF((prev) => ({ ...prev, subcategory: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold"
                      >
                        <option value="ALL">All Subcategories</option>
                        {subOptions.map((sub) => (
                          <option key={sub.slug} value={sub.slug}>
                            {sub.label}
                          </option>
                        ))}
                      </select>
                      <select
                        value={f.district}
                        onChange={(e) => setF((prev) => ({ ...prev, district: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold"
                      >
                        <option value="ALL">All Districts</option>
                        {allDistricts.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                      {slideKey === 'unapproved' ? (
                        <select
                          value={f.status}
                          onChange={(e) => setF((prev) => ({ ...prev, status: e.target.value }))}
                          className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold"
                        >
                          <option value="ALL">All Unapproved</option>
                          <option value="PENDING_APPROVAL">Pending Approval</option>
                          <option value="REJECTED">Rejected</option>
                        </select>
                      ) : (
                        <select
                          value={f.stock}
                          onChange={(e) => setF((prev) => ({ ...prev, stock: e.target.value }))}
                          className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold"
                        >
                          <option value="ALL">All Stock</option>
                          <option value="IN_STOCK">In Stock (&gt; 0)</option>
                          <option value="OUT_OF_STOCK">Out of Stock (0)</option>
                        </select>
                      )}
                      <select
                        value={f.sort}
                        onChange={(e) => setF((prev) => ({ ...prev, sort: e.target.value }))}
                        className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold"
                      >
                        <option value="NEWEST">Newest First</option>
                        <option value="PRICE_ASC">Price: Low to High</option>
                        <option value="PRICE_DESC">Price: High to Low</option>
                        <option value="STOCK_ASC">Stock: Low to High</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setF(() => resetObj)}
                        className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 text-xs font-semibold text-zinc-600"
                      >
                        Reset
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      {renderExportButtons(
                        `kalasetu-${slideKey}-products`,
                        slideKey === 'unapproved' ? 'Unapproved Products Report' : 'Approved Products Report',
                        ['Name', 'Category', 'Subcategory', 'District', 'Price INR', 'Stock', 'Maker', 'Village', 'Status'],
                        filteredList.map((p) => [
                          p.name,
                          p.category,
                          p.subcategory || p.subCategory || '',
                          p.district,
                          p.priceInr,
                          p.stock,
                          p.makingStory?.makerName || '',
                          p.makingStory?.village || '',
                          p.status,
                        ]),
                      )}
                    </div>
                  </div>
                </div>
              );
            };

            return (
              <div
                className="space-y-4"
                onTouchStart={(e) => setProdTouchStartX(e.touches[0].clientX)}
                onTouchEnd={(e) => {
                  if (prodTouchStartX === null) return;
                  const delta = e.changedTouches[0].clientX - prodTouchStartX;
                  setProdTouchStartX(null);
                  if (delta < -50 && productSlide === 0) setProductSlide(1);
                  else if (delta > 50 && productSlide === 1) setProductSlide(0);
                }}
              >
                {/* 2-Slide Switcher Header */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-zinc-200 px-3.5 py-2.5 shadow-sm">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setProductSlide(0)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                        productSlide === 0
                          ? 'bg-[#241610] text-amber-300 shadow-sm'
                          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                      }`}
                    >
                      <span>Slide 1 · Unapproved Products</span>
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${productSlide === 0 ? 'bg-amber-400/20 text-amber-200' : 'bg-white text-zinc-700'}`}>
                        {unapprovedAll.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setProductSlide(1)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                        productSlide === 1
                          ? 'bg-emerald-700 text-white shadow-sm'
                          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                      }`}
                    >
                      <span>Slide 2 · Approved Products</span>
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${productSlide === 1 ? 'bg-white/20 text-white' : 'bg-white text-zinc-700'}`}>
                        {approvedAll.length}
                      </span>
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 mr-1">
                      <button
                        type="button"
                        aria-label="Unapproved Products Slide"
                        onClick={() => setProductSlide(0)}
                        className={`h-2 rounded-full transition-all ${
                          productSlide === 0 ? 'w-5 bg-[#241610]' : 'w-2 bg-zinc-300'
                        }`}
                      />
                      <button
                        type="button"
                        aria-label="Approved Products Slide"
                        onClick={() => setProductSlide(1)}
                        className={`h-2 rounded-full transition-all ${
                          productSlide === 1 ? 'w-5 bg-emerald-700' : 'w-2 bg-zinc-300'
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      disabled={productSlide === 0}
                      onClick={() => setProductSlide(0)}
                      className="px-2.5 py-1 rounded-lg border border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-35"
                    >
                      ← Prev
                    </button>
                    <button
                      type="button"
                      disabled={productSlide === 1}
                      onClick={() => setProductSlide(1)}
                      className="px-2.5 py-1 rounded-lg border border-zinc-200 text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-35"
                    >
                      Next →
                    </button>
                  </div>
                </div>

                {/* Sliding 2-Pane Container */}
                <div className="overflow-hidden">
                  <div
                    className="flex transition-transform duration-500 ease-out"
                    style={{ width: '200%', transform: productSlide === 0 ? 'translateX(0%)' : 'translateX(-50%)' }}
                  >
                    {/* SLIDE 1: UNAPPROVED PRODUCTS */}
                    <div className="w-1/2 pr-1 space-y-3">
                      {renderFilterBar(
                        'unapproved',
                        unapprovedFilters,
                        setUnapprovedFilters,
                        filteredUnapproved,
                        { query: '', sellerId: 'ALL', category: 'ALL', subcategory: 'ALL', district: 'ALL', status: 'ALL', sort: 'NEWEST' },
                      )}
                      {filteredUnapproved.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-xs text-zinc-500">
                          No unapproved products match the selected filters.
                        </div>
                      ) : (
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {filteredUnapproved.map(renderProductCard)}
                        </div>
                      )}
                    </div>

                    {/* SLIDE 2: APPROVED PRODUCTS */}
                    <div className="w-1/2 pl-1 space-y-3">
                      {renderFilterBar(
                        'approved',
                        approvedFilters,
                        setApprovedFilters,
                        filteredApproved,
                        { query: '', sellerId: 'ALL', category: 'ALL', subcategory: 'ALL', district: 'ALL', stock: 'ALL', sort: 'NEWEST' },
                      )}
                      {filteredApproved.length === 0 ? (
                        <div className="bg-white rounded-2xl border border-dashed border-zinc-300 p-8 text-center text-xs text-zinc-500">
                          No approved products match the selected filters.
                        </div>
                      ) : (
                        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                          {filteredApproved.map(renderProductCard)}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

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
                    <div key={so.id} className="bg-white rounded-xl border border-zinc-200 p-2.5 sm:p-3 space-y-2 text-[11px] shadow-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-xs">{so.subOrderNumber}</span>
                            <span className="px-1.5 py-0.5 rounded-full bg-zinc-100 text-zinc-700 font-semibold text-[10px]">
                              ₹{so.amountInr?.toLocaleString('en-IN')}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full font-semibold text-[10px] ${
                                isPendingVerify
                                  ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                  : isDelivered
                                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                    : 'bg-blue-50 text-blue-800 border border-blue-200'
                              }`}
                            >
                              {isPendingVerify ? 'Pending Verify' : so.status.replaceAll('_', ' ')}
                            </span>
                          </div>
                          {so.items && so.items.length > 0 && (
                            <div className="text-zinc-700 font-medium mt-0.5 truncate max-w-md">
                              {so.items.map((it: any) => `${it.productName} × ${it.quantity}`).join(', ')}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => openOrderInvoicePrint(so, siteSettings.invoice)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-300 bg-zinc-50 text-zinc-800 font-semibold hover:bg-zinc-100 text-[11px]"
                          >
                            <Printer className="w-3 h-3" /> Invoice
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const firstItem = so.items?.[0];
                              const matchedProd = products.find(
                                (p: any) => p.id === firstItem?.productId || p.name === firstItem?.productName,
                              );
                              openStoryCardPrint({
                                productName: firstItem?.productName || matchedProd?.name || 'Odisha Handcraft',
                                productImage: matchedProd?.images?.[0],
                                makerName: matchedProd?.makingStory?.makerName || so.seller?.makerName || 'TruKala Artisan',
                                makerImage: matchedProd?.makingStory?.makerPhotoUrl || so.seller?.photoUrl,
                                village: matchedProd?.makingStory?.village || so.seller?.village,
                                district: matchedProd?.makingStory?.district || so.seller?.district,
                                materials: matchedProd?.makingStory?.material,
                                daysTaken: matchedProd?.makingStory?.daysTaken,
                                storyText: matchedProd?.makingStory?.processSummary,
                                storyCode: matchedProd?.makingStory?.storyCode,
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 font-semibold hover:bg-amber-100 text-[11px]"
                          >
                            <QrCode className="w-3 h-3" /> Story
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedOrderModal(so)}
                            className="px-2 py-1 rounded-lg border border-zinc-300 text-zinc-700 font-semibold hover:bg-zinc-50 text-[11px]"
                          >
                            View Full
                          </button>
                          {!isPendingVerify && !so.trackingNumber && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  const res = await fetch('/api/shipping/shiprocket', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      sellerOrderId: so.id,
                                      orderNumber: so.subOrderNumber || so.id,
                                      orderDateIso: so.createdAt,
                                      buyerName: so.order?.buyer?.name || 'TruKala Buyer',
                                      buyerPhone: so.order?.buyer?.mobile || '9000000000',
                                      buyerEmail: so.order?.buyer?.email,
                                      addressLine: addr?.addressLine || 'Odisha',
                                      city: addr?.city || 'Bhubaneswar',
                                      state: addr?.state || 'Odisha',
                                      pincode: addr?.pincode || '751001',
                                      paymentMethod: so.order?.paymentMethod,
                                      subTotalInr: so.subtotalInr || so.order?.totalInr || 500,
                                      items: (so.items || []).map((it: any) => ({
                                        name: it.productName,
                                        sku: it.productId || so.subOrderNumber,
                                        units: it.quantity || 1,
                                        sellingPriceInr: it.unitPriceInr || 500,
                                      })),
                                    }),
                                  });
                                  const data = await res.json();
                                  if (!res.ok) {
                                    setMsg(data?.error || 'Could not book Shiprocket shipment.');
                                    return;
                                  }
                                  setMsg(
                                    `Shiprocket booked! AWB: ${data.shipment?.awbCode || 'Generated'} (${data.shipment?.courierName || 'Courier'})`,
                                  );
                                  await loadAll();
                                } catch (err: any) {
                                  setMsg(err?.message || 'Shiprocket booking error.');
                                }
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-semibold shadow-xs text-[11px]"
                            >
                              Book Shiprocket
                            </button>
                          )}
                          {so.trackingNumber && (
                            <a
                              href={`https://shiprocket.co/tracking/${encodeURIComponent(so.trackingNumber)}`}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-sky-300 bg-sky-50 text-sky-900 font-semibold hover:bg-sky-100 text-[11px]"
                            >
                              AWB: {so.trackingNumber}
                            </a>
                          )}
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
                              className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold shadow-xs text-[11px]"
                            >
                              Verify &amp; Forward
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="grid sm:grid-cols-3 gap-2 bg-zinc-50 rounded-lg p-2 border border-zinc-200/80 text-[11px] leading-snug">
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

                      {/* Seller Activity Stepper (single compact scrollable line) */}
                      <div className="flex items-center gap-1.5 overflow-x-auto text-[10px] pb-0.5 whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium">
                            ✓ Placed
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span
                            className={`px-2 py-0.5 rounded-full border font-medium ${
                              isForwarded
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-amber-50 text-amber-800 border-amber-200'
                            }`}
                          >
                            {isForwarded ? '✓ Admin Forwarded' : '⏳ Awaiting Admin Verify'}
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span
                            className={`px-2 py-0.5 rounded-full border font-medium ${
                              so.status === 'REJECTED'
                                ? 'bg-red-50 text-red-800 border-red-200'
                                : isConfirmed
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                            }`}
                          >
                            {so.status === 'REJECTED'
                              ? '✕ Seller Rejected'
                              : isConfirmed
                                ? '✓ Seller Accepted'
                                : 'Seller Accept / Reject'}
                            {so.acceptedAt ? ` (${new Date(so.acceptedAt).toLocaleDateString('en-IN')})` : ''}
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span
                            className={`px-2 py-0.5 rounded-full border font-medium ${
                              isPacked
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                            }`}
                          >
                            {isPacked ? '✓ Packing Done' : 'Packing'}
                            {so.packedAt ? ` (${new Date(so.packedAt).toLocaleDateString('en-IN')})` : ''}
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span
                            className={`px-2 py-0.5 rounded-full border font-medium ${
                              ['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERING_TOMORROW', 'DELIVERED'].includes(so.status)
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                            }`}
                          >
                            {['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERING_TOMORROW', 'DELIVERED'].includes(so.status)
                              ? '✓ Dispatched'
                              : 'Dispatch'}
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span
                            className={`px-2 py-0.5 rounded-full border font-medium ${
                              ['OUT_FOR_DELIVERY', 'DELIVERING_TOMORROW', 'DELIVERED'].includes(so.status)
                                ? 'bg-blue-50 text-blue-800 border-blue-200'
                                : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                            }`}
                          >
                            {so.status === 'DELIVERING_TOMORROW'
                              ? '🚚 Delivering Tomorrow'
                              : ['OUT_FOR_DELIVERY', 'DELIVERED'].includes(so.status)
                                ? '✓ Out for Delivery'
                                : 'Out for Delivery'}
                          </span>
                          <span className="text-zinc-400">→</span>
                          <span
                            className={`px-2 py-0.5 rounded-full border font-medium ${
                              isDelivered
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                : 'bg-zinc-100 text-zinc-500 border-zinc-200'
                            }`}
                          >
                            {isDelivered ? '✓ Delivered' : 'Delivered'}
                          </span>
                      </div>

                      {/* Admin Delivery Milestone & Expected Date Controls */}
                      {(() => {
                        const savedExpected =
                          so.expectedDeliveryDate ||
                          so.order?.expectedDeliveryDate ||
                          so.shipment?.expectedDeliveryDate ||
                          '';
                        const draft = orderStatusDrafts[so.id] || {
                          status: so.status || 'OUT_FOR_DELIVERY',
                          expectedDate: savedExpected ? String(savedExpected).slice(0, 10) : '',
                        };
                        return (
                          <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center gap-2 text-[11px]">
                            <span className="font-bold text-zinc-700">Admin Delivery Update:</span>
                            <select
                              value={draft.status}
                              onChange={(e) =>
                                setOrderStatusDrafts((prev) => ({
                                  ...prev,
                                  [so.id]: { ...draft, status: e.target.value },
                                }))
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-zinc-50 font-semibold"
                            >
                              <option value="PLACED_AND_PAID">Forwarded to Seller</option>
                              <option value="ACCEPTED">Seller Accepted</option>
                              <option value="PACKED">Packing</option>
                              <option value="PICKED_UP">Dispatched / Out from Seller</option>
                              <option value="IN_TRANSIT">In Transit</option>
                              <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                              <option value="DELIVERING_TOMORROW">Delivering Tomorrow</option>
                              <option value="DELIVERED">Product Arrived / Delivered</option>
                              <option value="REJECTED">Rejected</option>
                            </select>
                            <input
                              type="date"
                              value={draft.expectedDate}
                              onChange={(e) =>
                                setOrderStatusDrafts((prev) => ({
                                  ...prev,
                                  [so.id]: { ...draft, expectedDate: e.target.value },
                                }))
                              }
                              title="Actual Delivery Date from Shipment"
                              className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-zinc-50"
                            />
                            <button
                              type="button"
                              onClick={async () => {
                                await apiFetch(`/admin/orders/${so.id}/status`, {
                                  method: 'PATCH',
                                  body: JSON.stringify({
                                    status: draft.status,
                                    expectedDate: draft.expectedDate || undefined,
                                    orderId: so.order?.id,
                                    shipmentId: so.shipment?.id,
                                  }),
                                });
                                setMsg(
                                  `Order ${so.subOrderNumber} updated to ${draft.status.replaceAll('_', ' ')}${draft.expectedDate ? ` (Delivery: ${draft.expectedDate})` : ''}!`,
                                );
                                await loadAll(true);
                              }}
                              className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white font-semibold hover:bg-[#9C3D24]"
                            >
                              Update Status
                            </button>
                            {!isDelivered && !isPendingVerify && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await apiFetch(`/admin/orders/${so.id}/status`, {
                                    method: 'PATCH',
                                    body: JSON.stringify({
                                      status: 'DELIVERED',
                                      expectedDate: draft.expectedDate || undefined,
                                      orderId: so.order?.id,
                                      shipmentId: so.shipment?.id,
                                    }),
                                  });
                                  setMsg(`Order ${so.subOrderNumber} marked as Product Arrived / Delivered!`);
                                  await loadAll(true);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800"
                              >
                                Mark Arrived
                              </button>
                            )}
                          </div>
                        );
                      })()}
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

          {/* BUYER ANALYTICS TAB (Most Selling & Most Time-Spent Products) */}
          {tab === 'buyer-analytics' && (
            <div className="space-y-5 text-xs">
              <div className="grid lg:grid-cols-2 gap-5">
                {/* Most Selling Products */}
                <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-zinc-900">Most Selling Products</h3>
                      <p className="text-[11px] text-zinc-500">Ranked by units sold &amp; revenue from placed orders</p>
                    </div>
                    {renderExportButtons(
                      'kalasetu-top-selling',
                      'Most Selling Products Analytics',
                      ['Product Name', 'Units Sold', 'Revenue INR'],
                      (analyticsData?.topSelling || []).map((p: any) => [
                        p.productName,
                        p.unitsSold,
                        p.revenueInr,
                      ]),
                    )}
                  </div>

                  {(analyticsData?.topSelling || []).length === 0 ? (
                    <div className="py-8 text-center text-zinc-500">No sales data recorded yet.</div>
                  ) : (
                    <div className="space-y-2.5">
                      {(analyticsData?.topSelling || []).map((item: any, idx: number) => {
                        const maxUnits = analyticsData.topSelling[0]?.unitsSold || 1;
                        const pct = Math.max(8, Math.round((item.unitsSold / maxUnits) * 100));
                        return (
                          <div key={item.productId} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-zinc-900 truncate">
                                #{idx + 1} {item.productName}
                              </span>
                              <span className="font-bold text-[#9C3D24] shrink-0">
                                {item.unitsSold} sold · ₹{item.revenueInr?.toLocaleString('en-IN')}
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-zinc-200 overflow-hidden">
                              <div className="h-full bg-[#9C3D24] rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Most Time-Spent Products */}
                <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-bold text-zinc-900">Most Time-Spent Products</h3>
                      <p className="text-[11px] text-zinc-500">Products where buyers spend the longest browsing time</p>
                    </div>
                    {renderExportButtons(
                      'kalasetu-time-spent',
                      'Buyer Product Dwell-Time Analytics',
                      ['Product Name', 'Views', 'Total Seconds', 'Avg Seconds / View'],
                      (analyticsData?.mostTimeSpent || []).map((p: any) => [
                        p.productName,
                        p.views,
                        p.totalSeconds,
                        p.avgSeconds,
                      ]),
                    )}
                  </div>

                  {(analyticsData?.mostTimeSpent || []).length === 0 ? (
                    <div className="py-8 text-center text-zinc-500">
                      No product browsing time recorded yet. Open any product page to start tracking.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {(analyticsData?.mostTimeSpent || []).map((item: any, idx: number) => {
                        const maxSec = analyticsData.mostTimeSpent[0]?.totalSeconds || 1;
                        const pct = Math.max(8, Math.round((item.totalSeconds / maxSec) * 100));
                        return (
                          <div key={item.productId} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-zinc-900 truncate">
                                #{idx + 1} {item.productName}
                              </span>
                              <span className="font-bold text-emerald-700 shrink-0">
                                {item.totalSeconds}s total ({item.avgSeconds}s avg · {item.views} views)
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-zinc-200 overflow-hidden">
                              <div className="h-full bg-emerald-600 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SYSTEM HEALTH, LIVE API TRAFFIC, HALTS & ERRORS TAB */}
          {tab === 'system-health' && (
            <div className="space-y-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white rounded-2xl border border-zinc-200 p-4">
                  <div className="text-zinc-500">Live Status</div>
                  <div className={`text-lg font-bold mt-1 ${telemetryData?.summary?.health === 'DEGRADED' ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {telemetryData?.summary?.health || 'HEALTHY'}
                  </div>
                </div>
                <div className="bg-white rounded-2xl border border-zinc-200 p-4">
                  <div className="text-zinc-500">Total API Calls</div>
                  <div className="text-lg font-bold mt-1">{telemetryData?.summary?.totalRequests ?? 0}</div>
                </div>
                <div className="bg-white rounded-2xl border border-zinc-200 p-4">
                  <div className="text-zinc-500">Slow Halts (&gt;5s)</div>
                  <div className="text-lg font-bold text-amber-700 mt-1">{telemetryData?.summary?.totalHalts ?? 0}</div>
                </div>
                <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex items-center justify-between">
                  <div>
                    <div className="text-zinc-500">Live Errors</div>
                    <div className="text-lg font-bold text-red-700 mt-1">{telemetryData?.summary?.totalErrors ?? 0}</div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await fetch('/api/telemetry', { method: 'DELETE' });
                      loadAll(true);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-300 text-[11px] font-semibold hover:bg-zinc-50"
                  >
                    Clear Logs
                  </button>
                </div>
              </div>

              <div className="grid lg:grid-cols-2 gap-5">
                {/* Most Requested APIs & Latency */}
                <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-zinc-900">Live API Calls &amp; Latency</h3>
                  {(telemetryData?.apis || []).length === 0 ? (
                    <div className="py-6 text-center text-zinc-500">No API calls recorded yet.</div>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {(telemetryData?.apis || []).map((api: any) => {
                        const avgMs = api.count > 0 ? Math.round(api.totalMs / api.count) : 0;
                        return (
                          <div key={api.endpoint} className="p-3 rounded-xl bg-zinc-50 border border-zinc-200 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <code className="font-bold text-zinc-900 truncate block">{api.endpoint}</code>
                              <div className="text-[11px] text-zinc-500">
                                Avg {avgMs}ms · Max {api.maxMs}ms · Halts: {api.haltCount} · Fails: {api.errorCount}
                              </div>
                            </div>
                            <span className="px-2.5 py-1 rounded-full bg-zinc-900 text-amber-400 font-bold shrink-0">
                              {api.count} reqs
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Live Website Errors, Component Fails & API Fails */}
                <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                  <h3 className="text-sm font-bold text-zinc-900">Website Live Errors, Component &amp; API Fails</h3>
                  {(telemetryData?.errors || []).length === 0 ? (
                    <div className="py-6 text-center text-emerald-700 font-semibold">
                      ✓ Zero live errors or halts recorded!
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {(telemetryData?.errors || []).map((err: any) => (
                        <div
                          key={err.id}
                          className={`p-3 rounded-xl border space-y-0.5 ${
                            err.type === 'halt'
                              ? 'bg-amber-50 border-amber-200 text-amber-950'
                              : 'bg-red-50 border-red-200 text-red-950'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold uppercase text-[10px]">
                              {err.type.replace('_', ' ')} · {err.source}
                            </span>
                            <span className="text-[10px] opacity-75">
                              {new Date(err.at).toLocaleTimeString('en-IN')}
                            </span>
                          </div>
                          <div>{err.message}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SUPPORT, COMPLAINTS & IMPROVEMENT MESSAGES TAB */}
          {tab === 'support' && canAccessCurrentTab && (
            <div className="space-y-5 text-xs">
              {/* Summary KPIs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  ['Total Messages', supportTickets.length, 'text-zinc-900'],
                  ['Pending', supportTickets.filter((t) => t.status === 'PENDING').length, 'text-red-700'],
                  ['In Process', supportTickets.filter((t) => t.status === 'IN_PROCESS').length, 'text-amber-700'],
                  ['Solved', supportTickets.filter((t) => t.status === 'SOLVED').length, 'text-emerald-700'],
                ].map(([lbl, val, tone]) => (
                  <div key={String(lbl)} className="bg-white rounded-2xl border border-zinc-200 p-4">
                    <div className="text-[10px] font-bold uppercase text-zinc-500">{lbl}</div>
                    <div className={`text-2xl font-bold mt-1 ${tone}`}>{val}</div>
                  </div>
                ))}
              </div>

              {/* Editable Support Social & Direct Contact Links */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingChannels(true);
                  setMsg('');
                  try {
                    const res = await fetch('/api/support', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'save-channels', ...supportChannels }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || 'Failed to save support links');
                    setMsg('Support contact & social platform links updated live on /support!');
                  } catch (err: any) {
                    setMsg(err?.message || 'Error saving links');
                  } finally {
                    setSavingChannels(false);
                  }
                }}
                className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900">
                      Support Social &amp; Platform Links (Shown on /support)
                    </h3>
                    <p className="text-[11px] text-zinc-500">
                      Users contacting you via WhatsApp, Telegram, Instagram, Facebook, or YouTube message directly on those platforms.
                    </p>
                  </div>
                  <button
                    type="submit"
                    disabled={savingChannels}
                    className="px-4 py-2 rounded-xl bg-amber-500 text-black font-bold hover:bg-amber-400"
                  >
                    {savingChannels ? 'Saving...' : 'Save Platform Links'}
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {(
                    [
                      ['phone', 'Phone Number', '+91 90000 00000'],
                      ['whatsapp', 'WhatsApp Link', 'https://wa.me/91...'],
                      ['telegram', 'Telegram Link', 'https://t.me/...'],
                      ['instagram', 'Instagram Link', 'https://instagram.com/...'],
                      ['email', 'Support Email', 'artisanhand2026@gmail.com'],
                      ['facebook', 'Facebook Link', 'https://facebook.com/...'],
                      ['youtube', 'YouTube Link', 'https://youtube.com/...'],
                      ['hours', 'Support Hours', 'Mon–Sat · 9 AM – 7 PM IST'],
                    ] as const
                  ).map(([field, lbl, ph]) => (
                    <div key={field}>
                      <label className="font-semibold text-zinc-600">{lbl}</label>
                      <input
                        value={supportChannels[field]}
                        onChange={(e) =>
                          setSupportChannels({ ...supportChannels, [field]: e.target.value })
                        }
                        placeholder={ph}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-zinc-50"
                      />
                    </div>
                  ))}
                </div>
              </form>

              {/* Complaints & Improvement Messages Inbox */}
              <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-zinc-900">
                    Incoming Complaints &amp; Improvement Messages
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    {(['ALL', 'PENDING', 'IN_PROCESS', 'SOLVED'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setSupportStatusFilter(st)}
                        className={`px-3 py-1 rounded-full font-semibold border text-[11px] ${
                          supportStatusFilter === st
                            ? 'bg-zinc-900 text-white border-zinc-900'
                            : 'bg-zinc-50 text-zinc-600 border-zinc-200'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                    <select
                      value={supportTypeFilter}
                      onChange={(e) => setSupportTypeFilter(e.target.value)}
                      className="px-2.5 py-1 rounded-lg border border-zinc-300 bg-white font-semibold text-[11px]"
                    >
                      <option value="ALL">All Types</option>
                      <option value="COMPLAINT">Complaints</option>
                      <option value="IMPROVEMENT">Improvements</option>
                      <option value="ORDER_HELP">Order Help</option>
                      <option value="GENERAL">General</option>
                    </select>
                    <button
                      type="button"
                      onClick={loadAdminSupport}
                      className="px-2.5 py-1 rounded-lg border border-zinc-200 font-semibold hover:bg-zinc-50"
                    >
                      Refresh
                    </button>
                  </div>
                </div>

                {supportTickets.filter(
                  (t) =>
                    (supportStatusFilter === 'ALL' || t.status === supportStatusFilter) &&
                    (supportTypeFilter === 'ALL' || t.type === supportTypeFilter),
                ).length === 0 ? (
                  <div className="py-10 text-center text-zinc-500 border border-dashed border-zinc-200 rounded-xl">
                    No support messages matching your filter yet.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {supportTickets
                      .filter(
                        (t) =>
                          (supportStatusFilter === 'ALL' || t.status === supportStatusFilter) &&
                          (supportTypeFilter === 'ALL' || t.type === supportTypeFilter),
                      )
                      .map((ticket) => (
                        <div
                          key={ticket.id}
                          className="p-4 rounded-2xl bg-zinc-50 border border-zinc-200 space-y-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <code className="font-bold text-[#9C3D24]">{ticket.ticketCode}</code>
                              <span className="px-2 py-0.5 rounded-full bg-white border border-zinc-200 text-[10px] font-bold">
                                {ticket.type.replace('_', ' ')}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  ticket.status === 'SOLVED'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : ticket.status === 'IN_PROCESS'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-red-100 text-red-700'
                                }`}
                              >
                                {ticket.status.replace('_', ' ')}
                              </span>
                              {ticket.orderNumber && (
                                <span className="text-[11px] font-semibold text-zinc-600">
                                  Order: {ticket.orderNumber}
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] text-zinc-400">
                              {new Date(ticket.createdAt).toLocaleString()}
                            </span>
                          </div>

                          <div>
                            <div className="font-bold text-sm text-zinc-900">{ticket.subject}</div>
                            <p className="text-zinc-700 mt-0.5 leading-relaxed">{ticket.message}</p>
                          </div>

                          <div className="text-[11px] text-zinc-600">
                            From: <strong>{ticket.name}</strong>
                            {ticket.email && ` · ${ticket.email}`}
                            {ticket.phone && ` · ${ticket.phone}`}
                          </div>

                          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-200">
                            <input
                              value={supportNoteDrafts[ticket.id] ?? ticket.adminNote ?? ''}
                              onChange={(e) =>
                                setSupportNoteDrafts((prev) => ({
                                  ...prev,
                                  [ticket.id]: e.target.value,
                                }))
                              }
                              placeholder="Write resolution note / reply to user..."
                              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-zinc-300 bg-white"
                            />
                            {(
                              [
                                ['PENDING', 'Pending', 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'],
                                ['IN_PROCESS', 'In Process', 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'],
                                ['SOLVED', 'Mark Solved', 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700'],
                              ] as const
                            ).map(([st, lbl, cls]) => (
                              <button
                                key={st}
                                type="button"
                                onClick={async () => {
                                  const note = supportNoteDrafts[ticket.id] ?? ticket.adminNote ?? '';
                                  const res = await fetch('/api/support', {
                                    method: 'PATCH',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      id: ticket.id,
                                      status: st,
                                      adminNote: note,
                                      notifyEmail: Boolean(ticket.email),
                                    }),
                                  });
                                  const data = await res.json();
                                  if (res.ok && data?.ticket) {
                                    setSupportTickets((prev) =>
                                      prev.map((x) => (x.id === ticket.id ? data.ticket : x)),
                                    );
                                    setMsg(`Ticket ${ticket.ticketCode} marked ${st.replace('_', ' ')}!`);
                                  } else {
                                    setMsg(data?.error || 'Update failed');
                                  }
                                }}
                                className={`px-3 py-1.5 rounded-lg border font-bold text-[11px] transition ${cls}`}
                              >
                                {lbl}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch(`/api/support?id=${encodeURIComponent(ticket.id)}`, {
                                  method: 'DELETE',
                                });
                                setSupportTickets((prev) => prev.filter((x) => x.id !== ticket.id));
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-zinc-300 text-zinc-500 hover:text-red-700 hover:border-red-200 text-[11px]"
                            >
                              Delete
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* EMAIL CAMPAIGNS TAB (Company Senders + Individual & Bulk Personalized Offers / Ads / Messages) */}
          {/* WHATSAPP GATEWAY (OpenMessage / OpenWA) */}
          {tab === 'whatsapp' && (
            <AdminWhatsAppSection onToast={(text) => setMsg(text)} />
          )}

          {tab === 'email-campaigns' && (
            <div className="space-y-4 text-xs">
              {/* Company Sender Emails & App Passwords Manager */}
              <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-zinc-900">
                      Company Sender Emails &amp; App Passwords
                    </h2>
                    <p className="text-[11px] text-zinc-500">
                      Recipients see the selected Company Email (never your personal admin login email). Default env fallback: <strong>{defaultEnvSenderEmail}</strong>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddSenderForm((v) => !v)}
                    className="px-3 py-1.5 rounded-xl bg-[#18181B] text-amber-400 font-bold hover:bg-zinc-800"
                  >
                    {showAddSenderForm ? 'Close' : '+ Add Company Email'}
                  </button>
                </div>

                {showAddSenderForm && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setSavingSender(true);
                      setMsg('');
                      try {
                        const res = await fetch('/api/admin-email-senders', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify(newSender),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error || 'Could not save sender email.');
                        setEmailSenders(data.senders || []);
                        const def = (data.senders || []).find((s: any) => s.isDefault) || data.senders?.[0];
                        if (def) setSelectedSenderId(def.id);
                        setNewSender({ label: '', companyName: 'TruKala', email: '', appPassword: '', isDefault: false });
                        setShowAddSenderForm(false);
                        setMsg('Company sender email & App Password saved (encrypted)!');
                      } catch (err: any) {
                        setMsg(err?.message || 'Failed to save sender email');
                      } finally {
                        setSavingSender(false);
                      }
                    }}
                    className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5 bg-zinc-50 p-3 rounded-xl border border-zinc-200 items-end"
                  >
                    <div>
                      <label className="font-semibold text-zinc-700">Label</label>
                      <input
                        value={newSender.label}
                        onChange={(e) => setNewSender({ ...newSender, label: e.target.value })}
                        placeholder="e.g. Support / Offers"
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Company Display Name *</label>
                      <input
                        value={newSender.companyName}
                        onChange={(e) => setNewSender({ ...newSender, companyName: e.target.value })}
                        placeholder="TruKala"
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Company Email *</label>
                      <input
                        type="email"
                        value={newSender.email}
                        onChange={(e) => setNewSender({ ...newSender, email: e.target.value })}
                        placeholder="offers@kalasetu.in"
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Gmail App Password *</label>
                      <input
                        type="password"
                        value={newSender.appPassword}
                        onChange={(e) => setNewSender({ ...newSender, appPassword: e.target.value })}
                        placeholder="16-char App Password"
                        className="mt-1 w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                        required
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 font-semibold text-zinc-700">
                        <input
                          type="checkbox"
                          checked={newSender.isDefault}
                          onChange={(e) => setNewSender({ ...newSender, isDefault: e.target.checked })}
                        />
                        Default
                      </label>
                      <button
                        type="submit"
                        disabled={savingSender}
                        className="flex-1 py-2 px-3 rounded-lg bg-emerald-700 text-white font-bold hover:bg-emerald-800"
                      >
                        {savingSender ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  </form>
                )}

                {emailSenders.length > 0 && (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {emailSenders.map((snd) => (
                      <div
                        key={snd.id}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                          snd.isDefault ? 'bg-amber-50/70 border-amber-300' : 'bg-zinc-50 border-zinc-200'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-zinc-900 truncate">
                            {snd.label || snd.companyName} ({snd.companyName})
                          </div>
                          <div className="text-[11px] text-zinc-600 truncate">{snd.email}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {snd.isDefault ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              Default
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch('/api/admin-email-senders', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ action: 'set-default', id: snd.id }),
                                });
                                const data = await res.json();
                                if (res.ok) setEmailSenders(data.senders || []);
                              }}
                              className="px-2 py-0.5 rounded-lg border border-zinc-300 bg-white text-[10px] font-semibold hover:bg-zinc-100"
                            >
                              Set Default
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await fetch(`/api/admin-email-senders?id=${encodeURIComponent(snd.id)}`, {
                                method: 'DELETE',
                              });
                              const data = await res.json();
                              if (res.ok) setEmailSenders(data.senders || []);
                            }}
                            className="px-2 py-0.5 rounded-lg border border-red-200 text-red-700 text-[10px] font-semibold hover:bg-red-50"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-zinc-200 p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="text-base font-bold text-zinc-900">Send Branded Emails (Offers, Ads &amp; Messages)</h2>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Every recipient receives an individual email with the TruKala Logo &amp; Name addressed personally to them.
                </p>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSendingEmail(true);
                  setMsg('');
                  try {
                    let targets: Array<{ email: string; name: string }> = [];
                    if (emailMode === 'INDIVIDUAL') {
                      if (!customRecipient.email.trim()) throw new Error('Recipient email is required.');
                      targets = [
                        {
                          email: customRecipient.email.trim(),
                          name: customRecipient.name.trim() || customRecipient.email.split('@')[0],
                        },
                      ];
                    } else if (emailMode === 'ALL_BUYERS') {
                      targets = emailRecipientsList.filter((r) => r.role === 'BUYER');
                    } else if (emailMode === 'ALL_SELLERS') {
                      targets = emailRecipientsList.filter((r) => r.role === 'SELLER');
                    } else {
                      targets = emailRecipientsList.filter((r) => selectedRecipients.includes(r.email));
                    }
                    if (targets.length === 0) throw new Error('No recipients selected.');

                    const res = await fetch('/api/admin-email', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        subject: emailCampaign.subject,
                        heading: emailCampaign.heading || `${emailCampaign.category}: ${emailCampaign.subject}`,
                        message: emailCampaign.message,
                        imageUrl: emailCampaign.imageUrl || undefined,
                        senderId: selectedSenderId || undefined,
                        ctaText: emailCampaign.ctaText || undefined,
                        ctaHref: emailCampaign.ctaHref || undefined,
                        recipients: targets,
                      }),
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.error || 'Failed to send emails');
                    setMsg(`Sent ${data.sentCount} personalized email(s) successfully!`);
                    setEmailCampaign((prev) => ({ ...prev, subject: '', heading: '', message: '', imageUrl: '' }));
                  } catch (err: any) {
                    setMsg(err?.message || 'Email send failed');
                  } finally {
                    setSendingEmail(false);
                  }
                }}
                className="space-y-4"
              >
                <div className="flex flex-wrap gap-2 font-semibold">
                  {[
                    ['INDIVIDUAL', 'Single Individual'],
                    ['ALL_BUYERS', `All Buyers (${emailRecipientsList.filter((r) => r.role === 'BUYER').length})`],
                    ['ALL_SELLERS', `All Sellers (${emailRecipientsList.filter((r) => r.role === 'SELLER').length})`],
                    ['SELECTED', 'Select Multiple Users'],
                  ].map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setEmailMode(k as any)}
                      className={`px-3 py-1.5 rounded-xl border ${
                        emailMode === k
                          ? 'bg-[#18181B] text-amber-400 border-[#18181B]'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-700'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {emailMode === 'INDIVIDUAL' && (
                  <div className="grid sm:grid-cols-2 gap-3 bg-zinc-50 p-3 rounded-xl border border-zinc-200">
                    <div>
                      <label className="font-semibold text-zinc-700">Recipient Name *</label>
                      <input
                        value={customRecipient.name}
                        onChange={(e) => setCustomRecipient({ ...customRecipient, name: e.target.value })}
                        placeholder="e.g. Ananya Mohanty"
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Recipient Email *</label>
                      <input
                        type="email"
                        value={customRecipient.email}
                        onChange={(e) => setCustomRecipient({ ...customRecipient, email: e.target.value })}
                        placeholder="buyer@example.com"
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                  </div>
                )}

                {emailMode === 'SELECTED' && (
                  <div className="bg-zinc-50 p-3 rounded-xl border border-zinc-200 max-h-44 overflow-y-auto space-y-1.5">
                    <div className="font-semibold text-zinc-700 mb-1">
                      Select Recipients ({selectedRecipients.length} selected):
                    </div>
                    <div className="grid sm:grid-cols-2 gap-1.5">
                      {emailRecipientsList.map((r) => (
                        <label key={r.email} className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-zinc-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={selectedRecipients.includes(r.email)}
                            onChange={(e) =>
                              setSelectedRecipients((prev) =>
                                e.target.checked ? [...prev, r.email] : prev.filter((em) => em !== r.email),
                              )
                            }
                          />
                          <span className="truncate">
                            <strong>{r.name}</strong> ({r.role}) · {r.email}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid sm:grid-cols-4 gap-3">
                  <div>
                    <label className="font-semibold text-zinc-700">Send From (Company Email)</label>
                    <select
                      value={selectedSenderId}
                      onChange={(e) => setSelectedSenderId(e.target.value)}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                    >
                      {emailSenders.length === 0 ? (
                        <option value="">TruKala ({defaultEnvSenderEmail})</option>
                      ) : (
                        emailSenders.map((snd) => (
                          <option key={snd.id} value={snd.id}>
                            {snd.companyName} ({snd.email})
                          </option>
                        ))
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Email Type</label>
                    <select
                      value={emailCampaign.category}
                      onChange={(e) => setEmailCampaign({ ...emailCampaign, category: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                    >
                      <option value="New Offer">New Offer</option>
                      <option value="Advertisement">Advertisement</option>
                      <option value="Platform Update">Announcement / Message</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="font-semibold text-zinc-700">Email Subject *</label>
                    <input
                      value={emailCampaign.subject}
                      onChange={(e) => setEmailCampaign({ ...emailCampaign, subject: e.target.value })}
                      placeholder="e.g. Festive Sambalpuri Handloom Offer — Up to 15% Off"
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-zinc-700">Message Body *</label>
                  <textarea
                    rows={4}
                    value={emailCampaign.message}
                    onChange={(e) => setEmailCampaign({ ...emailCampaign, message: e.target.value })}
                    placeholder="Write your offer, advertisement, or announcement..."
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                    required
                  />
                </div>

                <div className="bg-zinc-50 rounded-xl border border-zinc-200 p-3 space-y-2">
                  <div className="font-semibold text-zinc-700">
                    Attach Email Image (PNG / JPG / WebP — Optional)
                  </div>
                  <ImageUploader
                    folder="admin"
                    label="Upload Email Banner Image (PNG/JPG/WebP)"
                    value={emailCampaign.imageUrl}
                    onChange={(url) => setEmailCampaign((prev) => ({ ...prev, imageUrl: url }))}
                  />
                  <input
                    value={emailCampaign.imageUrl}
                    onChange={(e) => setEmailCampaign({ ...emailCampaign, imageUrl: e.target.value })}
                    placeholder="Or paste an image URL (https://.../banner.jpg)"
                    className="w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-zinc-700">Button Text (Optional)</label>
                    <input
                      value={emailCampaign.ctaText}
                      onChange={(e) => setEmailCampaign({ ...emailCampaign, ctaText: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Button Link (Optional)</label>
                    <input
                      value={emailCampaign.ctaHref}
                      onChange={(e) => setEmailCampaign({ ...emailCampaign, ctaHref: e.target.value })}
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={sendingEmail}
                  className="px-5 py-2.5 rounded-xl bg-[#9C3D24] text-white font-bold hover:bg-[#7D2E19] disabled:opacity-60"
                >
                  {sendingEmail ? 'Sending Individual Emails...' : 'Send Branded Email(s)'}
                </button>
              </form>
              </div>
            </div>
          )}

          {!canAccessCurrentTab && (
            <div className="bg-white rounded-2xl border border-amber-200 p-8 text-center space-y-2">
              <div className="text-base font-bold text-zinc-900">Access Restricted</div>
              <p className="text-xs text-zinc-500">
                Your admin account does not have permission to view this section. Ask the Primary Super Admin to allocate it under Admin Profile.
              </p>
            </div>
          )}

          {/* ADMIN PROFILE & CREATE NEW ADMIN CREDENTIALS */}
          {tab === 'admin-profile' && canAccessCurrentTab && (
            <div className="space-y-5 text-xs">
              <div className="bg-white rounded-2xl border border-zinc-200 p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700">
                    {activeAdmin.isPrimary ? 'Active Super Admin Session' : 'Active Sub-Admin Session'}
                  </div>
                  <h2 className="text-lg font-bold text-zinc-900 mt-0.5">{activeAdmin.name}</h2>
                  <div className="text-zinc-600">{activeAdmin.email}</div>
                </div>
                <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                  {activeAdmin.isPrimary ? 'SUPER ADMIN' : `SUB-ADMIN · ${activeAdmin.roleLabel || 'Limited'}`} · HttpOnly Session + 2-Step OTP
                </span>
              </div>

              {/* Admin Profile Quick Sections (including Public Site Editor) */}
              <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                  Admin Profile Controls &amp; Public Site Editor
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {adminProfileSubItems
                    .filter((s) => s.key !== 'admin-profile')
                    .map((sub) => {
                      const SubIcon = sub.icon;
                      return (
                        <button
                          key={sub.key}
                          type="button"
                          onClick={() => setTab(sub.key)}
                          className="flex items-start gap-2.5 p-3 rounded-xl border border-zinc-200 bg-zinc-50/70 hover:bg-amber-50 hover:border-amber-300 text-left transition"
                        >
                          <SubIcon className="w-4 h-4 text-[#9C3D24] shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <div className="font-bold text-zinc-900 truncate">{sub.label}</div>
                            <div className="text-[11px] text-zinc-500 truncate">{sub.desc}</div>
                          </div>
                        </button>
                      );
                    })}
                </div>
              </div>

              {activeAdmin.isPrimary && !showAddAdminForm && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowAddAdminForm(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-900 text-white font-bold hover:bg-[#9C3D24] shadow-xs"
                  >
                    <UserPlus className="w-4 h-4" /> + Add New Sub-Admin
                  </button>
                </div>
              )}

              {activeAdmin.isPrimary && showAddAdminForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setMsg('');
                  const res = await fetch('/api/admin-accounts', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(newAdminForm),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    setMsg(data.error || 'Failed to add Sub-Admin');
                    return;
                  }
                  setMsg(
                    data.warning
                      ? `Sub-Admin ${data.admin.email} created — WARNING: ${data.warning}`
                      : `New Sub-Admin ${data.admin.email} created with ${data.admin.allowedSections?.length || 1} allowed section(s)!`,
                  );
                  setNewAdminForm({
                    name: '',
                    email: '',
                    password: '',
                    roleLabel: 'Sub-Admin',
                    allowedSections: ['dashboard', 'orders', 'products', 'sellers'],
                  });
                  setShowAddAdminForm(false);
                  loadAll(true);
                }}
                className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-zinc-900">Create New Sub-Admin Credential &amp; Allocate Sections</h3>
                    <p className="text-[11px] text-zinc-500">
                      Sub-Admins only get access to the sections you allocate below and cannot create or remove other accounts.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAddAdminForm(false)}
                    className="px-3 py-1 rounded-lg border border-zinc-300 text-zinc-600 hover:bg-zinc-50 font-semibold text-[11px]"
                  >
                    Close
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-zinc-700">Sub-Admin Full Name *</label>
                    <input
                      value={newAdminForm.name}
                      onChange={(e) => setNewAdminForm({ ...newAdminForm, name: e.target.value })}
                      placeholder="e.g. Satyajit Patnaik"
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Sub-Admin Email *</label>
                    <input
                      type="email"
                      value={newAdminForm.email}
                      onChange={(e) => setNewAdminForm({ ...newAdminForm, email: e.target.value })}
                      placeholder="subadmin@example.com"
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Password (min 6 chars) *</label>
                    <input
                      type="password"
                      minLength={6}
                      value={newAdminForm.password}
                      onChange={(e) => setNewAdminForm({ ...newAdminForm, password: e.target.value })}
                      placeholder="••••••••"
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
                      required
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-zinc-700">Sub-Admin Label</label>
                    <input
                      value={newAdminForm.roleLabel}
                      onChange={(e) => setNewAdminForm({ ...newAdminForm, roleLabel: e.target.value })}
                      placeholder="Sub-Admin / Field Verifier"
                      className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
                    />
                  </div>
                </div>

                {/* Section Allocation Checkboxes */}
                <div className="space-y-2 p-3.5 rounded-xl bg-zinc-50 border border-zinc-200">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-zinc-800">
                      Allowed Sidebar Sections ({newAdminForm.allowedSections.length} selected)
                    </span>
                    <div className="flex gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          setNewAdminForm({
                            ...newAdminForm,
                            allowedSections: [...ALL_ADMIN_SECTION_KEYS],
                          })
                        }
                        className="underline font-semibold text-zinc-700"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setNewAdminForm({ ...newAdminForm, allowedSections: ['dashboard'] })
                        }
                        className="underline font-semibold text-zinc-500"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                    {ADMIN_SECTION_OPTIONS.map((opt) => {
                      const checked = newAdminForm.allowedSections.includes(opt.key);
                      return (
                        <label
                          key={opt.key}
                          className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer text-[11px] ${
                            checked
                              ? 'bg-amber-50 border-amber-400 text-zinc-900 font-semibold'
                              : 'bg-white border-zinc-200 text-zinc-600'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setNewAdminForm((prev) => ({
                                ...prev,
                                allowedSections: e.target.checked
                                  ? [...prev.allowedSections, opt.key]
                                  : prev.allowedSections.filter((s) => s !== opt.key),
                              }));
                            }}
                            className="accent-[#9C3D24]"
                          />
                          <span className="truncate">{opt.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-zinc-900 text-white font-bold hover:bg-[#9C3D24]"
                >
                  + Create Sub-Admin Account
                </button>
              </form>
              )}

              {/* EDIT EXISTING SUB-ADMIN MODAL / INLINE CARD */}
              {editingAdmin && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setMsg('');
                    const res = await fetch('/api/admin-accounts', {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(editingAdmin),
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      setMsg(data.error || 'Failed to update Sub-Admin.');
                      return;
                    }
                    setMsg(`Updated Sub-Admin ${data.admin.email} & allocated ${data.admin.allowedSections?.length || 1} section(s)!`);
                    setEditingAdmin(null);
                    loadAll(true);
                  }}
                  className="bg-amber-50/70 rounded-2xl border-2 border-amber-400 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-zinc-900">
                      Edit Sub-Admin: {editingAdmin.name}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingAdmin(null)}
                      className="text-xs underline text-zinc-600"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-semibold text-zinc-700">Full Name *</label>
                      <input
                        value={editingAdmin.name}
                        onChange={(e) => setEditingAdmin({ ...editingAdmin, name: e.target.value })}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Email *</label>
                      <input
                        type="email"
                        value={editingAdmin.email}
                        onChange={(e) => setEditingAdmin({ ...editingAdmin, email: e.target.value })}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                        required
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">Role Label</label>
                      <input
                        value={editingAdmin.roleLabel}
                        onChange={(e) => setEditingAdmin({ ...editingAdmin, roleLabel: e.target.value })}
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-700">New Password (leave blank to keep)</label>
                      <input
                        type="password"
                        minLength={6}
                        value={editingAdmin.password}
                        onChange={(e) => setEditingAdmin({ ...editingAdmin, password: e.target.value })}
                        placeholder="Optional new password"
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                  </div>
                  <div className="space-y-2 p-3 rounded-xl bg-white border border-amber-200">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-zinc-800">
                        Allocated Sections ({editingAdmin.allowedSections.length} selected)
                      </span>
                      <div className="flex gap-2 text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            setEditingAdmin({
                              ...editingAdmin,
                              allowedSections: [...ALL_ADMIN_SECTION_KEYS],
                            })
                          }
                          className="underline font-semibold text-zinc-700"
                        >
                          Select All
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingAdmin({ ...editingAdmin, allowedSections: ['dashboard'] })
                          }
                          className="underline font-semibold text-zinc-500"
                        >
                          Clear
                        </button>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                      {ADMIN_SECTION_OPTIONS.map((opt) => {
                        const checked = editingAdmin.allowedSections.includes(opt.key);
                        return (
                          <label
                            key={opt.key}
                            className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border cursor-pointer text-[11px] ${
                              checked
                                ? 'bg-amber-50 border-amber-400 text-zinc-900 font-semibold'
                                : 'bg-zinc-50 border-zinc-200 text-zinc-600'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                setEditingAdmin((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        allowedSections: e.target.checked
                                          ? [...prev.allowedSections, opt.key]
                                          : prev.allowedSections.filter((s) => s !== opt.key),
                                      }
                                    : null,
                                )
                              }
                              className="accent-[#9C3D24]"
                            />
                            <span className="truncate">{opt.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                  <div className="flex gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => setEditingAdmin(null)}
                      className="px-4 py-2 rounded-xl border border-zinc-300 bg-white font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 rounded-xl bg-[#9C3D24] text-white font-bold hover:bg-[#7D2E19]"
                    >
                      Save Admin Changes
                    </button>
                  </div>
                </form>
              )}

              <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-zinc-900">Admin &amp; Sub-Admin Accounts ({adminAccounts.length})</h3>
                <div className="space-y-2">
                  {adminAccounts.map((adm) => {
                    const secList: string[] = Array.isArray(adm.allowedSections)
                      ? adm.allowedSections
                      : adm.isPrimary
                        ? ['*']
                        : ['dashboard'];
                    return (
                      <div key={adm.id} className="p-3.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-zinc-900">{adm.name}</span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                  adm.isPrimary
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-sky-100 text-sky-800'
                                }`}
                              >
                                {adm.isPrimary ? 'Super Admin' : 'Sub-Admin'}
                              </span>
                            </div>
                            <div className="text-zinc-500">{adm.email} · {adm.isPrimary ? 'Super Admin' : adm.roleLabel || 'Sub-Admin'}</div>
                          </div>
                          {!adm.isPrimary && activeAdmin.isPrimary && (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingAdmin({
                                    id: adm.id,
                                    name: adm.name,
                                    email: adm.email,
                                    roleLabel: adm.roleLabel || 'Sub-Admin',
                                    password: '',
                                    allowedSections: secList.filter((x) => x !== '*'),
                                  })
                                }
                                className="px-3 py-1 rounded-lg bg-zinc-900 text-white hover:bg-[#9C3D24] font-semibold"
                              >
                                Edit &amp; Sections
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await fetch(`/api/admin-accounts?id=${encodeURIComponent(adm.id)}`, {
                                    method: 'DELETE',
                                  });
                                  loadAll(true);
                                }}
                                className="px-3 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 font-semibold"
                              >
                                Remove
                              </button>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {secList.includes('*') ? (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              ALL SECTIONS (Super Admin)
                            </span>
                          ) : (
                            secList.map((sKey) => (
                              <span
                                key={sKey}
                                className="px-2 py-0.5 rounded-full bg-white border border-zinc-200 text-zinc-700 text-[10px] font-medium"
                              >
                                {ADMIN_SECTION_OPTIONS.find((o) => o.key === sKey)?.label || sKey}
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* AI HEALTH, PERFORMANCE & GEMINI EMAIL AGENT (Inside Admin Profile) */}
          {tab === 'ai-agent' && (
            <div className="space-y-5 text-xs">
              {/* Header Banner */}
              <div className="bg-gradient-to-br from-[#18181B] via-[#27201C] to-[#7A2F1B] text-white rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-sm">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    <Sparkles className="w-3.5 h-3.5" /> Gemini AI Site Monitor &amp; Alert Agent
                  </div>
                  <h2 className="text-lg font-bold">Website Performance, Activity &amp; AI Messages</h2>
                  <p className="text-[11px] text-zinc-200 max-w-2xl">
                    Separate health inspection for <strong>User &amp; Seller</strong> vs <strong>Admin &amp; Sub-Admin</strong>, with priority-ranked issues and multi-email auto/manual alerts.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={aiRunning}
                    onClick={async () => {
                      setAiRunning(true);
                      setMsg('');
                      try {
                        const res = await fetch('/api/ai-agent', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'analyze', scope: aiSubSection, sendEmail: false }),
                        });
                        const data = await res.json();
                        if (data?.ok) {
                          setAiAgentData((prev) => ({
                            ...prev,
                            metrics: data.metrics || prev.metrics,
                            reports: data.reports || prev.reports,
                            memory: data.memory || prev.memory,
                          }));
                          setMsg(
                            `Manual AI Check complete (${aiSubSection})! Score: ${data.report?.healthScore}/100 (${data.report?.status})${
                              data.emailSent ? ` · Auto-emailed to ${data.report?.emailTo}` : ''
                            }`,
                          );
                        } else {
                          setMsg(data?.error || 'AI Audit failed.');
                        }
                      } finally {
                        setAiRunning(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold border border-white/20 disabled:opacity-60"
                  >
                    <Bot className="w-4 h-4" />
                    {aiRunning ? 'Analyzing...' : 'Manual Check (No Email)'}
                  </button>
                  <button
                    type="button"
                    disabled={aiRunning}
                    onClick={async () => {
                      setAiRunning(true);
                      setMsg('');
                      try {
                        const list =
                          aiAgentData.config.alertEmails && aiAgentData.config.alertEmails.length > 0
                            ? aiAgentData.config.alertEmails
                            : [aiAgentData.config.alertEmail].filter(Boolean);
                        const res = await fetch('/api/ai-agent', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'analyze',
                            scope: aiSubSection,
                            sendEmail: true,
                            alertEmails: list,
                          }),
                        });
                        const data = await res.json();
                        if (data?.ok) {
                          setAiAgentData((prev) => ({
                            ...prev,
                            metrics: data.metrics || prev.metrics,
                            reports: data.reports || prev.reports,
                            memory: data.memory || prev.memory,
                          }));
                          setMsg(
                            data.emailSent
                              ? `Report emailed directly to ${data.report?.emailTo || list.join(', ')}!`
                              : `Audit finished, email failed: ${data.emailError || 'Check SMTP config'}`,
                          );
                        } else {
                          setMsg(data?.error || 'AI Email Audit failed.');
                        }
                      } finally {
                        setAiRunning(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold disabled:opacity-60"
                  >
                    <Mail className="w-4 h-4" />
                    Manual Check &amp; Email All
                  </button>
                </div>
              </div>

              {/* SEPARATE HEALTH SLIDES: ALL vs USER & SELLER vs ADMIN & SUB-ADMIN */}
              <div className="flex flex-wrap items-center justify-between gap-2 bg-white rounded-2xl border border-zinc-200 p-2">
                <div className="flex flex-wrap items-center gap-2">
                {[
                  {
                    key: 'all' as const,
                    label: '1. All Systems Overview',
                    badge: `${aiAgentData.metrics?.totalErrors ?? 0} err · ${aiAgentData.metrics?.totalHalts ?? 0} slow`,
                    score: aiAgentData.reports[0]?.healthScore ?? 100,
                  },
                  {
                    key: 'user_seller' as const,
                    label: '2. User & Seller Health',
                    badge: `${aiAgentData.metrics?.userSeller?.totalErrors ?? 0} err · ${aiAgentData.metrics?.userSeller?.totalHalts ?? 0} slow`,
                    score: aiAgentData.metrics?.userSeller?.healthScore ?? 100,
                  },
                  {
                    key: 'admin_subadmin' as const,
                    label: '3. Admin & Sub-Admin Health',
                    badge: `${aiAgentData.metrics?.adminSubAdmin?.totalErrors ?? 0} err · ${aiAgentData.metrics?.adminSubAdmin?.totalHalts ?? 0} slow`,
                    score: aiAgentData.metrics?.adminSubAdmin?.healthScore ?? 100,
                  },
                ].map((sec) => {
                  const active = aiSubSection === sec.key;
                  return (
                    <button
                      key={sec.key}
                      type="button"
                      onClick={() => setAiSubSection(sec.key)}
                      className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition ${
                        active
                          ? 'bg-[#18181B] text-amber-300 border-[#18181B]'
                          : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                      }`}
                    >
                      <span>{sec.label}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          sec.score < 60
                            ? 'bg-red-100 text-red-800'
                            : sec.score < 85
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {sec.score}/100 · {sec.badge}
                      </span>
                    </button>
                  );
                })}
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    aria-label="Previous slide"
                    onClick={() => {
                      const order: Array<'all' | 'user_seller' | 'admin_subadmin'> = [
                        'all',
                        'user_seller',
                        'admin_subadmin',
                      ];
                      const idx = order.indexOf(aiSubSection);
                      setAiSubSection(order[(idx - 1 + order.length) % order.length]);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-bold text-zinc-700"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" /> Prev
                  </button>
                  <button
                    type="button"
                    aria-label="Next slide"
                    onClick={() => {
                      const order: Array<'all' | 'user_seller' | 'admin_subadmin'> = [
                        'all',
                        'user_seller',
                        'admin_subadmin',
                      ];
                      const idx = order.indexOf(aiSubSection);
                      setAiSubSection(order[(idx + 1) % order.length]);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-zinc-50 hover:bg-zinc-100 text-xs font-bold text-zinc-700"
                  >
                    Next <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* FOCUSED DEEP-DIVE PRIORITY PANEL WHEN USER/SELLER OR ADMIN/SUB-ADMIN IS SELECTED */}
              {aiSubSection !== 'all' && (() => {
                const sec =
                  aiSubSection === 'user_seller'
                    ? aiAgentData.metrics?.userSeller
                    : aiAgentData.metrics?.adminSubAdmin;
                const issues = sec?.prioritizedIssues || [];
                const apis = sec?.slowestApis || [];
                return (
                  <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-2.5">
                      <div>
                        <h3 className="text-sm font-bold text-zinc-900">
                          {aiSubSection === 'user_seller'
                            ? 'User & Seller Storefront — Priority Diagnostics'
                            : 'Admin & Sub-Admin Console — Priority Diagnostics'}
                        </h3>
                        <p className="text-[11px] text-zinc-500">
                          Problems are automatically sorted <strong>CRITICAL → HIGH → MEDIUM → LOW</strong> so you fix the most important issues first.
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                          sec?.status === 'CRITICAL'
                            ? 'bg-red-100 text-red-800'
                            : sec?.status === 'WARNING'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {sec?.status || 'HEALTHY'} · {sec?.healthScore ?? 100}/100
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {[
                        { l: 'Health Score', v: `${sec?.healthScore ?? 100}/100`, c: 'text-emerald-700' },
                        { l: 'Requests', v: sec?.totalRequests ?? 0, c: 'text-zinc-900' },
                        { l: 'Avg / p95 Latency', v: `${sec?.avgResponseMs ?? 0} / ${sec?.p95Ms ?? 0}ms`, c: 'text-zinc-900' },
                        { l: 'Errors', v: sec?.totalErrors ?? 0, c: 'text-red-700' },
                        { l: 'Slow Halts (>5s)', v: sec?.totalHalts ?? 0, c: 'text-amber-700' },
                      ].map((k) => (
                        <div key={k.l} className="rounded-xl border border-zinc-200 bg-zinc-50 p-3">
                          <div className="text-[10px] font-semibold text-zinc-500 uppercase">{k.l}</div>
                          <div className={`text-lg font-bold mt-0.5 ${k.c}`}>{k.v}</div>
                        </div>
                      ))}
                    </div>

                    <div className="grid lg:grid-cols-2 gap-4">
                      {/* Prioritized Problems (Most Important First) */}
                      <div className="space-y-2">
                        <div className="font-bold text-zinc-800 text-xs">
                          Priority Issues ({issues.length}) — Fix Top Items First
                        </div>
                        {issues.length === 0 ? (
                          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                            No active errors or slow halts in this section.
                          </div>
                        ) : (
                          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                            {issues.map((it: any) => (
                              <div key={it.id} className="rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 space-y-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                      it.severity === 'CRITICAL'
                                        ? 'bg-red-600 text-white'
                                        : it.severity === 'HIGH'
                                          ? 'bg-orange-500 text-white'
                                          : it.severity === 'MEDIUM'
                                            ? 'bg-amber-200 text-amber-900'
                                            : 'bg-zinc-200 text-zinc-700'
                                    }`}
                                  >
                                    {it.severity}
                                  </span>
                                  <span className="text-[10px] text-zinc-400">
                                    {it.at ? new Date(it.at).toLocaleString() : ''}
                                  </span>
                                </div>
                                <div className="font-bold text-zinc-900 text-[11px] break-all">{it.source}</div>
                                <div className="text-[11px] text-zinc-700">{it.message}</div>
                                <div className="text-[10px] text-zinc-500 italic">Impact: {it.impact}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Endpoint Latency Table */}
                      <div className="space-y-2">
                        <div className="font-bold text-zinc-800 text-xs">
                          API Endpoints in This Section ({apis.length})
                        </div>
                        {apis.length === 0 ? (
                          <div className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 text-zinc-500 text-xs">
                            No endpoint traffic recorded in this section yet.
                          </div>
                        ) : (
                          <div className="overflow-x-auto border border-zinc-200 rounded-xl">
                            <table className="w-full text-[11px]">
                              <thead className="bg-zinc-100 text-zinc-600 uppercase text-[10px]">
                                <tr>
                                  <th className="text-left px-2.5 py-2">Endpoint</th>
                                  <th className="text-right px-2 py-2">Avg/p95</th>
                                  <th className="text-right px-2 py-2">Err</th>
                                  <th className="text-right px-2 py-2">Slow</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-100">
                                {apis.map((ep: any) => (
                                  <tr key={ep.endpoint} className="hover:bg-zinc-50">
                                    <td className="px-2.5 py-2 font-mono text-[10px] break-all">{ep.endpoint}</td>
                                    <td className="px-2.5 py-2 text-right whitespace-nowrap">
                                      {ep.avgMs}/{ep.p95Ms}ms
                                    </td>
                                    <td className={`px-2.5 py-2 text-right font-bold ${ep.errorCount > 0 ? 'text-red-600' : 'text-zinc-400'}`}>
                                      {ep.errorCount}
                                    </td>
                                    <td className={`px-2.5 py-2 text-right font-bold ${ep.haltCount > 0 ? 'text-amber-600' : 'text-zinc-400'}`}>
                                      {ep.haltCount}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* SLIDE 1 ONLY: All Systems Overview (KPIs, Alert Emails, AI Messages & Memory) */}
              {aiSubSection === 'all' && (
              <div className="space-y-5">
              {/* Live Website Performance & Activity KPIs */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
                {[
                  (() => {
                    const liveScore =
                      typeof aiAgentData.metrics?.healthScore === 'number'
                        ? aiAgentData.metrics.healthScore
                        : aiAgentData.reports[0]?.healthScore ?? 100;
                    return {
                      label: 'AI Health Score',
                      value: `${liveScore}/100`,
                      tone:
                        liveScore >= 85
                          ? 'text-emerald-700'
                          : liveScore >= 55
                            ? 'text-amber-700'
                            : 'text-red-700',
                    };
                  })(),
                  { label: 'API Requests', value: aiAgentData.metrics?.totalRequests ?? 0, tone: 'text-zinc-900' },
                  { label: 'Avg Latency', value: `${aiAgentData.metrics?.avgResponseMs ?? 0}ms`, tone: 'text-zinc-900' },
                  { label: 'Live Errors', value: aiAgentData.metrics?.totalErrors ?? 0, tone: 'text-red-700' },
                  { label: 'Slow Halts (>5s)', value: aiAgentData.metrics?.totalHalts ?? 0, tone: 'text-amber-700' },
                  {
                    label: 'Catalog / Orders',
                    value: `${aiAgentData.metrics?.productsCount ?? 0} / ${aiAgentData.metrics?.ordersCount ?? 0}`,
                    tone: 'text-zinc-900',
                  },
                ].map((kpi) => (
                  <div key={kpi.label} className="bg-white rounded-2xl border border-zinc-200 p-3.5">
                    <div className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                      {kpi.label}
                    </div>
                    <div className={`text-xl font-bold mt-1 ${kpi.tone}`}>{kpi.value}</div>
                  </div>
                ))}
              </div>

              <div className="grid lg:grid-cols-3 gap-4">
                {/* Auto-Email Alert Configuration */}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setAiSavingCfg(true);
                    try {
                      const res = await fetch('/api/ai-agent', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'save-config',
                          ...aiAgentData.config,
                        }),
                      });
                      const data = await res.json();
                      if (data?.ok) {
                        setAiAgentData((prev) => ({ ...prev, config: data.config }));
                        setMsg('AI Agent email alert settings saved!');
                      }
                    } finally {
                      setAiSavingCfg(false);
                    }
                  }}
                  className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-zinc-900">Auto-Email Alert Settings</h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        aiAgentData.config.geminiConfigured
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {aiAgentData.config.geminiConfigured ? 'Gemini Key Set' : 'Key Missing'}
                    </span>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-zinc-700">
                    <input
                      type="checkbox"
                      checked={aiAgentData.config.autoEmailEnabled}
                      onChange={(e) =>
                        setAiAgentData((prev) => ({
                          ...prev,
                          config: { ...prev.config, autoEmailEnabled: e.target.checked },
                        }))
                      }
                    />
                    Auto-send email alert on errors / halts
                  </label>
                  <div className="space-y-1.5">
                    <label className="font-semibold text-zinc-600">
                      Alert Email Recipients (Auto &amp; Manual Reports)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="email"
                        value={newAlertEmail}
                        onChange={(e) => setNewAlertEmail(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const clean = newAlertEmail.trim().toLowerCase();
                            if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return;
                            const curr =
                              aiAgentData.config.alertEmails && aiAgentData.config.alertEmails.length > 0
                                ? aiAgentData.config.alertEmails
                                : [aiAgentData.config.alertEmail].filter(Boolean);
                            if (!curr.includes(clean)) {
                              const nextList = [...curr, clean];
                              setAiAgentData((prev) => ({
                                ...prev,
                                config: { ...prev.config, alertEmails: nextList, alertEmail: nextList[0] },
                              }));
                            }
                            setNewAlertEmail('');
                          }
                        }}
                        placeholder="Add admin email & click +"
                        className="flex-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const clean = newAlertEmail.trim().toLowerCase();
                          if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
                            setMsg('Enter a valid email address to add.');
                            return;
                          }
                          const curr =
                            aiAgentData.config.alertEmails && aiAgentData.config.alertEmails.length > 0
                              ? aiAgentData.config.alertEmails
                              : [aiAgentData.config.alertEmail].filter(Boolean);
                          if (!curr.includes(clean)) {
                            const nextList = [...curr, clean];
                            setAiAgentData((prev) => ({
                              ...prev,
                              config: { ...prev.config, alertEmails: nextList, alertEmail: nextList[0] },
                            }));
                          }
                          setNewAlertEmail('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#9C3D24] text-white font-bold hover:bg-[#7D2E19]"
                      >
                        + Add
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(aiAgentData.config.alertEmails && aiAgentData.config.alertEmails.length > 0
                        ? aiAgentData.config.alertEmails
                        : [aiAgentData.config.alertEmail].filter(Boolean)
                      ).map((em) => (
                        <span
                          key={em}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-[11px] font-semibold text-zinc-800"
                        >
                          {em}
                          <button
                            type="button"
                            onClick={() => {
                              const curr =
                                aiAgentData.config.alertEmails && aiAgentData.config.alertEmails.length > 0
                                  ? aiAgentData.config.alertEmails
                                  : [aiAgentData.config.alertEmail].filter(Boolean);
                              const nextList = curr.filter((x) => x !== em);
                              setAiAgentData((prev) => ({
                                ...prev,
                                config: { ...prev.config, alertEmails: nextList, alertEmail: nextList[0] || '' },
                              }));
                            }}
                            className="text-red-600 font-bold hover:text-red-800"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="font-semibold text-zinc-600">Error Threshold</label>
                      <input
                        type="number"
                        min={1}
                        value={aiAgentData.config.errorThreshold}
                        onChange={(e) =>
                          setAiAgentData((prev) => ({
                            ...prev,
                            config: { ...prev.config, errorThreshold: Number(e.target.value) || 1 },
                          }))
                        }
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-zinc-600">Halt Threshold</label>
                      <input
                        type="number"
                        min={1}
                        value={aiAgentData.config.haltThreshold}
                        onChange={(e) =>
                          setAiAgentData((prev) => ({
                            ...prev,
                            config: { ...prev.config, haltThreshold: Number(e.target.value) || 1 },
                          }))
                        }
                        className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={aiSavingCfg}
                    className="w-full py-2 rounded-xl bg-zinc-900 text-white font-bold hover:bg-[#9C3D24]"
                  >
                    {aiSavingCfg ? 'Saving...' : 'Save Alert Rules'}
                  </button>

                  {aiAgentData.metrics?.mostTimeSpent?.length > 0 && (
                    <div className="pt-2 border-t border-zinc-200 space-y-1.5">
                      <div className="font-bold text-zinc-700">Top Buyer Engagement</div>
                      {aiAgentData.metrics.mostTimeSpent.slice(0, 3).map((it: any, idx: number) => (
                        <div key={idx} className="flex justify-between text-[11px] text-zinc-600">
                          <span className="truncate pr-2">{it.productName}</span>
                          <span className="font-semibold shrink-0">{it.totalSeconds}s</span>
                        </div>
                      ))}
                    </div>
                  )}
                </form>

                {/* AI Agent Messages Feed & Chat */}
                <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-2">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900">AI Messages &amp; Improvement Reports</h3>
                      <p className="text-[11px] text-zinc-500">
                        Ask Gemini about errors, API latency, or site improvements — or review automated reports below.
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          await fetch('/api/telemetry', { method: 'DELETE' }).catch(() => undefined);
                          setMsg('Cleared old telemetry error & halt logs. Live health is now fresh.');
                          loadAiAgent();
                        }}
                        className="px-2.5 py-1 rounded-lg border border-red-200 text-red-700 text-[11px] font-semibold hover:bg-red-50"
                      >
                        Clear Logs
                      </button>
                      <button
                        type="button"
                        onClick={loadAiAgent}
                        className="px-2.5 py-1 rounded-lg border border-zinc-200 text-[11px] font-semibold hover:bg-zinc-50"
                      >
                        {aiLoading ? 'Loading...' : 'Refresh'}
                      </button>
                    </div>
                  </div>

                  {/* Ask AI Agent Prompt Bar */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!aiPrompt.trim() || aiRunning) return;
                      setAiRunning(true);
                      try {
                        const res = await fetch('/api/ai-agent', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'ask', prompt: aiPrompt.trim() }),
                        });
                        const data = await res.json();
                        if (data?.ok) {
                          setAiAgentData((prev) => ({
                            ...prev,
                            metrics: data.metrics || prev.metrics,
                            reports: data.reports || prev.reports,
                            memory: data.memory || prev.memory,
                          }));
                          setAiPrompt('');
                        }
                      } finally {
                        setAiRunning(false);
                      }
                    }}
                    className="flex gap-2"
                  >
                    <input
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="Ask AI Agent (e.g. Check slow APIs or suggest improvements)..."
                      className="flex-1 px-3 py-2 rounded-xl border border-zinc-300 bg-zinc-50"
                    />
                    <button
                      type="submit"
                      disabled={aiRunning || !aiPrompt.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#9C3D24] text-white font-bold hover:bg-[#7D2E19] disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Ask
                    </button>
                  </form>

                  {/* Reports / Messages Feed */}
                  <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                    {aiAgentData.reports.length === 0 ? (
                      <div className="py-10 text-center text-zinc-500 border border-dashed border-zinc-200 rounded-xl">
                        No AI reports yet. Click <strong>Run AI Audit</strong> or ask a question above.
                      </div>
                    ) : (
                      aiAgentData.reports.map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  rep.status === 'CRITICAL'
                                    ? 'bg-red-100 text-red-800'
                                    : rep.status === 'WARNING'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {rep.status} · {rep.healthScore}/100
                              </span>
                              <span className="text-[10px] font-semibold text-zinc-500 uppercase">
                                {rep.aiSource === 'gemini' ? 'Gemini AI' : 'Diagnostic Engine'}
                              </span>
                              {rep.emailSent && (
                                <span className="px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold">
                                  Emailed → {rep.emailTo}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await fetch('/api/ai-agent', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({
                                      action: 'send-report',
                                      reportId: rep.id,
                                      alertEmails: aiAgentData.config.alertEmails,
                                    }),
                                  });
                                  const d = await res.json();
                                  setMsg(
                                    d.emailSent
                                      ? `Report sent to ${(d.emailRecipients || []).join(', ')}`
                                      : `Failed to email report: ${d.emailError || 'SMTP error'}`,
                                  );
                                }}
                                className="px-2 py-0.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[10px] font-bold text-amber-900"
                              >
                                Email All
                              </button>
                              <span className="text-[10px] text-zinc-400">
                                {new Date(rep.createdAt).toLocaleString()}
                              </span>
                            </div>
                          </div>

                          {rep.prompt && (
                            <div className="text-[11px] font-semibold text-[#9C3D24]">
                              Q: {rep.prompt}
                            </div>
                          )}

                          <p className="text-zinc-800 leading-relaxed whitespace-pre-line">{rep.summary}</p>

                          {((rep.problems && rep.problems.length > 0) ||
                            (rep.improvements && rep.improvements.length > 0)) && (
                            <div
                              className={`grid gap-2.5 pt-1 ${
                                rep.problems?.length > 0 && rep.improvements?.length > 0
                                  ? 'sm:grid-cols-2'
                                  : 'grid-cols-1'
                              }`}
                            >
                              {rep.problems?.length > 0 && (
                                <div className="bg-white rounded-lg border border-red-100 p-2.5 space-y-1">
                                  <div className="font-bold text-red-700 text-[11px]">Problems &amp; Errors</div>
                                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-zinc-700">
                                    {rep.problems.map((p: string, i: number) => (
                                      <li key={i}>{p}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                              {rep.improvements?.length > 0 && (
                                <div className="bg-white rounded-lg border border-emerald-100 p-2.5 space-y-1">
                                  <div className="font-bold text-emerald-700 text-[11px]">Improvements</div>
                                  <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-zinc-700">
                                    {rep.improvements.map((imp: string, i: number) => (
                                      <li key={i}>{imp}</li>
                                    ))}
                                  </ul>
                                </div>
                              )}
                            </div>
                          )}

                          {rep.aiNote && (
                            <div className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                              Provider note: {rep.aiNote}
                            </div>
                          )}
                          {rep.emailError && (
                            <div className="text-[10px] text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5">
                              Email error: {rep.emailError}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              {/* Stored AI Context & Decisions Memory */}
              {aiAgentData.memory && (
                <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-zinc-900">
                        AI Persistent Context &amp; Decision Memory
                      </h3>
                      <p className="text-[11px] text-zinc-500">
                        Stored rolling baseline ({aiAgentData.memory.baseline?.checksCount || 0} checks · Avg Health{' '}
                        {aiAgentData.memory.baseline?.avgHealthScore ?? 100}/100) so answers stay consistent and grounded.
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-zinc-100 text-[10px] font-bold text-zinc-700">
                      Last Status: {aiAgentData.memory.baseline?.lastStatus || 'HEALTHY'}
                    </span>
                  </div>
                  <div className="grid md:grid-cols-2 gap-3">
                    <div className="bg-zinc-50 rounded-xl border border-zinc-200 p-3 space-y-1.5">
                      <div className="text-[11px] font-bold text-zinc-700">Recent AI Decisions</div>
                      {(aiAgentData.memory.decisions || []).length === 0 ? (
                        <div className="text-[11px] text-zinc-500">No decisions recorded yet.</div>
                      ) : (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {(aiAgentData.memory.decisions || []).slice(0, 6).map((d: any) => (
                            <div key={d.id} className="bg-white rounded-lg border border-zinc-200 p-2 text-[11px]">
                              <div className="flex items-center justify-between gap-1 font-bold">
                                <span className="text-zinc-900">{d.action}</span>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] ${
                                    d.outcome === 'ACTION_REQUIRED'
                                      ? 'bg-amber-100 text-amber-800'
                                      : d.outcome === 'RESOLVED'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-zinc-100 text-zinc-600'
                                  }`}
                                >
                                  {d.outcome}
                                </span>
                              </div>
                              <div className="text-zinc-600 truncate">{d.target}: {d.reason}</div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="bg-zinc-50 rounded-xl border border-zinc-200 p-3 space-y-1.5">
                      <div className="text-[11px] font-bold text-zinc-700">Stored Context Notes</div>
                      {(aiAgentData.memory.contextNotes || []).length === 0 ? (
                        <div className="text-[11px] text-zinc-500">No context notes stored yet.</div>
                      ) : (
                        <ul className="space-y-1 text-[11px] text-zinc-700 max-h-40 overflow-y-auto">
                          {(aiAgentData.memory.contextNotes || []).slice(0, 8).map((n: string, i: number) => (
                            <li key={i} className="bg-white rounded-lg border border-zinc-200 px-2.5 py-1.5">
                              {n}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              )}
              </div>
              )}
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
                    placeholder="Saved on server — enter only to replace"
                    onChange={(e) => setPaySettings({ ...paySettings, razorpayKeySecret: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 font-mono"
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
