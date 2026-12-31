'use client';

import {
  ArrowLeft,
  Bell,
  Camera,
  CheckCircle2,
  Gift,
  Heart,
  LogOut,
  MapPin,
  Package,
  Pencil,
  Plus,
  Settings,
  ShoppingBag,
  Store,
  Trash2,
  User,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ProductCard } from '@/components/ProductCard';
import { useApp } from '@/context/AppContext';
import {
  DistrictSelect,
  PincodeAutoInput,
  StateSelect,
  UseCurrentLocationButton,
} from '@/components/LocationAddressBar';
import { ImageUploader } from '@/components/ImageUploader';
import { SkeletonImage, isValidLiveImageUrl } from '@/components/SkeletonImage';
import { uploadImageToSupabase } from '@/lib/storage';
import { COUNTRIES, CountryCode } from '@/i18n/currencies';
import { LANGUAGES, LangCode } from '@/i18n/translations';
import { apiFetch } from '@/lib/api';

type ProfileTab = 'profile' | 'addresses' | 'wallet' | 'gifts' | 'purchases' | 'wishlist' | 'settings';

export default function ProfilePage() {
  const { user, refreshMe, logout, lang, setLang, country, setCountry, formatPrice, wishlist } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<ProfileTab>('profile');
  const [editing, setEditing] = useState(false);
  const [savingAction, setSavingAction] = useState<'profile' | 'address' | null>(null);
  const [savedFlash, setSavedFlash] = useState<'profile' | 'address' | null>(null);

  const [name, setName] = useState(user?.name || '');
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [addressLine, setAddressLine] = useState(user?.addressLine || '');
  const [city, setCity] = useState(user?.city || '');
  const [district, setDistrict] = useState(user?.district || '');
  const [profileState, setProfileState] = useState(user?.state || '');
  const [pincode, setPincode] = useState(user?.pincode || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [coverUrl, setCoverUrl] = useState(user?.coverUrl || '');
  const [uploadingPhoto, setUploadingPhoto] = useState<'avatar' | 'cover' | null>(null);

  const [orders, setOrders] = useState<any[]>([]);
  const [addresses, setAddresses] = useState<any[]>([]);
  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    recipientName: '',
    recipientMobile: '',
    addressLine: '',
    landmark: '',
    city: '',
    district: '',
    state: '',
    pincode: '',
    isDefault: true,
  });

  const [wallet, setWallet] = useState<{ exists: boolean; balanceInr: number; transactions: any[] }>({
    exists: false,
    balanceInr: 0,
    transactions: [],
  });
  const [giftCards, setGiftCards] = useState<any[]>([]);
  const [redeemCode, setRedeemCode] = useState('');

  // Buyer Notification & Account Settings
  const [notifPrefs, setNotifPrefs] = useState({
    orderUpdates: true,
    makingStories: true,
    walletAndGifts: true,
    smsAlerts: false,
    promoEmails: true,
  });
  const [shopPrefs, setShopPrefs] = useState({
    defaultPayment: 'ONLINE' as 'ONLINE' | 'COD',
    deliverySlot: 'ANY' as 'ANY' | 'MORNING' | 'AFTERNOON' | 'EVENING',
    autoApplyWallet: true,
  });
  const [privacyPrefs, setPrivacyPrefs] = useState({
    showNameOnReviews: true,
    personalizedRecommendations: true,
    sharedDeviceWarning: false,
  });
  const [uiPrefs, setUiPrefs] = useState({
    density: 'COMFORTABLE' as 'COMFORTABLE' | 'COMPACT',
    highContrastButtons: false,
  });

  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [mobileSectionOpen, setMobileSectionOpen] = useState(false);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  const loadAddresses = async () => {
    const list = await apiFetch('/addresses').catch(() => []);
    setAddresses(list);
  };

  const loadWalletAndGifts = async () => {
    const [w, gc] = await Promise.all([
      apiFetch('/wallet').catch(() => ({ exists: false, balanceInr: 0, transactions: [] })),
      apiFetch('/gift-cards/my').catch(() => []),
    ]);
    setWallet(w);
    setGiftCards(gc);
  };

  useEffect(() => {
    const savedNotifs = localStorage.getItem('kalasetu_notif_prefs');
    if (savedNotifs) {
      try {
        setNotifPrefs((prev) => ({ ...prev, ...JSON.parse(savedNotifs) }));
      } catch {
        // ignore
      }
    }
    const savedAll = localStorage.getItem('kalasetu_buyer_settings');
    if (savedAll) {
      try {
        const parsed = JSON.parse(savedAll);
        if (parsed.shopPrefs) setShopPrefs((prev) => ({ ...prev, ...parsed.shopPrefs }));
        if (parsed.privacyPrefs) setPrivacyPrefs((prev) => ({ ...prev, ...parsed.privacyPrefs }));
        if (parsed.uiPrefs) setUiPrefs((prev) => ({ ...prev, ...parsed.uiPrefs }));
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    setName(user.name || '');
    setMobile(user.mobile || '');
    setAddressLine(user.addressLine || '');
    setCity(user.city || '');
    setDistrict(user.district || '');
    setPincode(user.pincode || '');
    setAvatarUrl(user.avatarUrl || '');
    setCoverUrl(user.coverUrl || '');
    setNewAddr((prev) => ({
      ...prev,
      recipientName: prev.recipientName || user.name || '',
      recipientMobile: prev.recipientMobile || user.mobile || '',
    }));

    apiFetch('/orders').then(setOrders).catch(() => undefined);
    loadAddresses();
    loadWalletAndGifts();
  }, [user]);

  useEffect(() => {
    if (user?.role === 'SELLER') {
      router.replace('/seller');
    }
  }, [user?.role, router]);

  if (user?.role === 'SELLER') {
    return (
      <div className="max-w-md mx-auto p-10 text-center space-y-4">
        <h1 className="font-serif-display text-2xl font-bold">Seller Account</h1>
        <p className="text-sm text-[#6F5E53]">
          You are signed in as a Seller. Open your Seller Dashboard to manage orders, products, and shop profile.
        </p>
        <Link href="/seller" className="inline-block px-6 py-3 rounded-xl bg-[#9C3D24] text-white text-sm font-semibold">
          Open Seller Dashboard
        </Link>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto p-10 text-center space-y-4">
        <h1 className="font-serif-display text-2xl font-bold">Your Profile</h1>
        <p className="text-sm text-[#6F5E53]">
          Sign in to manage your phone number, delivery addresses, wallet, and orders.
        </p>
        <Link href="/login" className="inline-block px-6 py-3 rounded-xl bg-[#9C3D24] text-white text-sm font-semibold">
          Sign In / Sign Up
        </Link>
      </div>
    );
  }

  const handleDirectPhotoUpload = async (
    kind: 'avatar' | 'cover',
    file?: File | null,
  ) => {
    if (!file) return;
    setErr('');
    setMsg('');
    setUploadingPhoto(kind);
    try {
      const url = await uploadImageToSupabase(file, 'buyer', user.id);
      if (kind === 'avatar') {
        setAvatarUrl(url);
        await apiFetch('/auth/me', {
          method: 'PATCH',
          body: JSON.stringify({ avatarUrl: url }),
        });
      } else {
        setCoverUrl(url);
        await apiFetch('/auth/me', {
          method: 'PATCH',
          body: JSON.stringify({ coverUrl: url }),
        });
      }
      await refreshMe();
      setMsg(kind === 'avatar' ? 'Profile photo updated!' : 'Cover thumbnail updated!');
    } catch (e: any) {
      setErr(e?.message || 'Failed to upload image.');
    } finally {
      setUploadingPhoto(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setSavingAction('profile');
    try {
      await apiFetch('/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name,
          mobile,
          addressLine,
          city,
          district,
          state: profileState,
          pincode,
          avatarUrl,
          coverUrl,
          language: lang,
        }),
      });
      await refreshMe();
      setSavedFlash('profile');
      setMsg('Profile, photos, and phone number saved!');
      setTimeout(() => {
        setEditing(false);
        setSavedFlash(null);
      }, 900);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSavingAction(null);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setSavingAction('address');
    try {
      await apiFetch('/addresses', {
        method: 'POST',
        body: JSON.stringify(newAddr),
      });
      setNewAddr({
        label: 'Home',
        recipientName: user.name || '',
        recipientMobile: mobile || user.mobile || '',
        addressLine: '',
        landmark: '',
        city: '',
        district: '',
        state: '',
        pincode: '',
        isDefault: false,
      });
      await loadAddresses();
      setSavedFlash('address');
      setMsg('Delivery address saved!');
      setShowAddressForm(false);
      setTimeout(() => setSavedFlash(null), 1500);
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSavingAction(null);
    }
  };

  const handleDeleteAddress = async (id: string) => {
    await apiFetch(`/addresses/${id}`, { method: 'DELETE' });
    await loadAddresses();
  };

  const handleSetDefaultAddress = async (id: string) => {
    await apiFetch(`/addresses/${id}/default`, { method: 'PATCH' });
    await loadAddresses();
  };

  const handleCreateWallet = async () => {
    setErr('');
    const created = await apiFetch('/wallet/create', { method: 'POST' });
    setWallet(created);
    setMsg('Your TruKala Wallet is now active!');
  };

  const handleTopup = async (amountInr: number) => {
    setErr('');
    await apiFetch('/wallet/topup', {
      method: 'POST',
      body: JSON.stringify({ amountInr, note: `Added ₹${amountInr} (Test Top-up)` }),
    });
    await loadWalletAndGifts();
    setMsg(`Added ₹${amountInr} to your wallet.`);
  };

  const handleRedeem = async (codeToRedeem?: string) => {
    const code = (codeToRedeem || redeemCode).trim().toUpperCase();
    if (!code) return;
    setErr('');
    setMsg('');
    try {
      const res = await apiFetch('/gift-cards/redeem', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setRedeemCode('');
      await loadWalletAndGifts();
      setMsg(`Gift card redeemed! ₹${res.amountInr} added to your wallet.`);
    } catch (e: any) {
      setErr(e.message);
    }
  };

  const toggleNotif = (key: keyof typeof notifPrefs) => {
    const next = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(next);
    localStorage.setItem('kalasetu_notif_prefs', JSON.stringify(next));
    setMsg('Notification settings saved.');
  };

  const handleSlug = `@${(user.email || user.name || 'buyer').split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '')}`;

  return (
    <div className="max-w-[1320px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 overflow-x-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* LEFT SIDEBAR (Clean menu-first view on phone; hides when a section is opened) */}
        <aside className={`${mobileSectionOpen ? 'hidden lg:block' : 'block'} lg:col-span-3 space-y-4 min-w-0 w-full`}>
          <div className="bg-white rounded-2xl border border-[#E7DCCB] p-4 space-y-5 shadow-xs">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#F5EFE0]">
              <div className="flex items-center gap-3 min-w-0">
                <label
                  title="Edit Profile Photo"
                  className="relative w-12 h-12 rounded-full bg-[#9C3D24] text-white font-bold flex items-center justify-center text-sm shrink-0 cursor-pointer border border-[#E7DCCB]"
                >
                  <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                    {isValidLiveImageUrl(avatarUrl || user.avatarUrl) ? (
                      <SkeletonImage
                        src={(avatarUrl || user.avatarUrl) as string}
                        alt={user.name || 'Profile'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (user.name || 'U').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white border border-[#241610] text-[#241610] flex items-center justify-center shadow-xs">
                    <Camera className="w-3 h-3" />
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    disabled={uploadingPhoto !== null}
                    onChange={(e) => {
                      handleDirectPhotoUpload('avatar', e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
                <div className="min-w-0">
                  <div className="font-bold text-xs truncate">{user.name}</div>
                  <div className="text-[11px] text-[#6F5E53] truncate">{handleSlug}</div>
                  <label className="lg:hidden inline-flex items-center gap-1 mt-1 text-[10px] font-bold text-[#9C3D24] cursor-pointer">
                    <Camera className="w-3 h-3" />
                    <span>{uploadingPhoto === 'avatar' ? 'Uploading...' : 'Edit Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      disabled={uploadingPhoto !== null}
                      onChange={(e) => {
                        handleDirectPhotoUpload('avatar', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setConfirmLogoutOpen(true)}
                title="Sign Out"
                className="p-2 rounded-lg hover:bg-[#F5EFE0] text-[#6F5E53] hover:text-red-700"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>

            {confirmLogoutOpen && (
              <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-center justify-center p-4">
                <div className="w-full max-w-xs bg-[#FFFDF9] rounded-2xl border-2 border-[#241610] p-5 space-y-4 shadow-[0_6px_0_#241610]">
                  <div className="space-y-1">
                    <h3 className="font-bold text-sm text-[#241610]">Confirm Logout</h3>
                    <p className="text-xs text-[#6F5E53]">
                      Are you sure you want to logout from your TruKala account?
                    </p>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmLogoutOpen(false)}
                      className="px-3.5 py-2 rounded-xl border border-[#E7DCCB] bg-white text-xs font-semibold text-[#241610]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmLogoutOpen(false);
                        logout();
                      }}
                      className="px-3.5 py-2 rounded-xl bg-[#9C3D24] hover:bg-[#7D2E19] text-white text-xs font-bold"
                    >
                      Yes, Logout
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-4 text-xs">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6F5E53] px-2 mb-1.5">
                  Overview
                </div>
                <button
                  onClick={() => {
                    setTab('wishlist');
                    setMobileSectionOpen(true);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl ${
                    tab === 'wishlist' ? 'bg-[#F5EFE0] font-semibold text-[#9C3D24]' : 'hover:bg-[#FDFBF2]'
                  }`}
                >
                  <Heart className="w-4 h-4" /> Wishlist ({wishlist.length})
                </button>
                <button
                  onClick={() => {
                    setTab('purchases');
                    setMobileSectionOpen(true);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl ${
                    tab === 'purchases' ? 'bg-[#F5EFE0] font-semibold text-[#9C3D24]' : 'hover:bg-[#FDFBF2]'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4" /> My Purchases
                </button>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6F5E53] px-2 mb-1.5">
                  Payment &amp; Billing
                </div>
                <button
                  onClick={() => {
                    setTab('wallet');
                    setMobileSectionOpen(true);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl ${
                    tab === 'wallet' ? 'bg-[#F5EFE0] font-semibold text-[#9C3D24]' : 'hover:bg-[#FDFBF2]'
                  }`}
                >
                  <Wallet className="w-4 h-4" /> My Balance / Wallet
                </button>
                <button
                  onClick={() => {
                    setTab('gifts');
                    setMobileSectionOpen(true);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl ${
                    tab === 'gifts' ? 'bg-[#F5EFE0] font-semibold text-[#9C3D24]' : 'hover:bg-[#FDFBF2]'
                  }`}
                >
                  <Gift className="w-4 h-4" /> Rewards &amp; Gift Cards
                </button>
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#6F5E53] px-2 mb-1.5">
                  Account
                </div>
                <button
                  onClick={() => {
                    setTab('profile');
                    setMobileSectionOpen(true);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl ${
                    tab === 'profile' ? 'bg-[#F5EFE0] font-semibold text-[#9C3D24]' : 'hover:bg-[#FDFBF2]'
                  }`}
                >
                  <User className="w-4 h-4" /> Profile
                </button>
                <button
                  onClick={() => {
                    setTab('addresses');
                    setMobileSectionOpen(true);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl ${
                    tab === 'addresses' ? 'bg-[#F5EFE0] font-semibold text-[#9C3D24]' : 'hover:bg-[#FDFBF2]'
                  }`}
                >
                  <MapPin className="w-4 h-4" /> Delivery Addresses ({addresses.length})
                </button>
                <button
                  onClick={() => {
                    setTab('settings');
                    setMobileSectionOpen(true);
                  }}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl ${
                    tab === 'settings' ? 'bg-[#F5EFE0] font-semibold text-[#9C3D24]' : 'hover:bg-[#FDFBF2]'
                  }`}
                >
                  <Settings className="w-4 h-4" /> Settings
                </button>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E7DCCB] p-4 space-y-2 shadow-xs">
            <div className="text-xs font-bold">
              Wallet Balance: <span data-no-translate>{formatPrice(wallet.balanceInr)}</span>
            </div>
            <button
              onClick={() => {
                setTab('wallet');
                setMobileSectionOpen(true);
              }}
              className="text-xs font-semibold text-[#C98A1E] hover:underline"
            >
              {wallet.exists ? 'Manage Wallet' : 'Create Wallet'}
            </button>
            <div className="w-full h-1.5 rounded-full bg-[#F5EFE0] overflow-hidden">
              <div
                className="h-full bg-[#E5A93C] rounded-full transition-all"
                style={{ width: wallet.exists ? `${Math.min(100, Math.max(15, wallet.balanceInr / 50))}%` : '8%' }}
              />
            </div>
          </div>
        </aside>

        {/* RIGHT MAIN CONTENT (Desktop always visible; Phone shows only when a section is tapped) */}
        <div className={`${mobileSectionOpen ? 'block' : 'hidden lg:block'} lg:col-span-9 space-y-5 sm:space-y-6 min-w-0 w-full`}>
          <button
            type="button"
            onClick={() => setMobileSectionOpen(false)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-[#E7DCCB] text-xs font-semibold text-[#241610] shadow-xs"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#9C3D24]" /> Back to Profile Menu
          </button>

          {/* Cover + Avatar Header (Landscape cover hidden on phone) */}
          <div className="hidden lg:block bg-white rounded-2xl border border-[#E7DCCB] overflow-hidden shadow-xs">
            <div className="relative h-32 sm:h-44 bg-gradient-to-br from-[#241610] via-[#5C2515] to-[#9C3D24]">
              {isValidLiveImageUrl(coverUrl || user.coverUrl) && (
                <SkeletonImage
                  src={(coverUrl || user.coverUrl) as string}
                  alt="Profile Cover"
                  className="w-full h-full object-cover opacity-90"
                />
              )}
              <label className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 hover:bg-black/75 text-white text-[11px] font-semibold cursor-pointer backdrop-blur-sm transition">
                <Camera className="w-3.5 h-3.5" />
                <span>{uploadingPhoto === 'cover' ? 'Uploading...' : 'Change Cover'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploadingPhoto !== null}
                  onChange={(e) => {
                    handleDirectPhotoUpload('cover', e.target.files?.[0]);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div className="px-4 sm:px-6 pb-5 flex flex-col sm:flex-row sm:flex-wrap sm:items-end justify-between gap-3 sm:gap-4 -mt-10 relative">
              <div className="flex items-end gap-3 sm:gap-4 min-w-0">
                <div className="relative w-18 h-18 sm:w-20 sm:h-20 rounded-full bg-[#9C3D24] text-white border-4 border-white shadow-md flex items-center justify-center text-xl sm:text-2xl font-bold overflow-visible shrink-0">
                  <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center">
                    {isValidLiveImageUrl(avatarUrl || user.avatarUrl) ? (
                      <SkeletonImage
                        src={(avatarUrl || user.avatarUrl) as string}
                        alt={user.name || 'Profile'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      (user.name || 'U').slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <label
                    title="Upload Profile Photo"
                    className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-white border border-[#E7DCCB] flex items-center justify-center text-[#241610] cursor-pointer hover:border-[#9C3D24] hover:text-[#9C3D24] shadow-sm transition"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingPhoto !== null}
                      onChange={(e) => {
                        handleDirectPhotoUpload('avatar', e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <div className="pt-10">
                  <h1 className="text-xl font-bold text-[#241610]">{user.name}</h1>
                  <div className="text-xs text-[#6F5E53] flex flex-wrap items-center gap-2">
                    <span>{handleSlug}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> Odisha, India
                    </span>
                    <span>·</span>
                    <span>Orders: {orders.length}</span>
                    <span>·</span>
                    <span>Addresses: {addresses.length}</span>
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  setTab('profile');
                  setEditing(!editing);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E7DCCB] text-xs font-semibold hover:border-[#9C3D24]"
              >
                <Pencil className="w-3.5 h-3.5" /> Edit Profile
              </button>
            </div>
          </div>

          {msg && (
            <div className="ks-save-toast p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between gap-2 shadow-xs">
              <span className="inline-flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                {msg}
              </span>
              <button type="button" onClick={() => setMsg('')} className="text-[11px] underline text-emerald-800">
                Dismiss
              </button>
            </div>
          )}
          {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{err}</div>}

          {/* PROFILE TAB */}
          {tab === 'profile' && (
            <div className="grid md:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-[#E7DCCB] p-5 space-y-4 shadow-xs">
                <div className="flex items-center justify-between">
                  <h2 className="font-bold text-base">Personal Informations</h2>
                  <button onClick={() => setEditing(!editing)} className="text-[#6F5E53] hover:text-[#9C3D24]">
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>

                {!editing ? (
                  <div className="divide-y divide-[#F5EFE0] text-xs">
                    <div className="py-2.5">
                      <div className="text-[#6F5E53]">Email:</div>
                      <div className="font-semibold mt-0.5">{user.email || '—'}</div>
                    </div>
                    <div className="py-2.5">
                      <div className="text-[#6F5E53]">Full Name:</div>
                      <div className="font-semibold mt-0.5">{user.name}</div>
                    </div>
                    <div className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="text-[#6F5E53]">Phone:</div>
                        <div className="font-semibold mt-0.5">{user.mobile || 'Not added yet'}</div>
                      </div>
                      {!user.mobile && (
                        <button
                          onClick={() => setEditing(true)}
                          className="text-[11px] font-semibold text-[#9C3D24] underline"
                        >
                          + Add Phone
                        </button>
                      )}
                    </div>
                    <div className="py-2.5 flex items-center justify-between">
                      <div>
                        <div className="text-[#6F5E53]">Delivery Addresses:</div>
                        <div className="font-semibold mt-0.5">
                          {addresses.length > 0
                            ? `${addresses.length} saved address(es)`
                            : addressLine || 'No delivery address added'}
                        </div>
                      </div>
                      <button
                        onClick={() => setTab('addresses')}
                        className="text-[11px] font-semibold text-[#9C3D24] underline"
                      >
                        Manage
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSaveProfile} className="space-y-3 text-xs">
                    <div>
                      <label className="text-[#6F5E53]">Registered Email</label>
                      <input
                        value={user.email || '—'}
                        readOnly
                        className="mt-1 w-full px-3 py-2 rounded-xl bg-[#F5EFE0]/60 border border-[#E7DCCB] text-[#6F5E53] font-semibold"
                      />
                    </div>
                    <ImageUploader
                      folder="buyer"
                      ownerId={user.id}
                      label="Profile Photo (Upload, My Gallery, or URL)"
                      value={avatarUrl}
                      onChange={setAvatarUrl}
                    />
                    <ImageUploader
                      folder="buyer"
                      ownerId={user.id}
                      label="Profile Cover / Thumbnail (Upload, My Gallery, or URL)"
                      value={coverUrl}
                      onChange={setCoverUrl}
                    />
                    <div>
                      <label className="text-[#6F5E53] font-medium">Full Name</label>
                      <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Full Name"
                        className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[#6F5E53] font-medium">Phone Number</label>
                      <input
                        type="tel"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="10-digit mobile number"
                        className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                      />
                    </div>
                    <UseCurrentLocationButton
                      onLocate={(loc) => {
                        if (loc.addressLine) setAddressLine(loc.addressLine);
                        if (loc.city) setCity(loc.city);
                        if (loc.state) setProfileState(loc.state);
                        if (loc.district) setDistrict(loc.district);
                        if (loc.pincode) setPincode(loc.pincode);
                      }}
                    />
                    <div>
                      <label className="text-[#6F5E53] font-medium">Address Line</label>
                      <input
                        value={addressLine}
                        onChange={(e) => setAddressLine(e.target.value)}
                        placeholder="House / Street / Village"
                        className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="px-2.5 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]" />
                      <PincodeAutoInput
                        value={pincode}
                        onChange={setPincode}
                        required={false}
                        placeholder="6-Digit PIN"
                        className="w-full px-2.5 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                        onResolved={(res) => {
                          if (res.state) setProfileState(res.state);
                          if (res.district) setDistrict(res.district);
                          if (res.city && !city) setCity(res.city);
                        }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <StateSelect
                        value={profileState}
                        onChange={(st) => {
                          setProfileState(st);
                          setDistrict('');
                        }}
                        required={false}
                        className="w-full px-2.5 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                      />
                      <DistrictSelect
                        state={profileState}
                        value={district}
                        onChange={setDistrict}
                        required={false}
                        className="w-full px-2.5 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={savingAction === 'profile'}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl font-semibold text-white transition ${
                          savedFlash === 'profile' ? 'bg-emerald-600' : 'bg-[#9C3D24] hover:bg-[#7D2E19]'
                        }`}
                      >
                        {savedFlash === 'profile' ? (
                          <>
                            <CheckCircle2 className="w-3.5 h-3.5 ks-save-toast" /> Saved!
                          </>
                        ) : savingAction === 'profile' ? (
                          'Saving...'
                        ) : (
                          'Save Changes'
                        )}
                      </button>
                      <button type="button" onClick={() => setEditing(false)} className="px-4 py-2 rounded-xl border border-[#E7DCCB]">
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Activity Overview */}
              <div className="bg-white rounded-2xl border border-[#E7DCCB] p-5 space-y-5 shadow-xs">
                <h2 className="font-bold text-base">Activity Overview</h2>
                <div className="grid grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] space-y-1">
                    <Package className="w-4 h-4 text-[#9C3D24]" />
                    <div className="text-[#6F5E53]">Total Orders</div>
                    <div className="text-lg font-bold">{orders.length}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] space-y-1">
                    <Gift className="w-4 h-4 text-[#C98A1E]" />
                    <div className="text-[#6F5E53]">Gift Cards</div>
                    <div className="text-lg font-bold">{giftCards.length}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] space-y-1">
                    <Wallet className="w-4 h-4 text-emerald-700" />
                    <div className="text-[#6F5E53]">Wallet Balance</div>
                    <div data-no-translate className="text-lg font-bold">{formatPrice(wallet.balanceInr)}</div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="font-semibold text-sm">Recent Activity</div>
                  {orders.length === 0 && wallet.transactions.length === 0 ? (
                    <div className="text-xs text-[#6F5E53]">No recent orders or wallet transactions yet.</div>
                  ) : (
                    <div className="divide-y divide-[#F5EFE0] text-xs">
                      {orders.slice(0, 3).map((o) => (
                        <div key={o.id} className="py-2 flex justify-between">
                          <span>Ordered {o.orderNumber} (₹{o.totalInr})</span>
                          <span className="text-[#6F5E53]">{new Date(o.createdAt).toLocaleDateString('en-IN')}</span>
                        </div>
                      ))}
                      {wallet.transactions.slice(0, 3).map((tx: any) => (
                        <div key={tx.id} className="py-2 flex justify-between">
                          <span>{tx.note}</span>
                          <span className="font-semibold text-emerald-700">+₹{tx.amount_inr}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* MULTIPLE DELIVERY ADDRESSES TAB (Form closed until user clicks + Add Address) */}
          {tab === 'addresses' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-bold text-base">Saved Addresses ({addresses.length})</h2>
                <button
                  type="button"
                  onClick={() => setShowAddressForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9C3D24] hover:bg-[#7D2E19] text-white text-xs font-semibold shadow-xs transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {showAddressForm ? 'Close Form' : 'Add Address'}
                </button>
              </div>

              {showAddressForm && (
                <form
                  onSubmit={handleAddAddress}
                  className="bg-white rounded-2xl border border-[#E7DCCB] p-4 sm:p-5 space-y-3 text-xs shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm">Add New Delivery Address</h3>
                    <button
                      type="button"
                      onClick={() => setShowAddressForm(false)}
                      className="text-[11px] font-semibold text-[#6F5E53] hover:text-[#241610]"
                    >
                      Cancel
                    </button>
                  </div>
                <UseCurrentLocationButton
                  onLocate={(loc) => {
                    setNewAddr((prev) => ({
                      ...prev,
                      addressLine: loc.addressLine || prev.addressLine,
                      city: loc.city || prev.city,
                      state: loc.state || prev.state,
                      district: loc.district || prev.district,
                      pincode: loc.pincode || prev.pincode,
                    }));
                  }}
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newAddr.label}
                    onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })}
                    className="px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                  >
                    <option value="Home">Home</option>
                    <option value="Work">Work</option>
                    <option value="Family">Family</option>
                    <option value="Other">Other</option>
                  </select>
                  <input
                    value={newAddr.recipientName}
                    onChange={(e) => setNewAddr({ ...newAddr, recipientName: e.target.value })}
                    placeholder="Recipient Full Name *"
                    className="px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                    required
                  />
                </div>
                <input
                  type="tel"
                  value={newAddr.recipientMobile}
                  onChange={(e) => setNewAddr({ ...newAddr, recipientMobile: e.target.value })}
                  placeholder="10-Digit Delivery Mobile *"
                  className="w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                  required
                />
                <input
                  value={newAddr.addressLine}
                  onChange={(e) => setNewAddr({ ...newAddr, addressLine: e.target.value })}
                  placeholder="House No, Building, Street / Village *"
                  className="w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                  required
                />
                <input
                  value={newAddr.landmark}
                  onChange={(e) => setNewAddr({ ...newAddr, landmark: e.target.value })}
                  placeholder="Landmark (optional)"
                  className="w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <PincodeAutoInput
                    value={newAddr.pincode}
                    onChange={(pin) => setNewAddr((prev) => ({ ...prev, pincode: pin }))}
                    onResolved={(res) =>
                      setNewAddr((prev) => ({
                        ...prev,
                        state: res.state || prev.state,
                        district: res.district || prev.district,
                        city: prev.city || res.city || '',
                      }))
                    }
                  />
                  <input
                    value={newAddr.city}
                    onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                    placeholder="City / Town *"
                    className="px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] h-fit"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <StateSelect
                    value={newAddr.state}
                    onChange={(st) => setNewAddr({ ...newAddr, state: st, district: '' })}
                  />
                  <DistrictSelect
                    state={newAddr.state}
                    value={newAddr.district}
                    onChange={(dist) => setNewAddr({ ...newAddr, district: dist })}
                  />
                </div>
                <label className="flex items-center gap-2 text-[11px]">
                  <input
                    type="checkbox"
                    checked={newAddr.isDefault}
                    onChange={(e) => setNewAddr({ ...newAddr, isDefault: e.target.checked })}
                  />
                  Set as default delivery address
                </label>
                <button
                  type="submit"
                  disabled={savingAction === 'address'}
                  className={`w-full py-2.5 rounded-xl text-white font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                    savedFlash === 'address' ? 'bg-emerald-600' : 'bg-[#9C3D24] hover:bg-[#7D2E19]'
                  }`}
                >
                  {savedFlash === 'address' ? (
                    <>
                      <CheckCircle2 className="w-4 h-4 ks-save-toast" /> Address Saved!
                    </>
                  ) : savingAction === 'address' ? (
                    'Saving Address...'
                  ) : (
                    'Save Delivery Address'
                  )}
                </button>
                </form>
              )}

              <div className="grid sm:grid-cols-2 gap-3">
                {addresses.length === 0 ? (
                  <div className="sm:col-span-2 bg-white rounded-2xl border border-[#E7DCCB] p-6 text-xs text-[#6F5E53]">
                    No saved delivery addresses yet. Click &ldquo;+ Add Address&rdquo; to add one.
                  </div>
                ) : (
                  addresses.map((a) => (
                    <div key={a.id} className="bg-white rounded-2xl border border-[#E7DCCB] p-4 flex justify-between gap-3 text-xs">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-[#F5EFE0] font-bold text-[#9C3D24]">{a.label}</span>
                          <span className="font-bold text-sm">{a.recipient_name}</span>
                          {a.is_default && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" /> Default
                            </span>
                          )}
                        </div>
                        <div className="text-[#6F5E53]">
                          {a.address_line}{a.landmark ? `, ${a.landmark}` : ''}, {a.city}, {a.district}, {a.state} - {a.pincode}
                        </div>
                        <div className="font-medium">Mobile: {a.recipient_mobile}</div>
                      </div>
                      <div className="flex flex-col items-end justify-between gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleDeleteAddress(a.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-semibold"
                          title="Delete address"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete
                        </button>
                        {!a.is_default && (
                          <button
                            type="button"
                            onClick={() => handleSetDefaultAddress(a.id)}
                            className="text-[11px] font-semibold text-[#9C3D24] hover:underline"
                          >
                            Set Default
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* WALLET TAB */}
          {tab === 'wallet' && (
            <div className="bg-white rounded-2xl border border-[#E7DCCB] p-6 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-bold text-lg">My TruKala Wallet</h2>
                  <p className="text-xs text-[#6F5E53]">
                    Create your buyer wallet, add test funds, or redeem Admin Gift Cards.
                  </p>
                </div>
                <div className="text-2xl font-bold text-[#9C3D24]">
                  <span data-no-translate>{formatPrice(wallet.balanceInr)}</span>
                </div>
              </div>

              {!wallet.exists ? (
                <div className="p-6 rounded-2xl bg-[#FDFBF2] border border-[#E7DCCB] text-center space-y-3">
                  <Wallet className="w-8 h-8 text-[#9C3D24] mx-auto" />
                  <div className="font-semibold text-sm">You haven’t created your wallet yet</div>
                  <button
                    onClick={handleCreateWallet}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold"
                  >
                    <Plus className="w-4 h-4" /> Create My Wallet
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2 text-xs">
                    {[500, 1000, 2000].map((amt) => (
                      <button
                        key={amt}
                        onClick={() => handleTopup(amt)}
                        className="px-4 py-2 rounded-xl bg-[#F5EFE0] border border-[#E7DCCB] font-semibold hover:border-[#9C3D24]"
                      >
                        + Add ₹{amt} (Test)
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-2 max-w-md text-xs">
                    <input
                      value={redeemCode}
                      onChange={(e) => setRedeemCode(e.target.value)}
                      placeholder="Enter Gift Card Code (e.g. KS-GIFT-XXXX)"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                    />
                    <button
                      onClick={() => handleRedeem()}
                      className="px-4 py-2 rounded-xl bg-[#241610] text-white font-semibold"
                    >
                      Redeem
                    </button>
                  </div>

                  <div className="space-y-2 pt-2">
                    <div className="font-bold text-xs uppercase text-[#6F5E53]">Transaction History</div>
                    {wallet.transactions.length === 0 ? (
                      <div className="text-xs text-[#6F5E53]">No transactions yet.</div>
                    ) : (
                      <div className="divide-y divide-[#F5EFE0] text-xs">
                        {wallet.transactions.map((tx: any) => {
                          const isDebit = tx.type === 'DEBIT';
                          return (
                            <div key={tx.id} className="py-2 flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate font-medium text-[#241610]">{tx.note}</div>
                                {tx.created_at && (
                                  <div className="text-[10px] text-[#6F5E53]">
                                    {new Date(tx.created_at).toLocaleString()}
                                    {tx.by === 'ADMIN' ? ' · By TruKala Admin' : ''}
                                  </div>
                                )}
                              </div>
                              <span
                                className={`font-bold shrink-0 ${
                                  isDebit ? 'text-red-700' : 'text-emerald-700'
                                }`}
                              >
                                {isDebit ? '−' : '+'}₹{Number(tx.amount_inr || 0).toLocaleString('en-IN')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* REWARDS & GIFT CARDS TAB */}
          {tab === 'gifts' && (
            <div className="bg-white rounded-2xl border border-[#E7DCCB] p-6 space-y-4 shadow-xs">
              <h2 className="font-bold text-lg flex items-center gap-2">
                <Gift className="w-5 h-5 text-[#9C3D24]" /> Rewards &amp; Gift Cards From TruKala Admin
              </h2>
              {giftCards.length === 0 ? (
                <div className="text-xs text-[#6F5E53]">No gift cards received for {user.email} yet.</div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-4">
                  {giftCards.map((gc) => (
                    <div key={gc.id} className="p-4 rounded-2xl bg-[#FDFBF2] border border-[#E7DCCB] space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <code className="font-bold text-sm text-[#9C3D24]">{gc.code}</code>
                        <span className="px-2 py-0.5 rounded-full bg-white border border-[#E7DCCB] font-semibold">
                          {gc.status}
                        </span>
                      </div>
                      <div className="text-lg font-bold">₹{gc.amount_inr}</div>
                      {gc.message && <p className="text-[#6F5E53]">{gc.message}</p>}
                      {gc.status === 'ACTIVE' && (
                        <button
                          onClick={() => handleRedeem(gc.code)}
                          className="w-full py-2 rounded-xl bg-[#9C3D24] text-white font-semibold"
                        >
                          Redeem to My Wallet
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* PURCHASES TAB (Shows Product Image, Name, Total & Delivery Date) */}
          {tab === 'purchases' && (
            <div className="bg-white rounded-2xl border border-[#E7DCCB] p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-lg">My Purchases</h2>
                <Link href="/orders" className="text-xs font-semibold text-[#9C3D24] hover:underline">
                  Full Tracking &amp; Returns →
                </Link>
              </div>
              {orders.length === 0 ? (
                <div className="text-xs text-[#6F5E53]">No orders placed yet.</div>
              ) : (
                <div className="space-y-3 text-xs">
                  {orders.map((o) => {
                    const allItems = (o.sellerOrders || []).flatMap((so: any) =>
                      (so.items || []).map((it: any) => ({ ...it, status: so.status, deliveredAt: so.deliveredAt })),
                    );
                    const firstItem = allItems[0];
                    const orderStatus = o.sellerOrders?.[0]?.status || o.paymentStatus || 'PLACED';
                    const isDelivered = orderStatus === 'DELIVERED';
                    const deliveredAt = o.sellerOrders?.find((so: any) => so.deliveredAt)?.deliveredAt;
                    const expectedDate =
                      o.expectedDeliveryDate ||
                      (o.createdAt
                        ? new Date(new Date(o.createdAt).getTime() + 5 * 86400000).toISOString()
                        : null);
                    const dateLabel = isDelivered && deliveredAt
                      ? `Delivered ${new Date(deliveredAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                      : expectedDate
                        ? `Est. Delivery ${new Date(expectedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                        : 'Delivery date updating';

                    return (
                      <Link
                        key={o.id}
                        href="/orders"
                        className="p-3.5 rounded-2xl bg-[#FDFBF2] border border-[#E7DCCB] hover:border-[#9C3D24] flex flex-wrap sm:flex-nowrap items-center gap-3.5 transition"
                      >
                        {/* Product Thumbnail Image */}
                        <div className="w-16 h-16 rounded-xl border border-[#E7DCCB] overflow-hidden bg-white shrink-0">
                          {isValidLiveImageUrl(firstItem?.image) ? (
                            <SkeletonImage
                              src={firstItem.image}
                              alt={firstItem?.productName || `Order ${o.orderNumber}`}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#F5EFE0] text-[#9C3D24]">
                              <Package className="w-6 h-6" />
                            </div>
                          )}
                        </div>

                        {/* Product Name, Order Number & Delivery Date */}
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="font-bold text-sm text-[#241610] truncate">
                            {firstItem?.productName?.replace('[SAMPLE] ', '') || `Order ${o.orderNumber}`}
                            {allItems.length > 1 && (
                              <span className="ml-1.5 text-[11px] font-medium text-[#6F5E53]">
                                +{allItems.length - 1} more item(s)
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#6F5E53]">
                            <span className="font-semibold text-[#241610]">Order {o.orderNumber}</span>
                            <span>·</span>
                            <span>{o.sellerOrders?.length || 1} parcel(s)</span>
                            <span>·</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isDelivered
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {orderStatus.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <div className="text-[11px] font-medium text-emerald-800">
                            {dateLabel}
                          </div>
                        </div>

                        {/* Total Price */}
                        <div className="text-right shrink-0 ml-auto">
                          <div className="text-[10px] uppercase text-[#6F5E53] font-semibold">Total</div>
                          <div className="text-base font-bold text-[#9C3D24]">
                            <span data-no-translate>{formatPrice(Number(o.totalInr || 0))}</span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* BUYER SETTINGS — MULTIPLE ORGANIZED SECTIONS */}
          {tab === 'settings' && (
            <div className="space-y-5 text-xs">
              {/* 1. Notifications & Alerts */}
              <div className="bg-white rounded-2xl border border-[#E7DCCB] p-6 space-y-4 shadow-xs">
                <div>
                  <h2 className="font-bold text-base flex items-center gap-2">
                    <Bell className="w-4 h-4 text-[#9C3D24]" /> Notifications &amp; Alerts
                  </h2>
                  <p className="text-[#6F5E53] mt-0.5">
                    Control how TruKala notifies you about orders, Making Stories, offers, and your wallet.
                  </p>
                </div>
                <div className="space-y-2.5">
                  {(
                    [
                      ['orderUpdates', 'Order & Courier Tracking Updates', 'Live parcel pickup, transit, and delivery alerts.'],
                      ['makingStories', 'New Making Stories & Craft Drops', 'Get notified when verified Odisha weavers publish new crafts.'],
                      ['walletAndGifts', 'My Balance, Wallet & Gift Card Alerts', 'Instant alert when Admin pushes balance or sends a Gift Card.'],
                      ['smsAlerts', 'SMS / WhatsApp Delivery Alerts', 'Receive delivery OTP and courier updates on your phone.'],
                      ['promoEmails', 'Offers, Festive Discounts & Emails', 'Receive exclusive craft offers and seasonal deals.'],
                    ] as const
                  ).map(([key, title, desc]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] cursor-pointer"
                    >
                      <div>
                        <div className="font-bold text-[#241610]">{title}</div>
                        <div className="text-[#6F5E53]">{desc}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={notifPrefs[key]}
                        onChange={() => toggleNotif(key)}
                        className="w-4 h-4 accent-[#9C3D24]"
                      />
                    </label>
                  ))}
                </div>
              </div>

              {/* 2. Language & Region */}
              <div className="bg-white rounded-2xl border border-[#E7DCCB] p-6 space-y-4 shadow-xs">
                <h2 className="font-bold text-base">Language &amp; Region</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label className="font-bold text-[#241610]">Display Language</label>
                    <select
                      value={lang}
                      onChange={(e) => {
                        setLang(e.target.value as LangCode);
                        setMsg('Display language updated!');
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] font-semibold"
                    >
                      {LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.native} ({l.label})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="font-bold text-[#241610]">Country &amp; Currency</label>
                    <select
                      value={country}
                      onChange={(e) => {
                        setCountry(e.target.value as CountryCode);
                        setMsg('Country & currency updated!');
                      }}
                      className="px-3.5 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] font-semibold"
                    >
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {c.country} · {c.currency} ({c.symbol.trim()})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* 3. Shopping & Delivery Preferences */}
              <div className="bg-white rounded-2xl border border-[#E7DCCB] p-6 space-y-4 shadow-xs">
                <h2 className="font-bold text-base">Shopping &amp; Delivery Preferences</h2>
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-bold text-[#241610]">Default Payment Method</label>
                    <select
                      value={shopPrefs.defaultPayment}
                      onChange={(e) =>
                        setShopPrefs({ ...shopPrefs, defaultPayment: e.target.value as 'ONLINE' | 'COD' })
                      }
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] font-semibold"
                    >
                      <option value="ONLINE">Online Payment (UPI / Card / NetBanking)</option>
                      <option value="COD">Cash on Delivery (COD)</option>
                    </select>
                  </div>
                  <div>
                    <label className="font-bold text-[#241610]">Preferred Delivery Slot</label>
                    <select
                      value={shopPrefs.deliverySlot}
                      onChange={(e) =>
                        setShopPrefs({
                          ...shopPrefs,
                          deliverySlot: e.target.value as 'ANY' | 'MORNING' | 'AFTERNOON' | 'EVENING',
                        })
                      }
                      className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] font-semibold"
                    >
                      <option value="ANY">Any Time (9 AM – 9 PM)</option>
                      <option value="MORNING">Morning (9 AM – 1 PM)</option>
                      <option value="AFTERNOON">Afternoon (1 PM – 5 PM)</option>
                      <option value="EVENING">Evening (5 PM – 9 PM)</option>
                    </select>
                  </div>
                </div>
                <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] cursor-pointer">
                  <div>
                    <div className="font-bold text-[#241610]">Auto-apply My Balance at Checkout</div>
                    <div className="text-[#6F5E53]">Use your TruKala Wallet balance automatically when placing orders.</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={shopPrefs.autoApplyWallet}
                    onChange={(e) => setShopPrefs({ ...shopPrefs, autoApplyWallet: e.target.checked })}
                    className="w-4 h-4 accent-[#9C3D24]"
                  />
                </label>
              </div>

              {/* 4. Privacy, Security & Appearance */}
              <div className="bg-white rounded-2xl border border-[#E7DCCB] p-6 space-y-4 shadow-xs">
                <h2 className="font-bold text-base">Privacy, Security &amp; Appearance</h2>
                <div className="space-y-2.5">
                  <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] cursor-pointer">
                    <div>
                      <div className="font-bold text-[#241610]">Show my name on product reviews</div>
                      <div className="text-[#6F5E53]">Turn off to display &quot;Verified Buyer&quot; instead of your full name.</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={privacyPrefs.showNameOnReviews}
                      onChange={(e) => setPrivacyPrefs({ ...privacyPrefs, showNameOnReviews: e.target.checked })}
                      className="w-4 h-4 accent-[#9C3D24]"
                    />
                  </label>
                  <label className="flex items-center justify-between gap-4 p-3 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] cursor-pointer">
                    <div>
                      <div className="font-bold text-[#241610]">Personalized Craft Recommendations</div>
                      <div className="text-[#6F5E53]">Show weaves &amp; crafts tailored to your viewed categories.</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={privacyPrefs.personalizedRecommendations}
                      onChange={(e) =>
                        setPrivacyPrefs({ ...privacyPrefs, personalizedRecommendations: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#9C3D24]"
                    />
                  </label>
                  <div className="grid sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="font-bold text-[#241610]">Layout Density</label>
                      <select
                        value={uiPrefs.density}
                        onChange={(e) =>
                          setUiPrefs({ ...uiPrefs, density: e.target.value as 'COMFORTABLE' | 'COMPACT' })
                        }
                        className="mt-1 w-full px-3.5 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] font-semibold"
                      >
                        <option value="COMFORTABLE">Comfortable Spacing</option>
                        <option value="COMPACT">Compact View</option>
                      </select>
                    </div>
                    <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] cursor-pointer self-end">
                      <span className="font-bold text-[#241610]">High-Contrast Buttons</span>
                      <input
                        type="checkbox"
                        checked={uiPrefs.highContrastButtons}
                        onChange={(e) => setUiPrefs({ ...uiPrefs, highContrastButtons: e.target.checked })}
                        className="w-4 h-4 accent-[#9C3D24]"
                      />
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F5EFE0]">
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      router.push('/login');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-200 text-red-700 font-semibold hover:bg-red-50"
                  >
                    <LogOut className="w-3.5 h-3.5" /> Sign Out of This Device
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.setItem(
                        'kalasetu_buyer_settings',
                        JSON.stringify({ shopPrefs, privacyPrefs, uiPrefs }),
                      );
                      localStorage.setItem('kalasetu_notif_prefs', JSON.stringify(notifPrefs));
                      setMsg('All account settings saved!');
                    }}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#9C3D24] text-white font-bold hover:bg-[#7D2E19]"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Save All Settings
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'wishlist' && (
            <div className="bg-white rounded-2xl border border-[#E7DCCB] p-5 sm:p-6 space-y-4 shadow-xs">
              <div className="flex items-center justify-between border-b border-[#F2E8D9] pb-3">
                <div>
                  <h2 className="font-bold text-base text-[#241610]">Liked Crafts / Wishlist ({wishlist.length})</h2>
                  <p className="text-xs text-[#6F5E53]">Saved crafts for your account.</p>
                </div>
              </div>
              {wishlist.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#6F5E53]">
                  No liked products yet. Tap the heart icon on any craft to save it here.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                  {wishlist.map((prod: any) => (
                    <ProductCard key={prod.id} product={prod} compact />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
