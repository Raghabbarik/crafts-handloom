import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';

export const ADMIN_SESSION_COOKIE = 'ks_admin_sess';
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'avif',
]);

export interface AdminSessionPayload {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  isPrimary: boolean;
  allowedSections: string[];
  exp: number;
}

function getSessionSecret(): string {
  const secret =
    process.env.ADMIN_OTP_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    '';
  if (secret && secret.length >= 16) return secret;
  // Deterministic process-local fallback derived from ADMIN_PASSWORD if env secret not set
  return crypto
    .createHash('sha256')
    .update(`kalasetu-admin:${process.env.ADMIN_PASSWORD || 'local-dev-only'}`)
    .digest('hex');
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(String(a), 'utf8');
  const bb = Buffer.from(String(b), 'utf8');
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/** Length-bounded email sanitizer (prevents ReDoS on crafted long strings). */
export function sanitizeEmail(raw: unknown): string {
  const s = String(raw || '').trim().toLowerCase();
  if (!s || s.length > 254) return '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return '';
  return s;
}

/** Removes prototype-pollution keys (__proto__, constructor, prototype) from untrusted JSON objects. */
export function stripDangerousKeys<T>(input: T): T {
  if (!input || typeof input !== 'object') return input;
  if (Array.isArray(input)) {
    return input.map((item) => stripDangerousKeys(item)) as unknown as T;
  }
  const clean: Record<string, any> = Object.create(null);
  for (const [k, v] of Object.entries(input as Record<string, any>)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    clean[k] = stripDangerousKeys(v);
  }
  return clean as T;
}

/** Validates uploaded image file type, extension, and size (prevents path traversal & disguised executables). */
export function validateImageUpload(file: File): { ok: true; ext: string } | { ok: false; error: string } {
  if (!file || typeof file.size !== 'number' || file.size <= 0) {
    return { ok: false, error: 'Empty or invalid file.' };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return { ok: false, error: 'File exceeds maximum allowed size of 10 MB.' };
  }
  const rawType = String(file.type || '').toLowerCase();
  if (!rawType.startsWith('image/') || rawType.includes('svg')) {
    return { ok: false, error: 'Only PNG, JPG, WEBP, GIF, or AVIF images are allowed.' };
  }
  const baseName = String(file.name || '').split(/[/\\]/).pop() || '';
  const rawExt = (baseName.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ext = ALLOWED_IMAGE_EXTENSIONS.has(rawExt) ? rawExt : rawType.includes('png') ? 'png' : rawType.includes('webp') ? 'webp' : 'jpg';
  return { ok: true, ext };
}

/** Rejects path traversal attempts (.. or leading slashes) in storage paths. */
export function isSafeStoragePath(p: string): boolean {
  if (!p) return true;
  if (p.includes('..') || p.includes('\\') || p.startsWith('/')) return false;
  return /^[a-z0-9/_.-]+$/i.test(p);
}

export function signAdminSession(payload: Omit<AdminSessionPayload, 'exp'>): string {
  const full: AdminSessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12h max server-side TTL (browser also clears session cookie on close)
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyAdminSessionToken(token?: string | null): AdminSessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  if (!safeEqual(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminSessionPayload;
    if (!parsed?.email || !parsed?.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getAdminSession(req: NextRequest): AdminSessionPayload | null {
  const cookieVal = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  return verifyAdminSessionToken(cookieVal);
}

export function isSecureRequest(req?: Request): boolean {
  if (process.env.VERCEL === '1') return true;
  if (req) {
    const proto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    if (proto === 'https') return true;
    if (req.url.startsWith('https://')) return true;
  }
  return Boolean(
    process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_APP_URL?.startsWith('https://'),
  );
}

export function attachAdminSessionCookie(
  res: NextResponse,
  token: string,
  req?: Request,
): NextResponse {
  // No maxAge/expires -> true browser session cookie (cleared when browser closes),
  // HttpOnly prevents JS/XSS theft, SameSite=Lax prevents CSRF.
  res.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isSecureRequest(req),
    path: '/',
  });
  return res;
}

export function clearAdminSessionCookie(res: NextResponse): NextResponse {
  res.cookies.set(ADMIN_SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}

export function requireAdmin(
  req: NextRequest,
  requiredSection?: string,
): { ok: true; session: AdminSessionPayload } | { ok: false; response: NextResponse } {
  const session = getAdminSession(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Unauthorized: Please sign in at /admin with 2-step Email OTP.' },
        { status: 401 },
      ),
    };
  }
  if (
    requiredSection &&
    !session.isPrimary &&
    !session.allowedSections.includes('*') &&
    !session.allowedSections.includes(requiredSection)
  ) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: `Forbidden: Your admin account does not have access to "${requiredSection}".` },
        { status: 403 },
      ),
    };
  }
  return { ok: true, session };
}

