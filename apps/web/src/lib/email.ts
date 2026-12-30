import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import nodemailer, { type Transporter } from 'nodemailer';
import { resolveEmailSender } from '@/lib/email-senders-store';
import { redisGet } from '@/lib/redis';

let cachedRemoteLogo: { url: string; buffer: Buffer; expiresAt: number } | null = null;
async function getLiveEmailLogoBuffer(): Promise<Buffer | null> {
  try {
    const rawSettings = await redisGet('kalasetu:site_settings').catch(() => null);
    if (rawSettings) {
      const parsed = JSON.parse(rawSettings);
      const url = String(parsed?.logoUrl || parsed?.footer?.logoUrl || '').trim();
      if (url && /^https?:\/\//i.test(url) && !/\.svg(\?|$)/i.test(url)) {
        if (cachedRemoteLogo && cachedRemoteLogo.url === url && Date.now() < cachedRemoteLogo.expiresAt) {
          return cachedRemoteLogo.buffer;
        }
        const res = await fetch(url, { signal: AbortSignal.timeout(3000) }).catch(() => null);
        if (res && res.ok) {
          const buf = Buffer.from(await res.arrayBuffer());
          if (buf.length > 0 && buf.length < 1_500_000) {
            cachedRemoteLogo = { url, buffer: buf, expiresAt: Date.now() + 5 * 60_000 };
            return buf;
          }
        }
      }
    }
  } catch {
    // ignore
  }
  return getEmbeddedLogoBuffer();
}

let cachedLogoBuffer: Buffer | null | undefined;
function getEmbeddedLogoBuffer(): Buffer | null {
  if (cachedLogoBuffer !== undefined) return cachedLogoBuffer;
  const candidates = [
    path.join(process.cwd(), 'public', 'icons', 'kalasetu-logo.png'),
    path.join(process.cwd(), 'apps', 'web', 'public', 'icons', 'kalasetu-logo.png'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        cachedLogoBuffer = fs.readFileSync(p);
        return cachedLogoBuffer;
      }
    } catch {
      // ignore
    }
  }
  cachedLogoBuffer = null;
  return null;
}

const transporterPool = new Map<string, Transporter>();

export function getSmtpTransporter(override?: { email?: string; appPassword?: string }) {
  const smtpUser = (override?.email || process.env.SMTP_USER || 'artisanhand2026@gmail.com').trim();
  const smtpPass = (override?.appPassword || process.env.SMTP_PASS || '').replace(/\s+/g, '');
  if (!smtpPass) {
    throw new Error('SMTP_PASS (or a Company Sender App Password) is not configured.');
  }
  const cacheKey = `${smtpUser}:${smtpPass}`;
  const existing = transporterPool.get(cacheKey);
  if (existing) {
    return { transporter: existing, smtpUser };
  }
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    pool: true,
    maxConnections: 3,
    auth: { user: smtpUser, pass: smtpPass },
  });
  transporterPool.set(cacheKey, transporter);
  return { transporter, smtpUser };
}

