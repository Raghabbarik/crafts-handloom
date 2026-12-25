import { NextRequest, NextResponse } from 'next/server';
import { findAdminByCredentials, findAdminByEmail } from '@/lib/admin-accounts';
import { sendBrandedEmail } from '@/lib/email';
import { checkRateLimit, redisDel, redisGet, redisSet, redisTtl } from '@/lib/redis';
import {
  attachAdminSessionCookie,
  clearAdminSessionCookie,
  getAdminSession,
  isSecureRequest,
  safeEqual,
  sanitizeEmail,
  signAdminSession,
  signOtpChallenge,
  verifyOtpChallenge,
} from '@/lib/security';

export const dynamic = 'force-dynamic';

const OTP_COOKIE = 'ks_admin_otp';
const OTP_TTL_SECONDS = 180; // 3 minutes
const MAX_OTP_ATTEMPTS = 5;

export async function GET(req: NextRequest) {
  const session = getAdminSession(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, activeOtpTtl: 0 });
  }
  const ttl = await redisTtl(`otp:admin:${session.email.toLowerCase()}`);
  return NextResponse.json({
    authenticated: true,
    activeOtpTtl: ttl > 0 ? ttl : 0,
    admin: {
      id: session.id,
      name: session.name,
      email: session.email,
      roleLabel: session.roleLabel,
      isPrimary: session.isPrimary,
      allowedSections: session.allowedSections,
      role: session.isPrimary ? 'ADMIN' : 'SUB_ADMIN',
    },
  });
}

