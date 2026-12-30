'use client';

import {
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Image as ImageIcon,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Package,
  PanelLeftClose,
  PlusCircle,
  Printer,
  QrCode,
  RefreshCw,
  Store,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ImageUploader } from '@/components/ImageUploader';
import { BestSellingAnalytics } from '@/components/BestSellingAnalytics';
import { NeoDashboardOverview } from '@/components/NeoDashboardOverview';
import { SkeletonImage, isValidLiveImageUrl } from '@/components/SkeletonImage';
import {
  DistrictSelect,
  PincodeAutoInput,
  StateSelect,
  UseCurrentLocationButton,
} from '@/components/LocationAddressBar';
import { useApp } from '@/context/AppContext';
import { SiteLogo } from '@/components/SiteLogo';
import { useSiteLogo } from '@/hooks/useSiteLogo';
import { apiFetch } from '@/lib/api';
import { openOrderInvoicePrint, openStoryCardPrint } from '@/lib/order-documents';
import { DEFAULT_SITE_SETTINGS, FeaturedCategoryConfig } from '@/lib/site-settings';

type OrderTab = 'New' | 'To pack' | 'Shipped' | 'Delivered' | 'Returns';
type SellerSection = 'dashboard' | 'orders' | 'products' | 'gallery' | 'earnings' | 'bank' | 'messages' | 'profile';

const INDIAN_BANKS = [
  'State Bank of India (SBI)',
  'HDFC Bank',
  'ICICI Bank',
  'Axis Bank',
  'Punjab National Bank (PNB)',
  'Bank of Baroda',
  'Canara Bank',
  'Union Bank of India',
  'UCO Bank',
  'Indian Bank',
  'Central Bank of India',
  'Bank of India',
  'Indian Overseas Bank',
  'Odisha Gramya Bank',
  'Utkal Grameen Bank',
  'Kotak Mahindra Bank',
  'IndusInd Bank',
  'Yes Bank',
  'IDBI Bank',
  'Federal Bank',
  'Bandhan Bank',
  'India Post Payments Bank',
];

