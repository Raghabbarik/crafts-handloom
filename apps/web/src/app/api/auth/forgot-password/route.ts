import { NextRequest, NextResponse } from 'next/server';
import { sendBrandedEmail } from '@/lib/email';
import { checkRateLimit, redisDel, redisGet, redisSet } from '@/lib/redis';
import {
  isSecureRequest,
  safeEqual,
  signOtpChallenge,
  signResetGrant,
  verifyOtpChallenge,
  verifyResetGrant,
} from '@/lib/security';
import { upsertBuyerPassword } from '@/lib/buyers-store';
import { hashSellerPassword, readSellers, writeSellers } from '@/lib/sellers-store';

export const dynamic = 'force-dynamic';

const OTP_COOKIE = 'ks_reset_otp';
const OTP_TTL_SECONDS = 180; // 3 minutes
const RESET_TOKEN_TTL_SECONDS = 300; // 5 minutes

async function sendResetOtpEmail(email: string, otp: string) {
  await sendBrandedEmail({
    to: email,
    recipientName: email.split('@')[0] || 'KalaSetu Member',
    subject: `Your KalaSetu Password Reset Code: ${otp}`,
    heading: 'Password Reset Verification',
    bodyHtml: `
      <p>Use this 6-digit verification code to reset your <strong>KalaSetu</strong> password. This code expires in <strong>3 minutes</strong>.</p>
      <div style="font-size:30px;font-weight:bold;letter-spacing:8px;padding:16px;background:#FDFBF2;border:1px solid #E7DCCB;border-radius:10px;text-align:center;color:#241610;margin:14px 0;">
        ${otp}
      </div>
      <p style="font-size:12px;color:#6F5E53;">If you did not request a password reset, please ignore this email.</p>
    `,
    bodyText: `Your KalaSetu password reset OTP is ${otp}. It expires in 3 minutes. If you did not request this, ignore this email.`,
    isTransactional: true,
  });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid email address is required.' }, { status: 400 });
    }

    const otpKey = `otp:reset:${email}`;
    const tokenKey = `reset_token:${email}`;

    if (body.action === 'send') {
      const rl = await checkRateLimit(`rl:reset_otp:${email}`, 5, 180);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Too many requests. Try again in ${rl.retryAfterSeconds}s.` },
          { status: 429 },
        );
      }

      await redisDel(otpKey);
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      await redisSet(otpKey, otp, OTP_TTL_SECONDS);

      try {
        await sendResetOtpEmail(email, otp);
      } catch (smtpErr: any) {
        return NextResponse.json(
          { error: `Failed to send OTP email: ${smtpErr?.message || 'SMTP error'}` },
          { status: 502 },
        );
      }

      const challengeToken = signOtpChallenge({
        purpose: 'reset',
        email,
        otp,
        ttlSeconds: OTP_TTL_SECONDS,
      });

      const res = NextResponse.json({
        sent: true,
        expiresInSeconds: OTP_TTL_SECONDS,
        message: `6-digit password reset OTP sent to ${email}. Valid for 3 minutes.`,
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
          return NextResponse.json({ error: 'Invalid OTP code. Please check and try again.' }, { status: 401 });
        }
      } else {
        const check = verifyOtpChallenge({
          token: request.cookies.get(OTP_COOKIE)?.value,
          purpose: 'reset',
          email,
          otp,
        });
        if (check !== 'valid') {
          return NextResponse.json(
            {
              error:
                check === 'invalid'
                  ? 'Invalid OTP code. Please check and try again.'
                  : 'OTP expired or not found. Please request a new OTP.',
            },
            { status: check === 'invalid' ? 401 : 400 },
          );
        }
      }
      await redisDel(otpKey);

      const resetToken = signResetGrant(email, RESET_TOKEN_TTL_SECONDS);
      await redisSet(tokenKey, resetToken, RESET_TOKEN_TTL_SECONDS);
      const res = NextResponse.json({ verified: true, resetToken });
      res.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
      return res;
    }

    if (body.action === 'reset') {
      const resetToken = String(body.resetToken || '');
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });
      }

      const storedToken = await redisGet(tokenKey);
      const tokenValid =
        (storedToken && safeEqual(storedToken, resetToken)) ||
        verifyResetGrant(resetToken, email);
      if (!tokenValid) {
        return NextResponse.json(
          { error: 'Reset session expired. Please verify OTP again.' },
          { status: 401 },
        );
      }
      await redisDel(tokenKey);

      const newHash = hashSellerPassword(newPassword);

      // Update seller password hash if this email belongs to a seller
      const sellers = await readSellers();
      let updatedSeller = false;
      const nextSellers = sellers.map((s) => {
        if (s.email?.toLowerCase() === email) {
          updatedSeller = true;
          return { ...s, passwordHash: newHash };
        }
        return s;
      });
      if (updatedSeller) {
        await writeSellers(nextSellers);
      }

      // Also persist buyer password in disk+Redis buyers-store for buyer login
      await upsertBuyerPassword(email, newPassword);

      return NextResponse.json({
        ok: true,
        message: 'Password updated successfully! You can now sign in with your new password.',
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Password reset failed' }, { status: 500 });
  }
}
