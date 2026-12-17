import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const lat = req.nextUrl.searchParams.get('lat');
  const lon = req.nextUrl.searchParams.get('lon');
  if (!lat || !lon || Number.isNaN(Number(lat)) || Number.isNaN(Number(lon))) {
    return NextResponse.json({ ok: false, error: 'Valid latitude and longitude are required' }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&addressdetails=1`,
      {
        signal: AbortSignal.timeout(8000),
        headers: {
          'User-Agent': 'KalaSetu-Odisha-Marketplace/1.0',
          Accept: 'application/json',
          'Accept-Language': 'en',
        },
      },
    );
    if (!res.ok) {
      return NextResponse.json({ ok: false, error: 'Location lookup failed' }, { status: 502 });
    }
    const data = await res.json();
    const addr = data?.address || {};

    const lineParts = [
      addr.house_number,
      addr.road || addr.street,
      addr.neighbourhood || addr.suburb || addr.hamlet,
    ].filter(Boolean);

    const city =
      addr.city ||
      addr.town ||
      addr.village ||
      addr.municipality ||
      addr.suburb ||
      '';

    let district = String(addr.state_district || addr.county || '')
      .replace(/\s+District$/i, '')
      .trim();
    let state = String(addr.state || '').trim();
    const pincode = String(addr.postcode || '').replace(/\D/g, '').slice(0, 6);

    // Enrich district/state from India Post if we got a 6-digit PIN
    if (/^\d{6}$/.test(pincode) && (!district || !state)) {
      try {
        const pinRes = await fetch(`https://api.postalpincode.in/pincode/${pincode}`, {
          signal: AbortSignal.timeout(4000),
        });
        if (pinRes.ok) {
          const pinJson = await pinRes.json();
          const po = pinJson?.[0]?.PostOffice?.[0];
          if (po) {
            if (!district && po.District) district = po.District;
            if (!state && po.State) state = po.State;
          }
        }
      } catch {
        // Ignore PIN enrichment failure
      }
    }

    return NextResponse.json({
      ok: true,
      addressLine: lineParts.join(', ') || data.display_name?.split(',').slice(0, 2).join(', ') || '',
      city,
      district,
      state,
      pincode,
      displayName: data.display_name || '',
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to reverse geocode location' },
      { status: 500 },
    );
  }
}