export function getPublicAppUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_APP_URL || '').trim().replace(/\/$/, '');
  const vercelProd = (process.env.VERCEL_PROJECT_PRODUCTION_URL || '').trim();
  const vercelUrl = (process.env.VERCEL_URL || '').trim();
  if (
    configured &&
    !/yourproject\.vercel\.app/i.test(configured) &&
    !(process.env.VERCEL === '1' && /localhost|127\.0\.0\.1/i.test(configured))
  ) {
    return configured;
  }
  if (vercelProd) return `https://${vercelProd.replace(/^https?:\/\//, '')}`;
  if (vercelUrl) return `https://${vercelUrl.replace(/^https?:\/\//, '')}`;
  return 'https://odishacraftshandloom.vercel.app';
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
  senderId?: string;
  ctaText?: string;
  ctaHref?: string;
  isTransactional?: boolean;
}) {
  const resolvedSender = await resolveEmailSender(params.senderId).catch(() => null);
  const companyName = resolvedSender?.companyName || 'TruKala';
  const { transporter, smtpUser } = getSmtpTransporter(
    resolvedSender
      ? { email: resolvedSender.email, appPassword: resolvedSender.appPassword }
      : undefined,
  );
  const safeName = escapeHtml(params.recipientName?.trim() || 'Valued Member');
  const safeHeading = escapeHtml(params.heading);
  const safeCompany = escapeHtml(companyName);
  const domain = smtpUser.split('@')[1] || 'gmail.com';
  const msgId = `<${crypto.randomUUID()}@${domain}>`;
  const appUrl = getPublicAppUrl();
  const logoBuffer = await getLiveEmailLogoBuffer();
  const logoSrc = logoBuffer ? 'cid:trukala-logo' : `${appUrl}/icons/kalasetu-logo.png`;
  const rawImg = (params.imageUrl || '').trim();
  const safeImageUrl =
    rawImg && !/\.svg(\?|$)/i.test(rawImg)
      ? rawImg.startsWith('/')
        ? `${appUrl}${rawImg}`
        : rawImg
      : '';

  // Clean table-based HTML matching TruKala Maroon & Cream email templates
  const appDomainLabel = appUrl.replace(/^https?:\/\//, '');
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#F5EFE6;font-family:Arial,Helvetica,sans-serif;color:#241610;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#F5EFE6;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="580" cellspacing="0" cellpadding="0" border="0" style="max-width:580px;width:100%;background-color:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E2D5C3;">
          <!-- TruKala Cream Header -->
          <tr>
            <td align="center" style="background-color:#FBF6EA;padding:22px 24px 18px 24px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td align="center" style="padding-bottom:8px;">
                    <img src="${logoSrc}" alt="TruKala" width="52" height="52" style="display:block;border-radius:50%;border:2px solid #6E111B;" />
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-family:Georgia,'Times New Roman',serif;font-size:30px;font-weight:bold;color:#6E111B;line-height:1.05;letter-spacing:-0.5px;">
                    TruKala
                  </td>
                </tr>
                <tr>
                  <td align="center" style="font-size:10px;font-weight:bold;color:#6E111B;letter-spacing:1.6px;text-transform:uppercase;padding-top:6px;">
                    TRADITIONAL &amp; HANDMADE FROM ODISHA
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Maroon Divider Strip -->
          <tr>
            <td style="background-color:#6E111B;height:10px;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <!-- Main Body -->
          <tr>
            <td style="padding:28px 26px 24px 26px;background-color:#FFFFFF;">
              <h1 style="margin:0 0 12px 0;font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#6E111B;font-weight:bold;line-height:1.25;text-align:center;">${safeHeading}</h1>
              ${
                safeImageUrl
                  ? `<div style="margin:0 0 18px 0;border:1px solid #E7DCCB;border-radius:10px;overflow:hidden;background-color:#FBF6EA;">
                      <img src="${escapeHtml(safeImageUrl)}" alt="${safeHeading}" style="display:block;width:100%;max-height:280px;object-fit:cover;" />
                    </div>`
                  : ''
              }
              <div style="font-size:14px;line-height:1.65;color:#241610;">
                ${params.bodyHtml}
              </div>
              ${
                params.ctaText && params.ctaHref
                  ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin-top:20px;">
                      <tr>
                        <td align="center">
                          <a href="${escapeHtml(params.ctaHref)}" style="display:inline-block;padding:12px 28px;background-color:#6E111B;font-size:13px;font-weight:bold;color:#FFFFFF;text-decoration:none;border-radius:8px;">
                            ${escapeHtml(params.ctaText)}
                          </a>
                        </td>
                      </tr>
                    </table>`
                  : ''
              }
            </td>
          </tr>
          <!-- TruKala Maroon Footer -->
          <tr>
            <td align="center" style="padding:20px 24px 22px 24px;background-color:#6E111B;color:#FFFFFF;font-size:12px;line-height:1.6;">
              <div style="font-size:16px;font-weight:bold;color:#FFFFFF;">${safeCompany}</div>
              <div style="margin-top:4px;font-size:11px;color:#F5E6D3;">Traditional &amp; handmade from Odisha</div>
              ${
                params.isTransactional
                  ? ''
                  : `<div style="margin-top:6px;">
                <a href="${escapeHtml(appUrl)}" style="color:#FCD33A;font-size:12px;font-weight:bold;text-decoration:underline;">${escapeHtml(appDomainLabel)}</a>
              </div>
              <div style="margin-top:14px;margin-bottom:14px;">
                <a href="https://instagram.com/kalasetu.odisha" style="display:inline-block;margin:0 5px;padding:6px 10px;border-radius:6px;background-color:#8A1C28;color:#FFFFFF;font-size:11px;font-weight:bold;text-decoration:none;">Instagram</a>
                <a href="https://facebook.com/kalasetu.odisha" style="display:inline-block;margin:0 5px;padding:6px 10px;border-radius:6px;background-color:#8A1C28;color:#FFFFFF;font-size:11px;font-weight:bold;text-decoration:none;">Facebook</a>
                <a href="https://youtube.com/@kalasetu" style="display:inline-block;margin:0 5px;padding:6px 10px;border-radius:6px;background-color:#8A1C28;color:#FFFFFF;font-size:11px;font-weight:bold;text-decoration:none;">YouTube</a>
                <a href="https://wa.me/919000000000" style="display:inline-block;margin:0 5px;padding:6px 10px;border-radius:6px;background-color:#8A1C28;color:#FFFFFF;font-size:11px;font-weight:bold;text-decoration:none;">WhatsApp</a>
              </div>`
              }
              <div style="margin-top:8px;font-size:11px;color:#F5E6D3;">Bhubaneswar &mdash; 751001, Odisha, India</div>
              ${
                params.isTransactional
                  ? ''
                  : `<div style="margin-top:8px;font-size:11px;color:#F5E6D3;">
                <a href="${escapeHtml(appUrl)}/profile" style="color:#FFFFFF;text-decoration:underline;">Manage preferences</a>
                &nbsp;|&nbsp;
                <a href="${escapeHtml(appUrl)}/support" style="color:#FFFFFF;text-decoration:underline;">Support</a>
                &nbsp;|&nbsp;
                <a href="${escapeHtml(appUrl)}" style="color:#FFFFFF;text-decoration:underline;">View in browser</a>
              </div>`
              }
              <div style="margin-top:6px;font-size:10px;color:#E7C8C8;">Sent to ${safeName} (${escapeHtml(params.to)})</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const plainText = [
    `TruKala — Traditional & handmade from Odisha`,
    ``,
    `Hello ${params.recipientName?.trim() || 'Valued Member'},`,
    ``,
    params.heading,
    ``,
    params.bodyText,
    params.ctaText && params.ctaHref ? `\n${params.ctaText}: ${params.ctaHref}` : '',
    ``,
    `---`,
    `Sent exclusively to ${params.to} by TruKala · Bhubaneswar — 751001, Odisha, India.`,
    `If you did not request this email, you can safely ignore it.`,
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const headers: Record<string, string> = {};
  if (!params.isTransactional) {
    headers['List-Unsubscribe'] = `<mailto:${smtpUser}?subject=Unsubscribe>`;
  }

  await transporter.sendMail({
    from: `"${companyName}" <${smtpUser}>`,
    replyTo: smtpUser,
    to: params.to,
    subject: params.subject.replace(/[\r\n]+/g, ' ').trim(),
    messageId: msgId,
    text: plainText,
    html,
    headers,
    ...(logoBuffer
      ? {
          attachments: [
            {
              filename: 'trukala-logo.png',
              content: logoBuffer,
              cid: 'trukala-logo',
              contentDisposition: 'inline',
            },
          ],
        }
      : {}),
  });
}

export async function sendOtpEmail(params: {
  to: string;
  recipientName: string;
  otp: string;
  subject?: string;
  expiryMinutes?: number;
}) {
  const resolvedSender = await resolveEmailSender().catch(() => null);
  const companyName = resolvedSender?.companyName || 'TruKala';
  const { transporter, smtpUser } = getSmtpTransporter(
    resolvedSender
      ? { email: resolvedSender.email, appPassword: resolvedSender.appPassword }
      : undefined,
  );
  const cleanOtp = String(params.otp || '').replace(/\D/g, '');
  const mins = params.expiryMinutes ?? 3;
  const safeName = escapeHtml(params.recipientName?.trim() || 'there');
  const safeCompany = escapeHtml(companyName);
  const appUrl = getPublicAppUrl();
  const logoBuffer = await getLiveEmailLogoBuffer();
  const logoSrc = logoBuffer ? 'cid:trukala-logo' : `${appUrl}/icons/kalasetu-logo.png`;
  const domain = smtpUser.split('@')[1] || 'gmail.com';
  const msgId = `<${crypto.randomUUID()}@${domain}>`;
  const cleanSubject = (params.subject || `Verify your ${companyName} account`)
    .replace(/[\r\n]+/g, ' ')
    .trim();

  // Clean minimal Instagram-style OTP template with contiguous digits so Gmail displays
  // its native "Code Requested: [3][7][4][5][4][6] [Copy code]" card at the top of the email.
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(cleanSubject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FFFFFF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#262626;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FFFFFF;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="460" cellspacing="0" cellpadding="0" border="0" style="max-width:460px;width:100%;">
          <tr>
            <td style="padding-bottom:24px;">
              <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:10px;">
                    <img src="${logoSrc}" alt="${safeCompany}" width="32" height="32" style="display:block;border-radius:50%;border:1px solid #E5E7EB;" />
                  </td>
                  <td style="vertical-align:middle;padding-left:10px;border-left:1px solid #D1D5DB;font-family:Georgia,'Times New Roman',serif;font-size:20px;font-weight:bold;color:#111827;letter-spacing:-0.3px;">
                    ${safeCompany}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="font-size:15px;line-height:1.55;color:#262626;">
              <p style="margin:0 0 14px 0;">Hi ${safeName},</p>
              <p style="margin:0 0 14px 0;">Please use the following code to confirm your identity:</p>
              <p style="margin:8px 0 18px 0;font-size:30px;font-weight:600;color:#111827;letter-spacing:1px;">${escapeHtml(cleanOtp)}</p>
              <p style="margin:0 0 10px 0;font-size:13px;color:#6B7280;">This code expires in ${mins} minutes. Do not share it with anyone.</p>
              <p style="margin:0;font-size:13px;color:#6B7280;">If this wasn&rsquo;t you, you can safely ignore this email.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  const plainText = [
    `Hi ${params.recipientName?.trim() || 'there'},`,
    ``,
    `Please use the following code to confirm your identity:`,
    ``,
    `${cleanOtp}`,
    ``,
    `This code expires in ${mins} minutes. Do not share it with anyone.`,
    `If this wasn't you, you can safely ignore this email.`,
    ``,
    `— ${companyName}`,
  ].join('\n');

  await transporter.sendMail({
    from: `"${companyName}" <${smtpUser}>`,
    replyTo: smtpUser,
    to: params.to,
    subject: cleanSubject,
    messageId: msgId,
    text: plainText,
    html,
    ...(logoBuffer
      ? {
          attachments: [
            {
              filename: 'trukala-logo.png',
              content: logoBuffer,
              cid: 'trukala-logo',
              contentDisposition: 'inline',
            },
          ],
        }
      : {}),
  });
}

export async function sendWelcomeEmail(params: { to: string; recipientName: string }) {
  const appUrl = getPublicAppUrl();
  return sendBrandedEmail({
    to: params.to,
    recipientName: params.recipientName,
    subject: "Welcome to TruKala, you're in!",
    heading: "Welcome to TruKala, you're in!",
    bodyHtml: `
      <p style="text-align:center;margin:0 0 16px 0;color:#241610;">
        Your account is ready. Discover handmade products from the weavers, artisans and villages of Odisha, each one with a story behind it.
      </p>
    `,
    ctaText: 'Start exploring',
    ctaHref: `${appUrl}/explore`,
    bodyText: `Welcome to TruKala! Your account is ready. Start exploring handmade products from Odisha artisans at ${appUrl}/explore.`,
    isTransactional: true,
  });
}

export async function sendOrderConfirmationEmail(params: {
  to: string;
  recipientName: string;
  orderNumber: string;
  itemSummary: string;
  totalInr: number;
  deliveryAddress: string;
}) {
  const appUrl = getPublicAppUrl();
  return sendBrandedEmail({
    to: params.to,
    recipientName: params.recipientName,
    subject: `Your TruKala order ${params.orderNumber} is confirmed`,
    heading: 'Your order is confirmed',
    bodyHtml: `
      <p style="text-align:center;margin:0 0 16px 0;color:#241610;">
        Thank you for choosing handmade. We&rsquo;re getting your order ready.
      </p>
      <div style="background-color:#FBF4E4;border:1px solid #6E111B;border-radius:10px;padding:16px 18px;margin:0 0 14px 0;">
        <div style="font-size:11px;font-weight:bold;letter-spacing:1px;color:#6E111B;text-transform:uppercase;margin-bottom:10px;">ORDER SUMMARY</div>
        <div style="margin-bottom:6px;">Order number: <strong>${escapeHtml(params.orderNumber)}</strong></div>
        <div style="margin-bottom:6px;">Item: ${escapeHtml(params.itemSummary)}</div>
        <div style="margin-bottom:6px;"><strong>Total: &#8377;${Number(params.totalInr || 0).toLocaleString('en-IN')}</strong></div>
        <div>Delivery to: ${escapeHtml(params.deliveryAddress)}</div>
      </div>
      <p style="text-align:center;margin:0;font-size:12px;color:#6F5E53;">
        Every piece comes with its maker&rsquo;s story. We&rsquo;ll email you again when it ships.
      </p>
    `,
    ctaText: 'View my order',
    ctaHref: `${appUrl}/orders`,
    bodyText: `Your TruKala order ${params.orderNumber} is confirmed! Item: ${params.itemSummary}. Total: ₹${params.totalInr}. Delivery to: ${params.deliveryAddress}. View at ${appUrl}/orders.`,
    isTransactional: true,
  });
}

export async function sendSupportTicketEmail(params: {
  to: string;
  recipientName: string;
  ticketNumber: string;
  subject: string;
}) {
  const appUrl = getPublicAppUrl();
  return sendBrandedEmail({
    to: params.to,
    recipientName: params.recipientName,
    subject: `[${params.ticketNumber}] We received your TruKala support request`,
    heading: "We're here to help",
    bodyHtml: `
      <p style="text-align:center;margin:0 0 16px 0;color:#241610;">
        Thanks for reaching out to TruKala support. We&rsquo;ve received your message and our team will get back to you soon.
      </p>
      <div style="background-color:#FBF4E4;border:1px solid #6E111B;border-radius:10px;padding:16px 18px;margin:0 0 14px 0;">
        <div style="font-size:11px;font-weight:bold;letter-spacing:1px;color:#6E111B;text-transform:uppercase;margin-bottom:10px;">YOUR REQUEST</div>
        <div style="margin-bottom:6px;">Ticket: <strong>${escapeHtml(params.ticketNumber)}</strong></div>
        <div>Subject: ${escapeHtml(params.subject)}</div>
      </div>
      <p style="text-align:center;margin:0;font-size:12px;color:#6F5E53;">
        For order questions, please include your order number.
      </p>
    `,
    ctaText: 'Reply to support',
    ctaHref: `${appUrl}/support`,
    bodyText: `Thanks for contacting TruKala Support. Ticket: ${params.ticketNumber}. Subject: ${params.subject}. View status at ${appUrl}/support.`,
    isTransactional: true,
  });
}

export async function sendOfferCampaignEmail(params: {
  to: string;
  recipientName: string;
  offerHeadline: string;
  couponCode?: string;
  offerTerms?: string;
  ctaHref?: string;
  imageUrl?: string;
  senderId?: string;
  introText?: string;
}) {
  const appUrl = getPublicAppUrl();
  return sendBrandedEmail({
    to: params.to,
    recipientName: params.recipientName,
    subject: `${params.offerHeadline} — TruKala`,
    heading: 'A special offer, made by hand',
    imageUrl: params.imageUrl,
    senderId: params.senderId,
    bodyHtml: `
      <p style="text-align:center;margin:0 0 16px 0;color:#241610;">
        ${escapeHtml(params.introText || "Treat yourself to authentic handmade pieces from Odisha's artisans, now at a special price.")}
      </p>
      <div style="background-color:#FBF4E4;border:1px solid #6E111B;border-radius:10px;padding:18px 16px;text-align:center;margin:0 0 14px 0;">
        <div style="font-size:11px;font-weight:bold;letter-spacing:1.2px;color:#6E111B;text-transform:uppercase;">LIMITED-TIME OFFER</div>
        <div style="font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:bold;color:#6E111B;margin:8px 0;">${escapeHtml(params.offerHeadline)}</div>
        ${
          params.couponCode
            ? `<div style="font-size:13px;color:#241610;">Use code <strong>${escapeHtml(params.couponCode)}</strong> at checkout</div>`
            : ''
        }
      </div>
      ${
        params.offerTerms
          ? `<p style="text-align:center;margin:0;font-size:12px;color:#6F5E53;">Offer terms: ${escapeHtml(params.offerTerms)}</p>`
          : ''
      }
    `,
    ctaText: 'Shop the offer',
    ctaHref: params.ctaHref || `${appUrl}/explore`,
    bodyText: `${params.offerHeadline}. ${params.couponCode ? `Use code ${params.couponCode} at checkout. ` : ''}${params.offerTerms || ''} Shop at ${params.ctaHref || `${appUrl}/explore`}.`,
  });
}
