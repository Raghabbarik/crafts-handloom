import { NextRequest, NextResponse } from 'next/server';
import { sendBrandedEmail } from '@/lib/email';
import { checkRateLimit, redisDel, redisGet, redisSet } from '@/lib/redis';
import {
  isSecureRequest,
  safeEqual,
  sanitizeEmail,
  signOtpChallenge,
  verifyOtpChallenge,
} from '@/lib/security';
import { readSellers, sanitizeSeller, verifySellerPassword } from '@/lib/sellers-store';

export const dynamic = 'force-dynamic';

const OTP_COOKIE = 'ks_seller_otp';
const OTP_TTL_SECONDS = 180; // 3 minutes

async function sendOtpEmail(email: string, otp: string, recipientName = 'KalaSetu Seller') {
  await sendBrandedEmail({
    to: email,
    recipientName,
    subject: `Your KalaSetu Seller Verification Code: ${otp}`,
    heading: 'Seller 2-Step Verification',
    bodyHtml: `
      <p>Use the 6-digit verification code below to sign in to your <strong>KalaSetu Seller Dashboard</strong>. This code expires in <strong>3 minutes</strong>.</p>
      <div style="font-size:30px;font-weight:bold;letter-spacing:8px;padding:16px;background:#FDFBF2;border:1px solid #E7DCCB;border-radius:10px;text-align:center;color:#241610;margin:14px 0;">
        ${otp}
      </div>
      <p style="font-size:12px;color:#6F5E53;">Do not share this code with anyone.</p>
    `,
    bodyText: `Your KalaSetu Seller 2-Step Verification code is ${otp}. It expires in 3 minutes. Do not share this code with anyone.`,
    isTransactional: true,
  });
}

export async function POST(request: NextRequest) {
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

      const challengeToken = signOtpChallenge({
        purpose: 'seller',
        email,
        otp,
        ttlSeconds: OTP_TTL_SECONDS,
      });

      const res = NextResponse.json({
        sent: true,
        expiresInSeconds: OTP_TTL_SECONDS,
        message: `6-digit OTP sent to ${email}. Valid for 3 minutes.`,
      });
      res.cookies.set(OTP_COOKIE, challengeToken, {
        httpOnly: true,
        sameSite: 'lax',
        secure: isSecureRequest(request),
        path: '/',
        maxAge: OTP_TTL_SECONDS,
      });
      return res;
    }

    if (body.action === 'verify') {
      const otp = String(body.otp || '').replace(/\D/g, '').slice(0, 6);
      const stored = await redisGet(otpKey);
      if (stored) {
        if (!safeEqual(stored, otp)) {
          const attempts = Number((await redisGet(attemptsKey)) || '0') + 1;
          if (attempts >= 5) {
            await redisDel(otpKey);
            await redisDel(attemptsKey);
            const failRes = NextResponse.json(
              { error: 'Too many wrong OTP attempts. OTP invalidated — request a new one.' },
              { status: 429 },
            );
            failRes.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
            return failRes;
          }
          await redisSet(attemptsKey, String(attempts), OTP_TTL_SECONDS);
          return NextResponse.json(
            { error: `Invalid OTP code (${5 - attempts} attempts remaining).` },
            { status: 401 },
          );
        }
      } else {
        const check = verifyOtpChallenge({
          token: request.cookies.get(OTP_COOKIE)?.value,
          purpose: 'seller',
          email,
          otp,
        });
        if (check !== 'valid') {
          return NextResponse.json(
            {
              error:
                check === 'invalid'
                  ? 'Invalid OTP code. Please check your email and try again.'
                  : 'OTP expired or not found. Please request a new OTP.',
            },
            { status: check === 'invalid' ? 401 : 400 },
          );
        }
      }
      await redisDel(otpKey);
      await redisDel(attemptsKey);
      const list = await readSellers();
      const seller = list.find((s) => s.email?.toLowerCase() === email);
      const res = NextResponse.json({
        verified: true,
        seller: seller ? sanitizeSeller(seller) : null,
      });
      res.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
      return res;
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Seller OTP failed' }, { status: 500 });
  }
}
