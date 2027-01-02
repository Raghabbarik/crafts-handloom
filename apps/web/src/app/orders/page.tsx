'use client';

import { CheckCircle2, FileText, PackageCheck, QrCode, RotateCcw, Star, Truck, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ImageUploader } from '@/components/ImageUploader';
import { PublicPageDisabledNotice } from '@/components/PublicPageDisabledNotice';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { openOrderInvoicePrint, openStoryCardPrint } from '@/lib/order-documents';
import { DEFAULT_PUBLIC_PAGES } from '@/lib/site-settings';

const ORDER_STEPS = [
  'Order Placed',
  'Confirmed',
  'Packed',
  'Shipped',
  'Delivered',
] as const;

function formatBuyerOrderStatus(raw?: string): string {
  const key = String(raw || '').toUpperCase();
  const map: Record<string, string> = {
    PENDING_ADMIN_VERIFY: 'Order Placed',
    PLACED_AND_PAID: 'Order Placed',
    PLACED: 'Order Placed',
    LABEL_CREATED: 'Order Placed',
    PAID: 'Order Placed',
    COD_PENDING: 'Order Placed',
    ACCEPTED: 'Confirmed',
    PACKED: 'Packed',
    PICKED_UP: 'Shipped',
    IN_TRANSIT: 'Shipped',
    SHIPPED: 'Shipped',
    OUT_FOR_DELIVERY: 'Out for Delivery',
    DELIVERING_TOMORROW: 'Arriving Tomorrow',
    DELIVERED: 'Delivered',
    CANCELLED: 'Cancelled',
    REJECTED: 'Cancelled',
  };
  return map[key] || (key ? key.replaceAll('_', ' ') : 'Order Placed');
}

