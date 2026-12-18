'use client';

import { PackageCheck, RotateCcw, Truck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ImageUploader } from '@/components/ImageUploader';
import { useApp } from '@/context/AppContext';
import { apiFetch } from '@/lib/api';

const COURIER_NEXT_STATUS: Record<string, string> = {
  LABEL_CREATED: 'PICKED_UP',
  PICKED_UP: 'IN_TRANSIT',
  IN_TRANSIT: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
};

export default function BuyerOrdersPage() {
  const { user, t } = useApp();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [returnTarget, setReturnTarget] = useState<any>(null);
  const [reason, setReason] = useState('DAMAGED');
  const [buyerNote, setBuyerNote] = useState('');
  const [returnPhotoUrl, setReturnPhotoUrl] = useState('');
  const [msg, setMsg] = useState('');

  const loadOrders = () => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiFetch('/orders')
      .then(setOrders)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders();
    if (!user) return;
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') loadOrders();
    }, 8000);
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
        <div className="space-y-6">
          {orders.map((order) => (
            <div key={order.id} className="bg-white rounded-3xl border border-[#DFD1BE] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F2E8D9] pb-3">
                <div>
                  <span className="font-bold text-lg">Order {order.orderNumber}</span>
                  {order.isSample && (
                    <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#1E3557] text-white">
                      SAMPLE
                    </span>
                  )}
                  <div className="text-xs text-[#6B5B50]">
                    Placed {new Date(order.createdAt).toLocaleDateString('en-IN')} · Payment:{' '}
                    <strong>{order.paymentStatus}</strong>
                    {order.paymentMethod ? ` (${order.paymentMethod.replaceAll('_', ' ')})` : ''}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-[#A33B20]">
                    ₹{order.totalInr.toLocaleString('en-IN')}
                  </div>
                  <div className="text-xs text-[#6B5B50]">
                    {order.sellerOrders?.length} seller parcel(s)
                  </div>
                </div>
              </div>

              {(order.recipientName || order.addressLine || order.deliveryAddress) && (
                <div className="rounded-2xl bg-[#FDFBF2] border border-[#E7DCCB] p-3.5 text-xs grid sm:grid-cols-2 gap-3">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider font-bold text-[#6F5E53]">
                      Recipient &amp; Phone Number
                    </div>
                    <div className="font-semibold text-[#241610] mt-0.5">
                      {order.recipientName || order.buyer?.name || 'Customer'} ·{' '}
                      <span className="text-[#9C3D24]">
                        {order.recipientMobile || order.buyer?.mobile || '—'}
                      </span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider font-bold text-[#6F5E53]">
                      Delivery Address
                    </div>
                    <div className="text-[#241610] mt-0.5">
                      {order.addressLine || order.deliveryAddress?.addressLine},{' '}
                      {order.city || order.deliveryAddress?.city},{' '}
                      {order.state || order.deliveryAddress?.state} -{' '}
                      {order.pincode || order.deliveryAddress?.pincode}
                    </div>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                {order.sellerOrders?.map((so: any) => {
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
                        <div key={item.id} className="flex items-center justify-between gap-3 text-sm bg-white p-2.5 rounded-xl border border-[#DFD1BE]">
                          <div>
                            <div className="font-medium">{item.productName}</div>
                            <div className="text-xs text-[#6B5B50]">
                              Qty {item.quantity} · ₹{item.priceInr.toLocaleString('en-IN')}
                            </div>
                          </div>
                          {so.status === 'DELIVERED' && (!item.returns || item.returns.length === 0) && (
                            <button
                              onClick={() => setReturnTarget(item)}
                              className="inline-flex items-center gap-1 text-xs px-3 py-1.5 rounded-lg border border-[#A33B20] text-[#A33B20] font-medium"
                            >
                              <RotateCcw className="w-3 h-3" /> Return (7-day window)
                            </button>
                          )}
                          {item.returns?.length > 0 && (
                            <span className="text-xs font-semibold text-[#C98A1E]">
                              Return: {item.returns[0].status}
                            </span>
                          )}
                        </div>
                      ))}

                      {/* Tracking Timeline */}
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
          ))}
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
              label="Return Proof Photo (Upload to Supabase Storage or paste URL)"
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