export default function SellerHubPage() {
  const { user, refreshMe, logout } = useApp();
  const siteLogo = useSiteLogo();
  const [seller, setSeller] = useState<any>(null);
  const [orders, setOrders] = useState<any[]>([]);
  const [payouts, setPayouts] = useState<any[]>([]);
  const [adminMessages, setAdminMessages] = useState<any[]>([]);
  const [orderTab, setOrderTab] = useState<OrderTab>('New');
  const [viewSection, setViewSection] = useState<SellerSection>('dashboard');
  const [sellerDashSlide, setSellerDashSlide] = useState<0 | 1>(0);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [addingProduct, setAddingProduct] = useState(false);
  const [modalError, setModalError] = useState('');
  const [labelPreview, setLabelPreview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const hasLoadedRef = useRef(false);
  const [msg, setMsg] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savedProfileFlash, setSavedProfileFlash] = useState(false);
  // Tab-close Seller OTP verification gate (sessionStorage clears automatically on tab close)
  const [sellerOtpVerified, setSellerOtpVerified] = useState(false);
  const [sellerOtpChecked, setSellerOtpChecked] = useState(false);
  const [sellerOtpSent, setSellerOtpSent] = useState(false);
  const [sellerOtpCode, setSellerOtpCode] = useState('');
  const [sellerOtpCountdown, setSellerOtpCountdown] = useState(0);
  const [sellerOtpLoading, setSellerOtpLoading] = useState(false);
  const [sellerOtpError, setSellerOtpError] = useState('');
  const [sellerOtpMsg, setSellerOtpMsg] = useState('');

  // Registration form
  const [reg, setReg] = useState({
    shopName: '',
    makerName: '',
    village: '',
    district: '',
    state: '',
    pincode: '',
    gstinOrEnrolment: '',
    hasGstRegistration: false,
    bankAccountName: '',
    bankAccountNumber: '',
    bankIfsc: '',
    upiId: '',
    passbookUrl: '',
    bio: '',
  });

  // Seller Profile edit state
  const [profileForm, setProfileForm] = useState({
    shopName: '',
    makerName: '',
    craftCategory: '',
    monthlyCapacity: '',
    priceRange: '',
    village: '',
    district: '',
    state: '',
    pincode: '',
    gstinOrEnrolment: '',
    bankAccountName: '',
    bankAccountNumber: '',
    bankIfsc: '',
    upiId: '',
    passbookUrl: '',
    photoUrl: '',
    coverUrl: '',
    bio: '',
  });
  const [sellerGallery, setSellerGallery] = useState<any[]>([]);
  const [sellerGalleryLoading, setSellerGalleryLoading] = useState(false);
  const [sellerGalleryUrlInput, setSellerGalleryUrlInput] = useState('');
  const [sellerGalleryTitleInput, setSellerGalleryTitleInput] = useState('');
  const sellerOwnerId = seller?.userId || seller?.id || user?.id || '';

  useEffect(() => {
    if (viewSection !== 'gallery' || !sellerOwnerId) return;
    setSellerGalleryLoading(true);
    fetch(`/api/gallery?scope=seller&ownerId=${encodeURIComponent(sellerOwnerId)}`, {
      cache: 'no-store',
    })
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d) => setSellerGallery(Array.isArray(d?.items) ? d.items : []))
      .catch(() => setSellerGallery([]))
      .finally(() => setSellerGalleryLoading(false));
  }, [viewSection, sellerOwnerId]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const targetEmail = (seller?.email || user?.email || '').toLowerCase();
    const verifiedEmail = (sessionStorage.getItem('kalasetu_seller_otp_verified') || '').toLowerCase();
    setSellerOtpVerified(Boolean(targetEmail && verifiedEmail && verifiedEmail === targetEmail));
    setSellerOtpChecked(true);
  }, [seller?.email, user?.email]);

  useEffect(() => {
    if (sellerOtpCountdown <= 0) return;
    const t = setInterval(() => setSellerOtpCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [sellerOtpCountdown]);
  const [bankSelect, setBankSelect] = useState<string>(INDIAN_BANKS[0]);
  const [regBankSelect, setRegBankSelect] = useState<string>(INDIAN_BANKS[0]);

  // Add Product form
  const mergeCategoriesWithDefaultSubs = (
    liveCats: FeaturedCategoryConfig[],
  ): FeaturedCategoryConfig[] =>
    liveCats.map((cat) => {
      if (Array.isArray(cat.subcategories) && cat.subcategories.length > 0) return cat;
      const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
      const match = DEFAULT_SITE_SETTINGS.featuredCategories.find(
        (d) => d.slug === cat.slug || norm(d.label) === norm(cat.label || ''),
      );
      return match?.subcategories?.length ? { ...cat, subcategories: match.subcategories } : cat;
    });

  const [categoriesList, setCategoriesList] = useState<FeaturedCategoryConfig[]>(
    DEFAULT_SITE_SETTINGS.featuredCategories,
  );
  const getSubcategoriesFor = (catSlug: string) =>
    categoriesList.find((c) => c.slug === catSlug)?.subcategories || [];

  const [prod, setProd] = useState({
    name: '',
    category: 'handloom-sarees',
    subcategory:
      DEFAULT_SITE_SETTINGS.featuredCategories[0]?.subcategories?.[0]?.slug || '',
    district: 'Bargarh',
    priceInr: 1500,
    stock: 5,
    description: '',
    imageUrl: '',
    makerName: '',
    village: '',
    daysTaken: 7,
    material: '',
    meaning: '',
    processSummary: '',
    makerConsent: true,
  });

  const loadData = async (silent = false) => {
    if (!silent && !hasLoadedRef.current) setLoading(true);
    try {
      const meSeller = await apiFetch('/sellers/me');
      hasLoadedRef.current = true;
      setSeller(meSeller);
      if (!silent) {
        setProfileForm({
          shopName: meSeller.shopName || '',
          makerName: meSeller.makerName || '',
          craftCategory: meSeller.craftCategory || '',
          monthlyCapacity: meSeller.monthlyCapacity || '',
          priceRange: meSeller.priceRange || '',
          village: meSeller.village || '',
          district: meSeller.district || '',
          state: meSeller.state || 'Odisha',
          pincode: meSeller.pincode || '',
          gstinOrEnrolment: meSeller.gstinOrEnrolment || '',
          bankAccountName: meSeller.bankAccountName || '',
          bankAccountNumber: meSeller.bankAccountNumber || '',
          bankIfsc: meSeller.bankIfsc || '',
          upiId: meSeller.upiId || '',
          passbookUrl: meSeller.passbookUrl || '',
          photoUrl: meSeller.photoUrl || '',
          coverUrl: meSeller.coverUrl || '',
          bio: meSeller.bio || '',
        });
        if (meSeller.bankAccountName) {
          setBankSelect(
            INDIAN_BANKS.includes(meSeller.bankAccountName) ? meSeller.bankAccountName : 'OTHER',
          );
        }
      }
      const [o, p, msgs, site] = await Promise.all([
        apiFetch('/seller/orders'),
        apiFetch('/seller/payouts'),
        apiFetch('/admin/seller-messages').catch(() => []),
        apiFetch('/site-settings').catch(() => DEFAULT_SITE_SETTINGS),
      ]);
      if (Array.isArray(site?.featuredCategories) && site.featuredCategories.length > 0) {
        const mergedCats = mergeCategoriesWithDefaultSubs(site.featuredCategories);
        setCategoriesList(mergedCats);
        setProd((prev) => {
          const activeCat = mergedCats.find((c) => c.slug === prev.category) || mergedCats[0];
          const subs = activeCat?.subcategories || [];
          const validSub = subs.some((s) => s.slug === prev.subcategory)
            ? prev.subcategory
            : subs[0]?.slug || '';
          return {
            ...prev,
            category: activeCat?.slug || prev.category,
            subcategory: validSub,
          };
        });
      }
      setOrders(o);
      setPayouts(p);
      setAdminMessages(
        Array.isArray(msgs)
          ? msgs.filter((m: any) => !m.seller_id || m.seller_id === meSeller.id)
          : [],
      );
    } catch {
      setSeller(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setSidebarOpen(false);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    loadData(hasLoadedRef.current);
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') loadData(true);
    }, 6000);
    const onFocus = () => loadData(true);
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onFocus);
    };
  }, [user?.id, user?.email]);

  const registerSeller = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    try {
      await apiFetch('/sellers/register', { method: 'POST', body: JSON.stringify(reg) });
      await refreshMe();
      await loadData();
      setMsg('Registration submitted! Pending verification by TruKala Admin.');
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  const saveSellerProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setMsg('');
    try {
      await apiFetch('/sellers/me', {
        method: 'PATCH',
        body: JSON.stringify(profileForm),
      });
      if (typeof window !== 'undefined') {
        try {
          const raw = localStorage.getItem('kalasetu_verified_seller');
          if (raw) {
            const parsed = JSON.parse(raw);
            localStorage.setItem(
              'kalasetu_verified_seller',
              JSON.stringify({
                ...parsed,
                photoUrl: profileForm.photoUrl,
                coverUrl: profileForm.coverUrl,
                shopName: profileForm.shopName || parsed.shopName,
                makerName: profileForm.makerName || parsed.makerName,
              }),
            );
          }
        } catch {
          // ignore
        }
      }
      await loadData(true);
      await refreshMe();
      setSavedProfileFlash(true);
      setMsg('Seller profile, photos & shop details saved!');
      setTimeout(() => {
        setSavedProfileFlash(false);
        setViewSection('dashboard');
      }, 900);
    } catch (err: any) {
      setMsg(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const addProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg('');
    setModalError('');
    const activeSubs = getSubcategoriesFor(prod.category);
    if (activeSubs.length > 0 && !prod.subcategory) {
      setModalError('Please select both Category and Subcategory before saving.');
      return;
    }
    setAddingProduct(true);
    try {
      const created = await apiFetch('/seller/products', {
        method: 'POST',
        body: JSON.stringify({
          ...prod,
          sellerId: seller?.id || user?.id,
          shopName: seller?.shopName || '',
          priceInr: Number(prod.priceInr),
          stock: Number(prod.stock),
          daysTaken: Number(prod.daysTaken),
          images: prod.imageUrl ? [prod.imageUrl] : [],
          processPhotos: prod.imageUrl ? [prod.imageUrl] : [],
        }),
      });
      // Immediately reflect the new product with PENDING_APPROVAL status in the Seller UI
      setSeller((prev: any) =>
        prev
          ? {
              ...prev,
              products: [created, ...(prev.products || []).filter((x: any) => x.id !== created?.id)],
            }
          : prev,
      );
      setMsg('Product submitted! Status: Pending Admin Approval.');
      setShowAddProduct(false);
      const defaultCat = categoriesList[0]?.slug || 'handloom-sarees';
      const defaultSub = getSubcategoriesFor(defaultCat)[0]?.slug || '';
      setProd({
        name: '',
        category: defaultCat,
        subcategory: defaultSub,
        district: 'Bargarh',
        priceInr: 1500,
        stock: 5,
        description: '',
        imageUrl: '',
        makerName: '',
        village: '',
        daysTaken: 7,
        material: '',
        meaning: '',
        processSummary: '',
        makerConsent: true,
      });
      await loadData(true);
    } catch (err: any) {
      setModalError(err.message || 'Failed to add product.');
      setMsg(err.message);
    } finally {
      setAddingProduct(false);
    }
  };

  const updateStock = async (productId: string, stock: number) => {
    await apiFetch(`/seller/products/${productId}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ stock }),
    });
    setMsg('Stock updated!');
    loadData();
  };

  const orderAction = async (
    sellerOrderId: string,
    action: 'ACCEPT' | 'PACK' | 'DISPATCH' | 'REJECT' | 'CANCEL',
  ) => {
    await apiFetch(`/seller/orders/${sellerOrderId}`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    });
    setMsg(
      action === 'ACCEPT'
        ? 'Order confirmed! Please pack and upload packing photo.'
        : action === 'PACK'
          ? 'Order marked as packed!'
          : 'Order updated.',
    );
    loadData();
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#FDFBF2] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-3xl border border-[#E7DCCB] p-8 text-center space-y-4 shadow-xs">
          <h1 className="font-serif-display text-2xl font-bold text-[#241610]">TruKala Seller Dashboard</h1>
          <p className="text-sm text-[#6B5B50]">Sign in with your verified Seller account to access your dashboard.</p>
          <Link href="/login" className="inline-block px-6 py-3 rounded-xl bg-[#9C3D24] text-white text-sm font-semibold">
            Sign In as Seller
          </Link>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center text-sm text-zinc-600">
        Loading Seller Dashboard...
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="min-h-screen bg-[#FDFBF2] py-8 px-4">
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="flex items-center justify-between">
            <h1 className="font-serif-display text-2xl font-bold">Register as a TruKala Maker / Seller</h1>
            <Link href="/" className="text-xs font-semibold text-[#9C3D24] underline">Back to Store</Link>
          </div>
          {msg && <div className="p-3 rounded-xl bg-amber-50 text-xs">{msg}</div>}
          <form onSubmit={registerSeller} className="bg-white rounded-3xl border border-[#DFD1BE] p-6 space-y-3 text-sm">
            <UseCurrentLocationButton
              onLocate={(loc) => {
                setReg((prev) => ({
                  ...prev,
                  village: loc.city || loc.addressLine || prev.village,
                  state: loc.state || prev.state,
                  district: loc.district || prev.district,
                  pincode: loc.pincode || prev.pincode,
                }));
              }}
            />
            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-semibold text-zinc-700">Shop / Collective Name *</label>
                <input
                  placeholder="Shop / Collective Name"
                  value={reg.shopName}
                  onChange={(e) => setReg({ ...reg, shopName: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                  required
                />
              </div>
              <div>
                <label className="font-semibold text-zinc-700">Primary Maker Name *</label>
                <input
                  placeholder="Primary Maker Name"
                  value={reg.makerName}
                  onChange={(e) => setReg({ ...reg, makerName: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                  required
                />
              </div>
              <div>
                <label className="font-semibold text-zinc-700">Village / Street *</label>
                <input
                  placeholder="Village / Street"
                  value={reg.village}
                  onChange={(e) => setReg({ ...reg, village: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                  required
                />
              </div>
              <div>
                <label className="font-semibold text-zinc-700">6-Digit PIN Code *</label>
                <div className="mt-1">
                  <PincodeAutoInput
                    value={reg.pincode}
                    onChange={(pin) => setReg((prev) => ({ ...prev, pincode: pin }))}
                    placeholder="6-Digit PIN Code *"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                    onResolved={(res) =>
                      setReg((prev) => ({
                        ...prev,
                        state: res.state || prev.state,
                        district: res.district || prev.district,
                        village: prev.village || res.city || '',
                      }))
                    }
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-zinc-700">State *</label>
                <div className="mt-1">
                  <StateSelect
                    value={reg.state}
                    onChange={(st) => setReg({ ...reg, state: st, district: '' })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-zinc-700">District *</label>
                <div className="mt-1">
                  <DistrictSelect
                    state={reg.state}
                    value={reg.district}
                    onChange={(dist) => setReg({ ...reg, district: dist })}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="font-semibold text-zinc-700">GSTIN or Enrolment Number *</label>
                <input
                  placeholder="GSTIN or Enrolment Number"
                  value={reg.gstinOrEnrolment}
                  onChange={(e) => setReg({ ...reg, gstinOrEnrolment: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                  required
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={reg.hasGstRegistration}
                onChange={(e) => setReg({ ...reg, hasGstRegistration: e.target.checked })}
              />
              I have GST registration (required to ship outside Odisha)
            </label>
            <div className="grid sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="font-semibold text-zinc-700">Select Bank Name *</label>
                <select
                  value={regBankSelect}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRegBankSelect(val);
                    setReg({ ...reg, bankAccountName: val === 'OTHER' ? '' : val });
                  }}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                >
                  {INDIAN_BANKS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                  <option value="OTHER">Other (Type Bank Name Manually)</option>
                </select>
                {regBankSelect === 'OTHER' && (
                  <input
                    placeholder="Enter Bank Name Manually *"
                    value={reg.bankAccountName}
                    onChange={(e) => setReg({ ...reg, bankAccountName: e.target.value })}
                    className="mt-2 w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                    required
                  />
                )}
              </div>
              <div>
                <label className="font-semibold text-zinc-700">Account Number *</label>
                <input
                  placeholder="Account Number"
                  value={reg.bankAccountNumber}
                  onChange={(e) => setReg({ ...reg, bankAccountNumber: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                  required
                />
              </div>
              <div>
                <label className="font-semibold text-zinc-700">IFSC Code *</label>
                <input
                  placeholder="IFSC Code"
                  value={reg.bankIfsc}
                  onChange={(e) => setReg({ ...reg, bankIfsc: e.target.value.toUpperCase() })}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                  required
                />
              </div>
              <div className="sm:col-span-3">
                <ImageUploader
                  folder="seller"
                  ownerId={sellerOwnerId}
                  label="Upload Bank Passbook Image (or Paste URL)"
                  value={reg.passbookUrl}
                  onChange={(url) => setReg({ ...reg, passbookUrl: url })}
                />
              </div>
            </div>
            <div className="text-xs">
              <label className="font-semibold text-zinc-700">About Your Craft &amp; Workshop</label>
              <textarea
                placeholder="About your craft & workshop"
                value={reg.bio}
                onChange={(e) => setReg({ ...reg, bio: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                rows={2}
              />
            </div>
            <button type="submit" className="px-5 py-3 rounded-xl bg-[#A33B20] text-white font-semibold">
              Submit Seller Registration
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (seller.status !== 'VERIFIED') {
    return (
      <div className="min-h-screen bg-[#FDFBF2] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-[#DFD1BE] p-8 text-center space-y-3 shadow-xs">
          <div className="inline-flex px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
            Status: {seller.status}
          </div>
          <h1 className="font-serif-display text-2xl font-bold text-[#241610]">
            Admin Approval Required
          </h1>
          <p className="text-sm text-[#6F5E53]">
            Thank you for registering <strong>{seller.shopName}</strong>. After TruKala Admin verifies your seller details, you will be able to access your Seller Dashboard and upload products.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/"
              className="px-5 py-2.5 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold"
            >
              Back to Storefront
            </Link>
            <button
              onClick={logout}
              className="px-5 py-2.5 rounded-xl border border-[#DFD1BE] text-xs font-semibold"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Tab-close OTP Verification Gate for Seller Dashboard
  // Closing the tab clears sessionStorage, so reopening /seller in a new tab requires fresh OTP verification.
  if (sellerOtpChecked && !sellerOtpVerified && seller.status === 'VERIFIED') {
    const targetEmail = (seller.email || user?.email || '').trim().toLowerCase();
    const handleSendSellerGateOtp = async () => {
      setSellerOtpError('');
      setSellerOtpMsg('');
      setSellerOtpLoading(true);
      try {
        const res = await fetch('/api/seller-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'send', email: targetEmail }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not send OTP email.');
        setSellerOtpSent(true);
        setSellerOtpCountdown(data.expiresInSeconds || 180);
        setSellerOtpMsg(`6-digit OTP sent to ${targetEmail} (valid for 3 minutes).`);
      } catch (err: any) {
        setSellerOtpError(err?.message || 'Failed to send OTP.');
      } finally {
        setSellerOtpLoading(false);
      }
    };

    const handleVerifySellerGateOtp = async (e: React.FormEvent) => {
      e.preventDefault();
      setSellerOtpError('');
      setSellerOtpLoading(true);
      try {
        const res = await fetch('/api/seller-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'verify', email: targetEmail, otp: sellerOtpCode }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Invalid or expired OTP.');
        sessionStorage.setItem('kalasetu_seller_otp_verified', targetEmail);
        setSellerOtpVerified(true);
      } catch (err: any) {
        setSellerOtpError(err?.message || 'OTP verification failed.');
      } finally {
        setSellerOtpLoading(false);
      }
    };

    return (
      <div className="min-h-screen bg-[#121214] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#1C1C20] border border-[#2E2E34] rounded-3xl p-7 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3">
            <SiteLogo
              src={siteLogo}
              alt="TruKala"
              className="w-10 h-10 rounded-full border border-[#9C3D24] bg-white shrink-0"
            />
            <div>
              <h1 className="text-lg font-bold">Seller OTP Verification</h1>
              <p className="text-[11px] text-zinc-400">
                Required every time you open a new tab for {seller.shopName}
              </p>
            </div>
          </div>

          <div className="text-xs bg-[#121214] border border-[#2E2E34] rounded-xl p-3">
            <div className="text-zinc-400">Verified Seller Email</div>
            <div className="font-bold text-amber-300 mt-0.5">{targetEmail}</div>
          </div>

          {!sellerOtpSent ? (
            <button
              type="button"
              disabled={sellerOtpLoading || !targetEmail}
              onClick={handleSendSellerGateOtp}
              className="w-full py-3 rounded-xl bg-[#9C3D24] hover:bg-[#7D2E19] text-white text-sm font-bold disabled:opacity-60"
            >
              {sellerOtpLoading ? 'Sending OTP...' : 'Send 6-Digit Email OTP'}
            </button>
          ) : (
            <form onSubmit={handleVerifySellerGateOtp} className="space-y-3">
              <div>
                <label className="text-xs text-zinc-400">Enter 6-Digit OTP</label>
                <input
                  value={sellerOtpCode}
                  onChange={(e) => setSellerOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  maxLength={6}
                  className="mt-1 w-full px-4 py-3 rounded-xl bg-[#121214] border border-[#2E2E34] text-center tracking-[0.5em] text-lg font-bold text-white"
                  required
                />
              </div>
              {sellerOtpCountdown > 0 && (
                <div className="text-[11px] text-amber-300 text-center">
                  OTP expires in {Math.floor(sellerOtpCountdown / 60)}:
                  {String(sellerOtpCountdown % 60).padStart(2, '0')}
                </div>
              )}
              <button
                type="submit"
                disabled={sellerOtpLoading || sellerOtpCode.length !== 6}
                className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-sm font-bold disabled:opacity-60"
              >
                {sellerOtpLoading ? 'Verifying...' : 'Verify OTP & Open Dashboard'}
              </button>
              <button
                type="button"
                disabled={sellerOtpLoading}
                onClick={handleSendSellerGateOtp}
                className="w-full text-xs text-zinc-400 hover:text-white underline"
              >
                Resend OTP
              </button>
            </form>
          )}

          {sellerOtpMsg && (
            <div className="text-xs text-emerald-300 bg-emerald-950/60 border border-emerald-800/60 p-2.5 rounded-xl">
              {sellerOtpMsg}
            </div>
          )}
          {sellerOtpError && (
            <div className="text-xs text-red-300 bg-red-950/60 border border-red-800/60 p-2.5 rounded-xl">
              {sellerOtpError}
            </div>
          )}

          <div className="flex justify-between pt-2 border-t border-zinc-800 text-xs">
            <Link href="/" className="text-zinc-400 hover:text-white">
              ← Back to Store
            </Link>
            <button
              type="button"
              onClick={() => {
                sessionStorage.removeItem('kalasetu_seller_otp_verified');
                logout();
              }}
              className="text-amber-400 hover:underline"
            >
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  const filteredOrders = orders.filter((o) => {
    if (orderTab === 'New') return o.status === 'PLACED_AND_PAID';
    if (orderTab === 'To pack') return o.status === 'ACCEPTED' || o.status === 'PACKED';
    if (orderTab === 'Shipped')
      return ['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(o.status);
    if (orderTab === 'Delivered') return o.status === 'DELIVERED';
    return o.items?.some((i: any) => i.returns?.length > 0) || o.status === 'RETURNED_TO_SELLER';
  });

  const navItems: Array<{ key: SellerSection; label: string; icon: any }> = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'orders', label: `Orders (${orders.filter((o) => o.status === 'PLACED_AND_PAID').length})`, icon: Package },
    { key: 'products', label: 'Products & Stories', icon: PlusCircle },
    { key: 'gallery', label: 'My Gallery', icon: ImageIcon },
    { key: 'earnings', label: 'Earnings & Payouts', icon: Wallet },
    { key: 'bank', label: 'Bank Details', icon: Landmark },
    { key: 'messages', label: `Admin Messages (${adminMessages.length})`, icon: MessageSquare },
    { key: 'profile', label: 'Seller Profile', icon: Store },
  ];

  const activeNav = navItems.find((n) => n.key === viewSection) || navItems[0];
  const ActiveIcon = activeNav.icon;
  const sectionSubtitles: Record<SellerSection, string> = {
    dashboard: `${seller.shopName} · Your shop performance, new orders, and earnings`,
    orders: 'Confirm forwarded orders, mark packed, and print shipping labels',
    products: 'Upload new crafts with Making Stories and manage stock levels',
    gallery: 'Your private image gallery — only your uploaded photos (separate from Admin)',
    earnings: 'Track gross sales, 15% commission, 0.5% TCS, and bank payouts',
    bank: 'Add or update your bank account & UPI details for payout settlements',
    messages: 'Direct verification updates and instructions from TruKala Admin',
    profile: 'Manage your artisan shop profile, village address, GSTIN & bank details',
  };

  const totalSales = orders.reduce((s, o) => s + (o.amountInr || 0), 0);
  const netEarnings = payouts.reduce((s, p) => s + (p.netPayableInr || 0), 0);
  const newOrderCount = orders.filter((o) => o.status === 'PLACED_AND_PAID').length;
  const liveProductsCount = (seller.products || []).filter((p: any) => p.status === 'APPROVED').length;

  return (
    <div className="min-h-screen flex bg-[#FAF6EE] text-[#18181B] overflow-x-hidden">
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/40 z-20 md:hidden"
        />
      )}
      {/* COLLAPSIBLE DUTY-DOCK PILL SELLER SIDEBAR */}
      <aside
        className={`fixed top-0 left-0 h-screen z-30 overflow-y-auto bg-[#FFFDF9] border-r-2 border-[#241610] text-[#241610] flex flex-col justify-between transition-all duration-300 ${
          sidebarOpen
            ? 'w-60 translate-x-0'
            : 'w-60 -translate-x-full md:w-[76px] md:translate-x-0'
        }`}
      >
        <div>
          {sidebarOpen ? (
            <div className="h-16 px-4 flex items-center justify-between border-b-2 border-[#241610]">
              <div className="flex items-center gap-2.5 min-w-0">
                <SiteLogo
                  src={siteLogo}
                  alt="TruKala"
                  className="w-8 h-8 rounded-full border border-[#241610] shrink-0 bg-white"
                />
                <div className="truncate">
                  <div className="font-extrabold text-[#18181B] text-sm leading-none truncate">{seller.shopName}</div>
                  <div className="text-[10px] font-bold text-[#FF7A59] mt-0.5">Seller Dashboard</div>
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
            <div className="h-16 flex items-center justify-center border-b-2 border-[#241610]">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                title="Open sidebar (TruKala)"
                aria-label="Open sidebar"
                className="w-10 h-10 rounded-full p-0.5 bg-white border-2 border-[#241610] hover:bg-[#F6EE3A] transition shadow-[0_2px_0_#241610] flex items-center justify-center overflow-hidden"
              >
                <SiteLogo
                  src={siteLogo}
                  alt="TruKala"
                  className="w-full h-full rounded-full"
                />
              </button>
            </div>
          )}

          <nav className="p-3 space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = viewSection === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => {
                    setViewSection(item.key);
                    if (typeof window !== 'undefined' && window.innerWidth < 768) {
                      setSidebarOpen(false);
                    }
                  }}
                  title={item.label}
                  className={`w-full flex items-center ${
                    sidebarOpen ? 'gap-2.5 px-3.5' : 'justify-center px-2'
                  } py-2.5 rounded-full border border-[#241610] text-xs font-bold transition ${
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
          </nav>
        </div>

        <div className="p-3 border-t-2 border-[#241610] space-y-2">
          {sidebarOpen && (
            <div className="px-2">
              <div className="text-xs text-[#18181B] font-extrabold truncate">{seller.makerName}</div>
              <div className="text-[10px] font-bold text-[#1D8C71]">{seller.status}</div>
            </div>
          )}
          <Link
            href="/"
            title="Visit Storefront"
            className={`w-full flex items-center ${
              sidebarOpen ? 'gap-2 px-3.5' : 'justify-center px-2'
            } py-2 rounded-full bg-white border border-[#241610] hover:bg-[#93AEFA]/40 text-xs font-bold text-[#241610]`}
          >
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            {sidebarOpen && <span>Storefront</span>}
          </Link>
          <button
            onClick={() => {
              sessionStorage.removeItem('kalasetu_seller_otp_verified');
              logout();
            }}
            title="Sign Out"
            className={`w-full flex items-center ${
              sidebarOpen ? 'gap-2 px-3.5' : 'justify-center px-2'
            } py-2 rounded-full bg-white border border-[#241610] hover:bg-[#FF7A59] hover:text-white text-xs font-bold text-[#241610]`}
          >
            <LogOut className="w-3.5 h-3.5 text-amber-400 shrink-0" />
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
        {/* SECTION HEADER BAR (shown for every section) */}
        <header className="sticky top-0 z-10 bg-[#FFFDF9]/95 backdrop-blur border-b-2 border-[#241610] px-3 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="md:hidden w-9 h-9 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-center shrink-0 text-zinc-700"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="w-9 h-9 rounded-xl bg-[#9C3D24]/10 text-[#9C3D24] flex items-center justify-center shrink-0">
              <ActiveIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-zinc-900 truncate">{activeNav.label}</h2>
              <p className="text-[11px] text-zinc-500 truncate">{sectionSubtitles[viewSection]}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={async () => {
                setRefreshing(true);
                await loadData();
                setTimeout(() => setRefreshing(false), 350);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 text-xs font-semibold text-zinc-700"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 className="w-3 h-3" /> {seller.status}
            </span>
          </div>
        </header>

        <div className="p-3 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto overflow-x-hidden">
          {msg && (
            <div className="ks-save-toast p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2 shadow-xs">
              <span className="inline-flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                {msg}
              </span>
              <button onClick={() => setMsg('')} className="underline">Dismiss</button>
            </div>
          )}

          {/* 1. DASHBOARD OVERVIEW + BEST-SELLING ANALYTICS SLIDE */}
          {viewSection === 'dashboard' && (() => {
            const sellerProducts: any[] = seller.products || [];
            const deliveredOrders = orders.filter((o) => o.status === 'DELIVERED').length;
            const ongoingOrders = orders.filter((o) =>
              ['ACCEPTED', 'PACKED', 'DISPATCHED', 'OUT_FOR_DELIVERY'].includes(o.status),
            ).length;
            const pendingOrders = Math.max(0, orders.length - deliveredOrders - ongoingOrders);
            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FFFDF9] rounded-full border border-[#241610] px-2.5 py-1.5 shadow-[0_2px_0_#241610]">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setSellerDashSlide(0)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold border transition ${
                        sellerDashSlide === 0
                          ? 'bg-[#18181B] text-[#FDE047] border-[#241610]'
                          : 'bg-white text-[#241610] border-transparent hover:border-[#241610]'
                      }`}
                    >
                      1 · Shop Overview
                    </button>
                    <button
                      type="button"
                      onClick={() => setSellerDashSlide(1)}
                      className={`px-3.5 py-1.5 rounded-full text-[11px] font-bold border transition ${
                        sellerDashSlide === 1
                          ? 'bg-[#9C3D24] text-white border-[#241610]'
                          : 'bg-white text-[#241610] border-transparent hover:border-[#241610]'
                      }`}
                    >
                      2 · Best-Selling Products
                    </button>
                  </div>
                </div>

                {sellerDashSlide === 1 ? (
                  <BestSellingAnalytics orders={orders} products={sellerProducts} role="seller" />
                ) : (
                  <NeoDashboardOverview
                mode="seller"
                primaryCtaLabel="Add Product"
                onPrimaryCta={() => {
                  setViewSection('products');
                  setShowAddProduct(true);
                }}
                quickTabs={[
                  { label: 'Overview', onClick: () => setViewSection('dashboard'), active: true },
                  { label: 'Orders', onClick: () => setViewSection('orders') },
                  { label: 'Products', onClick: () => setViewSection('products') },
                  { label: 'Earnings', onClick: () => setViewSection('earnings') },
                  { label: 'Bank', onClick: () => setViewSection('bank') },
                ]}
                kpis={[
                  {
                    label: 'Shop Products',
                    value: `${liveProductsCount} / ${sellerProducts.length}`,
                    sub: 'Approved & Live',
                    tone: 'blue',
                    icon: 'store',
                  },
                  {
                    label: 'Total Sales',
                    value: `₹${totalSales.toLocaleString('en-IN')}`,
                    sub: `${orders.length} orders · ${newOrderCount} new`,
                    tone: 'yellow',
                    icon: 'trending',
                  },
                  {
                    label: 'Net Earnings',
                    value: `₹${netEarnings.toLocaleString('en-IN')}`,
                    sub: 'After 15% comm + 0.5% TCS',
                    tone: 'teal',
                    icon: 'package',
                  },
                ]}
                progressStats={{
                  total: orders.length,
                  completed: deliveredOrders,
                  delayed: pendingOrders,
                  ongoing: ongoingOrders,
                  label: 'Order Progress',
                }}
                tableTitle={`Recent Orders · ${seller.shopName}`}
                tableActionLabel="All Orders"
                onTableAction={() => setViewSection('orders')}
                rows={orders.slice(0, 6).map((so) => {
                  const status: 'Complete' | 'On going' | 'Pending' =
                    so.status === 'DELIVERED'
                      ? 'Complete'
                      : ['ACCEPTED', 'PACKED', 'DISPATCHED', 'OUT_FOR_DELIVERY'].includes(so.status)
                        ? 'On going'
                        : 'Pending';
                  const progress =
                    so.status === 'DELIVERED'
                      ? 100
                      : so.status === 'OUT_FOR_DELIVERY'
                        ? 85
                        : so.status === 'DISPATCHED'
                          ? 70
                          : so.status === 'PACKED'
                            ? 50
                            : so.status === 'ACCEPTED'
                              ? 35
                              : 15;
                  return {
                    id: so.id,
                    title: so.subOrderNumber || `Order ${String(so.id).slice(0, 6)}`,
                    subtitle: `${so.order?.recipientName || 'Buyer'} · ₹${Number(so.amountInr || 0).toLocaleString('en-IN')}`,
                    date: so.createdAt ? new Date(so.createdAt).toLocaleDateString('en-IN') : 'Today',
                    status,
                    statusLabel:
                      status === 'Complete'
                        ? 'Complete'
                        : status === 'On going'
                          ? 'On going'
                          : 'Pending',
                    progress,
                    avatarText: String(so.order?.recipientName || 'B').slice(0, 2).toUpperCase(),
                  };
                })}
                tasksTitle="Shop Checklist"
                tasks={[
                  {
                    id: 't-new-orders',
                    title: `Confirm ${newOrderCount} new order(s)`,
                    meta: 'Accept & pack forwarded buyer parcels',
                    priority: newOrderCount > 0 ? 'High' : 'Low',
                    status: newOrderCount > 0 ? 'Pending' : 'Complete',
                    done: newOrderCount === 0,
                    onClick: () => setViewSection('orders'),
                  },
                  {
                    id: 't-products',
                    title: `${liveProductsCount} live product(s) published`,
                    meta: 'Add crafts with Category, Subcategory & Making Story',
                    priority: liveProductsCount > 0 ? 'Low' : 'High',
                    status: liveProductsCount > 0 ? 'Complete' : 'In review',
                    done: liveProductsCount > 0,
                    onClick: () => setViewSection('products'),
                  },
                  {
                    id: 't-bank',
                    title: 'Verify Bank Account & IFSC for payouts',
                    meta: seller.bankAccountName ? `Saved: ${seller.bankAccountName}` : 'Required for settlements',
                    priority: seller.bankAccountNumber && seller.bankAccountNumber !== 'PENDING' ? 'Low' : 'Medium',
                    status: seller.bankAccountNumber && seller.bankAccountNumber !== 'PENDING' ? 'Complete' : 'Pending',
                    done: Boolean(seller.bankAccountNumber && seller.bankAccountNumber !== 'PENDING'),
                    onClick: () => setViewSection('bank'),
                  },
                  {
                    id: 't-gallery',
                    title: 'Maintain your private Seller Gallery',
                    meta: 'Upload craft photos isolated from public admin assets',
                    priority: 'Medium',
                    status: 'In review',
                    done: false,
                    onClick: () => setViewSection('gallery'),
                  },
                ]}
                feedTitle="Admin & Orders Feed"
                feed={[
                  ...adminMessages.slice(0, 5).map((m: any) => ({
                    id: `m-${m.id}`,
                    name: 'TruKala Admin',
                    text: m.message || 'Verification update',
                    time: m.created_at ? new Date(m.created_at).toLocaleDateString('en-IN') : 'Now',
                    type: 'Messages' as const,
                    avatarText: 'KS',
                    avatarBg: 'bg-[#F6EE3A]',
                  })),
                  ...orders.slice(0, 5).map((so: any) => ({
                    id: `o-${so.id}`,
                    name: so.order?.recipientName || 'Buyer Order',
                    text: `${so.subOrderNumber} · ₹${Number(so.amountInr || 0).toLocaleString('en-IN')} (${so.status})`,
                    time: so.createdAt ? new Date(so.createdAt).toLocaleDateString('en-IN') : 'Now',
                    type: 'Orders' as const,
                    avatarText: String(so.order?.recipientName || 'O').slice(0, 2).toUpperCase(),
                    avatarBg: 'bg-[#2BB896]',
                  })),
                ]}
              />
                )}
              </div>
            );
          })()}

          {/* 2. ORDERS SECTION */}
          {viewSection === 'orders' && (
            <div className="space-y-4">
              <div className="flex gap-2 overflow-x-auto pb-1 text-xs font-semibold">
                {(['New', 'To pack', 'Shipped', 'Delivered', 'Returns'] as OrderTab[]).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setOrderTab(tab)}
                    className={`px-4 py-2 rounded-xl border shrink-0 ${
                      orderTab === tab
                        ? 'bg-[#18181B] text-amber-400 border-[#18181B]'
                        : 'bg-white border-zinc-200 text-zinc-700'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center text-sm text-zinc-500">
                  No orders in {orderTab}.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((so) => (
                    <div key={so.id} className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-bold text-sm">
                            {so.subOrderNumber} · ₹{so.amountInr}
                          </div>
                          <div className="text-xs text-zinc-500">
                            Ship to: {so.order?.recipientName}, {so.order?.city} ({so.order?.pincode})
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-zinc-100 text-xs font-semibold">
                          {so.status}
                        </span>
                      </div>

                      <div className="text-xs space-y-1">
                        {so.items?.map((it: any) => (
                          <div key={it.id}>
                            {it.productName} × {it.quantity} (₹{it.priceInr})
                          </div>
                        ))}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openOrderInvoicePrint(so)}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-zinc-300 bg-zinc-50 text-xs font-semibold hover:bg-zinc-100"
                        >
                          <Printer className="w-3.5 h-3.5" /> Print Invoice
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const firstItem = so.items?.[0];
                            const matchedProd = (seller.products || []).find(
                              (p: any) => p.id === firstItem?.productId || p.name === firstItem?.productName,
                            );
                            openStoryCardPrint({
                              productName: firstItem?.productName || matchedProd?.name || 'Odisha Handcraft',
                              productImage: matchedProd?.images?.[0],
                              makerName: matchedProd?.makingStory?.makerName || seller.makerName,
                              makerImage: matchedProd?.makingStory?.makerPhotoUrl || seller.photoUrl,
                              village: matchedProd?.makingStory?.village || seller.village,
                              district: matchedProd?.makingStory?.district || seller.district,
                              materials: matchedProd?.makingStory?.material,
                              daysTaken: matchedProd?.makingStory?.daysTaken,
                              storyText: matchedProd?.makingStory?.processSummary,
                              storyCode: matchedProd?.makingStory?.storyCode,
                            });
                          }}
                          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100"
                        >
                          <QrCode className="w-3.5 h-3.5" /> QR Story Card
                        </button>
                        {so.status === 'PLACED_AND_PAID' && (
                          <>
                            <button
                              onClick={() => orderAction(so.id, 'ACCEPT')}
                              className="px-3.5 py-2 rounded-xl bg-emerald-700 text-white text-xs font-semibold"
                            >
                              Accept Order
                            </button>
                            <button
                              onClick={() => orderAction(so.id, 'REJECT')}
                              className="px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold"
                            >
                              Reject Order
                            </button>
                          </>
                        )}
                        {so.status === 'ACCEPTED' && (
                          <button
                            onClick={() => orderAction(so.id, 'PACK')}
                            className="px-3.5 py-2 rounded-xl bg-[#1E3557] text-white text-xs font-semibold"
                          >
                            Mark Packed
                          </button>
                        )}
                        {so.status === 'PACKED' && (
                          <button
                            onClick={() => orderAction(so.id, 'DISPATCH')}
                            className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold"
                          >
                            Dispatch / Out from Seller
                          </button>
                        )}
                        <button
                          onClick={() => setLabelPreview(so)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 text-xs font-medium"
                        >
                          <Printer className="w-3.5 h-3.5" /> Shipping Label &amp; QR Story Card
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. PRODUCTS & STOCK SECTION (Public-Style Product Boxes + "+ Add Product" Modal) */}
          {viewSection === 'products' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl border border-zinc-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-zinc-900">
                    Your Craft Products ({seller.products?.length || 0})
                  </h3>
                  <p className="text-xs text-zinc-500">
                    Products appear on the public storefront after Admin verifies &amp; publishes them.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddProduct(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold hover:bg-[#7D2E19] shadow-xs"
                >
                  <PlusCircle className="w-4 h-4" /> + Add Product
                </button>
              </div>

              {(!seller.products || seller.products.length === 0) ? (
                <div className="bg-white rounded-2xl border border-zinc-200 p-10 text-center space-y-3">
                  <div className="text-sm text-zinc-500">
                    No products uploaded yet. Click <strong>+ Add Product</strong> to add your first craft.
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {seller.products.map((p: any) => (
                    <div
                      key={p.id}
                      className="bg-white rounded-2xl border border-[#E7DCCB] overflow-hidden shadow-xs flex flex-col justify-between"
                    >
                      <div className="relative h-36 bg-[#FDFBF2] overflow-hidden">
                        <SkeletonImage
                          src={p.images?.[0]}
                          alt={p.name}
                          className="w-full h-full object-cover"
                          fallbackLabel={p.name}
                        />
                        <span
                          className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold shadow-sm ${
                            p.status === 'APPROVED'
                              ? 'bg-emerald-600 text-white'
                              : p.status === 'REJECTED'
                                ? 'bg-red-600 text-white'
                                : 'bg-amber-400 text-zinc-950'
                          }`}
                        >
                          {p.status === 'APPROVED'
                            ? '✓ Approved & Live'
                            : p.status === 'REJECTED'
                              ? '✕ Rejected'
                              : 'Pending Approval'}
                        </span>
                      </div>
                      <div className="p-3 space-y-2">
                        <div className="font-semibold text-sm text-[#2C1E16] line-clamp-1">
                          {p.name.replace('[SAMPLE] ', '')}
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#9C3D24]">
                            ₹{Number(p.priceInr || 0).toLocaleString('en-IN')}
                          </span>
                          <span className="text-[11px] text-zinc-500 truncate max-w-[140px]">
                            {p.category}
                            {p.subcategory ? ` · ${p.subcategory}` : ''}
                          </span>
                        </div>
                        <div className="pt-2 border-t border-zinc-100 flex items-center justify-between text-xs">
                          <span className="text-zinc-500">Stock:</span>
                          <input
                            type="number"
                            defaultValue={p.stock}
                            onBlur={(e) => updateStock(p.id, Number(e.target.value))}
                            className="w-16 px-2 py-1 rounded-lg bg-zinc-50 border border-zinc-200 text-center"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* + ADD PRODUCT MODAL */}
              {showAddProduct && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
                  <form
                    onSubmit={addProduct}
                    className="bg-white rounded-3xl border border-zinc-200 max-w-xl w-full p-6 space-y-3 text-sm shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
                  >
                    <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                      <h3 className="text-base font-bold">Add Product &amp; Making Story</h3>
                      <button
                        type="button"
                        onClick={() => setShowAddProduct(false)}
                        className="text-xs text-zinc-500 hover:text-zinc-900 underline"
                      >
                        Close
                      </button>
                    </div>
                    {modalError && (
                      <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                        {modalError}
                      </div>
                    )}
                    <div>
                      <label className="text-[11px] font-semibold text-zinc-600">Product Name *</label>
                      <input
                        placeholder="e.g. Sambalpuri Pasapalli Cotton Saree"
                        value={prod.name}
                        onChange={(e) => setProd({ ...prod, name: e.target.value })}
                        className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-zinc-600">1. Select Category *</label>
                        <select
                          value={prod.category}
                          onChange={(e) => {
                            const nextCat = e.target.value;
                            const nextSubs = getSubcategoriesFor(nextCat);
                            setProd({
                              ...prod,
                              category: nextCat,
                              subcategory: nextSubs[0]?.slug || '',
                            });
                          }}
                          className="mt-1 w-full px-2.5 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                          required
                        >
                          {categoriesList.map((c) => (
                            <option key={c.slug} value={c.slug}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-zinc-600">
                          2. Select Subcategory{getSubcategoriesFor(prod.category).length > 0 ? ' *' : ''}
                        </label>
                        <select
                          value={prod.subcategory}
                          onChange={(e) => setProd({ ...prod, subcategory: e.target.value })}
                          className="mt-1 w-full px-2.5 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                          required={getSubcategoriesFor(prod.category).length > 0}
                        >
                          <option value="">
                            {getSubcategoriesFor(prod.category).length > 0
                              ? 'Select Subcategory'
                              : 'General (No subcategories)'}
                          </option>
                          {getSubcategoriesFor(prod.category).map((sub) => (
                            <option key={sub.slug} value={sub.slug}>
                              {sub.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-zinc-600">Your Base Price (₹) *</label>
                        <input
                          type="number"
                          placeholder="Your Base Price ₹"
                          value={prod.priceInr}
                          onChange={(e) => setProd({ ...prod, priceInr: Number(e.target.value) })}
                          className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                          required
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-zinc-600">Available Stock *</label>
                        <input
                          type="number"
                          placeholder="Stock"
                          value={prod.stock}
                          onChange={(e) => setProd({ ...prod, stock: Number(e.target.value) })}
                          className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                          required
                        />
                      </div>
                    </div>
                    <ImageUploader
                      folder="seller"
                      ownerId={sellerOwnerId}
                      label="Product Photo (Upload, My Gallery, or Paste URL)"
                      value={prod.imageUrl}
                      onChange={(url) => setProd({ ...prod, imageUrl: url })}
                    />
                    <div>
                      <label className="text-[11px] font-semibold text-zinc-600">Product Description *</label>
                      <textarea
                        placeholder="Describe weave, dimensions, care instructions..."
                        value={prod.description}
                        onChange={(e) => setProd({ ...prod, description: e.target.value })}
                        className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                        rows={2}
                        required
                      />
                    </div>
                    <div className="pt-2 border-t border-zinc-200 font-semibold text-xs text-[#9C3D24]">
                      Making Story Details (Checked by TruKala before publishing)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="text-[11px] font-semibold text-zinc-600">Maker Name *</label>
                        <input
                          placeholder="Maker Name"
                          value={prod.makerName}
                          onChange={(e) => setProd({ ...prod, makerName: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                          required
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-zinc-600">Village *</label>
                        <input
                          placeholder="Village"
                          value={prod.village}
                          onChange={(e) => setProd({ ...prod, village: e.target.value })}
                          className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                          required
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-zinc-600">Days Taken *</label>
                        <input
                          type="number"
                          placeholder="Days taken"
                          value={prod.daysTaken}
                          onChange={(e) => setProd({ ...prod, daysTaken: Number(e.target.value) })}
                          className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                          required
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-zinc-600">Material &amp; Origin *</label>
                      <input
                        placeholder="e.g. 80s count cotton yarn from Bargarh"
                        value={prod.material}
                        onChange={(e) => setProd({ ...prod, material: e.target.value })}
                        className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-zinc-600">Design Meaning / Heritage *</label>
                      <input
                        placeholder="Cultural meaning of the motif or craft"
                        value={prod.meaning}
                        onChange={(e) => setProd({ ...prod, meaning: e.target.value })}
                        className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-zinc-600">How It Was Made (Process Steps) *</label>
                      <textarea
                        placeholder="Step-by-step craft process..."
                        value={prod.processSummary}
                        onChange={(e) => setProd({ ...prod, processSummary: e.target.value })}
                        className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200 text-xs"
                        rows={2}
                        required
                      />
                    </div>
                    <label className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={prod.makerConsent}
                        onChange={(e) => setProd({ ...prod, makerConsent: e.target.checked })}
                        required
                      />
                      Maker has given written consent to display name, photo &amp; village
                    </label>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="submit"
                        disabled={addingProduct}
                        className="flex-1 py-3 rounded-xl bg-[#9C3D24] text-white font-semibold hover:bg-[#7D2E19] disabled:opacity-60"
                      >
                        {addingProduct ? 'Saving...' : 'Save & Submit for Approval'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowAddProduct(false)}
                        className="px-4 py-3 rounded-xl border border-zinc-200 text-xs font-semibold"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* 4. EARNINGS SECTION */}
          {viewSection === 'earnings' && (
            <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
              <h3 className="text-base font-bold">Earnings &amp; Payouts ({seller.shopName})</h3>
              <p className="text-xs text-zinc-500">
                TruKala deducts 15% commission and 0.5% TCS. Payouts release after the 7-day return window.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="border-b border-zinc-200 text-zinc-500">
                    <tr>
                      <th className="py-2">Order</th>
                      <th>Gross</th>
                      <th>Commission (15%)</th>
                      <th>TCS (0.5%)</th>
                      <th>Net Payable</th>
                      <th>Status</th>
                      <th>Bank Ref</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-zinc-500">No payouts recorded yet.</td>
                      </tr>
                    ) : (
                      payouts.map((p) => (
                        <tr key={p.id} className="border-b border-zinc-100">
                          <td className="py-2 font-semibold">{p.sellerOrder?.subOrderNumber}</td>
                          <td>₹{p.grossInr}</td>
                          <td>₹{p.commissionInr}</td>
                          <td>₹{p.taxCollectedInr}</td>
                          <td className="font-bold text-emerald-700">₹{p.netPayableInr}</td>
                          <td>{p.status}</td>
                          <td>{p.bankReference || '—'}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5. ADMIN MESSAGES SECTION */}
          {viewSection === 'messages' && (
            <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-3">
              <h3 className="text-base font-bold">Direct Messages from TruKala Admin</h3>
              {adminMessages.length === 0 ? (
                <div className="text-xs text-zinc-500 py-8 text-center">No messages from Admin yet.</div>
              ) : (
                <div className="space-y-2.5 text-xs">
                  {adminMessages.map((m: any) => (
                    <div key={m.id} className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 flex justify-between gap-3">
                      <div>
                        <div className="font-semibold text-[#9C3D24]">{m.sender || 'TruKala Admin'}</div>
                        <div className="text-zinc-800 mt-0.5">{m.message}</div>
                      </div>
                      <span className="text-[10px] text-zinc-500 shrink-0">
                        {new Date(m.created_at).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PRIVATE SELLER GALLERY SECTION (Isolated from Admin Gallery) */}
          {viewSection === 'gallery' && (
            <div className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-zinc-900">My Private Seller Gallery</h3>
                  <p className="text-[11px] text-zinc-500">
                    Upload your own product, workshop, and cover photos here. Admin images are strictly separated and cannot be used here.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!sellerOwnerId) return;
                      setSellerGalleryLoading(true);
                      try {
                        const r = await fetch(`/api/gallery?scope=seller&ownerId=${encodeURIComponent(sellerOwnerId)}`, { cache: 'no-store' });
                        const d = await r.json();
                        setSellerGallery(Array.isArray(d?.items) ? d.items : []);
                      } catch {
                        setSellerGallery([]);
                      } finally {
                        setSellerGalleryLoading(false);
                      }
                    }}
                    className="px-3 py-2 rounded-xl border border-zinc-300 font-semibold hover:bg-zinc-50"
                  >
                    Refresh
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9C3D24] text-white font-semibold cursor-pointer hover:bg-[#7D2E19]">
                    <span>+ Upload My Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file || !sellerOwnerId) return;
                        const fd = new FormData();
                        fd.append('file', file);
                        fd.append('folder', 'seller');
                        fd.append('scope', 'seller');
                        fd.append('ownerId', sellerOwnerId);
                        const res = await fetch('/api/gallery', { method: 'POST', body: fd });
                        const data = await res.json();
                        if (res.ok && data?.ok) {
                          setMsg('Uploaded to your private Seller Gallery!');
                          setSellerGallery((prev) => [data.item, ...prev.filter((i) => i.url !== data.item.url)]);
                        } else {
                          setMsg(data?.error || 'Upload failed');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 items-center bg-zinc-50 border border-zinc-200 rounded-xl p-3">
                <input
                  value={sellerGalleryTitleInput}
                  onChange={(e) => setSellerGalleryTitleInput(e.target.value)}
                  placeholder="Photo label (optional)"
                  className="px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs sm:w-48"
                />
                <input
                  value={sellerGalleryUrlInput}
                  onChange={(e) => setSellerGalleryUrlInput(e.target.value)}
                  placeholder="Or paste your image URL (https://...)"
                  className="flex-1 min-w-[180px] px-3 py-2 rounded-lg border border-zinc-300 bg-white text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!sellerGalleryUrlInput.trim() || !sellerOwnerId) return;
                    const res = await fetch('/api/gallery', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({
                        url: sellerGalleryUrlInput.trim(),
                        name: sellerGalleryTitleInput.trim() || 'Shop Photo',
                        scope: 'seller',
                        folder: 'seller',
                        ownerId: sellerOwnerId,
                      }),
                    });
                    const data = await res.json();
                    if (res.ok && data?.ok) {
                      setSellerGallery((prev) => [data.item, ...prev.filter((i) => i.url !== data.item.url)]);
                      setSellerGalleryUrlInput('');
                      setSellerGalleryTitleInput('');
                      setMsg('Image URL saved to your private Seller Gallery!');
                    } else {
                      setMsg(data?.error || 'Could not save URL');
                    }
                  }}
                  className="px-3.5 py-2 rounded-lg bg-zinc-900 text-white font-semibold"
                >
                  Add URL
                </button>
              </div>

              {sellerGalleryLoading ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="h-28 rounded-xl bg-zinc-100 animate-pulse" />
                  ))}
                </div>
              ) : sellerGallery.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-zinc-300 rounded-xl">
                  No images in your private gallery yet. Click <strong>+ Upload My Image</strong> or paste a URL above.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
                  {sellerGallery.map((item) => (
                    <div
                      key={item.path || item.url}
                      className="rounded-xl border border-zinc-200 bg-zinc-50 p-2 flex flex-col gap-1.5"
                    >
                      <div className="h-24 rounded-lg overflow-hidden bg-white border border-zinc-200">
                        <SkeletonImage src={item.url} alt={item.name} />
                      </div>
                      <div className="truncate font-medium text-[11px] text-zinc-700" title={item.name}>
                        {item.name}
                      </div>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(item.url);
                            setMsg('Image URL copied!');
                          }}
                          className="flex-1 py-1 rounded-lg bg-zinc-900 text-white text-[10px] font-semibold"
                        >
                          Copy URL
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch(
                              `/api/gallery?scope=seller&ownerId=${encodeURIComponent(sellerOwnerId)}&path=${encodeURIComponent(item.path || '')}&url=${encodeURIComponent(item.url)}`,
                              { method: 'DELETE' },
                            );
                            setSellerGallery((prev) => prev.filter((x) => x.url !== item.url));
                          }}
                          className="px-2 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[10px]"
                        >
                          Del
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 6. SEPARATE SELLER PROFILE SECTION */}
          {viewSection === 'profile' && (
            <form onSubmit={saveSellerProfile} className="bg-white rounded-2xl border border-zinc-200 p-6 space-y-4 text-xs max-w-3xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-zinc-900">Seller Shop Profile</h3>
                  <p className="text-zinc-500">Separate artisan profile used on your products, Making Stories, and payouts.</p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold border border-emerald-200">
                  {seller.status}
                </span>
              </div>

              {/* Cover Thumbnail + Profile Photo Preview */}
              <div className="rounded-2xl border border-zinc-200 overflow-hidden bg-zinc-50">
                <div className="relative h-32 sm:h-40 bg-gradient-to-br from-[#241610] via-[#5C2515] to-[#9C3D24]">
                  {isValidLiveImageUrl(profileForm.coverUrl) && (
                    <SkeletonImage src={profileForm.coverUrl} alt="Shop Thumbnail" className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="px-4 pb-3 -mt-8 flex items-end gap-3 relative">
                  <div className="w-16 h-16 rounded-full border-4 border-white bg-[#9C3D24] text-white shadow overflow-hidden flex items-center justify-center font-bold text-lg shrink-0">
                    {isValidLiveImageUrl(profileForm.photoUrl) ? (
                      <SkeletonImage src={profileForm.photoUrl} alt="Seller Photo" className="w-full h-full object-cover" />
                    ) : (
                      (profileForm.makerName || seller.makerName || 'A').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div className="pt-8">
                    <div className="font-bold text-zinc-900">{profileForm.shopName || seller.shopName}</div>
                    <div className="text-[11px] text-zinc-500">{profileForm.makerName || seller.makerName}</div>
                    <div className="text-[11px] text-[#9C3D24] font-semibold">
                      {seller.email || user?.email || '—'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 p-3 rounded-xl bg-zinc-50 border border-zinc-200">
                <ImageUploader
                  folder="seller"
                  ownerId={sellerOwnerId}
                  label="Seller Profile Photo (Upload, My Gallery, or URL)"
                  value={profileForm.photoUrl}
                  onChange={(url) => setProfileForm((prev) => ({ ...prev, photoUrl: url }))}
                />
                <ImageUploader
                  folder="seller"
                  ownerId={sellerOwnerId}
                  label="Shop Cover / Thumbnail (Upload, My Gallery, or URL)"
                  value={profileForm.coverUrl}
                  onChange={(url) => setProfileForm((prev) => ({ ...prev, coverUrl: url }))}
                />
              </div>

              <UseCurrentLocationButton
                onLocate={(loc) => {
                  setProfileForm((prev) => ({
                    ...prev,
                    village: loc.city || loc.addressLine || prev.village,
                    state: loc.state || prev.state,
                    district: loc.district || prev.district,
                    pincode: loc.pincode || prev.pincode,
                  }));
                }}
              />

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="text-zinc-600 font-medium">Registered Seller Email</label>
                  <input
                    value={seller.email || user?.email || '—'}
                    readOnly
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-100 border border-zinc-200 text-zinc-700 font-semibold"
                  />
                </div>
                <div>
                  <label className="text-zinc-600 font-medium">Shop / Collective Name</label>
                  <input
                    value={profileForm.shopName}
                    onChange={(e) => setProfileForm({ ...profileForm, shopName: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-zinc-600 font-medium">Primary Maker Name</label>
                  <input
                    value={profileForm.makerName}
                    onChange={(e) => setProfileForm({ ...profileForm, makerName: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-zinc-600 font-medium">Craft Category</label>
                  <input
                    value={profileForm.craftCategory}
                    onChange={(e) => setProfileForm({ ...profileForm, craftCategory: e.target.value })}
                    placeholder="Handloom / Handicrafts"
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  />
                </div>
                <div>
                  <label className="text-zinc-600 font-medium">Village / Workshop Street</label>
                  <input
                    value={profileForm.village}
                    onChange={(e) => setProfileForm({ ...profileForm, village: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-zinc-600 font-medium">PIN Code (Auto-fetches State &amp; District)</label>
                  <div className="mt-1">
                    <PincodeAutoInput
                      value={profileForm.pincode}
                      onChange={(pin) => setProfileForm((prev) => ({ ...prev, pincode: pin }))}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                      onResolved={(res) =>
                        setProfileForm((prev) => ({
                          ...prev,
                          state: res.state || prev.state,
                          district: res.district || prev.district,
                        }))
                      }
                    />
                  </div>
                </div>
                <div>
                  <label className="text-zinc-600 font-medium">State</label>
                  <div className="mt-1">
                    <StateSelect
                      value={profileForm.state}
                      onChange={(st) => setProfileForm({ ...profileForm, state: st, district: '' })}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-zinc-600 font-medium">District</label>
                  <div className="mt-1">
                    <DistrictSelect
                      state={profileForm.state}
                      value={profileForm.district}
                      onChange={(dist) => setProfileForm({ ...profileForm, district: dist })}
                      className="w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-zinc-600 font-medium">GSTIN / Enrolment Number</label>
                  <input
                    value={profileForm.gstinOrEnrolment}
                    onChange={(e) => setProfileForm({ ...profileForm, gstinOrEnrolment: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-zinc-600 font-medium">Bank Account Name</label>
                  <input
                    value={profileForm.bankAccountName}
                    onChange={(e) => setProfileForm({ ...profileForm, bankAccountName: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  />
                </div>
                <div>
                  <label className="text-zinc-600 font-medium">Bank Account Number</label>
                  <input
                    value={profileForm.bankAccountNumber}
                    onChange={(e) => setProfileForm({ ...profileForm, bankAccountNumber: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  />
                </div>
                <div>
                  <label className="text-zinc-600 font-medium">IFSC Code</label>
                  <input
                    value={profileForm.bankIfsc}
                    onChange={(e) => setProfileForm({ ...profileForm, bankIfsc: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  />
                </div>
              </div>

              <div>
                <label className="text-zinc-600 font-medium">Artisan Story / Bio</label>
                <textarea
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  rows={3}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white font-semibold transition ${
                  savedProfileFlash ? 'bg-emerald-600' : 'bg-[#9C3D24] hover:bg-[#7D2E19]'
                }`}
              >
                {savedProfileFlash ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 ks-save-toast" /> Saved!
                  </>
                ) : savingProfile ? (
                  'Saving...'
                ) : (
                  'Save Seller Profile'
                )}
              </button>
            </form>
          )}

          {/* 7. DEDICATED BANK DETAILS SECTION (Shown in Admin Verify Sellers) */}
          {viewSection === 'bank' && (
            <form onSubmit={saveSellerProfile} className="bg-white rounded-2xl border border-zinc-200 p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                <div>
                  <h3 className="text-base font-bold">Add Your Bank Details</h3>
                  <p className="text-[11px] text-zinc-500">
                    These details are visible to TruKala Admin during Seller Verification and used for payouts.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-semibold">
                  {seller.status}
                </span>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-zinc-700 font-semibold">Select Bank Name *</label>
                  <select
                    value={bankSelect}
                    onChange={(e) => {
                      const val = e.target.value;
                      setBankSelect(val);
                      setProfileForm({
                        ...profileForm,
                        bankAccountName: val === 'OTHER' ? '' : val,
                      });
                    }}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  >
                    {INDIAN_BANKS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                    <option value="OTHER">Other (Type Bank Name Manually)</option>
                  </select>
                  {bankSelect === 'OTHER' && (
                    <input
                      value={profileForm.bankAccountName}
                      onChange={(e) => setProfileForm({ ...profileForm, bankAccountName: e.target.value })}
                      placeholder="Enter Bank Name Manually"
                      className="mt-2 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                      required
                    />
                  )}
                </div>
                <div>
                  <label className="text-zinc-700 font-semibold">Bank Account Number *</label>
                  <input
                    value={profileForm.bankAccountNumber}
                    onChange={(e) => setProfileForm({ ...profileForm, bankAccountNumber: e.target.value })}
                    placeholder="Enter bank account number"
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-zinc-700 font-semibold">IFSC Code *</label>
                  <input
                    value={profileForm.bankIfsc}
                    onChange={(e) => setProfileForm({ ...profileForm, bankIfsc: e.target.value.toUpperCase() })}
                    placeholder="e.g. SBIN0001234"
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                    required
                  />
                </div>
                <div>
                  <label className="text-zinc-700 font-semibold">UPI ID (Optional)</label>
                  <input
                    value={profileForm.upiId}
                    onChange={(e) => setProfileForm({ ...profileForm, upiId: e.target.value })}
                    placeholder="e.g. artisan@upi"
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  />
                </div>
                <div className="sm:col-span-2">
                  <ImageUploader
                    folder="seller"
                    ownerId={sellerOwnerId}
                    label="Upload Bank Passbook Image (Upload, My Gallery, or URL)"
                    value={profileForm.passbookUrl}
                    onChange={(url) => setProfileForm({ ...profileForm, passbookUrl: url })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-zinc-700 font-semibold">GSTIN / Enrolment Number</label>
                  <input
                    value={profileForm.gstinOrEnrolment}
                    onChange={(e) => setProfileForm({ ...profileForm, gstinOrEnrolment: e.target.value })}
                    placeholder="GSTIN or Enrolment No."
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-zinc-50 border border-zinc-200"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-white font-semibold transition ${
                  savedProfileFlash ? 'bg-emerald-600' : 'bg-[#9C3D24] hover:bg-[#7D2E19]'
                }`}
              >
                {savedProfileFlash ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 ks-save-toast" /> Bank Details Saved!
                  </>
                ) : savingProfile ? (
                  'Saving...'
                ) : (
                  'Save Bank Details'
                )}
              </button>
            </form>
          )}
        </div>
      </div>

      {/* PRINTABLE SHIPPING LABEL & QR MAKING STORY CARD MODAL */}
      {labelPreview && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold">Printable Test Label &amp; QR Story Card</h3>
              <button onClick={() => setLabelPreview(null)} className="text-xs underline">
                Close
              </button>
            </div>
            <div className="border-2 border-dashed border-zinc-300 rounded-2xl p-4 text-xs space-y-2">
              <div className="font-bold text-sm">TruKala Test Courier</div>
              <div>Sub-order: {labelPreview.subOrderNumber}</div>
              <div>Tracking: {labelPreview.shipment?.trackingNumber}</div>
              <div>From: {seller.shopName}, {seller.village}, {seller.pincode}</div>
              <div>To: {labelPreview.order?.recipientName}, {labelPreview.order?.city} ({labelPreview.order?.pincode})</div>
              <div className="pt-2 border-t border-zinc-200 flex items-center gap-2 text-[#9C3D24]">
                <QrCode className="w-5 h-5" />
                <span>QR Making Story Card included inside parcel</span>
              </div>
            </div>
            <button
              onClick={() => window.print()}
              className="w-full py-2.5 rounded-xl bg-[#1E3557] text-white text-xs font-semibold"
            >
              Print Label (Test)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
