import nodemailer from 'nodemailer';

export function getSmtpTransporter() {
  const smtpUser = process.env.SMTP_USER || process.env.ADMIN_EMAIL || 'artisanhand2026@gmail.com';
  const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (!smtpPass) {
    throw new Error('SMTP_PASS is not configured in environment variables.');
  }
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: smtpUser, pass: smtpPass },
  });
  return { transporter, smtpUser };
}

export async function sendBrandedEmail(params: {
  to: string;
  recipientName: string;
  subject: string;
  heading: string;
  bodyHtml: string;
  bodyText: string;
  ctaText?: string;
  ctaHref?: string;
}) {
  const { transporter, smtpUser } = getSmtpTransporter();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://kalasetu.vercel.app';
  const safeName = params.recipientName?.trim() || 'Valued Member';

  const html = `
    <div style="font-family:Arial,Helvetica,sans-serif;background:#FDFBF2;padding:24px;color:#241610;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #E7DCCB;border-radius:16px;overflow:hidden;">
        <div style="background:#241610;padding:16px 24px;display:flex;align-items:center;gap:12px;">
          <img src="${appUrl}/icons/icon-192.svg" alt="KalaSetu Logo" width="36" height="36" style="border-radius:50%;border:1px solid #C98A1E;display:inline-block;vertical-align:middle;" />
          <div style="display:inline-block;vertical-align:middle;margin-left:10px;">
            <div style="color:#ffffff;font-size:18px;font-weight:bold;letter-spacing:0.3px;">KalaSetu</div>
            <div style="color:#FDE047;font-size:11px;">Know the hands behind it.</div>
          </div>
        </div>
        <div style="padding:24px;">
          <p style="margin:0 0 12px;font-size:14px;color:#241610;">Hello <strong>${safeName}</strong>,</p>
          <h2 style="margin:0 0 12px;font-size:18px;color:#9C3D24;">${params.heading}</h2>
          <div style="font-size:14px;line-height:1.6;color:#4A382E;">
            ${params.bodyHtml}
          </div>
          ${
            params.ctaText && params.ctaHref
              ? `<div style="margin-top:20px;"><a href="${params.ctaHref}" style="display:inline-block;padding:10px 20px;background:#9C3D24;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;font-size:13px;">${params.ctaText}</a></div>`
              : ''
          }
          <hr style="border:none;border-top:1px solid #F2E8D9;margin:22px 0 14px;" />
          <p style="margin:0;font-size:11px;color:#6F5E53;">
            Sent exclusively to ${safeName} (${params.to}) by KalaSetu · Odisha Handloom &amp; Handicrafts Marketplace.
          </p>
        </div>
      </div>
    </div>
  `;

  await transporter.sendMail({
    from: `"KalaSetu — Know the hands behind it." <${smtpUser}>`,
    replyTo: smtpUser,
    to: params.to,
    subject: params.subject,
    text: `Hello ${safeName},\n\n${params.bodyText}\n\n— KalaSetu (Know the hands behind it.)`,
    html,
  });
}
