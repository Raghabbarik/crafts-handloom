import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { verifyBuyerLogin } from '@/lib/buyers-store';
import { checkRateLimit, redisDel, redisGet, redisSet, redisTtl } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const OTP_TTL_SECONDS = 180; // 3 minutes

export async function GET() {
  const adminEmail = process.env.ADMIN_EMAIL || 'rraghabbarik@gmail.com';
  const ttl = await redisTtl(`otp:admin:${adminEmail.toLowerCase()}`);
  return NextResponse.json({
    email: adminEmail,
    activeOtpTtl: ttl > 0 ? ttl : 0,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const adminEmail = (process.env.ADMIN_EMAIL || 'rraghabbarik@gmail.com').trim().toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD || 'Raghab@2062';
    const otpKey = `otp:admin:${adminEmail}`;

    if (body.action === 'send') {
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');

      const validPassword =
        password === adminPassword || Boolean(await verifyBuyerLogin(email, password));
      if (email !== adminEmail || !validPassword) {
        return NextResponse.json({ error: 'Invalid Admin email or password.' }, { status: 401 });
      }

      const rl = await checkRateLimit(`rl:admin_otp:${adminEmail}`, 5, 180);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
          { status: 429 },
        );
      }

      await redisDel(otpKey);
      const otp = String(Math.floor(100000 + Math.random() * 900000));
      await redisSet(otpKey, otp, OTP_TTL_SECONDS);

      const smtpUser = process.env.SMTP_USER || adminEmail;
      const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');

      if (!smtpPass) {
        return NextResponse.json(
          { error: 'SMTP_PASS is not configured in apps/web/.env.local.' },
          { status: 500 },
        );
      }

      try {
        const transporter = nodemailer.createTransport({
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          auth: { user: smtpUser, pass: smtpPass },
        });

        await transporter.sendMail({
          from: `"KalaSetu Admin Security" <${smtpUser}>`,
          to: adminEmail,
          subject: `KalaSetu Admin OTP: ${otp}`,
          text: `Your KalaSetu Admin 2-Step Verification code is ${otp}. It expires in 3 minutes.`,
          html: `
            <div style="font-family:sans-serif;max-width:460px;padding:20px;border:1px solid #e7dccb;border-radius:12px;">
              <h2 style="color:#9C3D24;margin:0 0 8px;">KalaSetu Admin 2-Step Verification</h2>
              <p style="color:#241610;font-size:14px;">Your 6-digit verification code (valid for <strong>3 minutes</strong>):</p>
              <div style="font-size:28px;font-weight:bold;letter-spacing:6px;padding:14px;background:#FDFBF2;border-radius:8px;text-align:center;color:#241610;">
                ${otp}
              </div>
            </div>
          `,
        });
      } catch (smtpErr: any) {
        return NextResponse.json(
          {
            error: `Gmail SMTP rejected SMTP_PASS (${smtpErr?.message || '535 BadCredentials'}). Generate a fresh 16-char Google App Password at myaccount.google.com/apppasswords for ${smtpUser} and update SMTP_PASS in apps/web/.env.local.`,
          },
          { status: 502 },
        );
      }

      return NextResponse.json({
        sent: true,
        expiresInSeconds: OTP_TTL_SECONDS,
        message: `6-digit OTP sent to ${adminEmail}. Valid for 3 minutes.`,
      });
    }

    if (body.action === 'verify') {
      const otpInput = String(body.otp || '').trim();
      const storedOtp = await redisGet(otpKey);

      if (!storedOtp) {
        return NextResponse.json(
          { error: 'OTP expired after 3 minutes. Please request a new OTP.' },
          { status: 401 },
        );
      }

      if (storedOtp !== otpInput) {
        return NextResponse.json({ error: 'Incorrect OTP code.' }, { status: 401 });
      }

      await redisDel(otpKey);
      return NextResponse.json({
        ok: true,
        admin: {
          id: 'admin-rraghab',
          name: 'Raghab Barik (Admin)',
          email: adminEmail,
          role: 'ADMIN',
        },
      });
    }

    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Failed to process Admin OTP request.' },
      { status: 500 },
    );
  }
}
