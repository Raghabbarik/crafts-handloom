import { NextRequest, NextResponse } from 'next/server';
import { sendOrderConfirmationEmail } from '@/lib/email';
import { readStoredOrders, writeStoredOrders } from '@/lib/orders-store';
import { getAdminSession, stripDangerousKeys } from '@/lib/security';
import { sendOrderWhatsAppNotifications } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const buyerId = (searchParams.get('buyerId') || '').trim();
  const buyerEmail = (searchParams.get('buyerEmail') || '').trim().toLowerCase();
  const sellerId = (searchParams.get('sellerId') || '').trim();
  const sellerEmail = (searchParams.get('sellerEmail') || '').trim().toLowerCase();

  const isAdmin = Boolean(getAdminSession(req));
  if (!isAdmin && !buyerId && !buyerEmail && !sellerId && !sellerEmail) {
    return NextResponse.json(
      { error: 'Restricted: Authentication or scoped user query required.' },
      { status: 401 },
    );
  }

  const orders = await readStoredOrders();

  const filteredOrders = orders.filter((o) => {
    if (buyerId && o.buyerId !== buyerId) {
      if (!buyerEmail || String(o.buyerEmail || '').toLowerCase() !== buyerEmail) return false;
    } else if (buyerEmail && String(o.buyerEmail || '').toLowerCase() !== buyerEmail) {
      return false;
    }
    return true;
  });

  const allSellerOrders = orders.flatMap((o) =>
    (o.sellerOrders || []).map((so: any) => ({
      ...so,
      order: {
        id: o.id,
        orderNumber: o.orderNumber,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        gatewayReference: o.gatewayReference || null,
        recipientName: o.recipientName,
        city: o.deliveryAddress?.city || '',
        pincode: o.deliveryAddress?.pincode || '',
        buyer: { name: o.recipientName, mobile: o.recipientMobile, email: o.buyerEmail || '' },
        deliveryAddress: o.deliveryAddress,
      },
    })),
  );

  const filteredSellerOrders = allSellerOrders.filter((so) => {
    if (!sellerId && !sellerEmail) return true;
    const matchId = sellerId && (so.sellerId === sellerId || so.seller?.id === sellerId);
    const matchEmail =
      sellerEmail && String(so.sellerEmail || so.seller?.email || '').toLowerCase() === sellerEmail;
    return Boolean(matchId || matchEmail);
  });

  return NextResponse.json(
    { orders: filteredOrders, sellerOrders: filteredSellerOrders },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = stripDangerousKeys(await req.json());
    const entries: Array<{ product: any; quantity: number }> = Array.isArray(body.entries)
      ? body.entries
      : [];
    if (entries.length === 0) {
      return NextResponse.json({ error: 'Order items are required.' }, { status: 400 });
    }

    const groups = new Map<string, { seller: any; items: Array<{ product: any; quantity: number }> }>();
    for (const entry of entries) {
      const p = entry.product;
      const qty = Math.max(1, Number(entry.quantity || 1));
      const sid = String(p.sellerId || p.seller_id || p.seller?.id || 'seller-default');
      const existing = groups.get(sid) || {
        seller: p.seller || {
          id: sid,
          email: p.sellerEmail || '',
          shopName: p.shopName || 'TruKala Artisan',
          makerName: p.makingStory?.makerName || 'Artisan',
          village: p.makingStory?.village || '',
          district: p.district || 'Odisha',
        },
        items: [],
      };
      existing.items.push({ product: p, quantity: qty });
      groups.set(sid, existing);
    }

    const subtotalInr = Array.from(groups.values())
      .flatMap((g) => g.items)
      .reduce((s, e) => s + Number(e.product.priceInr ?? e.product.price_inr ?? 0) * e.quantity, 0);
    const deliveryInr = groups.size * 80;
    const totalInr = subtotalInr + deliveryInr;
    const orderNumber = `KS${Math.floor(102 + Math.random() * 890)}`;
    const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();

    const sellerOrders: any[] = [];
    let idx = 0;
    for (const [sellerId, g] of groups.entries()) {
      const subOrderNumber = `${orderNumber}-${String.fromCharCode(65 + idx++)}`;
      const sSub = g.items.reduce(
        (s, e) => s + Number(e.product.priceInr ?? e.product.price_inr ?? 0) * e.quantity,
        0,
      );
      const soId = `so-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
      const trackingNumber = `KSTC-${subOrderNumber}-${Math.floor(1000 + Math.random() * 8999)}`;
      sellerOrders.push({
        id: soId,
        orderId,
        sellerId,
        sellerEmail: g.seller?.email || '',
        subOrderNumber,
        subtotalInr: sSub,
        deliveryInr: 80,
        amountInr: sSub + 80,
        status: 'PENDING_ADMIN_VERIFY',
        createdAt: now,
        acceptedAt: null,
        packedAt: null,
        deliveredAt: null,
        seller: g.seller,
        items: g.items.map((e, itemIdx) => ({
          id: `oi-${Date.now()}-${itemIdx}`,
          productId: e.product.id,
          productName: e.product.name,
          image: Array.isArray(e.product.images) ? e.product.images[0] || '' : '',
          quantity: e.quantity,
          priceInr: Number(e.product.priceInr ?? e.product.price_inr ?? 0),
          returns: [],
        })),
        shipment: {
          id: `ship-${soId}`,
          courierName: null,
          trackingNumber,
          status: 'LABEL_CREATED',
          timeline: [{ status: 'LABEL_CREATED', note: 'Parcel split for seller', timestamp: now }],
        },
      });
    }

    const orderRecord = {
      id: orderId,
      orderNumber,
      buyerId: String(body.buyerId || ''),
      buyerEmail: String(body.buyerEmail || '').toLowerCase(),
      recipientName: String(body.recipientName || 'Buyer'),
      recipientMobile: String(body.recipientMobile || ''),
      deliveryAddress: {
        addressLine: String(body.addressLine || ''),
        city: String(body.city || ''),
        state: String(body.state || 'Odisha'),
        pincode: String(body.pincode || ''),
      },
      subtotalInr,
      deliveryInr,
      totalInr,
      paymentMethod: String(body.paymentMethod || 'CASH_ON_DELIVERY'),
      paymentStatus: body.paymentMethod === 'CASH_ON_DELIVERY' ? 'COD_PENDING' : 'PAID',
      gatewayReference: null,
      createdAt: now,
      expectedDeliveryDate: null,
      sellerOrders,
    };

    const existing = await readStoredOrders();
    await writeStoredOrders([orderRecord, ...existing].slice(0, 500));

    // Send Order Confirmation Email (Template 3) if buyer email is available
    if (orderRecord.buyerEmail) {
      const firstItem = sellerOrders[0]?.items?.[0];
      const totalItemsCount = sellerOrders.reduce(
        (sum, so) => sum + (so.items || []).reduce((s: number, it: any) => s + Number(it.quantity || 1), 0),
        0,
      );
      const itemSummary = firstItem
        ? `${firstItem.productName} x ${firstItem.quantity}${totalItemsCount > firstItem.quantity ? ` (+${totalItemsCount - firstItem.quantity} more)` : ''}`
        : `${totalItemsCount} handcrafted item(s)`;
      const addrStr = [
        orderRecord.deliveryAddress.addressLine,
        orderRecord.deliveryAddress.city,
        orderRecord.deliveryAddress.state,
        orderRecord.deliveryAddress.pincode,
      ]
        .filter(Boolean)
        .join(', ');
      sendOrderConfirmationEmail({
        to: orderRecord.buyerEmail,
        recipientName: orderRecord.recipientName,
        orderNumber: orderRecord.orderNumber,
        itemSummary,
        totalInr: orderRecord.totalInr,
        deliveryAddress: addrStr || 'Verified delivery address',
      }).catch(() => undefined);
    }

    // Send WhatsApp order notifications to Buyer, Seller(s), and Admin(s) (non-blocking)
    {
      const firstItem = sellerOrders[0]?.items?.[0];
      const totalItemsCount = sellerOrders.reduce(
        (sum, so) => sum + (so.items || []).reduce((s: number, it: any) => s + Number(it.quantity || 1), 0),
        0,
      );
      const itemSummary = firstItem
        ? `${firstItem.productName} x ${firstItem.quantity}${totalItemsCount > firstItem.quantity ? ` (+${totalItemsCount - firstItem.quantity} more)` : ''}`
        : `${totalItemsCount} handcrafted item(s)`;
      const addrStr = [
        orderRecord.deliveryAddress.addressLine,
        orderRecord.deliveryAddress.city,
        orderRecord.deliveryAddress.state,
        orderRecord.deliveryAddress.pincode,
      ]
        .filter(Boolean)
        .join(', ');
      sendOrderWhatsAppNotifications({
        orderNumber: orderRecord.orderNumber,
        buyerName: orderRecord.recipientName,
        buyerPhone: orderRecord.recipientMobile,
        itemSummary,
        totalInr: orderRecord.totalInr,
        deliveryAddress: addrStr || 'Verified delivery address',
        sellerPhones: sellerOrders
          .map((so) => ({
            phone: String(so.seller?.phone || so.seller?.mobile || ''),
            shopName: String(so.seller?.shopName || 'TruKala Seller'),
            subOrderNumber: so.subOrderNumber,
            amountInr: so.amountInr,
          }))
          .filter((s) => Boolean(s.phone)),
      }).catch(() => undefined);
    }

    return NextResponse.json({ id: orderId, totalInr, order: orderRecord });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to save order.' },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = stripDangerousKeys(await req.json());
    const sellerOrderId = String(body.sellerOrderId || body.id || '').trim();
    const orderId = String(body.orderId || '').trim();
    if (!sellerOrderId && !orderId) {
      return NextResponse.json({ error: 'sellerOrderId or orderId is required.' }, { status: 400 });
    }

    const orders = await readStoredOrders();
    let updated = false;
    const now = new Date().toISOString();
    const expectedDateVal = String(body.expectedDeliveryDate || body.expectedDate || '').trim() || '';

    const nextOrders = orders.map((o) => {
      if (orderId && o.id === orderId) {
        updated = true;
        return {
          ...o,
          ...(body.paymentStatus ? { paymentStatus: body.paymentStatus } : {}),
          ...(body.gatewayReference ? { gatewayReference: body.gatewayReference } : {}),
          ...(expectedDateVal ? { expectedDeliveryDate: expectedDateVal } : {}),
        };
      }
      if (!sellerOrderId) return o;
      const nextSos = (o.sellerOrders || []).map((so: any) => {
        if (so.id !== sellerOrderId) return so;
        updated = true;
        const nextStatus = body.status || so.status;
        const prevTimeline = Array.isArray(so.shipment?.timeline) ? so.shipment.timeline : [];
        const noteText =
          body.note ||
          (nextStatus === 'DELIVERED'
            ? 'Product arrived & delivered'
            : expectedDateVal
              ? `Delivery date updated to ${expectedDateVal}`
              : nextStatus.replaceAll('_', ' '));
        return {
          ...so,
          status: nextStatus,
          ...(nextStatus === 'ACCEPTED' ? { acceptedAt: now } : {}),
          ...(nextStatus === 'PACKED' ? { packedAt: now } : {}),
          ...(nextStatus === 'DELIVERED' ? { deliveredAt: now } : {}),
          ...(expectedDateVal ? { expectedDeliveryDate: expectedDateVal } : {}),
          shipment: {
            ...(so.shipment || {}),
            status: nextStatus,
            ...(body.trackingNumber ? { trackingNumber: body.trackingNumber } : {}),
            ...(body.courierName ? { courierName: body.courierName } : {}),
            ...(expectedDateVal ? { expectedDeliveryDate: expectedDateVal } : {}),
            timeline: [
              ...prevTimeline,
              {
                status: nextStatus,
                note: noteText,
                timestamp: now,
              },
            ],
          },
        };
      });
      return {
        ...o,
        ...(body.confirmPayment ? { paymentStatus: 'PAID' } : {}),
        ...(expectedDateVal ? { expectedDeliveryDate: expectedDateVal } : {}),
        sellerOrders: nextSos,
      };
    });

    if (updated) {
      await writeStoredOrders(nextOrders);
    }
    return NextResponse.json({ ok: true, updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to update order.' },
      { status: 500 },
    );
  }
}