export async function DELETE(req: NextRequest) {
  const session = getAdminSession(req);
  if (session?.email) {
    const cleanEmail = session.email.toLowerCase();
    await redisDel(`otp:admin:${cleanEmail}`).catch(() => undefined);
    await redisDel(`otp:admin_attempts:${cleanEmail}`).catch(() => undefined);
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
  return clearAdminSessionCookie(res);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    if (body.action === 'expire') {
      const email = sanitizeEmail(body.email);
      if (email) {
        await redisDel(`otp:admin:${email}`).catch(() => undefined);
        await redisDel(`otp:admin_attempts:${email}`).catch(() => undefined);
      }
      const res = NextResponse.json({ expired: true, deleted: true });
      res.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
      return res;
    }

    if (body.action === 'send') {
      const email = sanitizeEmail(body.email);
      const password = String(body.password || '');

      if (!email || !password) {
        return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
      }

      // Rate-limit by email AND IP hash to stop brute-force password guessing
      const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local';
      const ipRl = await checkRateLimit(`rl:admin_login_ip:${ip}`, 12, 180);
      if (!ipRl.allowed) {
        return NextResponse.json(
          { error: `Too many login attempts. Try again in ${ipRl.retryAfterSeconds}s.` },
          { status: 429 },
        );
      }

      const matchedAdmin = await findAdminByCredentials(email, password);
      if (!matchedAdmin) {
        return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
      }

      const otpKey = `otp:admin:${matchedAdmin.email}`;
      const attemptsKey = `otp:admin_attempts:${matchedAdmin.email}`;
      const rl = await checkRateLimit(`rl:admin_otp:${matchedAdmin.email}`, 5, 180);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
          { status: 429 },
        );
      }

      await redisDel(otpKey);
      await redisDel(attemptsKey);
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      await redisSet(otpKey, otp, OTP_TTL_SECONDS);

      try {
        await sendBrandedEmail({
          to: matchedAdmin.email,
          recipientName: matchedAdmin.name,
          subject: `TruKala Admin Verification Code: ${otp}`,
          heading: 'Admin 2-Step Verification',
          bodyHtml: `
            <p>Use the 6-digit verification code below to sign in to the <strong>TruKala Admin Console</strong>. This code expires in <strong>3 minutes</strong>.</p>
            <div style="font-size:28px;font-weight:bold;letter-spacing:6px;padding:14px;background:#FDFBF2;border:1px solid #E7DCCB;border-radius:10px;text-align:center;color:#241610;margin:14px 0;">
              ${otp}
            </div>
          `,
          bodyText: `Your TruKala Admin 2-Step Verification code is ${otp}. It expires in 3 minutes.`,
          isTransactional: true,
        });
      } catch (smtpErr: any) {
        return NextResponse.json(
          {
            error: `Email delivery failed (${smtpErr?.message || 'SMTP error'}). Check SMTP_USER / SMTP_PASS in environment variables.`,
          },
          { status: 502 },
        );
      }

      const challengeToken = signOtpChallenge({
        purpose: 'admin',
        email: matchedAdmin.email,
        otp,
        ttlSeconds: OTP_TTL_SECONDS,
      });

      const res = NextResponse.json({
        sent: true,
        expiresInSeconds: OTP_TTL_SECONDS,
        message: `6-digit OTP sent to ${matchedAdmin.email}. Valid for 3 minutes.`,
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
      const email = sanitizeEmail(body.email);
      const otpInput = String(body.otp || '').replace(/\D/g, '').slice(0, 6);
      if (!email || otpInput.length !== 6) {
        return NextResponse.json({ error: 'Valid email and 6-digit OTP are required.' }, { status: 400 });
      }

      const otpKey = `otp:admin:${email}`;
      const attemptsKey = `otp:admin_attempts:${email}`;
      const storedOtp = await redisGet(otpKey);

      if (storedOtp) {
        if (!safeEqual(storedOtp, otpInput)) {
          const attempts = Number((await redisGet(attemptsKey)) || '0') + 1;
          if (attempts >= MAX_OTP_ATTEMPTS) {
            await redisDel(otpKey);
            await redisDel(attemptsKey);
            const failRes = NextResponse.json(
              { error: 'Too many wrong OTP attempts. OTP invalidated — please request a new one.' },
              { status: 429 },
            );
            failRes.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
            return failRes;
          }
          await redisSet(attemptsKey, String(attempts), OTP_TTL_SECONDS);
          return NextResponse.json(
            { error: `Incorrect OTP code (${MAX_OTP_ATTEMPTS - attempts} attempts remaining).` },
            { status: 401 },
          );
        }
      } else {
        // Serverless fallback: verify stateless HMAC-signed OTP challenge cookie
        const check = verifyOtpChallenge({
          token: request.cookies.get(OTP_COOKIE)?.value,
          purpose: 'admin',
          email,
          otp: otpInput,
        });
        if (check !== 'valid') {
          if (check === 'expired' || check === 'missing') {
            await redisDel(otpKey).catch(() => undefined);
            await redisDel(attemptsKey).catch(() => undefined);
          }
          const failRes = NextResponse.json(
            {
              error:
                check === 'invalid'
                  ? 'Incorrect OTP code. Please check your email and try again.'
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

      const matchedAdmin = await findAdminByEmail(email);
      if (!matchedAdmin) {
        return NextResponse.json({ error: 'Admin account not found.' }, { status: 403 });
      }

      const token = signAdminSession({
        id: matchedAdmin.id,
        name: matchedAdmin.name,
        email: matchedAdmin.email,
        roleLabel: matchedAdmin.roleLabel,
        isPrimary: matchedAdmin.isPrimary,
        allowedSections: matchedAdmin.allowedSections,
      });

      const res = NextResponse.json({
        ok: true,
        admin: {
          id: matchedAdmin.id,
          name: matchedAdmin.name,
          email: matchedAdmin.email,
          roleLabel: matchedAdmin.roleLabel,
          isPrimary: matchedAdmin.isPrimary,
          allowedSections: matchedAdmin.allowedSections,
          role: matchedAdmin.isPrimary ? 'ADMIN' : 'SUB_ADMIN',
        },
      });
      res.cookies.set(OTP_COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
      return attachAdminSessionCookie(res, token, request);
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to process Admin OTP request.' },
      { status: 500 },
    );
  }
}
