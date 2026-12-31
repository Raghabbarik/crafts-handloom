'use client';

import {
  Banknote,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  Minus,
  Plus,
  Trash2,
  Truck,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useApp } from '@/context/AppContext';
import { PublicPageDisabledNotice } from '@/components/PublicPageDisabledNotice';
import { SkeletonImage } from '@/components/SkeletonImage';
import {
  DistrictSelect,
  PincodeAutoInput,
  StateSelect,
  UseCurrentLocationButton,
} from '@/components/LocationAddressBar';
import { apiFetch } from '@/lib/api';
import { DEFAULT_PUBLIC_PAGES } from '@/lib/site-settings';

const DELIVERY_PER_SELLER = 80;

export default function CartAndCheckoutPage() {
  const { cart, updateCartQty, removeFromCart, clearCart, user, t, formatPrice } = useApp();
  const router = useRouter();

  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [selectedAddrId, setSelectedAddrId] = useState<string>('new');
  const [recipientName, setRecipientName] = useState('');
  const [recipientMobile, setRecipientMobile] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [saveNewAddress, setSaveNewAddress] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState<'RAZORPAY_ONLINE' | 'CASH_ON_DELIVERY'>('RAZORPAY_ONLINE');
  const [paymentConfig, setPaymentConfig] = useState<{
    onlineEnabled: boolean;
    codEnabled: boolean;
    razorpayKeyId: string;
  }>({
    onlineEnabled: true,
    codEnabled: true,
    razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || 'rzp_test_TxJ87ji7k95ncJ',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [cartCfg, setCartCfg] = useState(DEFAULT_PUBLIC_PAGES.cart);

  useEffect(() => {
    fetch('/api/site-settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s?.pages?.cart) setCartCfg({ ...DEFAULT_PUBLIC_PAGES.cart, ...s.pages.cart });
      })
      .catch(() => undefined);

    fetch('/api/payment-settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg) => {
        if (cfg) {
          setPaymentConfig({
            onlineEnabled: Boolean(cfg.onlineEnabled),
            codEnabled: Boolean(cfg.codEnabled),
            razorpayKeyId: cfg.razorpayKeyId || 'rzp_test_TxJ87ji7k95ncJ',
          });
          if (!cfg.onlineEnabled && cfg.codEnabled) {
            setPaymentMethod('CASH_ON_DELIVERY');
          } else if (cfg.onlineEnabled) {
            setPaymentMethod('RAZORPAY_ONLINE');
          }
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!user) return;
    apiFetch('/addresses')
      .then((list: any[]) => {
        setSavedAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.is_default) || list[0];
          setSelectedAddrId(def.id);
          setRecipientName(def.recipient_name);
          setRecipientMobile(def.recipient_mobile);
          setAddressLine(def.address_line);
          setCity(def.city);
          setDistrict(def.district || '');
          setState(def.state || 'Odisha');
          setPincode(def.pincode);
        }
      })
      .catch(() => undefined);
  }, [user]);

  const selectSavedAddress = (addr: any) => {
    setSelectedAddrId(addr.id);
    setRecipientName(addr.recipient_name);
    setRecipientMobile(addr.recipient_mobile);
    setAddressLine(addr.address_line);
    setCity(addr.city);
    setDistrict(addr.district || '');
    setState(addr.state || 'Odisha');
    setPincode(addr.pincode);
  };

  const sellerGroups = Object.values(
    cart.reduce((acc: Record<string, { sellerId: string; shopName: string; items: typeof cart }>, item) => {
      if (!acc[item.sellerId]) {
        acc[item.sellerId] = { sellerId: item.sellerId, shopName: item.shopName, items: [] };
      }
      acc[item.sellerId].items.push(item);
      return acc;
    }, {}),
  );

  const subtotal = cart.reduce((s, i) => s + i.priceInr * i.quantity, 0);
  const delivery = sellerGroups.length * DELIVERY_PER_SELLER;
  const total = subtotal + delivery;

  const isAddressComplete =
    recipientName.trim().length >= 2 &&
    recipientMobile.trim().length >= 10 &&
    addressLine.trim().length >= 4 &&
    city.trim().length >= 2 &&
    district.trim().length >= 2 &&
    state.trim().length >= 2 &&
    pincode.trim().length >= 6;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setError('Please sign in or create a buyer account before placing an order.');
      router.push('/login?next=/cart');
      return;
    }
    if (!isAddressComplete) {
      setError('Please select or add a complete delivery address before making payment.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      if (selectedAddrId === 'new' && saveNewAddress) {
        await apiFetch('/addresses', {
          method: 'POST',
          body: JSON.stringify({
            label: 'Home',
            recipientName,
            recipientMobile,
            addressLine,
            city,
            district: district || city,
            state,
            pincode,
            isDefault: savedAddresses.length === 0,
          }),
        }).catch(() => undefined);
      }

      const finalizeOrder = async (gatewayRef: string, method: string, payStatus: 'PAID' | 'COD_PENDING') => {
        const order = await apiFetch('/orders', {
          method: 'POST',
          body: JSON.stringify({
            recipientName,
            recipientMobile,
            addressLine,
            city,
            state,
            pincode,
            paymentMethod: method,
            items: cart.map((c) => ({ productId: c.productId, quantity: c.quantity })),
          }),
        });

        await apiFetch('/payments/webhook', {
          method: 'POST',
          body: JSON.stringify({
            orderId: order.id,
            gatewayReference: gatewayRef,
            idempotencyKey: `idem-${order.id}`,
            method,
            amountInr: order.totalInr,
            status: payStatus,
          }),
        });

        clearCart();
        router.push('/orders');
      };

      if (paymentMethod === 'CASH_ON_DELIVERY') {
        if (!paymentConfig.codEnabled) {
          throw new Error('Cash on Delivery is currently disabled by Admin.');
        }
        await finalizeOrder(`COD_${Date.now()}`, 'CASH_ON_DELIVERY', 'COD_PENDING');
        return;
      }

      if (!paymentConfig.onlineEnabled) {
        throw new Error('Online payment is currently disabled by Admin.');
      }

      // Load Razorpay Checkout script
      if (!(window as any).Razorpay) {
        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = () => resolve();
          script.onerror = () => reject(new Error('Failed to load Razorpay Checkout'));
          document.body.appendChild(script);
        });
      }

      const rzpOrderRes = await fetch('/api/razorpay/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amountInr: total }),
      });
      const rzpOrder = await rzpOrderRes.json();
      if (!rzpOrderRes.ok) {
        throw new Error(rzpOrder.error || 'Could not initialize Razorpay order');
      }

      await new Promise<void>((resolve, reject) => {
        const RazorpayCtor = (window as any).Razorpay;
        const rzp = new RazorpayCtor({
          key: rzpOrder.keyId || paymentConfig.razorpayKeyId,
          amount: rzpOrder.amount,
          currency: rzpOrder.currency || 'INR',
          name: 'TruKala',
          description: 'Odisha Handloom & Handicrafts Order',
          order_id: rzpOrder.orderId,
          prefill: {
            name: recipientName,
            contact: recipientMobile,
            email: user.email || '',
          },
          theme: { color: '#9C3D24' },
          handler: async (response: any) => {
            try {
              const verifyRes = await fetch('/api/razorpay/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(response),
              });
              const verifyJson = await verifyRes.json();
              if (!verifyRes.ok || !verifyJson.verified) {
                reject(new Error(verifyJson.error || 'Payment signature verification failed'));
                return;
              }
              await finalizeOrder(verifyJson.paymentId, 'RAZORPAY_ONLINE', 'PAID');
              resolve();
            } catch (err) {
              reject(err);
            }
          },
          modal: {
            ondismiss: () => reject(new Error('Payment cancelled by user')),
          },
        });
        rzp.open();
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (cartCfg.enabled === false) {
    return <PublicPageDisabledNotice pageName="Cart & Checkout" />;
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <h1 className="text-2xl font-bold">Your Cart is Empty</h1>
        <p className="text-sm text-[#6F5E53]">Explore verified Odisha handloom and handicrafts.</p>
        <Link
          href="/explore"
          className="inline-block px-5 py-3 rounded-xl bg-[#9C3D24] text-white text-sm font-semibold"
        >
          Browse Crafts
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-5 gap-4 sm:gap-6 overflow-x-hidden">
      <div className="lg:col-span-3 space-y-4 min-w-0 w-full">
        <h1 className="text-xl sm:text-2xl font-bold">{t('cart')} ({cart.length})</h1>

        {sellerGroups.length > 1 && (
          <div className="p-3.5 rounded-2xl bg-[#1E3557]/10 border border-[#1E3557]/20 text-xs text-[#1E3557] flex items-start sm:items-center gap-2">
            <Truck className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
            <span className="break-words min-w-0">
              Your cart has items from <strong>{sellerGroups.length} different makers</strong>. Each maker
              ships a separate parcel directly to you (<span data-no-translate>{formatPrice(DELIVERY_PER_SELLER)}</span> delivery per parcel).
            </span>
          </div>
        )}

        {sellerGroups.map((group, idx) => (
          <div key={group.sellerId} className="bg-white rounded-2xl border border-[#E7DCCB] p-3.5 sm:p-4 space-y-3 min-w-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-[#F5EFE0] pb-2">
              <span className="font-bold text-[#9C3D24] truncate min-w-0">
                Parcel {idx + 1}: {group.shopName}
              </span>
              <span className="text-[#6F5E53] shrink-0">Delivery: <span data-no-translate>{formatPrice(DELIVERY_PER_SELLER)}</span></span>
            </div>

            {group.items.map((item) => (
              <div key={item.productId} className="flex flex-wrap sm:flex-nowrap gap-3 items-center min-w-0">
                <SkeletonImage
                  src={item.image}
                  alt={item.name}
                  containerClassName="relative w-16 h-16 rounded-xl border border-[#E7DCCB] overflow-hidden shrink-0"
                  className="w-full h-full object-cover"
                  fallbackLabel={(item.name || 'KS').replace('[SAMPLE] ', '').slice(0, 2).toUpperCase()}
                />
                <div className="flex-1 min-w-[140px]">
                  <div className="font-semibold text-xs sm:text-sm line-clamp-2 break-words">
                    {item.name}
                  </div>
                  <div data-no-translate className="text-xs text-[#9C3D24] font-bold mt-0.5">
                    {formatPrice(item.priceInr)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 ml-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.productId, item.quantity - 1)}
                    className="p-1.5 rounded-lg bg-[#FDFBF2] border border-[#E7DCCB]"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="text-sm font-medium w-6 text-center">{item.quantity}</span>
                  <button
                    type="button"
                    onClick={() => updateCartQty(item.productId, item.quantity + 1)}
                    className="p-1.5 rounded-lg bg-[#FDFBF2] border border-[#E7DCCB]"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.productId)}
                    className="p-1.5 text-[#6F5E53] hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* Checkout & Required Delivery Address Gate */}
      <form
        onSubmit={handleCheckout}
        className="lg:col-span-2 bg-white rounded-3xl border border-[#E7DCCB] p-4 sm:p-5 space-y-4 h-fit min-w-0 w-full overflow-hidden"
      >
        <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#9C3D24] shrink-0" />
          <span className="truncate">Delivery Address &amp; {t('checkout')}</span>
        </h2>

        {!user ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-[#FDFBF2] border border-[#E7DCCB] space-y-2 text-center">
              <div className="w-10 h-10 rounded-full bg-[#9C3D24]/10 text-[#9C3D24] flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <div className="font-bold text-sm text-[#241610]">
                Sign In Required to Place Order
              </div>
              <p className="text-xs text-[#6F5E53] leading-relaxed">
                Please sign in or create a buyer account before adding your delivery address and placing an order. Your cart items will stay saved.
              </p>
            </div>

            <div className="border-t border-[#F5EFE0] pt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6F5E53]">Items Subtotal</span>
                <span data-no-translate>{formatPrice(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6F5E53]">
                  Delivery ({sellerGroups.length} parcel{sellerGroups.length > 1 ? 's' : ''})
                </span>
                <span data-no-translate>{formatPrice(delivery)}</span>
              </div>
              <div className="flex justify-between font-bold text-base pt-1">
                <span>Total</span>
                <span data-no-translate className="text-[#9C3D24]">{formatPrice(total)}</span>
              </div>
            </div>

            <Link
              href="/login?next=/cart"
              className="w-full py-3.5 rounded-xl bg-[#9C3D24] text-white font-semibold text-sm hover:bg-[#7D2E19] flex items-center justify-center gap-2 transition"
            >
              <Lock className="w-4 h-4" /> Sign In / Sign Up to Order
            </Link>
          </div>
        ) : (
        <>
        {savedAddresses.length > 0 && (
          <div className="space-y-2 text-xs">
            <div className="font-semibold text-[#6F5E53]">Select Saved Address</div>
            {savedAddresses.map((addr) => (
              <button
                key={addr.id}
                type="button"
                onClick={() => selectSavedAddress(addr)}
                className={`w-full text-left p-3 rounded-xl border transition ${
                  selectedAddrId === addr.id
                    ? 'border-[#9C3D24] bg-[#FDFBF2]'
                    : 'border-[#E7DCCB] hover:border-[#9C3D24]/60'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{addr.label} · {addr.recipient_name}</span>
                  {selectedAddrId === addr.id && <CheckCircle2 className="w-4 h-4 text-[#9C3D24]" />}
                </div>
                <div className="text-[#6F5E53] mt-0.5 break-words">
                  {addr.address_line}, {addr.city}, {addr.state} - {addr.pincode} ({addr.recipient_mobile})
                </div>
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setSelectedAddrId('new');
                setRecipientName(user?.name || '');
                setRecipientMobile(user?.mobile || '');
                setAddressLine('');
                setCity('');
                setDistrict('');
                setPincode('');
              }}
              className="text-xs font-semibold text-[#9C3D24] hover:underline"
            >
              + Use / Add a Different Delivery Address
            </button>
          </div>
        )}

        {(selectedAddrId === 'new' || savedAddresses.length === 0) && (
          <div className="space-y-2.5 text-xs">
            {savedAddresses.length === 0 && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                No delivery address saved yet. Please add your delivery address to continue to payment.
              </div>
            )}
            <UseCurrentLocationButton
              onLocate={(loc) => {
                if (loc.addressLine) setAddressLine(loc.addressLine);
                if (loc.city) setCity(loc.city);
                if (loc.state) setState(loc.state);
                if (loc.district) setDistrict(loc.district);
                if (loc.pincode) setPincode(loc.pincode);
              }}
            />
            <input
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="Recipient Full Name *"
              className="w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
              required
            />
            <input
              type="tel"
              value={recipientMobile}
              onChange={(e) => setRecipientMobile(e.target.value)}
              placeholder="10-Digit Mobile Number *"
              className="w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
              required
            />
            <input
              value={addressLine}
              onChange={(e) => setAddressLine(e.target.value)}
              placeholder="House No, Street / Village *"
              className="w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <PincodeAutoInput
                value={pincode}
                onChange={setPincode}
                onResolved={(res) => {
                  if (res.state) setState(res.state);
                  if (res.district) setDistrict(res.district);
                  if (res.city && !city) setCity(res.city);
                }}
              />
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="City *"
                className="w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] h-fit"
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <StateSelect
                value={state}
                onChange={(st) => {
                  setState(st);
                  setDistrict('');
                }}
              />
              <DistrictSelect
                state={state}
                value={district}
                onChange={setDistrict}
              />
            </div>
            {user && (
              <label className="flex items-center gap-2 text-[11px] text-[#6F5E53]">
                <input
                  type="checkbox"
                  checked={saveNewAddress}
                  onChange={(e) => setSaveNewAddress(e.target.checked)}
                />
                Save this address to my profile for future orders
              </label>
            )}
          </div>
        )}

        {!paymentConfig.onlineEnabled && !paymentConfig.codEnabled ? (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            All payment methods are currently disabled by Admin. Please try again later.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {paymentConfig.onlineEnabled && (
              <button
                type="button"
                onClick={() => setPaymentMethod('RAZORPAY_ONLINE')}
                className={`py-2.5 px-3 rounded-xl border flex items-center justify-center gap-1.5 ${
                  paymentMethod === 'RAZORPAY_ONLINE'
                    ? 'border-[#9C3D24] bg-[#9C3D24]/10 font-semibold'
                    : 'border-[#E7DCCB]'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0" /> Online Pay (Razorpay)
              </button>
            )}
            {paymentConfig.codEnabled && (
              <button
                type="button"
                onClick={() => setPaymentMethod('CASH_ON_DELIVERY')}
                className={`py-2.5 px-3 rounded-xl border flex items-center justify-center gap-1.5 ${
                  paymentMethod === 'CASH_ON_DELIVERY'
                    ? 'border-[#9C3D24] bg-[#9C3D24]/10 font-semibold'
                    : 'border-[#E7DCCB]'
                }`}
              >
                <Banknote className="w-3.5 h-3.5 shrink-0" /> Cash on Delivery
              </button>
            )}
          </div>
        )}

        <div className="border-t border-[#F5EFE0] pt-3 space-y-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-[#6F5E53]">Items Subtotal</span>
            <span data-no-translate>{formatPrice(subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#6F5E53]">
              Delivery ({sellerGroups.length} parcel{sellerGroups.length > 1 ? 's' : ''})
            </span>
            <span data-no-translate>{formatPrice(delivery)}</span>
          </div>
          <div className="flex justify-between font-bold text-base pt-1">
            <span>Total</span>
            <span data-no-translate className="text-[#9C3D24]">{formatPrice(total)}</span>
          </div>
        </div>

        {error && <div className="text-xs text-red-700 bg-red-50 p-2.5 rounded-xl">{error}</div>}

        <button
          type="submit"
          disabled={
            !user ||
            submitting ||
            !isAddressComplete ||
            (!paymentConfig.onlineEnabled && !paymentConfig.codEnabled)
          }
          className="w-full py-3.5 rounded-xl bg-[#9C3D24] text-white font-semibold text-sm hover:bg-[#7D2E19] disabled:opacity-50"
        >
          {submitting
            ? paymentMethod === 'CASH_ON_DELIVERY'
              ? 'Placing COD Order...'
              : 'Opening Razorpay...'
            : !isAddressComplete
              ? 'Add Delivery Address to Continue'
              : paymentMethod === 'CASH_ON_DELIVERY'
                ? 'Place Order (Cash on Delivery)'
                : `Pay ${formatPrice(total)} with Razorpay`}
        </button>
        </>
        )}
      </form>
    </div>
  );
}
