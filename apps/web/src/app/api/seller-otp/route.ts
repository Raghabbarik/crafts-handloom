import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { checkRateLimit, redisDel, redisGet, redisSet } from '@/lib/redis';
import { safeEqual, sanitizeEmail } from '@/lib/security';
import { readSellers, sanitizeSeller, verifySellerPassword } from '@/lib/sellers-store';

export const dynamic = 'force-dynamic';

const OTP_TTL_SECONDS = 180; // 3 minutes

async function sendOtpEmail(email: string, otp: string) {
  const smtpUser = process.env.SMTP_USER || '';
  const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');

  if (!smtpUser || !smtpPass) {
    throw new Error('Email OTP service (SMTP_USER / SMTP_PASS) is not configured.');
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: smtpUser, pass: smtpPass },
  });

  await transporter.sendMail({
    from: `"KalaSetu Seller Security" <${smtpUser}>`,
    to: email,
    subject: `KalaSetu Seller Login OTP: ${otp}`,
    text: `Your KalaSetu Seller 2-Step Verification code is ${otp}. It expires in 3 minutes.`,
    html: `
      <div style="font-family:sans-serif;max-width:460px;padding:20px;border:1px solid #e7dccb;border-radius:12px;">
        <h2 style="color:#9C3D24;margin:0 0 8px;">KalaSetu Seller 2-Step Verification</h2>
        <p style="color:#241610;font-size:14px;">Your 6-digit seller login OTP (valid for <strong>3 minutes</strong>):</p>
        <div style="font-size:28px;font-weight:bold;letter-spacing:6px;padding:14px;background:#FDFBF2;border-radius:8px;text-align:center;color:#241610;">
          ${otp}
        </div>
      </div>
    `,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const email = sanitizeEmail(body.email);
    if (!email) {
      return NextResponse.json({ error: 'Valid seller email is required.' }, { status: 400 });
    }

    const otpKey = `otp:seller:${email}`;
    const attemptsKey = `otp:seller_attempts:${email}`;

    if (body.action === 'verify-password') {
      const password = String(body.password || '');
      const list = await readSellers();
      const seller = list.find((s) => s.email?.toLowerCase() === email);
      if (!seller) {
        return NextResponse.json({ error: 'No seller account found with this email.' }, { status: 404 });
      }
      if (seller.status !== 'VERIFIED') {
        return NextResponse.json(
          {
            error: `Admin approval required (${seller.status}). After KalaSetu Admin verifies your seller details, you will be able to sign in.`,
          },
          { status: 403 },
        );
      }
      if (!seller.passwordHash) {
        return NextResponse.json(
          { error: 'No password set for this seller email. Use Continue with Google or Forgot Password to set one.' },
          { status: 401 },
        );
      }
      if (!verifySellerPassword(password, seller.passwordHash)) {
        return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
      }
      // Fall through to send OTP
    }

    if (body.action === 'send' || body.action === 'verify-password') {
      const rl = await checkRateLimit(`rl:seller_otp:${email}`, 5, 180);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
          { status: 429 },
        );
      }

      await redisDel(otpKey);
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      await redisSet(otpKey, otp, OTP_TTL_SECONDS);

      try {
        await sendOtpEmail(email, otp);
      } catch (smtpErr: any) {
        return NextResponse.json(
          { error: `Failed to send OTP email: ${smtpErr?.message || 'SMTP error'}` },
          { status: 502 },
        );
      }

      return NextResponse.json({
        sent: true,
        expiresInSeconds: OTP_TTL_SECONDS,
        message: `6-digit OTP sent to ${email}. Valid for 3 minutes.`,
      });
    }

    if (body.action === 'verify') {
      const otp = String(body.otp || '').replace(/\D/g, '').slice(0, 6);
      const stored = await redisGet(otpKey);
      if (!stored) {
        return NextResponse.json(
          { error: 'OTP expired or not found. Please request a new OTP.' },
          { status: 400 },
        );
      }
      if (!safeEqual(stored, otp)) {
        const attempts = Number((await redisGet(attemptsKey)) || '0') + 1;
        if (attempts >= 5) {
          await redisDel(otpKey);
          await redisDel(attemptsKey);
          return NextResponse.json(
            { error: 'Too many wrong OTP attempts. OTP invalidated — request a new one.' },
            { status: 429 },
          );
        }
        await redisSet(attemptsKey, String(attempts), OTP_TTL_SECONDS);
        return NextResponse.json(
          { error: `Invalid OTP code (${5 - attempts} attempts remaining).` },
          { status: 401 },
        );
      }
      await redisDel(otpKey);
      await redisDel(attemptsKey);
      const list = await readSellers();
      const seller = list.find((s) => s.email?.toLowerCase() === email);
      return NextResponse.json({
        verified: true,
        seller: seller ? sanitizeSeller(seller) : null,
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Seller OTP failed' }, { status: 500 });
  }
}
