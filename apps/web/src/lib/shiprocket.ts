import { redisGet, redisSet } from '@/lib/redis';

const SHIPROCKET_BASE = 'https://apiv2.shiprocket.in/v1/external';
const TOKEN_KEY = 'kalasetu:shiprocket_token';
const TOKEN_TTL_SECONDS = 60 * 60 * 24 * 9; // Shiprocket tokens last 10 days

let memToken: { token: string; expiresAt: number } | null = null;

export function isShiprocketConfigured(): boolean {
  if (process.env.SHIPROCKET_TOKEN?.trim()) return true;
  return Boolean(process.env.SHIPROCKET_EMAIL?.trim() && process.env.SHIPROCKET_PASSWORD?.trim());
}

export async function getShiprocketToken(): Promise<string> {
  const staticToken = process.env.SHIPROCKET_TOKEN?.trim();
  if (staticToken) return staticToken;

  if (memToken && memToken.expiresAt > Date.now()) {
    return memToken.token;
  }

  try {
    const cached = await redisGet(TOKEN_KEY);
    if (cached) {
      memToken = { token: cached, expiresAt: Date.now() + 1000 * 60 * 60 * 24 };
      return cached;
    }
  } catch {
    // ignore
  }

  const email = process.env.SHIPROCKET_EMAIL?.trim();
  const password = process.env.SHIPROCKET_PASSWORD?.trim();
  if (!email || !password) {
    throw new Error(
      'Shiprocket credentials are missing. Add SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD (or SHIPROCKET_TOKEN) to .env.local / Vercel.',
    );
  }

  const res = await fetch(`${SHIPROCKET_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(10000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.token) {
    throw new Error(data?.message || `Shiprocket login failed (${res.status})`);
  }

  memToken = { token: data.token, expiresAt: Date.now() + TOKEN_TTL_SECONDS * 1000 };
  await redisSet(TOKEN_KEY, data.token, TOKEN_TTL_SECONDS).catch(() => undefined);
  return data.token;
}

export interface BookShipmentInput {
  orderNumber: string;
  orderDateIso?: string;
  pickupLocation?: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail?: string;
  addressLine: string;
  city: string;
  state: string;
  pincode: string;
  paymentMethod: 'PREPAID' | 'COD';
  subTotalInr: number;
  items: Array<{ name: string; sku: string; units: number; sellingPriceInr: number }>;
  weightKg?: number;
  lengthCm?: number;
  breadthCm?: number;
  heightCm?: number;
}

export async function shiprocketBookShipment(input: BookShipmentInput) {
  const token = await getShiprocketToken();
  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  const nameParts = input.buyerName.trim().split(/\s+/);
  const firstName = nameParts[0] || 'Buyer';
  const lastName = nameParts.slice(1).join(' ') || '.';

  // 1. Create Adhoc Order
  const createRes = await fetch(`${SHIPROCKET_BASE}/orders/create/adhoc`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      order_id: input.orderNumber,
      order_date: (input.orderDateIso || new Date().toISOString()).slice(0, 16).replace('T', ' '),
      pickup_location: input.pickupLocation || process.env.SHIPROCKET_PICKUP_LOCATION || 'Primary',
      billing_customer_name: firstName,
      billing_last_name: lastName,
      billing_address: input.addressLine || 'Odisha',
      billing_city: input.city || 'Bhubaneswar',
      billing_pincode: input.pincode || '751001',
      billing_state: input.state || 'Odisha',
      billing_country: 'India',
      billing_email: input.buyerEmail || 'buyer@kalasetu.in',
      billing_phone: (input.buyerPhone || '9000000000').replace(/\D/g, '').slice(-10) || '9000000000',
      shipping_is_billing: true,
      order_items: input.items.map((it) => ({
        name: it.name,
        sku: it.sku,
        units: Math.max(1, it.units),
        selling_price: Math.max(1, Math.round(it.sellingPriceInr)),
      })),
      payment_method: input.paymentMethod === 'COD' ? 'COD' : 'Prepaid',
      sub_total: Math.max(1, Math.round(input.subTotalInr)),
      length: input.lengthCm || 25,
      breadth: input.breadthCm || 20,
      height: input.heightCm || 10,
      weight: input.weightKg || 0.5,
    }),
    signal: AbortSignal.timeout(12000),
  });

  const createJson = await createRes.json().catch(() => ({}));
  if (!createRes.ok || !createJson?.shipment_id) {
    throw new Error(createJson?.message || `Shiprocket create order failed (${createRes.status})`);
  }

  const shipmentId = createJson.shipment_id;
  const shiprocketOrderId = createJson.order_id;

  // 2. Assign AWB (best available courier)
  const awbRes = await fetch(`${SHIPROCKET_BASE}/courier/assign/awb`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ shipment_id: shipmentId }),
    signal: AbortSignal.timeout(12000),
  });
  const awbJson = await awbRes.json().catch(() => ({}));
  const awbData = awbJson?.response?.data || {};
  const awbCode = String(awbData?.awb_code || '');
  const courierName = String(awbData?.courier_name || 'Shiprocket Courier');

  // 3. Schedule Pickup (best-effort)
  await fetch(`${SHIPROCKET_BASE}/courier/generate/pickup`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ shipment_id: [shipmentId] }),
    signal: AbortSignal.timeout(10000),
  }).catch(() => undefined);

  // 4. Generate Shipping Label PDF (best-effort)
  let labelUrl = '';
  try {
    const lblRes = await fetch(`${SHIPROCKET_BASE}/courier/generate/label`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ shipment_id: [shipmentId] }),
      signal: AbortSignal.timeout(10000),
    });
    const lblJson = await lblRes.json().catch(() => ({}));
    labelUrl = String(lblJson?.label_url || '');
  } catch {
    // ignore
  }

  return {
    shipmentId: String(shipmentId),
    shiprocketOrderId: String(shiprocketOrderId || ''),
    awbCode,
    courierName,
    labelUrl,
    trackingUrl: awbCode ? `https://shiprocket.co/tracking/${encodeURIComponent(awbCode)}` : '',
  };
}

export function mapShiprocketStatus(raw: string): string {
  const s = String(raw || '').trim().toUpperCase();
  if (s.includes('DELIVERED') && !s.includes('RTO')) return 'DELIVERED';
  if (s.includes('OUT FOR DELIVERY')) return 'OUT_FOR_DELIVERY';
  if (s.includes('PICKED UP') || s.includes('PICKUP')) return 'PICKED_UP';
  if (s.includes('TRANSIT') || s.includes('DISPATCH') || s.includes('SHIPPED')) return 'IN_TRANSIT';
  if (s.includes('RTO') || s.includes('RETURN')) return 'RETURNED';
  if (s.includes('CANCEL')) return 'CANCELLED';
  return 'IN_TRANSIT';
}
