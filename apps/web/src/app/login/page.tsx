'use client';

import {
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  Mail,
  MapPin,
  Navigation,
  Phone,
  Store,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { SiteLogo } from '@/components/SiteLogo';
import { useSiteLogo } from '@/hooks/useSiteLogo';
import {
  DistrictSelect,
  PincodeAutoInput,
  StateSelect,
  UseCurrentLocationButton,
} from '@/components/LocationAddressBar';
import { DEFAULT_SITE_SETTINGS, FeaturedCategoryConfig } from '@/lib/site-settings';
import { createClient } from '@/utils/supabase/client';

export default function LoginPage() {
  const { refreshMe } = useApp();
  const siteLogo = useSiteLogo();
  const router = useRouter();
  const supabase = createClient();

  const [isSignUp, setIsSignUp] = useState(false);
  const [role, setRole] = useState<'BUYER' | 'SELLER'>('BUYER');
  const [sellerStep, setSellerStep] = useState<1 | 2 | 3>(1);

  // Step 1: Account
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Step 2: Shop & Multi-Category / Multi-Subcategory
  const [phone, setPhone] = useState('');
  const [shopName, setShopName] = useState('');
  const [siteCategories, setSiteCategories] = useState<FeaturedCategoryConfig[]>(
    DEFAULT_SITE_SETTINGS.featuredCategories,
  );
  const [selectedCategories, setSelectedCategories] = useState<string[]>([
    DEFAULT_SITE_SETTINGS.featuredCategories[0]?.slug || 'handloom-sarees',
  ]);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
  const [includeOtherCategory, setIncludeOtherCategory] = useState(false);
  const [customCategory, setCustomCategory] = useState('');

  // Step 3: Address & Capacity
  const [address, setAddress] = useState('');
  const [sellerState, setSellerState] = useState('');
  const [sellerDistrict, setSellerDistrict] = useState('');
  const [sellerPincode, setSellerPincode] = useState('');
  const [monthlyProducts, setMonthlyProducts] = useState('6-15 products/month');
  const [priceRange, setPriceRange] = useState('₹1,000 – ₹2,000');
  const [agreeTerms, setAgreeTerms] = useState(true);

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Seller 2-step login OTP state
  const [sellerOtpStep, setSellerOtpStep] = useState(false);
  const [sellerOtp, setSellerOtp] = useState('');
  const [sellerOtpCountdown, setSellerOtpCountdown] = useState(0);

  // Buyer email sign-up OTP state
  const [buyerSignupOtpStep, setBuyerSignupOtpStep] = useState(false);
  const [buyerSignupOtp, setBuyerSignupOtp] = useState('');
  const [buyerSignupCountdown, setBuyerSignupCountdown] = useState(0);

  // Forgot password state (Buyer & Seller)
  const [forgotStep, setForgotStep] = useState<null | 'email' | 'otp' | 'reset'>(null);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotToken, setForgotToken] = useState('');
  const [forgotCountdown, setForgotCountdown] = useState(0);
  const [newPassword, setNewPassword] = useState('');
  const [reenterPassword, setReenterPassword] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('error') === 'oauth_failed') {
        setError('Google sign-in could not be completed. Please try again or sign in with email & password.');
      }
    }
    fetch('/api/site-settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (Array.isArray(d?.featuredCategories) && d.featuredCategories.length > 0) {
          setSiteCategories(d.featuredCategories);
          setSelectedCategories([d.featuredCategories[0].slug]);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (sellerOtpCountdown <= 0) return;
    const timer = setInterval(() => setSellerOtpCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [sellerOtpCountdown]);

  useEffect(() => {
    if (buyerSignupCountdown <= 0) return;
    const timer = setInterval(() => {
      setBuyerSignupCountdown((c) => {
        if (c <= 1) {
          if (email) {
            fetch('/api/auth/buyer-signup-otp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'expire', email }),
            }).catch(() => undefined);
          }
          setBuyerSignupOtp('');
          setMessage('');
          setError('OTP expired and deleted after 3 minutes. Click Resend OTP to get a new code.');
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [buyerSignupCountdown, email]);

  useEffect(() => {
    if (forgotCountdown <= 0) return;
    const timer = setInterval(() => setForgotCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(timer);
  }, [forgotCountdown]);

  const getSafeNext = (fallback: string) => {
    if (typeof window === 'undefined') return fallback;
    const raw = new URLSearchParams(window.location.search).get('next') || '';
    return raw.startsWith('/') && !raw.startsWith('//') ? raw : fallback;
  };

  const handleGoogleLogin = async () => {
    setError('');
    const nextPath = role === 'SELLER' ? '/seller' : getSafeNext('/profile');
    if (typeof window !== 'undefined') {
      localStorage.setItem('kalasetu_pending_oauth_role', role);
      document.cookie = `ks_oauth_next=${encodeURIComponent(nextPath)}; path=/; max-age=600; samesite=lax`;
    }
    // Use clean /auth/callback URL (no query string) so strict Supabase Redirect URL allowlists always match!
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (oauthErr) setError(oauthErr.message);
  };

  const nextSellerStep = () => {
    setError('');
    if (sellerStep === 1) {
      if (!name.trim() || !email.trim() || !password) {
        setError('Please enter your name, email, and password.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      setSellerStep(2);
    } else if (sellerStep === 2) {
      if (!phone.trim() || !shopName.trim()) {
        setError('Please enter your phone number and shop name.');
        return;
      }
      if (selectedCategories.length === 0 && !includeOtherCategory) {
        setError('Please select at least one craft category.');
        return;
      }
      if (includeOtherCategory && !customCategory.trim()) {
        setError('Please type your custom craft category.');
        return;
      }
      setSellerStep(3);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (isSignUp && role === 'SELLER' && sellerStep < 3) {
      nextSellerStep();
      return;
    }

    if (isSignUp) {
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      if (!agreeTerms) {
        setError('Please agree to the Terms of Service and Privacy Policy.');
        return;
      }
    }

    setLoading(true);
    try {
      const rlRes = await fetch('/api/auth/rate-limit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope: isSignUp ? 'signup' : 'signin', identifier: email }),
      });
      if (!rlRes.ok) {
        const rlData = await rlRes.json().catch(() => ({}));
        throw new Error(rlData.error || 'Too many attempts. Please wait 3 minutes.');
      }

      const catLabels = siteCategories
        .filter((c) => selectedCategories.includes(c.slug))
        .map((c) => c.label);
      if (includeOtherCategory && customCategory.trim()) {
        catLabels.push(customCategory.trim());
      }
      const subLabels = siteCategories
        .flatMap((c) => c.subcategories || [])
        .filter((s) => selectedSubcategories.includes(s.slug))
        .map((s) => s.label);
      const finalCategory =
        catLabels.join(', ') + (subLabels.length > 0 ? ` (${subLabels.join(', ')})` : '');

      if (isSignUp) {
        // BUYER EMAIL SIGN-UP WITH MANDATORY 6-DIGIT EMAIL OTP VERIFICATION
        if (role === 'BUYER') {
          if (!buyerSignupOtpStep) {
            if (!name.trim() || name.trim().length < 2) {
              throw new Error('Please enter your full name.');
            }
            if (phone.replace(/\D/g, '').length < 10) {
              throw new Error('Please enter a valid 10-digit phone number.');
            }
            if (password.length < 6) {
              throw new Error('Password must be at least 6 characters.');
            }
            const sendRes = await fetch('/api/auth/buyer-signup-otp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'send', name, phone, email, password }),
            });
            const sendJson = await sendRes.json();
            if (!sendRes.ok) throw new Error(sendJson.error || 'Could not send verification OTP.');
            setBuyerSignupOtp('');
            setBuyerSignupOtpStep(true);
            setBuyerSignupCountdown(sendJson.expiresInSeconds || 180);
            setMessage(sendJson.message || `6-digit verification OTP sent to ${email}.`);
            return;
          }

          const verifyRes = await fetch('/api/auth/buyer-signup-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              action: 'verify',
              name,
              phone,
              email,
              password,
              otp: buyerSignupOtp,
            }),
          });
          const verifyJson = await verifyRes.json();
          if (!verifyRes.ok) throw new Error(verifyJson.error || 'OTP verification failed.');

          if (verifyJson.buyer) {
            localStorage.setItem('kalasetu_verified_buyer', JSON.stringify(verifyJson.buyer));
          }
          setBuyerSignupOtp('');
          setBuyerSignupOtpStep(false);
          setBuyerSignupCountdown(0);
          setMessage('Account created and email verified successfully! Redirecting...');
          await refreshMe();
          router.push(getSafeNext('/profile'));
          return;
        }

        const { data, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo:
              typeof window !== 'undefined'
                ? `${window.location.origin}/auth/callback`
                : undefined,
            data: {
              name: name || email.split('@')[0],
              role,
              ...(role === 'SELLER'
                ? {
                    phone,
                    shopName,
                    craftCategory: finalCategory,
                    address,
                    monthlyCapacity: monthlyProducts,
                    priceRange,
                  }
                : {}),
            },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.user) {
          await supabase
            .from('profiles')
            .upsert({
              id: data.user.id,
              name: name || email.split('@')[0],
              email: data.user.email,
              mobile: phone || null,
              role,
              address_line: address || null,
            })
            .then(() => undefined);

          if (role === 'SELLER') {
            const sellerPayload = {
              userId: data.user.id,
              email: data.user.email || email,
              phone,
              password,
              shopName: shopName || `${name}'s Craft Shop`,
              makerName: name || email.split('@')[0],
              photoUrl: '',
              village: address.split(',')[0]?.trim() || 'Odisha',
              district: sellerDistrict || 'Bargarh',
              state: sellerState || 'Odisha',
              pincode: sellerPincode || '751001',
              gstinOrEnrolment: 'PENDING-ONBOARDING',
              craftCategory: finalCategory,
              monthlyCapacity: monthlyProducts,
              priceRange,
              bankAccountName: name || 'Pending',
              bankAccountNumber: 'PENDING',
              bankIfsc: 'PENDING',
              status: 'PENDING',
            };
            await fetch('/api/sellers-store', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(sellerPayload),
            }).catch(() => undefined);

            await supabase
              .from('sellers')
              .upsert({
                user_id: data.user.id,
                shop_name: sellerPayload.shopName,
                maker_name: sellerPayload.makerName,
                photo_url: sellerPayload.photoUrl,
                village: sellerPayload.village,
                district: sellerPayload.district,
                state: sellerPayload.state,
                pincode: sellerPayload.pincode,
                gstin_or_enrolment: sellerPayload.gstinOrEnrolment,
                craft_category: sellerPayload.craftCategory,
                monthly_capacity: sellerPayload.monthlyCapacity,
                price_range: sellerPayload.priceRange,
                bank_account_name: sellerPayload.bankAccountName,
                bank_account_number: sellerPayload.bankAccountNumber,
                bank_ifsc: sellerPayload.bankIfsc,
                status: 'PENDING',
              })
              .then(() => undefined);
          }
        }

        if (role === 'SELLER') {
          await supabase.auth.signOut();
          setMessage(
            'Seller registration submitted! After TruKala Admin reviews and verifies your details, you will be able to sign in and upload products.',
          );
          setIsSignUp(false);
          setSellerStep(1);
          return;
        }

        if (!data.session) {
          setMessage('Account created! Please verify your email and then log in.');
          setIsSignUp(false);
          setSellerStep(1);
          return;
        }
      } else {
        if (role === 'SELLER' && sellerOtpStep) {
          const verifyRes = await fetch('/api/seller-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'verify', email, otp: sellerOtp }),
          });
          const verifyJson = await verifyRes.json();
          if (!verifyRes.ok) throw new Error(verifyJson.error || 'Invalid OTP');

          const { error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
          if (signInErr) {
            if (verifyJson.seller) {
              localStorage.setItem('kalasetu_verified_seller', JSON.stringify(verifyJson.seller));
      sessionStorage.setItem(
        'kalasetu_seller_otp_verified',
        String(verifyJson.seller?.email || '').toLowerCase(),
      );
              await refreshMe();
              router.push('/seller');
              return;
            }
            throw signInErr;
          }
          await supabase.auth.updateUser({ data: { role: 'SELLER' } });
          if (typeof window !== 'undefined') {
            localStorage.removeItem('kalasetu_verified_buyer');
            sessionStorage.setItem(
              'kalasetu_seller_otp_verified',
              String(email || '').toLowerCase(),
            );
          }
          await refreshMe();
          router.push('/seller');
          return;
        }

        const { data, error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
        if (signInErr) {
          if (role === 'SELLER') {
            const otpRes = await fetch('/api/seller-otp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'verify-password', email, password }),
            });
            const otpJson = await otpRes.json();
            if (!otpRes.ok) throw new Error(otpJson.error || signInErr.message || 'Invalid login credentials.');
            setSellerOtpStep(true);
            setSellerOtp('');
            setSellerOtpCountdown(otpJson.expiresInSeconds || 180);
            setMessage(otpJson.message || `6-digit OTP sent to ${email}.`);
            return;
          }
          const buyerRes = await fetch('/api/auth/buyer-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'verify', email, password }),
          });
          const buyerJson = await buyerRes.json();
          if (buyerRes.ok && buyerJson.buyer) {
            localStorage.removeItem('kalasetu_verified_seller');
            sessionStorage.removeItem('kalasetu_seller_otp_verified');
            localStorage.setItem('kalasetu_verified_buyer', JSON.stringify(buyerJson.buyer));
            await refreshMe();
            router.push(getSafeNext('/profile'));
            return;
          }
          throw signInErr;
        }
        if (data.user) {
          if (role === 'SELLER') {
            const { data: sellerRow } = await supabase
              .from('sellers')
              .select('id, status')
              .eq('user_id', data.user.id)
              .maybeSingle();

            let storeSellerStatus: string | null = null;
            let storeSellerId: string | null = null;
            try {
              const storeRes = await fetch(
                `/api/sellers-store?userId=${encodeURIComponent(data.user.id)}&email=${encodeURIComponent(data.user.email || email)}`,
              );
              if (storeRes.ok) {
                const storeJson = await storeRes.json();
                storeSellerStatus = storeJson?.seller?.status || null;
                storeSellerId = storeJson?.seller?.id || null;
              }
            } catch {
              // ignore store lookup failure
            }

            const overrides =
              typeof window !== 'undefined'
                ? JSON.parse(localStorage.getItem('kalasetu_seller_overrides') || '{}')
                : {};
            const overrideStatus =
              overrides[data.user.id] ||
              (sellerRow?.id ? overrides[sellerRow.id] : null) ||
              (storeSellerId ? overrides[storeSellerId] : null);

            const effectiveStatus =
              sellerRow?.status === 'VERIFIED' ||
              storeSellerStatus === 'VERIFIED' ||
              overrideStatus === 'VERIFIED'
                ? 'VERIFIED'
                : overrideStatus || storeSellerStatus || sellerRow?.status || 'PENDING';

            if (effectiveStatus !== 'VERIFIED') {
              await supabase.auth.signOut();
              throw new Error(
                `Admin approval required (${effectiveStatus}). After TruKala Admin verifies your seller details, you will be able to sign in.`,
              );
            }

            // Hold login until 2-step email OTP is verified
            await supabase.auth.signOut();
            const otpRes = await fetch('/api/seller-otp', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ action: 'send', email }),
            });
            const otpJson = await otpRes.json();
            if (!otpRes.ok) throw new Error(otpJson.error || 'Failed to send seller login OTP.');
            setSellerOtpStep(true);
            setSellerOtp('');
            setSellerOtpCountdown(otpJson.expiresInSeconds || 180);
            setMessage(otpJson.message || `6-digit OTP sent to ${email}.`);
            return;
          }
          if (typeof window !== 'undefined') {
            localStorage.removeItem('kalasetu_verified_seller');
            sessionStorage.removeItem('kalasetu_seller_otp_verified');
          }
          await supabase.auth.updateUser({ data: { role } });
        }
      }

      await refreshMe();
      router.push(role === 'SELLER' ? '/seller' : getSafeNext('/profile'));
    } catch (err: any) {
      const m = err?.message || 'Authentication failed';
      if (m.toLowerCase().includes('email not confirmed')) {
        setError('Please confirm your email via the link sent to your inbox, or use Continue with Google.');
      } else {
        setError(m);
      }
    } finally {
      setLoading(false);
    }
  };

  const isSellerWizard = isSignUp && role === 'SELLER';

  return (
    <div className="min-h-[100dvh] bg-[#FDFBF2] flex items-center justify-center p-2.5 sm:p-8">
      <div className="relative w-full max-w-[1060px] rounded-3xl overflow-hidden border border-[#E7DCCB] shadow-lg lg:min-h-[540px] grid lg:grid-cols-12 bg-[#241610]">
        <div className="hidden lg:block absolute inset-0 bg-gradient-to-br from-[#241610] via-[#5C2515] to-[#9C3D24]" />

        {/* Left Editorial Column (Desktop only so phone fits in 1 screen without scrolling) */}
        <div className="hidden lg:flex relative lg:col-span-6 p-10 xl:p-12 flex-col justify-between text-[#FAF5EC]">
          <div className="flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2.5 font-serif-display text-2xl font-bold">
              <SiteLogo
                src={siteLogo}
                alt="TruKala"
                className="w-9 h-9 rounded-full border border-white/40 bg-white shrink-0"
              />
              <span>TruKala</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Store
            </Link>
          </div>
          <div className="space-y-3 my-auto py-8">
            <h1 className="font-serif-display text-4xl sm:text-5xl font-bold leading-tight">
              Every craft <br />
              tells a story
            </h1>
            <p className="text-sm sm:text-base text-[#F5EDE1]/90 max-w-md">
              {isSignUp
                ? 'Sign up and connect directly with buyers across India.'
                : 'Log in and continue exploring Odisha handloom & handicrafts.'}
            </p>
          </div>
          <div className="text-xs text-[#E7DCCB]/80">Know the hands behind it.</div>
        </div>

        {/* Right Form Card */}
        <div className="relative lg:col-span-6 p-2 sm:p-8 flex items-center justify-center bg-[#FCF9F4] lg:bg-transparent">
          <div className="w-full max-w-md bg-[#FCF9F4] rounded-2xl sm:rounded-3xl p-4 sm:p-8 lg:shadow-xl lg:border border-[#E7DCCB] space-y-2.5 sm:space-y-4">
            <div className="flex lg:hidden items-center justify-between pb-1">
              <Link href="/" className="flex items-center gap-2 font-serif-display text-lg font-bold text-[#9C3D24]">
                <SiteLogo
                  src={siteLogo}
                  alt="TruKala"
                  className="w-7 h-7 rounded-full border border-[#E7DCCB] bg-white shrink-0"
                />
                <span>TruKala</span>
              </Link>
              <Link
                href="/"
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#F5EFE0] text-[#241610]"
              >
                <ArrowLeft className="w-3 h-3" /> Store
              </Link>
            </div>
            <h2 className="text-lg sm:text-2xl font-bold text-center text-[#2C1E16]">
              {isSignUp ? 'Create your account' : 'Log in to your account'}
            </h2>

            {/* Buyer / Seller Toggle */}
            <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setRole('BUYER');
                  setSellerStep(1);
                  setBuyerSignupOtpStep(false);
                  setBuyerSignupOtp('');
                  setBuyerSignupCountdown(0);
                  setSellerOtpStep(false);
                  setError('');
                  setMessage('');
                }}
                className={`py-2 rounded-xl border flex items-center justify-center gap-1.5 ${
                  role === 'BUYER'
                    ? 'bg-[#8F3518] text-white border-[#8F3518]'
                    : 'bg-white text-[#2C1E16] border-[#E7DCCB]'
                }`}
              >
                <User className="w-3.5 h-3.5" /> Buyer
              </button>
              <button
                type="button"
                onClick={() => {
                  setRole('SELLER');
                  setSellerStep(1);
                  setBuyerSignupOtpStep(false);
                  setBuyerSignupOtp('');
                  setBuyerSignupCountdown(0);
                  setSellerOtpStep(false);
                  setError('');
                  setMessage('');
                }}
                className={`py-2 rounded-xl border flex items-center justify-center gap-1.5 ${
                  role === 'SELLER'
                    ? 'bg-[#8F3518] text-white border-[#8F3518]'
                    : 'bg-white text-[#2C1E16] border-[#E7DCCB]'
                }`}
              >
                <Store className="w-3.5 h-3.5" /> Seller / Artisan
              </button>
            </div>

            {/* Step Indicator for Seller Sign Up */}
            {isSellerWizard && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-[11px] font-semibold text-[#8F3518]">
                  <span>Step {sellerStep} of 3</span>
                  <span>
                    {sellerStep === 1
                      ? 'Account Details'
                      : sellerStep === 2
                        ? 'Shop & Craft'
                        : 'Address & Capacity'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[1, 2, 3].map((s) => (
                    <div
                      key={s}
                      className={`h-1.5 rounded-full ${
                        s <= sellerStep ? 'bg-[#8F3518]' : 'bg-[#E7DCCB]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            {forgotStep ? (
              <div className="space-y-3 text-xs bg-white rounded-2xl border border-[#E7DCCB] p-4">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#2C1E16]">
                    {forgotStep === 'email'
                      ? 'Reset Password'
                      : forgotStep === 'otp'
                        ? 'Verify Email OTP'
                        : 'Set New Password'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotStep(null);
                      setError('');
                      setMessage('');
                    }}
                    className="text-[11px] text-[#6F5E53] underline"
                  >
                    Back to Login
                  </button>
                </div>

                {forgotStep === 'email' && (
                  <div className="space-y-3">
                    <p className="text-[11px] text-[#6F5E53]">
                      Enter your registered email address. We will send a 6-digit OTP (valid for 3 minutes).
                    </p>
                    <input
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="Enter your email"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] text-sm"
                      required
                    />
                    <button
                      type="button"
                      disabled={loading}
                      onClick={async () => {
                        setError('');
                        setMessage('');
                        setLoading(true);
                        try {
                          const res = await fetch('/api/auth/forgot-password', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'send', email: forgotEmail }),
                          });
                          const json = await res.json();
                          if (!res.ok) throw new Error(json.error || 'Failed to send OTP');
                          setForgotCountdown(json.expiresInSeconds || 180);
                          setMessage(json.message || 'OTP sent to your email.');
                          setForgotStep('otp');
                        } catch (e: any) {
                          setError(e.message);
                        } finally {
                          setLoading(false);
                        }
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#8F3518] text-white font-semibold"
                    >
                      {loading ? 'Sending OTP...' : 'Send OTP to Email'}
                    </button>
                  </div>
                )}

                {forgotStep === 'otp' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#6F5E53]">
                        OTP sent to <strong>{forgotEmail}</strong>
                      </span>
                      <span className="font-mono font-bold text-[#8F3518]">
                        {Math.floor(forgotCountdown / 60)}:
                        {String(forgotCountdown % 60).padStart(2, '0')}
                      </span>
                    </div>
                    <input
                      value={forgotOtp}
                      onChange={(e) => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                      maxLength={6}
                      inputMode="numeric"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] text-center text-base font-bold tracking-[0.3em]"
                    />
                    <button
                      type="button"
                      disabled={loading}
                      onClick={async () => {
                        setError('');
                        setMessage('');
                        setLoading(true);
                        try {
                          const res = await fetch('/api/auth/forgot-password', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'verify',
                              email: forgotEmail,
                              otp: forgotOtp,
                            }),
                          });
                          const json = await res.json();
                          if (!res.ok) throw new Error(json.error || 'Invalid OTP');
                          setForgotToken(json.resetToken);
                          setMessage('OTP verified! Now enter your new password.');
                          setForgotStep('reset');
                        } catch (e: any) {
                          setError(e.message);
                        } finally {
                          setLoading(false);
                        }
                      }}
                      className="w-full py-2.5 rounded-xl bg-[#8F3518] text-white font-semibold"
                    >
                      {loading ? 'Verifying...' : 'Verify OTP'}
                    </button>
                  </div>
                )}

                {forgotStep === 'reset' && (
                  <div className="space-y-3">
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="New Password (min 6 characters)"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] text-sm"
                    />
                    <input
                      type="password"
                      value={reenterPassword}
                      onChange={(e) => setReenterPassword(e.target.value)}
                      placeholder="Re-enter New Password"
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] text-sm"
                    />
                    <button
                      type="button"
                      disabled={loading}
                      onClick={async () => {
                        setError('');
                        setMessage('');
                        if (newPassword.length < 6) {
                          setError('Password must be at least 6 characters.');
                          return;
                        }
                        if (newPassword !== reenterPassword) {
                          setError('Passwords do not match.');
                          return;
                        }
                        setLoading(true);
                        try {
                          const res = await fetch('/api/auth/forgot-password', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                              action: 'reset',
                              email: forgotEmail,
                              resetToken: forgotToken,
                              newPassword,
                            }),
                          });
                          const json = await res.json();
                          if (!res.ok) throw new Error(json.error || 'Failed to reset password');
                          setEmail(forgotEmail);
                          setPassword(newPassword);
                          setForgotStep(null);
                          setMessage(json.message || 'Password updated! You can now log in.');
                        } catch (e: any) {
                          setError(e.message);
                        } finally {
                          setLoading(false);
                        }
                      }}
                      className="w-full py-2.5 rounded-xl bg-emerald-700 text-white font-semibold"
                    >
                      {loading ? 'Updating...' : 'Save New Password'}
                    </button>
                  </div>
                )}

                {message && (
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                    {message}
                  </div>
                )}
                {error && (
                  <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700">
                    {error}
                  </div>
                )}
              </div>
            ) : (
            <form onSubmit={handleSubmit} className="space-y-3 text-xs">
              {/* BUYER SIGN IN / SIGN UP OR SELLER SIGN IN OR SELLER STEP 1 */}
              {(!isSellerWizard || sellerStep === 1) &&
                !(role === 'SELLER' && !isSignUp && sellerOtpStep) &&
                !(role === 'BUYER' && isSignUp && buyerSignupOtpStep) && (
                <>
                  {isSignUp && (
                    <div>
                      <label className="font-medium text-[#6F5E53]">Full name *</label>
                      <div className="relative mt-1">
                        <User className="w-4 h-4 text-[#6F5E53] absolute left-3 top-2.5" />
                        <input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Enter your full name"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#E7DCCB] text-sm focus:outline-none focus:border-[#8F3518]"
                          required
                        />
                      </div>
                    </div>
                  )}

                  {isSignUp && role === 'BUYER' && (
                    <div>
                      <label className="font-medium text-[#6F5E53]">Phone number *</label>
                      <div className="relative mt-1">
                        <Phone className="w-4 h-4 text-[#6F5E53] absolute left-3 top-2.5" />
                        <input
                          type="tel"
                          inputMode="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="10-digit mobile number"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#E7DCCB] text-sm focus:outline-none focus:border-[#8F3518]"
                          required
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="font-medium text-[#6F5E53]">Email address</label>
                    <div className="relative mt-1">
                      <Mail className="w-4 h-4 text-[#6F5E53] absolute left-3 top-2.5" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="Enter your email"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#E7DCCB] text-sm focus:outline-none focus:border-[#8F3518]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-medium text-[#6F5E53]">Password</label>
                    <div className="relative mt-1">
                      <Lock className="w-4 h-4 text-[#6F5E53] absolute left-3 top-2.5" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        className="w-full pl-9 pr-9 py-2.5 rounded-xl bg-white border border-[#E7DCCB] text-sm focus:outline-none focus:border-[#8F3518]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-2.5 text-[#6F5E53]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {!isSignUp && (
                      <div className="mt-1 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setForgotStep('email');
                            setForgotEmail(email);
                            setForgotOtp('');
                            setForgotToken('');
                            setNewPassword('');
                            setReenterPassword('');
                            setError('');
                            setMessage('');
                          }}
                          className="text-[11px] font-semibold text-[#8F3518] hover:underline"
                        >
                          Forgot password?
                        </button>
                      </div>
                    )}
                  </div>

                  {isSignUp && (
                    <div>
                      <label className="font-medium text-[#6F5E53]">Confirm Password</label>
                      <div className="relative mt-1">
                        <Lock className="w-4 h-4 text-[#6F5E53] absolute left-3 top-2.5" />
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Confirm password"
                          className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#E7DCCB] text-sm focus:outline-none focus:border-[#8F3518]"
                          required
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* SELLER STEP 2: PHONE, SHOP NAME, CATEGORY */}
              {isSellerWizard && sellerStep === 2 && (
                <div className="space-y-3">
                  <div>
                    <label className="font-medium text-[#6F5E53]">Phone number</label>
                    <div className="relative mt-1">
                      <Phone className="w-4 h-4 text-[#6F5E53] absolute left-3 top-2.5" />
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="10-digit mobile number"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#E7DCCB] text-sm"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-medium text-[#6F5E53]">Shop name</label>
                    <div className="relative mt-1">
                      <Store className="w-4 h-4 text-[#6F5E53] absolute left-3 top-2.5" />
                      <input
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        placeholder="e.g. Barpali Bandha Looms"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#E7DCCB] text-sm"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <label className="font-medium text-[#6F5E53]">
                        Select Craft Categories (Select one or more)
                      </label>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {siteCategories.map((cat) => {
                          const active = selectedCategories.includes(cat.slug);
                          return (
                            <button
                              key={cat.slug}
                              type="button"
                              onClick={() => {
                                setSelectedCategories((prev) =>
                                  prev.includes(cat.slug)
                                    ? prev.filter((s) => s !== cat.slug)
                                    : [...prev, cat.slug],
                                );
                              }}
                              className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition ${
                                active
                                  ? 'bg-[#8F3518] text-white border-[#8F3518]'
                                  : 'bg-white text-[#2C1E16] border-[#E7DCCB] hover:border-[#8F3518]'
                              }`}
                            >
                              {active ? '✓ ' : ''}
                              {cat.label}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => setIncludeOtherCategory((v) => !v)}
                          className={`px-2.5 py-1.5 rounded-xl border text-xs font-semibold transition ${
                            includeOtherCategory
                              ? 'bg-[#8F3518] text-white border-[#8F3518]'
                              : 'bg-white text-[#2C1E16] border-[#E7DCCB] hover:border-[#8F3518]'
                          }`}
                        >
                          {includeOtherCategory ? '✓ ' : ''}Others
                        </button>
                      </div>
                      {includeOtherCategory && (
                        <input
                          value={customCategory}
                          onChange={(e) => setCustomCategory(e.target.value)}
                          placeholder="Type your other craft category..."
                          className="mt-2 w-full px-3 py-2 rounded-xl bg-white border border-[#E7DCCB] text-sm"
                          required
                        />
                      )}
                    </div>

                    {siteCategories.some(
                      (c) =>
                        selectedCategories.includes(c.slug) &&
                        Array.isArray(c.subcategories) &&
                        c.subcategories.length > 0,
                    ) && (
                      <div>
                        <label className="font-medium text-[#6F5E53]">
                          Select Subcategories (Multiple allowed)
                        </label>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {siteCategories
                            .filter((c) => selectedCategories.includes(c.slug))
                            .flatMap((c) => c.subcategories || [])
                            .map((sub) => {
                              const active = selectedSubcategories.includes(sub.slug);
                              return (
                                <button
                                  key={sub.slug}
                                  type="button"
                                  onClick={() => {
                                    setSelectedSubcategories((prev) =>
                                      prev.includes(sub.slug)
                                        ? prev.filter((s) => s !== sub.slug)
                                        : [...prev, sub.slug],
                                    );
                                  }}
                                  className={`px-2.5 py-1 rounded-full border text-[11px] font-medium transition ${
                                    active
                                      ? 'bg-[#2C1E16] text-amber-300 border-[#2C1E16]'
                                      : 'bg-[#FAF5EC] text-[#6F5E53] border-[#E7DCCB] hover:border-[#8F3518]'
                                  }`}
                                >
                                  {active ? '✓ ' : '+ '}
                                  {sub.label}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* SELLER STEP 3: LIVE ADDRESS, PIN AUTO-FETCH, STATE/DISTRICT, CAPACITY */}
              {isSellerWizard && sellerStep === 3 && (
                <div className="space-y-3">
                  <UseCurrentLocationButton
                    onLocate={(loc) => {
                      const combined = [loc.addressLine, loc.city].filter(Boolean).join(', ');
                      if (combined) setAddress(combined);
                      if (loc.state) setSellerState(loc.state);
                      if (loc.district) setSellerDistrict(loc.district);
                      if (loc.pincode) setSellerPincode(loc.pincode);
                    }}
                  />
                  <div>
                    <label className="font-medium text-[#6F5E53]">Workshop / Village Address</label>
                    <div className="relative mt-1">
                      <MapPin className="w-4 h-4 text-[#6F5E53] absolute left-3 top-2.5" />
                      <input
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="House / Street / Village"
                        className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white border border-[#E7DCCB] text-sm"
                        required
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <PincodeAutoInput
                      value={sellerPincode}
                      onChange={setSellerPincode}
                      placeholder="6-Digit PIN *"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E7DCCB] text-sm"
                      onResolved={(res) => {
                        if (res.state) setSellerState(res.state);
                        if (res.district) setSellerDistrict(res.district);
                      }}
                    />
                    <StateSelect
                      value={sellerState}
                      onChange={(st) => {
                        setSellerState(st);
                        setSellerDistrict('');
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E7DCCB] text-sm"
                    />
                    <DistrictSelect
                      state={sellerState}
                      value={sellerDistrict}
                      onChange={setSellerDistrict}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#E7DCCB] text-sm"
                    />
                  </div>

                  <div>
                    <label className="font-medium text-[#6F5E53]">How many products do you create monthly?</label>
                    <select
                      value={monthlyProducts}
                      onChange={(e) => setMonthlyProducts(e.target.value)}
                      className="mt-1 w-full px-3 py-2.5 rounded-xl bg-white border border-[#E7DCCB] text-sm"
                    >
                      <option value="1-5 products/month">1 – 5 products / month</option>
                      <option value="6-15 products/month">6 – 15 products / month</option>
                      <option value="16-30 products/month">16 – 30 products / month</option>
                      <option value="30+ products/month">30+ products / month</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-medium text-[#6F5E53]">Typical price range</label>
                    <select
                      value={priceRange}
                      onChange={(e) => setPriceRange(e.target.value)}
                      className="mt-1 w-full px-3 py-2.5 rounded-xl bg-white border border-[#E7DCCB] text-sm"
                    >
                      <option value="Under ₹1,000">Under ₹1,000</option>
                      <option value="₹1,000 – ₹2,000">₹1,000 – ₹2,000</option>
                      <option value="₹2,000 – ₹5,000">₹2,000 – ₹5,000</option>
                      <option value="₹5,000+">₹5,000+</option>
                    </select>
                  </div>
                </div>
              )}

              {/* BUYER SIGN-UP EMAIL OTP VERIFICATION STEP */}
              {isSignUp && role === 'BUYER' && buyerSignupOtpStep && (
                <div className="space-y-3 bg-white rounded-2xl border border-[#E7DCCB] p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#2C1E16]">Verify Email OTP</span>
                    <span
                      className={`font-mono font-semibold ${
                        buyerSignupCountdown > 0 ? 'text-[#8F3518]' : 'text-red-600'
                      }`}
                    >
                      {buyerSignupCountdown > 0
                        ? `${Math.floor(buyerSignupCountdown / 60)}:${String(buyerSignupCountdown % 60).padStart(2, '0')}`
                        : 'Expired'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6F5E53]">
                    Enter the 6-digit OTP sent to <strong>{email}</strong> to complete creating your buyer account.
                  </p>
                  <input
                    value={buyerSignupOtp}
                    onChange={(e) => setBuyerSignupOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    maxLength={6}
                    inputMode="numeric"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] text-center text-base font-bold tracking-[0.3em]"
                    required
                  />
                  <div className="flex items-center justify-between text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setBuyerSignupOtpStep(false);
                        setBuyerSignupOtp('');
                        setBuyerSignupCountdown(0);
                        setMessage('');
                        setError('');
                      }}
                      className="text-[#6F5E53] underline"
                    >
                      ← Edit Details
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={async () => {
                        setError('');
                        setLoading(true);
                        try {
                          const sendRes = await fetch('/api/auth/buyer-signup-otp', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'send', name, phone, email, password }),
                          });
                          const sendJson = await sendRes.json();
                          if (!sendRes.ok) throw new Error(sendJson.error || 'Failed to resend OTP');
                          setBuyerSignupOtp('');
                          setBuyerSignupCountdown(sendJson.expiresInSeconds || 180);
                          setMessage(sendJson.message || 'New OTP sent!');
                        } catch (e: any) {
                          setError(e.message);
                        } finally {
                          setLoading(false);
                        }
                      }}
                      className="font-semibold text-[#8F3518] underline"
                    >
                      Resend OTP
                    </button>
                  </div>
                </div>
              )}

              {isSignUp && (!isSellerWizard || sellerStep === 3) && !(role === 'BUYER' && buyerSignupOtpStep) && (
                <label className="flex items-center gap-2 text-[11px] text-[#6F5E53]">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                  />
                  I agree to the TruKala Terms of Service and Privacy Policy
                </label>
              )}

              {/* SELLER 2-STEP OTP VERIFICATION */}
              {!isSignUp && role === 'SELLER' && sellerOtpStep && (
                <div className="space-y-3 bg-white rounded-2xl border border-[#E7DCCB] p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#2C1E16]">2-Step Verification</span>
                    <span className="font-mono text-[#8F3518]">
                      {Math.floor(sellerOtpCountdown / 60)}:
                      {String(sellerOtpCountdown % 60).padStart(2, '0')}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6F5E53]">
                    Enter the 6-digit OTP sent to <strong>{email}</strong>.
                  </p>
                  <input
                    value={sellerOtp}
                    onChange={(e) => setSellerOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit OTP"
                    maxLength={6}
                    inputMode="numeric"
                    className="w-full px-3 py-2.5 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] text-center text-base font-bold tracking-[0.3em]"
                    required
                  />
                  <div className="flex items-center justify-between text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setSellerOtpStep(false);
                        setSellerOtp('');
                        setMessage('');
                        setError('');
                      }}
                      className="text-[#6F5E53] underline"
                    >
                      ← Back
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={async () => {
                        setError('');
                        setLoading(true);
                        try {
                          const otpRes = await fetch('/api/seller-otp', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'send', email }),
                          });
                          const otpJson = await otpRes.json();
                          if (!otpRes.ok) throw new Error(otpJson.error || 'Failed to resend OTP');
                          setSellerOtpCountdown(otpJson.expiresInSeconds || 180);
                          setMessage(otpJson.message || 'New OTP sent!');
                        } catch (e: any) {
                          setError(e.message);
                        } finally {
                          setLoading(false);
                        }
                      }}
                      className="font-semibold text-[#8F3518] underline"
                    >
                      Resend OTP
                    </button>
                  </div>
                </div>
              )}

              {message && (
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                  {message}
                </div>
              )}
              {error && (
                <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-red-700 space-y-1.5">
                  <div>{error}</div>
                  {error.toLowerCase().includes('confirm your email') && email && (
                    <button
                      type="button"
                      onClick={async () => {
                        const { error: resendErr } = await supabase.auth.resend({
                          type: 'signup',
                          email,
                        });
                        if (resendErr) setError(resendErr.message);
                        else {
                          setError('');
                          setMessage(`Confirmation link resent to ${email}. Please check your inbox.`);
                        }
                      }}
                      className="text-[11px] font-semibold text-[#8F3518] underline"
                    >
                      Resend Confirmation Email →
                    </button>
                  )}
                </div>
              )}

              {/* Navigation / Submit Buttons */}
              {isSellerWizard ? (
                <div className="flex gap-2">
                  {sellerStep > 1 && (
                    <button
                      type="button"
                      onClick={() => setSellerStep((sellerStep - 1) as 1 | 2)}
                      className="px-4 py-3 rounded-xl border border-[#E7DCCB] bg-white font-semibold text-sm"
                    >
                      Back
                    </button>
                  )}
                  {sellerStep < 3 ? (
                    <button
                      type="button"
                      onClick={nextSellerStep}
                      className="flex-1 py-3 rounded-xl bg-[#8F3518] text-white text-sm font-semibold hover:bg-[#6F260E]"
                    >
                      Next Step →
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 py-3 rounded-xl bg-[#8F3518] text-white text-sm font-semibold hover:bg-[#6F260E]"
                    >
                      {loading ? 'Creating...' : 'Complete Seller Sign Up'}
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="submit"
                  disabled={loading || (isSignUp && role === 'BUYER' && buyerSignupOtpStep && buyerSignupCountdown === 0)}
                  className="w-full py-3 rounded-xl bg-[#8F3518] text-white text-sm font-semibold hover:bg-[#6F260E] transition disabled:opacity-50"
                >
                  {loading
                    ? 'Please wait...'
                    : isSignUp && role === 'BUYER' && buyerSignupOtpStep
                      ? 'Verify OTP & Create Account'
                      : isSignUp && role === 'BUYER'
                        ? 'Create Account & Send OTP'
                        : isSignUp
                          ? 'Sign up'
                          : role === 'SELLER' && sellerOtpStep
                            ? 'Verify OTP & Sign In'
                            : role === 'SELLER'
                              ? 'Continue & Send OTP'
                              : 'Log in'}
                </button>
              )}
            </form>
            )}

            {(!isSellerWizard || sellerStep === 1) && (
              <>
                <div className="flex items-center gap-3 text-[11px] text-[#6F5E53]">
                  <div className="flex-1 h-px bg-[#E7DCCB]" />
                  <span>or</span>
                  <div className="flex-1 h-px bg-[#E7DCCB]" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  className="w-full py-2.5 px-4 rounded-xl bg-white border border-[#E7DCCB] hover:border-[#8F3518] flex items-center justify-center gap-2.5 text-xs font-semibold text-[#2C1E16]"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Continue with Google
                </button>
              </>
            )}

            <div className="text-center text-xs text-[#6F5E53]">
              {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
              <button
                type="button"
                onClick={() => {
                  setIsSignUp(!isSignUp);
                  setSellerStep(1);
                  setBuyerSignupOtpStep(false);
                  setBuyerSignupOtp('');
                  setBuyerSignupCountdown(0);
                  setSellerOtpStep(false);
                  setError('');
                  setMessage('');
                }}
                className="font-semibold text-[#8F3518] hover:underline"
              >
                {isSignUp ? 'Log in' : 'Sign up'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