function getOrderStepIndex(raw?: string): number {
  const key = String(raw || '').toUpperCase();
  if (key === 'DELIVERED') return 4;
  if (['PICKED_UP', 'IN_TRANSIT', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERING_TOMORROW'].includes(key)) return 3;
  if (key === 'PACKED') return 2;
  if (key === 'ACCEPTED') return 1;
  return 0;
}

function formatDisplayDate(raw?: string | Date | null): string {
  if (!raw) return '';
  const d = typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T00:00:00`)
    : new Date(raw);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getDeliveryDateInfo(
  order: any,
  so?: any,
): { label: string; dateText: string; badge: 'arrived' | 'confirmed' | 'estimate' } {
  const isDelivered =
    String(so?.status || '').toUpperCase() === 'DELIVERED' || Boolean(so?.deliveredAt);
  if (isDelivered) {
    return {
      label: 'Product Arrived',
      dateText: formatDisplayDate(so?.deliveredAt || order?.expectedDeliveryDate || new Date()),
      badge: 'arrived',
    };
  }
  const actualDate =
    so?.expectedDeliveryDate ||
    so?.shipment?.expectedDeliveryDate ||
    order?.expectedDeliveryDate ||
    null;
  if (actualDate) {
    return {
      label: 'Delivery Date',
      dateText: formatDisplayDate(actualDate),
      badge: 'confirmed',
    };
  }
  // Default 15-day delivery window (e.g., placed 1 Jan -> expected 15 Jan)
  const placedMs = new Date(order?.createdAt || Date.now()).getTime();
  const estDate = new Date(placedMs + 14 * 86400000);
  return {
    label: 'Expected Delivery',
    dateText: formatDisplayDate(estDate),
    badge: 'estimate',
  };
}

function formatPaymentLabel(order: any): string {
  const method = String(order?.paymentMethod || '').toUpperCase();
  const status = String(order?.paymentStatus || '').toUpperCase();
  if (method === 'CASH_ON_DELIVERY' || status === 'COD_PENDING') return 'Cash on Delivery';
  if (status === 'PAID') return 'Paid Online';
  return status ? status.replaceAll('_', ' ') : 'Confirmed';
}

export default function BuyerOrdersPage() {
  const { user, t, formatPrice } = useApp();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [returnTarget, setReturnTarget] = useState<any>(null);
  const [reason, setReason] = useState('DAMAGED');
  const [buyerNote, setBuyerNote] = useState('');
  const [returnPhotoUrl, setReturnPhotoUrl] = useState('');
  const [reviewTarget, setReviewTarget] = useState<any>(null);
  const [revRating, setRevRating] = useState(5);
  const [revComment, setRevComment] = useState('');
  const [revPhotoUrl, setRevPhotoUrl] = useState('');
  const [revVideoUrl, setRevVideoUrl] = useState('');
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [msg, setMsg] = useState('');
  const [placedOrderNumber, setPlacedOrderNumber] = useState<string>('');
  const [ordersCfg, setOrdersCfg] = useState(DEFAULT_PUBLIC_PAGES.orders);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('placed') === '1') {
      setPlacedOrderNumber(params.get('order') || 'new');
    }
  }, []);

  useEffect(() => {
    fetch('/api/site-settings', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((s) => {
        if (s?.pages?.orders) setOrdersCfg({ ...DEFAULT_PUBLIC_PAGES.orders, ...s.pages.orders });
      })
      .catch(() => undefined);
  }, []);

  const loadOrders = () => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiFetch('/orders')
      .then((res) => {
        if (!Array.isArray(res)) return;
        const sorted = [...res].sort((a: any, b: any) => {
          const diff = new Date(b?.createdAt || 0).getTime() - new Date(a?.createdAt || 0).getTime();
          if (diff !== 0) return diff;
          return String(a?.id || '').localeCompare(String(b?.id || ''));
        });
        setOrders(sorted);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
    if (!user) return;
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') loadOrders();
    }, 30000);
    const onFocus = () => loadOrders();
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [user]);

  const dismissPlacedBanner = () => {
    setPlacedOrderNumber('');
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', '/orders');
    }
  };

  const submitReturn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!returnTarget) return;
    setMsg('');
    try {
      await apiFetch('/returns', {
        method: 'POST',
        body: JSON.stringify({
          orderItemId: returnTarget.id,
          reason,
          buyerNote,
          photoUrl: returnPhotoUrl || undefined,
        }),
      });
      setReturnTarget(null);
      setBuyerNote('');
      setMsg('Return request submitted for Admin review.');
      loadOrders();
    } catch (err: any) {
      setMsg(err.message);
    }
  };

  if (ordersCfg.enabled === false) {
    return <PublicPageDisabledNotice pageName="My Orders" />;
  }

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto p-8 text-center space-y-3">
        <p className="text-sm text-[#6B5B50]">Please sign in to view your orders.</p>
        <Link href="/login" className="inline-block px-5 py-2.5 rounded-xl bg-[#A33B20] text-white text-sm">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-5 py-5 space-y-6">
      <h1 className="text-2xl font-bold">{t('orders')}</h1>
      {msg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">{msg}</div>}

      {/* Order Placed Confirmation Modal (shown right after successful payment / COD) */}
      {placedOrderNumber && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#DFD1BE] max-w-md w-full p-6 text-center space-y-4 shadow-2xl">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h2 className="text-xl font-bold text-[#241610]">
                Your order has been placed successfully!
              </h2>
              <p className="text-xs text-[#6B5B50]">
                {placedOrderNumber !== 'new'
                  ? `Order ${placedOrderNumber} is confirmed. You can track your live order status below.`
                  : 'Thank you for shopping with TruKala. You can track your live order status below.'}
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const target = orders.find(
                    (o) => o.orderNumber === placedOrderNumber || o.id === placedOrderNumber,
                  ) || orders[0];
                  dismissPlacedBanner();
                  if (target) setSelectedOrder(target);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#9C3D24] hover:bg-[#7D2E19] text-white text-sm font-semibold transition"
              >
                View Order Status
              </button>
              <button
                type="button"
                onClick={dismissPlacedBanner}
                className="py-2.5 px-4 rounded-xl border border-[#DFD1BE] bg-[#FDFBF2] hover:bg-[#F5EFE0] text-[#241610] text-sm font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div>Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#DFD1BE] p-8 text-center text-sm text-[#6B5B50]">
          You have not placed any orders yet.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {orders.map((order) => {
            const allItems = (order.sellerOrders || []).flatMap((so: any) => so.items || []);
            const productSummary =
              allItems.length > 0
                ? allItems.map((i: any) => `${i.productName}${i.quantity > 1 ? ` ×${i.quantity}` : ''}`).join(', ')
                : `Order ${order.orderNumber}`;
            const primarySo = order.sellerOrders?.[0];
            const deliveryStatus = formatBuyerOrderStatus(primarySo?.status || order.paymentStatus);
            const orderDate = formatDisplayDate(order.createdAt);
            const dateInfo = getDeliveryDateInfo(order, primarySo);

            return (
              <div
                key={order.id}
                className="bg-white rounded-xl border border-[#DFD1BE] p-3 flex flex-col justify-between gap-2 shadow-xs hover:shadow-sm transition"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-bold text-xs text-[#241610] line-clamp-1">{productSummary}</h2>
                    <span className="shrink-0 px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#FAF5EC] border border-[#DFD1BE] text-[#9C3D24]">
                      {deliveryStatus}
                    </span>
                  </div>
                  <div data-no-translate className="text-sm font-bold text-[#A33B20]">
                    {formatPrice(order.totalInr)}
                  </div>
                  <div className="text-[10px] text-[#6B5B50] flex flex-wrap justify-between gap-1 pt-1 border-t border-[#F2E8D9]">
                    <span>Ordered: <strong>{orderDate}</strong></span>
                    <span className={dateInfo.badge === 'arrived' ? 'text-emerald-700' : ''}>
                      {dateInfo.badge === 'arrived' ? 'Arrived' : dateInfo.badge === 'confirmed' ? 'Delivery' : 'Expected'}:{' '}
                      <strong>{dateInfo.dateText}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className="flex-1 py-1.5 rounded-lg bg-[#241610] text-white text-[11px] font-semibold hover:bg-[#9C3D24] transition"
                  >
                    View More
                  </button>
                  <button
                    type="button"
                    onClick={() => openOrderInvoicePrint(order)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#DFD1BE] bg-[#FDFBF2] text-[11px] font-semibold hover:bg-[#F2E8D9]"
                    title="Download Invoice"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#9C3D24]" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Order View More Details Modal */}
      {selectedOrder && (
        <div
          onClick={() => setSelectedOrder(null)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative bg-white rounded-3xl border border-[#DFD1BE] max-w-2xl w-full p-4 sm:p-6 space-y-4 shadow-2xl my-auto max-h-[90vh] overflow-y-auto"
          >
            {/* Top-Right Cross (X) Close Icon */}
            <button
              type="button"
              onClick={() => setSelectedOrder(null)}
              aria-label="Close order details"
              title="Close"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-[#FAF5EC] hover:bg-red-50 border border-[#DFD1BE] hover:border-red-300 text-[#241610] hover:text-red-600 flex items-center justify-center transition z-10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2E8D9] pb-3 pr-10">
              <div>
                <span className="font-bold text-lg text-[#241610]">Order {selectedOrder.orderNumber}</span>
                <div className="text-xs text-[#6B5B50] mt-0.5">
                  Placed {new Date(selectedOrder.createdAt).toLocaleDateString('en-IN')} ·{' '}
                  <strong className="text-emerald-700">{formatPaymentLabel(selectedOrder)}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openOrderInvoicePrint(selectedOrder)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#241610] text-white text-xs font-semibold hover:bg-[#9C3D24] transition"
              >
                <FileText className="w-3.5 h-3.5" /> Invoice
              </button>
            </div>

            {(selectedOrder.recipientName || selectedOrder.addressLine || selectedOrder.deliveryAddress) && (
              <div className="rounded-xl bg-[#FDFBF2] border border-[#E7DCCB] px-3.5 py-2.5 text-xs grid sm:grid-cols-2 gap-2.5">
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#6F5E53]">
                    Deliver To
                  </div>
                  <div className="font-semibold text-[#241610] mt-0.5">
                    {selectedOrder.recipientName || selectedOrder.buyer?.name || 'Customer'} ·{' '}
                    <span className="text-[#9C3D24]">
                      {selectedOrder.recipientMobile || selectedOrder.buyer?.mobile || '—'}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#6F5E53]">
                    Address
                  </div>
                  <div className="text-[#241610] mt-0.5 line-clamp-2">
                    {selectedOrder.addressLine || selectedOrder.deliveryAddress?.addressLine},{' '}
                    {selectedOrder.city || selectedOrder.deliveryAddress?.city},{' '}
                    {selectedOrder.state || selectedOrder.deliveryAddress?.state} -{' '}
                    {selectedOrder.pincode || selectedOrder.deliveryAddress?.pincode}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-3">
              {selectedOrder.sellerOrders?.map((so: any) => {
                const friendlyStatus = formatBuyerOrderStatus(so.status);
                const stepIdx = getOrderStepIndex(so.status);
                const isCancelled = ['CANCELLED', 'REJECTED'].includes(String(so.status || '').toUpperCase());
                const dateInfo = getDeliveryDateInfo(selectedOrder, so);
                const realEvents = Array.isArray(so.shipment?.timeline)
                  ? so.shipment.timeline.filter(
                      (ev: any) =>
                        !String(ev?.note || '').toLowerCase().includes('parcel split') &&
                        !String(ev?.status || '').toUpperCase().includes('LABEL_CREATED'),
                    )
                  : [];
                return (
                  <div key={so.id} className="rounded-2xl bg-[#FAF5EC] border border-[#DFD1BE] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#241610]">
                          {so.seller?.shopName || `Parcel ${so.subOrderNumber}`}
                        </div>
                        {so.shipment?.trackingNumber && (
                          <div className="text-[11px] text-[#6B5B50] flex items-center gap-1 mt-0.5">
                            <Truck className="w-3 h-3 text-[#1E3557]" />
                            <span>Tracking:</span>{' '}
                            <code className="font-mono text-[#241610]">{so.shipment.trackingNumber}</code>
                          </div>
                        )}
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-[11px] font-bold border ${
                          isCancelled
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {friendlyStatus}
                      </span>
                    </div>

                    {!isCancelled && (
                      <div
                        className={`rounded-xl border px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs ${
                          dateInfo.badge === 'arrived'
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                            : dateInfo.badge === 'confirmed'
                              ? 'bg-sky-50 border-sky-200 text-sky-900'
                              : 'bg-white border-[#E7DCCB] text-[#241610]'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-semibold">
                          <Truck className="w-3.5 h-3.5 shrink-0" />
                          <span>{dateInfo.label}:</span>
                          <strong>{dateInfo.dateText}</strong>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wide opacity-80">
                          {dateInfo.badge === 'arrived'
                            ? 'Delivered'
                            : dateInfo.badge === 'confirmed'
                              ? 'Updated by Courier'
                              : '15-Day Estimate'}
                        </span>
                      </div>
                    )}

                    {!isCancelled && (
                      <div className="bg-white rounded-xl border border-[#E7DCCB] px-3 py-3">
                        <div className="flex items-center justify-between gap-1">
                          {ORDER_STEPS.map((label, idx) => {
                            const done = idx <= stepIdx;
                            return (
                              <div key={label} className="flex-1 flex flex-col items-center relative">
                                {idx > 0 && (
                                  <div
                                    className={`absolute top-2.5 right-1/2 w-full h-0.5 -z-0 ${
                                      done ? 'bg-emerald-600' : 'bg-[#E7DCCB]'
                                    }`}
                                  />
                                )}
                                <div
                                  className={`relative z-10 w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border ${
                                    done
                                      ? 'bg-emerald-600 text-white border-emerald-600'
                                      : 'bg-white text-[#9C8B7A] border-[#DFD1BE]'
                                  }`}
                                >
                                  {done ? '✓' : idx + 1}
                                </div>
                                <span
                                  className={`mt-1.5 text-[10px] text-center leading-tight ${
                                    done ? 'font-bold text-[#241610]' : 'text-[#8C7B6B]'
                                  }`}
                                >
                                  {label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="space-y-2">
                      {so.items?.map((item: any) => (
                        <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 text-sm bg-white p-2.5 rounded-xl border border-[#DFD1BE]">
                          <div className="min-w-0">
                            <div className="font-semibold text-xs sm:text-sm text-[#241610] truncate">
                              {item.productName}
                            </div>
                            <div className="text-[11px] text-[#6B5B50]">
                              Qty {item.quantity} · <span data-no-translate>{formatPrice(item.priceInr)}</span>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                openStoryCardPrint({
                                  productName: item.productName,
                                  productImage: item.product?.images?.[0],
                                  makerName:
                                    item.product?.makingStory?.makerName ||
                                    so.seller?.makerName ||
                                    'TruKala Artisan',
                                  makerImage:
                                    item.product?.makingStory?.makerPhotoUrl ||
                                    so.seller?.photoUrl,
                                  village:
                                    item.product?.makingStory?.village || so.seller?.village,
                                  district:
                                    item.product?.makingStory?.district || so.seller?.district,
                                  materials: item.product?.makingStory?.material,
                                  daysTaken: item.product?.makingStory?.daysTaken,
                                  storyText: item.product?.makingStory?.processSummary,
                                  storyCode: item.product?.makingStory?.storyCode,
                                })
                              }
                              className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-[#FAF5EC] border border-[#DFD1BE] text-[#241610] font-semibold hover:bg-[#F2E8D9]"
                            >
                              <QrCode className="w-3 h-3 text-[#9C3D24]" /> Story Card
                            </button>
                            {so.status === 'DELIVERED' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReviewTarget({
                                    productId: item.productId || item.product?.id,
                                    productName: item.productName,
                                    location: selectedOrder.city || selectedOrder.state || 'India',
                                  });
                                  setRevRating(5);
                                  setRevComment('');
                                  setRevPhotoUrl('');
                                  setRevVideoUrl('');
                                }}
                                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-[#9C3D24] text-white font-semibold hover:bg-[#7D2E19]"
                              >
                                <Star className="w-3 h-3 fill-current" /> Review
                              </button>
                            )}
                            {so.status === 'DELIVERED' && (!item.returns || item.returns.length === 0) && (
                              <button
                                onClick={() => setReturnTarget(item)}
                                className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg border border-[#A33B20] text-[#A33B20] font-semibold"
                              >
                                <RotateCcw className="w-3 h-3" /> Return
                              </button>
                            )}
                          </div>
                          {item.returns?.length > 0 && (
                            <span className="text-[11px] font-semibold text-[#C98A1E]">
                              Return: {item.returns[0].status}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>

                    {realEvents.length > 0 && (
                      <div className="space-y-1 pt-1">
                        <div className="text-[11px] font-semibold text-[#6B5B50]">Latest Updates</div>
                        {realEvents.map((ev: any, idx: number) => (
                          <div key={idx} className="flex items-center gap-2 text-[11px]">
                            <PackageCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span className="font-semibold text-[#241610]">
                              {formatBuyerOrderStatus(ev.status)}
                            </span>
                            {ev.note && <span className="text-[#6B5B50]">— {ev.note}</span>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Write Review Modal (Only for Delivered Products) */}
      {reviewTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSubmittingReview(true);
              try {
                const res = await fetch('/api/reviews-store', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    productId: reviewTarget.productId,
                    productName: reviewTarget.productName,
                    buyerName: user?.name || 'Verified Buyer',
                    location: reviewTarget.location,
                    rating: revRating,
                    comment: revComment,
                    photoUrl: revPhotoUrl || undefined,
                    videoUrl: revVideoUrl || undefined,
                    approved: true,
                    featuredOnHome: true,
                  }),
                });
                if (!res.ok) throw new Error('Failed to submit review');
                setMsg(`Thank you! Your review for ${reviewTarget.productName} is now live.`);
                setReviewTarget(null);
              } catch (err: any) {
                setMsg(err?.message || 'Failed to submit review');
              } finally {
                setSubmittingReview(false);
              }
            }}
            className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 border border-[#DFD1BE] shadow-2xl my-auto"
          >
            <div>
              <h2 className="text-lg font-bold">Write Verified Review</h2>
              <p className="text-xs text-[#6B5B50]">{reviewTarget.productName}</p>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-[#6F5E53]">Your Rating</label>
              <select
                value={revRating}
                onChange={(e) => setRevRating(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
              >
                <option value={5}>★★★★★ (5/5 — Excellent)</option>
                <option value={4}>★★★★☆ (4/5 — Very Good)</option>
                <option value={3}>★★★☆☆ (3/5 — Good)</option>
                <option value={2}>★★☆☆☆ (2/5 — Fair)</option>
                <option value={1}>★☆☆☆☆ (1/5 — Poor)</option>
              </select>
            </div>

            <div className="space-y-1 text-xs">
              <label className="font-semibold text-[#6F5E53]">Your Review *</label>
              <textarea
                value={revComment}
                onChange={(e) => setRevComment(e.target.value)}
                placeholder="Share how the craft looks, quality, and packaging..."
                className="w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE]"
                rows={3}
                required
              />
            </div>

            <ImageUploader
              folder="buyer"
              label="Upload Review Photo (or Paste URL)"
              value={revPhotoUrl}
              onChange={setRevPhotoUrl}
            />

            <div className="space-y-1.5 text-xs">
              <label className="font-semibold text-[#6F5E53]">
                Upload Review Video (Optional) or Paste Video URL
              </label>
              <div className="flex flex-wrap gap-2">
                <label className="px-3 py-2 rounded-lg bg-[#241610] text-white font-semibold cursor-pointer hover:bg-[#9C3D24]">
                  {uploadingVideo ? 'Uploading Video...' : 'Upload Video'}
                  <input
                    type="file"
                    accept="video/*"
                    className="hidden"
                    disabled={uploadingVideo}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingVideo(true);
                      try {
                        const fd = new FormData();
                        fd.append('file', file);
                        fd.append('folder', 'buyer');
                        const res = await fetch('/api/upload', { method: 'POST', body: fd });
                        const data = await res.json();
                        if (res.ok && data?.url) setRevVideoUrl(data.url);
                      } finally {
                        setUploadingVideo(false);
                      }
                    }}
                  />
                </label>
                <input
                  value={revVideoUrl}
                  onChange={(e) => setRevVideoUrl(e.target.value)}
                  placeholder="Or paste video URL (https://...)"
                  className="flex-1 min-w-[160px] px-3 py-2 rounded-lg border border-[#DFD1BE] bg-[#FAF5EC]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DFD1BE] text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingReview}
                className="px-4 py-2 rounded-xl bg-[#9C3D24] text-white text-xs font-semibold disabled:opacity-60"
              >
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Return Modal */}
      {returnTarget && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form
            onSubmit={submitReturn}
            className="bg-white rounded-3xl p-6 max-w-md w-full space-y-4 border border-[#DFD1BE]"
          >
            <h2 className="text-lg font-bold">Request Return</h2>
            <p className="text-xs text-[#6B5B50]">{returnTarget.productName}</p>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE] text-sm"
            >
              <option value="DAMAGED">Damaged in transit</option>
              <option value="WRONG_ITEM">Wrong item received</option>
              <option value="NOT_AS_DESCRIBED">Not as described</option>
              <option value="CHANGED_MIND">Changed mind</option>
            </select>
            <textarea
              value={buyerNote}
              onChange={(e) => setBuyerNote(e.target.value)}
              placeholder="Describe the issue (sample return photo will be attached automatically)"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF5EC] border border-[#DFD1BE] text-sm"
              rows={3}
              required
            />
            <ImageUploader
              folder="buyer"
              label="Return Proof Photo (Upload or paste URL)"
              value={returnPhotoUrl}
              onChange={setReturnPhotoUrl}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReturnTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#DFD1BE] text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#A33B20] text-white text-sm font-semibold"
              >
                Submit Return
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
