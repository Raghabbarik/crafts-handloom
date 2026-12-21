import { NextRequest, NextResponse } from 'next/server';
import {
  ALL_ADMIN_SECTION_KEYS,
  hashAdminPassword,
  readAdminAccounts,
  writeAdminAccounts,
} from '@/lib/admin-accounts';
import { requireAdmin, sanitizeEmail } from '@/lib/security';

export const dynamic = 'force-dynamic';

function sanitizeSections(raw: unknown): string[] {
  if (!Array.isArray(raw)) return ['dashboard'];
  const valid = new Set(ALL_ADMIN_SECTION_KEYS);
  const filtered = raw.filter((x): x is string => typeof x === 'string' && valid.has(x));
  return filtered.length > 0 ? Array.from(new Set(filtered)) : ['dashboard'];
}

export async function GET(req: NextRequest) {
  const auth = requireAdmin(req, 'admin-profile');
  if (!auth.ok) return auth.response;

  const primaryEmail = (process.env.ADMIN_EMAIL || 'rraghabbarik@gmail.com').trim().toLowerCase();
  const extra = await readAdminAccounts();
  const admins = [
    {
      id: 'admin-primary',
      name: 'Raghab Barik (Primary Admin)',
      email: primaryEmail,
      roleLabel: 'Super Admin',
      allowedSections: ['*'],
      isPrimary: true,
      role: 'ADMIN',
      createdAt: '2026-01-01T00:00:00.000Z',
    },
    ...extra.map(({ passwordHash: _ph, ...safe }) => ({
      ...safe,
      isPrimary: false,
      role: 'SUB_ADMIN',
      roleLabel: safe.roleLabel && safe.roleLabel !== 'Admin' ? safe.roleLabel : 'Sub-Admin',
      allowedSections:
        Array.isArray(safe.allowedSections) && safe.allowedSections.length > 0
          ? safe.allowedSections
          : ['dashboard'],
    })),
  ];
  return NextResponse.json({ admins }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const auth = requireAdmin(req, 'admin-profile');
  if (!auth.ok) return auth.response;
  if (!auth.session.isPrimary) {
    return NextResponse.json(
      { error: 'Only Primary Super Admin can create new Sub-Admin accounts.' },
      { status: 403 },
    );
  }

  try {
    const body = await req.json();
    const name = String(body.name || '').trim().slice(0, 120);
    const email = sanitizeEmail(body.email);
    const password = String(body.password || '');
    const rawRoleLabel = String(body.roleLabel || '').trim().slice(0, 80);
    const roleLabel =
      rawRoleLabel && rawRoleLabel.toLowerCase() !== 'admin' && rawRoleLabel.toLowerCase() !== 'super admin'
        ? rawRoleLabel
        : 'Sub-Admin';
    const allowedSections = sanitizeSections(body.allowedSections);

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: 'Name, valid email, and password (min 6 chars) are required.' },
        { status: 400 },
      );
    }

    const primaryEmail = (process.env.ADMIN_EMAIL || 'rraghabbarik@gmail.com').trim().toLowerCase();
    const list = await readAdminAccounts();
    if (email === primaryEmail || list.some((a) => a.email.toLowerCase() === email)) {
      return NextResponse.json(
        { error: 'An Admin or Sub-Admin account with this email already exists.' },
        { status: 409 },
      );
    }

    const record = {
      id: `subadmin-${Date.now()}`,
      name,
      email,
      passwordHash: hashAdminPassword(password),
      roleLabel,
      isPrimary: false,
      allowedSections,
      createdAt: new Date().toISOString(),
    };
    const saved = await writeAdminAccounts([record, ...list]);
    const { passwordHash: _ph, ...safe } = record;
    return NextResponse.json({
      ok: true,
      admin: { ...safe, role: 'SUB_ADMIN' },
      persistence: saved,
      ...(!saved.redis && !saved.database
        ? {
            warning:
              'Sub-Admin saved temporarily in memory only. Configure REDIS_URL and/or SUPABASE_SERVICE_ROLE_KEY on Vercel so added Sub-Admins persist across serverless instances.',
          }
        : {}),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to add admin' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = requireAdmin(req, 'admin-profile');
  if (!auth.ok) return auth.response;
  if (!auth.session.isPrimary) {
    return NextResponse.json(
      { error: 'Only Primary Super Admin can edit Sub-Admin accounts & permissions.' },
      { status: 403 },
    );
  }

  try {
    const body = await req.json();
    const id = String(body.id || '').trim();
    if (!id || id === 'admin-primary') {
      return NextResponse.json({ error: 'Cannot edit primary admin from here.' }, { status: 400 });
    }

    const list = await readAdminAccounts();
    const idx = list.findIndex((a) => a.id === id);
    if (idx < 0) {
      return NextResponse.json({ error: 'Admin account not found.' }, { status: 404 });
    }

    const current = list[idx];
    const nextEmail = body.email !== undefined ? sanitizeEmail(body.email) : current.email;
    if (!nextEmail) {
      return NextResponse.json({ error: 'Valid email address is required.' }, { status: 400 });
    }

    const primaryEmail = (process.env.ADMIN_EMAIL || 'rraghabbarik@gmail.com').trim().toLowerCase();
    if (
      nextEmail !== current.email.toLowerCase() &&
      (nextEmail === primaryEmail || list.some((a, i) => i !== idx && a.email.toLowerCase() === nextEmail))
    ) {
      return NextResponse.json({ error: 'Another admin already uses this email.' }, { status: 409 });
    }

    const nextName =
      body.name !== undefined ? String(body.name).trim().slice(0, 120) || current.name : current.name;
    const nextRoleLabel =
      body.roleLabel !== undefined
        ? String(body.roleLabel).trim().slice(0, 80) || current.roleLabel
        : current.roleLabel;
    const nextPassword = body.password ? String(body.password) : '';
    if (nextPassword && nextPassword.length < 6) {
      return NextResponse.json({ error: 'New password must be at least 6 characters.' }, { status: 400 });
    }

    const nextSections =
      body.allowedSections !== undefined
        ? sanitizeSections(body.allowedSections)
        : current.allowedSections || ['dashboard'];

    const updated = {
      ...current,
      name: nextName,
      email: nextEmail,
      roleLabel: nextRoleLabel,
      allowedSections: nextSections,
      ...(nextPassword ? { passwordHash: hashAdminPassword(nextPassword) } : {}),
      updatedAt: new Date().toISOString(),
    };

    list[idx] = updated;
    const saved = await writeAdminAccounts(list);
    const { passwordHash: _ph, ...safe } = updated;
    return NextResponse.json({
      ok: true,
      admin: safe,
      persistence: saved,
      ...(!saved.redis && !saved.database
        ? {
            warning:
              'Admin updated temporarily in memory only. Configure REDIS_URL and/or SUPABASE_SERVICE_ROLE_KEY on Vercel so changes persist across serverless instances.',
          }
        : {}),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Failed to update admin.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = requireAdmin(req, 'admin-profile');
  if (!auth.ok) return auth.response;
  if (!auth.session.isPrimary) {
    return NextResponse.json(
      { error: 'Only Primary Super Admin can remove Sub-Admin accounts.' },
      { status: 403 },
    );
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id || id === 'admin-primary') {
    return NextResponse.json({ error: 'Cannot delete primary admin.' }, { status: 400 });
  }
  const list = await readAdminAccounts();
  await writeAdminAccounts(list.filter((a) => a.id !== id));
  return NextResponse.json({ ok: true });
}
