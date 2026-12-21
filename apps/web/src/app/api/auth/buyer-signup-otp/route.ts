import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { readBuyers, upsertBuyerPassword } from '@/lib/buyers-store';
import { sendBrandedEmail } from '@/lib/email';
import { checkRateLimit, redisDel, redisGet, redisSet } from '@/lib/redis';
import {
  BUYER_SESSION_COOKIE,
  isSecureRequest,
  safeEqual,
  sanitizeEmail,
  signBuyerSession,
  signOtpChallenge,
  verifyOtpChallenge,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

const OTP_COOKIE = 'ks_buyer_signup_otp';
const OTP_TTL_SECONDS = 180; // 3 minutes
const MAX_ATTEMPTS = 5;

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key || url.includes('placeholder')) return null;
  return createClient(url, key);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const action = String(body.action || '');
    const email = sanitizeEmail(body.email);

    if (action === 'expire') {
      if (email) {
        await redisDel(`otp:buyer_signup:${email}`).catch(() => undefined);
        await redisDel(`otp:buyer_signup_attempts:${email}`).catch(() => undefined);
      }
      const res = NextResponse.json({ expired: true, deleted: true });
      res.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
      return res;
    }

    if (!email) {
      return NextResponse.json({ error: 'Valid email address is required.' }, { status: 400 });
    }

    const otpKey = `otp:buyer_signup:${email}`;
    const attemptsKey = `otp:buyer_signup_attempts:${email}`;

    if (action === 'send') {
      const name = String(body.name || '').trim().slice(0, 120);
      const phone = String(body.phone || '').replace(/[^\d+]/g, '').slice(0, 15);
      const password = String(body.password || '');

      if (!name || name.length < 2) {
        return NextResponse.json({ error: 'Please enter your full name.' }, { status: 400 });
      }
      if (phone.replace(/\D/g, '').length < 10) {
        return NextResponse.json(
          { error: 'Please enter a valid 10-digit phone number.' },
          { status: 400 },
        );
      }
      if (password.length < 6) {
        return NextResponse.json(
          { error: 'Password must be at least 6 characters.' },
          { status: 400 },
        );
      }

      const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
      const ipRl = await checkRateLimit(`rl:buyer_signup_ip:${ip}`, 10, 180);
      if (!ipRl.allowed) {
        return NextResponse.json(
          { error: `Too many requests. Try again in ${ipRl.retryAfterSeconds}s.` },
          { status: 429 },
        );
      }
      const rl = await checkRateLimit(`rl:buyer_signup:${email}`, 5, 180);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Please wait ${rl.retryAfterSeconds}s before requesting another OTP.` },
          { status: 429 },
        );
      }

      const existing = await readBuyers();
      if (existing.some((b) => b.email.toLowerCase() === email)) {
        return NextResponse.json(
          { error: 'An account with this email already exists. Please log in instead.' },
          { status: 409 },
        );
      }

      await redisDel(otpKey);
      await redisDel(attemptsKey);
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      await redisSet(otpKey, otp, OTP_TTL_SECONDS);

      try {
        await sendBrandedEmail({
          to: email,
          recipientName: name,
          subject: `KalaSetu Email Verification Code: ${otp}`,
          heading: 'Verify Your KalaSetu Account',
          bodyHtml: `
            <p>Namaste <strong>${name.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</strong>,</p>
            <p>Enter the 6-digit verification code below to finish creating your <strong>KalaSetu</strong> buyer account. This code expires in <strong>3 minutes</strong>.</p>
            <div style="font-size:30px;font-weight:bold;letter-spacing:8px;padding:16px;background:#FDFBF2;border:1px solid #E7DCCB;border-radius:10px;text-align:center;color:#241610;margin:14px 0;">
              ${otp}
            </div>
            <p style="font-size:12px;color:#6F5E53;">Do not share this code with anyone.</p>
          `,
          bodyText: `Your KalaSetu email verification OTP is ${otp}. It expires in 3 minutes. Do not share this code.`,
          isTransactional: true,
        });
      } catch (smtpErr: any) {
        return NextResponse.json(
          { error: `Failed to send OTP email: ${smtpErr?.message || 'SMTP error'}` },
          { status: 502 },
        );
      }

      const challengeToken = signOtpChallenge({
        purpose: 'buyer_signup',
        email,
        otp,
        ttlSeconds: OTP_TTL_SECONDS,
      });

      const res = NextResponse.json({
        sent: true,
        expiresInSeconds: OTP_TTL_SECONDS,
        message: `6-digit verification OTP sent to ${email}. Valid for 3 minutes.`,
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

    if (action === 'verify') {
      const otpInput = String(body.otp || '').replace(/\D/g, '').slice(0, 6);
      const name = String(body.name || '').trim().slice(0, 120);
      const phone = String(body.phone || '').replace(/[^\d+]/g, '').slice(0, 15);
      const password = String(body.password || '');

      if (otpInput.length !== 6) {
        return NextResponse.json({ error: 'Please enter the 6-digit OTP code.' }, { status: 400 });
      }
      if (!name || phone.replace(/\D/g, '').length < 10 || password.length < 6) {
        return NextResponse.json(
          { error: 'Name, valid phone number, and password (min 6 chars) are required.' },
          { status: 400 },
        );
      }

      const storedOtp = await redisGet(otpKey);
      if (storedOtp) {
        if (!safeEqual(storedOtp, otpInput)) {
          const attempts = Number((await redisGet(attemptsKey)) || '0') + 1;
          if (attempts >= MAX_ATTEMPTS) {
            await redisDel(otpKey);
            await redisDel(attemptsKey);
            const failRes = NextResponse.json(
              { error: 'Too many wrong OTP attempts. OTP deleted — please request a new one.' },
              { status: 429 },
            );
            failRes.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
            return failRes;
          }
          await redisSet(attemptsKey, String(attempts), OTP_TTL_SECONDS);
          return NextResponse.json(
            { error: `Invalid OTP code (${MAX_ATTEMPTS - attempts} attempts remaining).` },
            { status: 401 },
          );
        }
      } else {
        const check = verifyOtpChallenge({
          token: request.cookies.get(OTP_COOKIE)?.value,
          purpose: 'buyer_signup',
          email,
          otp: otpInput,
        });
        if (check !== 'valid') {
          if (check !== 'invalid') {
            await redisDel(otpKey).catch(() => undefined);
            await redisDel(attemptsKey).catch(() => undefined);
          }
          const failRes = NextResponse.json(
            {
              error:
                check === 'invalid'
                  ? 'Invalid OTP code. Please check your email and try again.'
                  : 'OTP expired after 3 minutes. Please request a new OTP.',
            },
            { status: 401 },
          );
          if (check !== 'invalid') {
            failRes.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
          }
          return failRes;
        }
      }

      await redisDel(otpKey);
      await redisDel(attemptsKey);

      const rec = await upsertBuyerPassword(email, password, name, phone);

      // Best-effort sync to Supabase profiles & Auth so buyer appears everywhere immediately
      const supabase = getSupabase();
      if (supabase) {
        try {
          if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
            const { data: createdAuth } = await supabase.auth.admin
              .createUser({
                email,
                password,
                email_confirm: true,
                user_metadata: { name, phone, role: 'BUYER' },
              })
              .catch(() => ({ data: null } as any));
            if (createdAuth?.user?.id) {
              await supabase.from('profiles').upsert({
                id: createdAuth.user.id,
                name,
                email,
                mobile: phone,
                role: 'BUYER',
              });
            }
          }
        } catch {
          // non-fatal; account is already stored in buyers-store
        }
      }

      const buyer = {
        id: rec.id,
        email: rec.email,
        name: rec.name,
        mobile: rec.mobile || phone,
        role: 'BUYER',
      };

      const res = NextResponse.json({
        ok: true,
        buyer,
        message: 'Email verified and buyer account created successfully!',
      });
      res.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
      res.cookies.set(BUYER_SESSION_COOKIE, signBuyerSession(rec.id), {
        httpOnly: true,
        sameSite: 'lax',
        secure: isSecureRequest(request),
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Buyer signup OTP failed' },
      { status: 500 },
    );
  }
}
