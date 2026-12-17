import { NextRequest, NextResponse } from 'next/server';

const ODISHA_PIN3: Record<string, { district: string; city?: string }> = {
  '751': { district: 'Khordha', city: 'Bhubaneswar' },
  '752': { district: 'Puri', city: 'Puri' },
  '753': { district: 'Cuttack', city: 'Cuttack' },
  '754': { district: 'Kendrapara' },
  '755': { district: 'Jajpur' },
  '756': { district: 'Balasore', city: 'Balasore' },
  '757': { district: 'Mayurbhanj', city: 'Baripada' },
  '758': { district: 'Kendujhar' },
  '759': { district: 'Dhenkanal' },
  '760': { district: 'Ganjam', city: 'Brahmapur' },
  '761': { district: 'Ganjam' },
  '762': { district: 'Kandhamal' },
  '763': { district: 'Koraput' },
  '764': { district: 'Koraput' },
  '765': { district: 'Rayagada' },
  '766': { district: 'Kalahandi' },
  '767': { district: 'Balangir' },
  '768': { district: 'Bargarh' },
  '769': { district: 'Sundargarh', city: 'Rourkela' },
  '770': { district: 'Sundargarh' },
};

const STATE_PIN2: Record<string, string> = {
  '11': 'Delhi',
  '12': 'Haryana', '13': 'Haryana',
  '14': 'Punjab', '15': 'Punjab', '16': 'Chandigarh',
  '17': 'Himachal Pradesh',
  '18': 'Jammu and Kashmir', '19': 'Jammu and Kashmir',
  '20': 'Uttar Pradesh', '21': 'Uttar Pradesh', '22': 'Uttar Pradesh', '23': 'Uttar Pradesh',
  '24': 'Uttarakhand', '25': 'Uttar Pradesh', '26': 'Uttarakhand', '27': 'Uttar Pradesh', '28': 'Uttar Pradesh',
  '30': 'Rajasthan', '31': 'Rajasthan', '32': 'Rajasthan', '33': 'Rajasthan', '34': 'Rajasthan',
  '36': 'Gujarat', '37': 'Gujarat', '38': 'Gujarat', '39': 'Gujarat',
  '40': 'Maharashtra', '41': 'Maharashtra', '42': 'Maharashtra', '43': 'Maharashtra', '44': 'Maharashtra',
  '45': 'Madhya Pradesh', '46': 'Madhya Pradesh', '47': 'Madhya Pradesh', '48': 'Madhya Pradesh',
  '49': 'Chhattisgarh',
  '50': 'Telangana',
  '51': 'Andhra Pradesh', '52': 'Andhra Pradesh', '53': 'Andhra Pradesh',
  '56': 'Karnataka', '57': 'Karnataka', '58': 'Karnataka', '59': 'Karnataka',
  '60': 'Tamil Nadu', '61': 'Tamil Nadu', '62': 'Tamil Nadu', '63': 'Tamil Nadu', '64': 'Tamil Nadu',
  '67': 'Kerala', '68': 'Kerala', '69': 'Kerala',
  '70': 'West Bengal', '71': 'West Bengal', '72': 'West Bengal', '73': 'West Bengal', '74': 'West Bengal',
  '75': 'Odisha', '76': 'Odisha', '77': 'Odisha',
  '78': 'Assam',
  '79': 'Meghalaya',
  '80': 'Bihar', '81': 'Bihar', '82': 'Jharkhand', '83': 'Jharkhand', '84': 'Bihar', '85': 'Bihar',
};

export async function GET(req: NextRequest) {
  const pin = (req.nextUrl.searchParams.get('pin') || '').trim();
  if (!/^\d{6}$/.test(pin)) {
    return NextResponse.json({ ok: false, error: 'Enter a valid 6-digit PIN code' }, { status: 400 });
  }

  // 1. Try India Post API
  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      signal: AbortSignal.timeout(3500),
      headers: { Accept: 'application/json' },
    });
    if (res.ok) {
      const payload = await res.json();
      const first = Array.isArray(payload) ? payload[0] : null;
      if (first?.Status === 'Success' && Array.isArray(first.PostOffice) && first.PostOffice.length > 0) {
        const po = first.PostOffice[0];
        return NextResponse.json({
          ok: true,
          pincode: pin,
          state: po.State || '',
          district: po.District || '',
          city: po.Block && po.Block !== 'NA' ? po.Block : po.Taluk && po.Taluk !== 'NA' ? po.Taluk : po.Name || '',
          postOffice: po.Name || '',
        });
      }
    }
  } catch {
    // Fallback to Nominatim below
  }

  // 2. Fallback: OpenStreetMap Nominatim postalcode search
  try {
    const nomRes = await fetch(
      `https://nominatim.openstreetmap.org/search?postalcode=${encodeURIComponent(pin)}&country=India&format=jsonv2&addressdetails=1&limit=1`,
      {
        signal: AbortSignal.timeout(6000),
        headers: {
          'User-Agent': 'KalaSetu-Odisha-Marketplace/1.0',
          Accept: 'application/json',
          'Accept-Language': 'en',
        },
      },
    );
    if (nomRes.ok) {
      const results = await nomRes.json();
      const first = Array.isArray(results) ? results[0] : null;
      const addr = first?.address;
      if (addr && (addr.state || addr.state_district || addr.county)) {
        const district = String(addr.state_district || addr.county || '')
          .replace(/\s+District$/i, '')
          .trim();
        const city = addr.city || addr.town || addr.village || addr.suburb || '';
        return NextResponse.json({
          ok: true,
          pincode: pin,
          state: addr.state || STATE_PIN2[pin.slice(0, 2)] || '',
          district,
          city,
        });
      }
    }
  } catch {
    // Fallback to prefix map below
  }

  // 3. Fallback: Indian PIN prefix lookup
  const od = ODISHA_PIN3[pin.slice(0, 3)];
  if (od) {
    return NextResponse.json({
      ok: true,
      pincode: pin,
      state: 'Odisha',
      district: od.district,
      city: od.city || '',
    });
  }
  const st = STATE_PIN2[pin.slice(0, 2)];
  if (st) {
    return NextResponse.json({
      ok: true,
      pincode: pin,
      state: st,
      district: '',
      city: '',
    });
  }

  return NextResponse.json({ ok: false, error: 'PIN code not found' }, { status: 404 });
}
