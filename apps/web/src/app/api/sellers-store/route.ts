import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import {
  hashSellerPassword,
  readSellers,
  sanitizeSeller,
  writeSellers,
} from '@/lib/sellers-store';

export const dynamic = 'force-dynamic';

async function sendActivationEmail(email: string, shopName: string, makerName: string) {
  const smtpUser = process.env.SMTP_USER || '';
  const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (!smtpUser || !smtpPass || !email) return;
  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: smtpUser, pass: smtpPass },
    });
    const loginUrl = `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3200'}/login`;
    await transporter.sendMail({
      from: `"KalaSetu Artisan Team" <${smtpUser}>`,
      to: email,
      subject: 'Your KalaSetu Seller Account is Activated!',
      text: `Namaste ${makerName || 'Artisan'}, your KalaSetu seller account (${shopName}) is now activated! Continue your journey and sign in with your email and password (or Continue with Google) at ${loginUrl}.`,
      html: `
        <div style="font-family:sans-serif;max-width:500px;padding:24px;border:1px solid #e7dccb;border-radius:14px;background:#FDFBF2;">
          <h2 style="color:#9C3D24;margin:0 0 10px;">Your Seller Account is Activated!</h2>
          <p style="color:#241610;font-size:14px;line-height:1.6;">
            Namaste <strong>${makerName || 'Artisan'}</strong>,<br/><br/>
            Your KalaSetu seller account for <strong>${shopName}</strong> has been verified and activated by our Admin team.
          </p>
          <p style="color:#241610;font-size:14px;line-height:1.6;">
            Continue your journey — sign in with your email and password (or Continue with Google) to access your Seller Dashboard and upload your crafts.
          </p>
          <a href="${loginUrl}" style="display:inline-block;margin-top:12px;padding:12px 22px;background:#9C3D24;color:#ffffff;text-decoration:none;border-radius:10px;font-weight:bold;font-size:13px;">
            Sign In to Seller Dashboard
          </a>
        </div>
      `,
    });
  } catch {
    // Do not fail approval if email fails
  }
}

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get('userId');
  const email = req.nextUrl.searchParams.get('email')?.toLowerCase();
  const list = await readSellers();
  if (userId || email) {
    const found = list.find(
      (s) =>
        (userId && s.userId === userId) ||
        (email && s.email?.toLowerCase() === email),
    );
    return NextResponse.json({ seller: found ? sanitizeSeller(found) : null });
  }
  return NextResponse.json({ sellers: list.map(sanitizeSeller) });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const list = await readSellers();
    const id = body.id || `seller-${Date.now()}`;
    const idx = list.findIndex(
      (s) =>
        s.id === id ||
        (body.userId && s.userId === body.userId) ||
        (body.email && s.email?.toLowerCase() === String(body.email).toLowerCase()),
    );

    const passwordHash = body.password
      ? hashSellerPassword(String(body.password))
      : idx >= 0
        ? list[idx].passwordHash
        : undefined;

    const record = {
      id: idx >= 0 ? list[idx].id : id,
      userId: body.userId || (idx >= 0 ? list[idx].userId : null),
      email: body.email || (idx >= 0 ? list[idx].email : ''),
      phone: body.phone || (idx >= 0 ? list[idx].phone : ''),
      shopName: body.shopName || 'KalaSetu Craft Shop',
      makerName: body.makerName || 'Artisan',
      bio: body.bio ?? (idx >= 0 ? list[idx].bio : ''),
      photoUrl: body.photoUrl ?? (idx >= 0 ? list[idx].photoUrl : ''),
      coverUrl: body.coverUrl ?? (idx >= 0 ? list[idx].coverUrl : ''),
      village: body.village || (idx >= 0 ? list[idx].village : 'Odisha'),
      district: body.district || (idx >= 0 ? list[idx].district : 'Khordha'),
      state: body.state || (idx >= 0 ? list[idx].state : 'Odisha'),
      pincode: body.pincode || (idx >= 0 ? list[idx].pincode : '751001'),
      craftCategory: body.craftCategory || (idx >= 0 ? list[idx].craftCategory : 'Handloom'),
      monthlyCapacity: body.monthlyCapacity ?? (idx >= 0 ? list[idx].monthlyCapacity : ''),
      priceRange: body.priceRange ?? (idx >= 0 ? list[idx].priceRange : ''),
      gstinOrEnrolment: body.gstinOrEnrolment || (idx >= 0 ? list[idx].gstinOrEnrolment : 'PENDING-ONBOARDING'),
      hasGstRegistration: Boolean(body.hasGstRegistration),
      bankAccountName: body.bankAccountName || (idx >= 0 ? list[idx].bankAccountName : 'Pending'),
      bankAccountNumber: body.bankAccountNumber || (idx >= 0 ? list[idx].bankAccountNumber : 'PENDING'),
      bankIfsc: body.bankIfsc || (idx >= 0 ? list[idx].bankIfsc : 'PENDING'),
      upiId: body.upiId ?? (idx >= 0 ? list[idx].upiId : ''),
      passbookUrl: body.passbookUrl ?? (idx >= 0 ? list[idx].passbookUrl : ''),
      status: body.status || (idx >= 0 ? list[idx].status : 'PENDING'),
      passwordHash,
      createdAt: idx >= 0 ? list[idx].createdAt : new Date().toISOString(),
    };

    if (idx >= 0) {
      list[idx] = { ...list[idx], ...record };
    } else {
      list.unshift(record);
    }
    await writeSellers(list);
    return NextResponse.json({ ok: true, seller: sanitizeSeller(record) });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to save seller' },
      { status: 500 },
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, userId, email, status, shopName, makerName } = body;
    const list = await readSellers();
    let updated: any = null;
    const next = list.map((s) => {
      const matches =
        (id && s.id === id) ||
        (userId && s.userId === userId) ||
        (email && s.email && s.email.toLowerCase() === String(email).toLowerCase());
      if (matches) {
        updated = { ...s, status, verifiedAt: new Date().toISOString() };
        return updated;
      }
      return s;
    });
    if (!updated && (id || userId || email)) {
      updated = {
        id: id || `seller-${Date.now()}`,
        userId: userId || null,
        email: email || '',
        shopName: shopName || 'KalaSetu Craft Shop',
        makerName: makerName || 'Artisan',
        status,
        verifiedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      next.unshift(updated);
    }
    await writeSellers(next);

    if (status === 'VERIFIED' && updated?.email) {
      await sendActivationEmail(updated.email, updated.shopName, updated.makerName);
    }

    return NextResponse.json({ ok: true, seller: updated ? sanitizeSeller(updated) : null });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to update seller' },
      { status: 500 },
    );
  }
}
