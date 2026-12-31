'use client';

import { FileText, PackageCheck, QrCode, RotateCcw, Star, Truck, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ImageUploader } from '@/components/ImageUploader';
import { PublicPageDisabledNotice } from '@/components/PublicPageDisabledNotice';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';
import { openOrderInvoicePrint, openStoryCardPrint } from '@/lib/order-documents';
import { DEFAULT_PUBLIC_PAGES } from '@/lib/site-settings';

const COURIER_NEXT_STATUS: Record<string, string> = {
  LABEL_CREATED: 'PICKED_UP',
  PICKED_UP: 'IN_TRANSIT',
  IN_TRANSIT: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
};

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
  const [ordersCfg, setOrdersCfg] = useState(DEFAULT_PUBLIC_PAGES.orders);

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

  const simulateCourier = async (shipmentId: string, nextStatus: string) => {
    await apiFetch(`/shipments/${shipmentId}/simulate`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    loadOrders();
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
            const deliveryStatus = (primarySo?.status || order.paymentStatus || 'PLACED').replaceAll('_', ' ');
            const orderDate = new Date(order.createdAt).toLocaleDateString('en-IN');
            const deliveredDate = primarySo?.deliveredAt
              ? new Date(primarySo.deliveredAt).toLocaleDateString('en-IN')
              : `Est. ${new Date(new Date(order.createdAt).getTime() + 5 * 86400000).toLocaleDateString('en-IN')}`;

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
                    <span>{primarySo?.deliveredAt ? 'Delivered' : 'Delivery'}: <strong>{deliveredDate}</strong></span>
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

            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#F2E8D9] pb-3 pr-10">
              <div>
                <span className="font-bold text-lg">Order {selectedOrder.orderNumber}</span>
                <div className="text-xs text-[#6B5B50]">
                  Placed {new Date(selectedOrder.createdAt).toLocaleDateString('en-IN')} · Payment:{' '}
                  <strong>{selectedOrder.paymentStatus}</strong>
                  {selectedOrder.paymentMethod ? ` (${selectedOrder.paymentMethod.replaceAll('_', ' ')})` : ''}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openOrderInvoicePrint(selectedOrder)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#241610] text-white text-xs font-semibold hover:bg-[#9C3D24]"
                >
                  <FileText className="w-3.5 h-3.5" /> Invoice (Logo)
                </button>
              </div>
            </div>

            {(selectedOrder.recipientName || selectedOrder.addressLine || selectedOrder.deliveryAddress) && (
              <div className="rounded-2xl bg-[#FDFBF2] border border-[#E7DCCB] p-3.5 text-xs grid sm:grid-cols-2 gap-3">
                <div>
                  <div className="text-[10px] uppercase tracking-wider font-bold text-[#6F5E53]">
                    Recipient &amp; Phone Number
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
                    Delivery Address
                  </div>
                  <div className="text-[#241610] mt-0.5">
                    {selectedOrder.addressLine || selectedOrder.deliveryAddress?.addressLine},{' '}
                    {selectedOrder.city || selectedOrder.deliveryAddress?.city},{' '}
                    {selectedOrder.state || selectedOrder.deliveryAddress?.state} -{' '}
                    {selectedOrder.pincode || selectedOrder.deliveryAddress?.pincode}
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-4">
              {selectedOrder.sellerOrders?.map((so: any) => {
                const nextStatus = so.shipment ? COURIER_NEXT_STATUS[so.shipment.status] : null;
                return (
                  <div key={so.id} className="rounded-2xl bg-[#FAF5EC] border border-[#DFD1BE] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold">
                          Parcel {so.subOrderNumber} · {so.seller?.shopName}
                        </div>
                        <div className="text-xs text-[#6B5B50] flex items-center gap-1.5 mt-0.5">
                          <Truck className="w-3.5 h-3.5 text-[#1E3557]" />
                          {so.shipment?.courierName}: <code>{so.shipment?.trackingNumber}</code>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-white border border-[#DFD1BE]">
                        {so.status.replaceAll('_', ' ')}
                      </span>
                    </div>

                    {so.items?.map((item: any) => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 text-sm bg-white p-2.5 rounded-xl border border-[#DFD1BE]">
                        <div>
                          <div className="font-medium">{item.productName}</div>
                          <div className="text-xs text-[#6B5B50]">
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
                            className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-[#FAF5EC] border border-[#DFD1BE] text-[#241610] font-medium hover:bg-[#F2E8D9]"
                          >
                            <QrCode className="w-3 h-3 text-[#9C3D24]" /> Story Card (QR)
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
                              className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg bg-[#9C3D24] text-white font-medium hover:bg-[#7D2E19]"
                            >
                              <Star className="w-3 h-3 fill-current" /> Write Review (Photo / Video)
                            </button>
                          )}
                          {so.status === 'DELIVERED' && (!item.returns || item.returns.length === 0) && (
                            <button
                              onClick={() => setReturnTarget(item)}
                              className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-[#A33B20] text-[#A33B20] font-medium"
                            >
                              <RotateCcw className="w-3 h-3" /> Return (7-day window)
                            </button>
                          )}
                        </div>
                        {item.returns?.length > 0 && (
                          <span className="text-xs font-semibold text-[#C98A1E]">
                            Return: {item.returns[0].status}
                          </span>
                        )}
                      </div>
                    ))}

                    {Array.isArray(so.shipment?.timeline) && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-xs font-semibold text-[#6B5B50]">Tracking Timeline</div>
                        {so.shipment.timeline.map((ev: any, idx: number) => (
                          <div key={idx} className="flex items-center gap-2 text-xs">
                            <PackageCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                            <span className="font-medium">{ev.status}</span>
                            <span className="text-[#6B5B50]">— {ev.note}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {nextStatus && (
                      <button
                        onClick={() => simulateCourier(so.shipment.id, nextStatus)}
                        className="text-xs px-3 py-1.5 rounded-lg bg-[#1E3557] text-white font-medium"
                      >
                        [Test Courier] Advance to {nextStatus.replaceAll('_', ' ')}
                      </button>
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
