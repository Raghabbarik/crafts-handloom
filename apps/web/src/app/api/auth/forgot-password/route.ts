import crypto from 'crypto';
import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { checkRateLimit, redisDel, redisGet, redisSet } from '@/lib/redis';
import { upsertBuyerPassword } from '@/lib/buyers-store';
import { hashSellerPassword, readSellers, writeSellers } from '@/lib/sellers-store';

export const dynamic = 'force-dynamic';

const OTP_TTL_SECONDS = 180; // 3 minutes
const RESET_TOKEN_TTL_SECONDS = 300; // 5 minutes

async function sendResetOtpEmail(email: string, otp: string) {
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
    from: `"KalaSetu Security" <${smtpUser}>`,
    to: email,
    subject: `KalaSetu Password Reset OTP: ${otp}`,
    text: `Your KalaSetu password reset OTP is ${otp}. It expires in 3 minutes.`,
    html: `
      <div style="font-family:sans-serif;max-width:460px;padding:20px;border:1px solid #e7dccb;border-radius:12px;">
        <h2 style="color:#9C3D24;margin:0 0 8px;">KalaSetu Password Reset</h2>
        <p style="color:#241610;font-size:14px;">Use this 6-digit OTP to reset your password (valid for <strong>3 minutes</strong>):</p>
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

      return NextResponse.json({
        sent: true,
        expiresInSeconds: OTP_TTL_SECONDS,
        message: `6-digit password reset OTP sent to ${email}. Valid for 3 minutes.`,
      });
    }

    if (body.action === 'verify') {
      const otp = String(body.otp || '').trim();
      const stored = await redisGet(otpKey);
      if (!stored) {
        return NextResponse.json(
          { error: 'OTP expired or not found. Please request a new OTP.' },
          { status: 400 },
        );
      }
      if (stored !== otp) {
        return NextResponse.json({ error: 'Invalid OTP code. Please check and try again.' }, { status: 401 });
      }
      await redisDel(otpKey);

      const resetToken = crypto.randomBytes(24).toString('hex');
      await redisSet(tokenKey, resetToken, RESET_TOKEN_TTL_SECONDS);
      return NextResponse.json({ verified: true, resetToken });
    }

    if (body.action === 'reset') {
      const resetToken = String(body.resetToken || '');
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 6) {
        return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });
      }

      const storedToken = await redisGet(tokenKey);
      if (!storedToken || storedToken !== resetToken) {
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
