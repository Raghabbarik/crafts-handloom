import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import nodemailer, { type Transporter } from 'nodemailer';

let cachedTransporter: {
  user: string;
  pass: string;
  transporter: Transporter;
} | null = null;

export function getSmtpTransporter() {
  const smtpUser = (process.env.SMTP_USER || process.env.ADMIN_EMAIL || 'artisanhand2026@gmail.com').trim();
  const smtpPass = (process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (!smtpPass) {
    throw new Error('SMTP_PASS is not configured in environment variables.');
  }
  if (
    cachedTransporter &&
    cachedTransporter.user === smtpUser &&
    cachedTransporter.pass === smtpPass
  ) {
    return { transporter: cachedTransporter.transporter, smtpUser };
  }
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    pool: true,
    maxConnections: 3,
    auth: { user: smtpUser, pass: smtpPass },
  });
  cachedTransporter = { user: smtpUser, pass: smtpPass, transporter };
  return { transporter, smtpUser };
}

function loadInlineLogoAttachment(): { filename: string; content: Buffer; cid: string; contentType: string } | null {
  const candidates = [
    path.join(process.cwd(), 'public', 'icons', 'kalasetu-logo.png'),
    path.join(process.cwd(), 'apps', 'web', 'public', 'icons', 'kalasetu-logo.png'),
  ];
  for (const fp of candidates) {
    try {
      if (fs.existsSync(fp)) {
        return {
          filename: 'kalasetu-logo.png',
          content: fs.readFileSync(fp),
          cid: 'kalasetu-brand-logo',
          contentType: 'image/png',
        };
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export function getPublicAppUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/$/, '');
  const vercelProd = (process.env.VERCEL_PROJECT_PRODUCTION_URL || '').trim();
  const vercelUrl = (process.env.VERCEL_URL || '').trim();
  if (configured && !(process.env.VERCEL === '1' && /localhost|127\.0\.0\.1/i.test(configured))) {
    return configured;
  }
  if (vercelProd) return `https://${vercelProd.replace(/^https?:\/\//, '')}`;
  if (vercelUrl) return `https://${vercelUrl.replace(/^https?:\/\//, '')}`;
  return configured || 'https://odishacraftshandloom.vercel.app';
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendBrandedEmail(params: {
  to: string;
  recipientName: string;
  subject: string;
  heading: string;
  bodyHtml: string;
  bodyText: string;
  imageUrl?: string;
  ctaText?: string;
  ctaHref?: string;
  isTransactional?: boolean;
}) {
  const { transporter, smtpUser } = getSmtpTransporter();
  const safeName = escapeHtml(params.recipientName?.trim() || 'Valued Member');
  const safeHeading = escapeHtml(params.heading);
  const logoAttachment = loadInlineLogoAttachment();
  const domain = smtpUser.split('@')[1] || 'gmail.com';
  const msgId = `<${crypto.randomUUID()}@${domain}>`;
  const appUrl = getPublicAppUrl();
  const logoSrc = logoAttachment ? 'cid:kalasetu-brand-logo' : `${appUrl}/icons/kalasetu-logo.png`;
  const rawImg = (params.imageUrl || '').trim();
  const safeImageUrl =
    rawImg && !/\.svg(\?|$)/i.test(rawImg)
      ? rawImg.startsWith('/')
        ? `${appUrl}${rawImg}`
        : rawImg
      : '';

  // Clean table-based HTML matching KalaSetu website colors & bottom footer UI
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FDFBF2;font-family:Arial,Helvetica,sans-serif;color:#241610;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FDFBF2;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="580" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;width:100%;background-color:#FFFDF9;border:2px solid #241610;border-radius:16px;overflow:hidden;">
          <!-- Brand Header with PNG Logo & Name -->
          <tr>
            <td style="background-color:#241610;padding:18px 24px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:12px;">
                    <img src="${logoSrc}" alt="KalaSetu" width="44" height="44" style="display:block;border-radius:50%;border:2px solid #FCD33A;" />
                  </td>
                  <td style="vertical-align:middle;">
                    <div style="color:#FFFFFF;font-size:21px;font-weight:bold;line-height:1.1;letter-spacing:0.3px;">KalaSetu</div>
                    <div style="color:#FCD33A;font-size:11px;font-weight:bold;line-height:1.3;margin-top:2px;">Odisha Handloom &amp; Handicrafts &middot; Know the hands behind it.</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Website Yellow Accent Ribbon -->
          <tr>
            <td style="background-color:#FCD33A;padding:6px 24px;border-bottom:2px solid #241610;font-size:10px;font-weight:bold;color:#18181B;letter-spacing:0.8px;text-transform:uppercase;">
              100% Handmade &middot; Verified Making Stories &middot; Direct From Village Workshops
            </td>
          </tr>
          <!-- Main Body -->
          <tr>
            <td style="padding:26px 24px 22px 24px;background-color:#FFFDF9;">
              <p style="margin:0 0 10px 0;font-size:14px;color:#241610;">Hello <strong>${safeName}</strong>,</p>
              <h1 style="margin:0 0 14px 0;font-size:20px;color:#9C3D24;font-weight:bold;line-height:1.3;">${safeHeading}</h1>
              ${
                safeImageUrl
                  ? `<div style="margin:0 0 16px 0;border:1px solid #E7DCCB;border-radius:12px;overflow:hidden;background-color:#FAF5EC;">
                      <img src="${escapeHtml(safeImageUrl)}" alt="${safeHeading}" style="display:block;width:100%;max-height:300px;object-fit:cover;" />
                    </div>`
                  : ''
              }
              <div style="font-size:14px;line-height:1.65;color:#241610;">
                ${params.bodyHtml}
              </div>
              ${
                params.ctaText && params.ctaHref
                  ? `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin-top:22px;">
                      <tr>
                        <td style="border-radius:10px;background-color:#9C3D24;border:2px solid #241610;">
                          <a href="${escapeHtml(params.ctaHref)}" style="display:inline-block;padding:11px 22px;font-size:13px;font-weight:bold;color:#FFFFFF;text-decoration:none;border-radius:8px;">
                            ${escapeHtml(params.ctaText)}
                          </a>
                        </td>
                      </tr>
                    </table>`
                  : ''
              }
            </td>
          </tr>
          <!-- Bottom UI matching Website Footer -->
          <tr>
            <td style="padding:16px 24px 18px 24px;border-top:2px solid #241610;background-color:#241610;font-size:11px;line-height:1.6;color:#FDFBF2;">
              <div style="font-weight:bold;color:#FCD33A;">KalaSetu &mdash; Know the hands behind it.</div>
              <div style="margin-top:2px;color:#E7DCCB;">Sent to <strong>${safeName}</strong> (${escapeHtml(params.to)})</div>
              <div style="margin-top:4px;color:#D6CCC0;">Bhubaneswar &mdash; 751001, Odisha, India &middot; Reply directly to this email if you need help.</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const plainText = [
    `KalaSetu — Know the hands behind it.`,
    ``,
    `Hello ${params.recipientName?.trim() || 'Valued Member'},`,
    ``,
    params.heading,
    ``,
    params.bodyText,
    params.ctaText && params.ctaHref ? `\n${params.ctaText}: ${params.ctaHref}` : '',
    ``,
    `---`,
    `Sent exclusively to ${params.to} by KalaSetu · Bhubaneswar, Odisha, India.`,
    `If you did not request this email, you can safely ignore it.`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const headers: Record<string, string> = {
    'List-Unsubscribe': `<mailto:${smtpUser}?subject=Unsubscribe>`,
  };

  await transporter.sendMail({
    from: `"KalaSetu" <${smtpUser}>`,
    sender: smtpUser,
    replyTo: `"KalaSetu Support" <${smtpUser}>`,
    to: params.to,
    subject: params.subject.replace(/[\r\n]+/g, ' ').trim(),
    messageId: msgId,
    text: plainText,
    html,
    headers,
    ...(logoAttachment ? { attachments: [logoAttachment] } : {}),
  });
}