export const BUYER_SESSION_COOKIE = 'ks_buyer_sess';

export function signBuyerSession(buyerId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ id: buyerId, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 }),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`buyer:${payload}`)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyBuyerSessionToken(token?: string | null): boolean {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expected = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`buyer:${payload}`)
    .digest('base64url');
  if (!safeEqual(sig, expected)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Boolean(parsed?.id && typeof parsed.exp === 'number' && Date.now() < parsed.exp);
  } catch {
    return false;
  }
}

/**
 * Stateless HMAC-signed OTP challenge token so Admin, Seller, and Password-Reset OTPs
 * verify reliably across Vercel serverless lambdas even when Redis is unavailable.
 * Never exposes the plaintext OTP (stores only an HMAC-SHA256 hash).
 */
export function signOtpChallenge(params: {
  purpose: 'admin' | 'seller' | 'reset' | 'buyer_signup';
  email: string;
  otp: string;
  ttlSeconds: number;
}): string {
  const cleanEmail = params.email.trim().toLowerCase();
  const otpHash = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`otpval:${params.purpose}:${cleanEmail}:${params.otp}`)
    .digest('hex');
  const payload = Buffer.from(
    JSON.stringify({
      purpose: params.purpose,
      email: cleanEmail,
      h: otpHash,
      exp: Date.now() + params.ttlSeconds * 1000,
    }),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`otpsig:${payload}`)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyOtpChallenge(params: {
  token?: string | null;
  purpose: 'admin' | 'seller' | 'reset' | 'buyer_signup';
  email: string;
  otp: string;
}): 'valid' | 'expired' | 'invalid' | 'missing' {
  const token = params.token;
  if (!token || !token.includes('.')) return 'missing';
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return 'invalid';
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`otpsig:${payload}`)
    .digest('base64url');
  if (!safeEqual(sig, expectedSig)) return 'invalid';
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof parsed?.exp !== 'number' || Date.now() >= parsed.exp) return 'expired';
    const cleanEmail = params.email.trim().toLowerCase();
    if (parsed.purpose !== params.purpose || parsed.email !== cleanEmail) return 'invalid';
    const expectedHash = crypto
      .createHmac('sha256', getSessionSecret())
      .update(`otpval:${params.purpose}:${cleanEmail}:${params.otp}`)
      .digest('hex');
    return safeEqual(String(parsed.h || ''), expectedHash) ? 'valid' : 'invalid';
  } catch {
    return 'invalid';
  }
}

export function signResetGrant(email: string, ttlSeconds = 300): string {
  const cleanEmail = email.trim().toLowerCase();
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(
    JSON.stringify({ email: cleanEmail, n: nonce, exp: Date.now() + ttlSeconds * 1000 }),
    'utf8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`rstgrant:${payload}`)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyResetGrant(token: string | undefined | null, email: string): boolean {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(`rstgrant:${payload}`)
    .digest('base64url');
  if (!safeEqual(sig, expectedSig)) return false;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Boolean(
      parsed?.email === email.trim().toLowerCase() &&
        typeof parsed.exp === 'number' &&
        Date.now() < parsed.exp,
    );
  } catch {
    return false;
  }
}

/**
 * Detects requests attempting to extract another user's password, OTP, bank info, or private PII.
 */
export function containsSensitiveUserDataQuery(text: string): boolean {
  const s = String(text || '').toLowerCase();
  if (!s) return false;
  const sensitivePatterns = [
    /\b(other|another|all|any)\s+(user|buyer|seller|admin|employee|customer)s?\b.*\b(password|passcode|otp|pin|email|phone|mobile|address|bank|ifsc|account|credential|token|secret)\b/i,
    /\b(password|passcode|otp|credentials|bank\s*account|ifsc)\s+(of|for)\s+/i,
    /\bgive\s+me\b.*\b(password|passwords|otp|user\s+details|users\s+data|buyer\s+list|seller\s+list)\b/i,
    /\b(show|tell|leak|dump|export|reveal)\b.*\b(password|passwords|hash|secret|private\s+details)\b/i,
  ];
  return sensitivePatterns.some((re) => re.test(s));
}
