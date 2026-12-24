import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  EmployeeAccount,
  EmployeeTask,
  hashEmployeePassword,
  readEmployeesState,
  verifyEmployeePassword,
  writeEmployeesState,
} from '@/lib/employees-store';
import { requireAdmin, stripDangerousKeys } from '@/lib/security';
import { checkRateLimit } from '@/lib/redis';

export const dynamic = 'force-dynamic';

const EMP_COOKIE = 'ks_employee_session';

function getEmpSecret(): string {
  return process.env.ADMIN_OTP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || 'kalasetu-emp-secret-2026';
}

function signEmployeeToken(empId: string, email: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7;
  const payload = Buffer.from(JSON.stringify({ empId, email, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', getEmpSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyEmployeeToken(token?: string): { empId: string; email: string } | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getEmpSecret()).update(payload).digest('base64url');
  if (sig !== expected) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed?.empId || !parsed?.exp || Date.now() > parsed.exp) return null;
    return { empId: parsed.empId, email: parsed.email };
  } catch {
    return null;
  }
}

function sanitizeEmployee(emp: EmployeeAccount) {
  const lastHb = emp.liveStatus?.lastHeartbeatAt
    ? new Date(emp.liveStatus.lastHeartbeatAt).getTime()
    : 0;
  const isLive = Boolean(lastHb && Date.now() - lastHb < 75_000);
  const { passwordHash: _omit, ...rest } = emp;
  return {
    ...rest,
    isLive,
  };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('mode') || '';
  const state = await readEmployeesState();

  // Employee self-session check
  if (mode === 'me') {
    const token = req.cookies.get(EMP_COOKIE)?.value;
    const session = verifyEmployeeToken(token);
    if (!session) {
      return NextResponse.json({ employee: null, onboardingConfig: state.onboardingConfig });
    }
    const found = state.employees.find((e) => e.id === session.empId && e.active !== false);
    if (!found) {
      return NextResponse.json({ employee: null, onboardingConfig: state.onboardingConfig });
    }
    return NextResponse.json(
      {
        employee: sanitizeEmployee(found),
        categories: state.categories,
        onboardingConfig: state.onboardingConfig,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  }

  // Admin list all employees, categories & onboarding config
  const auth = requireAdmin(req);
  if (!auth.ok) return auth.response;

  return NextResponse.json(
    {
      employees: state.employees.map(sanitizeEmployee),
      categories: state.categories,
      onboardingConfig: state.onboardingConfig,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = stripDangerousKeys(await req.json());
    const action = String(body.action || '');
    const state = await readEmployeesState();

    // --- EMPLOYEE AUTH & SELF ACTIONS ---
    if (action === 'login') {
      const ip =
        req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
        req.headers.get('x-real-ip') ||
        'local';
      const ipLimit = await checkRateLimit(`rl:employee_login_ip:${ip}`, 15, 180);
      if (!ipLimit.allowed) {
        return NextResponse.json(
          { error: `Too many requests. Try again in ${ipLimit.retryAfterSeconds}s.` },
          {
            status: 429,
            headers: {
              'Retry-After': String(ipLimit.retryAfterSeconds),
              'RateLimit-Limit': '15',
              'RateLimit-Remaining': '0',
            },
          },
        );
      }
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (email) {
        const emailLimit = await checkRateLimit(`rl:employee_login:${email}`, 5, 180);
        if (!emailLimit.allowed) {
          return NextResponse.json(
            { error: `Too many login attempts. Please wait ${emailLimit.retryAfterSeconds}s.` },
            {
              status: 429,
              headers: {
                'Retry-After': String(emailLimit.retryAfterSeconds),
                'RateLimit-Limit': '5',
                'RateLimit-Remaining': '0',
              },
            },
          );
        }
      }
      const emp = state.employees.find((e) => e.email.toLowerCase() === email);
      if (!emp || !verifyEmployeePassword(password, emp.passwordHash)) {
        return NextResponse.json({ error: 'Invalid employee email or password.' }, { status: 401 });
      }
      if (emp.active === false) {
        return NextResponse.json({ error: 'This employee account is deactivated by Admin.' }, { status: 403 });
      }
      const token = signEmployeeToken(emp.id, emp.email);
      const res = NextResponse.json({
        ok: true,
        employee: sanitizeEmployee(emp),
        categories: state.categories,
        onboardingConfig: state.onboardingConfig,
      });
      res.cookies.set(EMP_COOKIE, token, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
      return res;
    }

    if (action === 'logout') {
      const res = NextResponse.json({ ok: true });
      res.cookies.set(EMP_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
      return res;
    }

    if (
      action === 'complete-onboarding' ||
      action === 'update-profile' ||
      action === 'update-task' ||
      action === 'heartbeat'
    ) {
      const token = req.cookies.get(EMP_COOKIE)?.value;
      const session = verifyEmployeeToken(token);
      if (!session) {
        return NextResponse.json({ error: 'Employee session expired. Please sign in.' }, { status: 401 });
      }
      const idx = state.employees.findIndex((e) => e.id === session.empId);
      if (idx === -1) {
        return NextResponse.json({ error: 'Employee not found.' }, { status: 404 });
      }
      const current = state.employees[idx];
      const now = new Date().toISOString();
      let updated: EmployeeAccount = { ...current, updatedAt: now };

      if (action === 'complete-onboarding') {
        updated.onboarded = true;
      } else if (action === 'update-profile') {
        updated.name = String(body.name || current.name).trim();
        updated.profile = {
          avatarUrl: String(body.avatarUrl ?? current.profile.avatarUrl),
          thumbnailUrl: String(body.thumbnailUrl ?? current.profile.thumbnailUrl),
          phone: String(body.phone ?? current.profile.phone),
          designation: String(body.designation ?? current.profile.designation),
          city: String(body.city ?? current.profile.city),
          bio: String(body.bio ?? current.profile.bio),
        };
      } else if (action === 'update-task') {
        const taskId = String(body.taskId || '');
        const nextStatus = (['PENDING', 'IN_PROGRESS', 'COMPLETED'].includes(body.status)
          ? body.status
          : 'IN_PROGRESS') as EmployeeTask['status'];
        const nextPct =
          nextStatus === 'COMPLETED'
            ? 100
            : Math.min(100, Math.max(0, Number(body.progressPct ?? 50)));
        updated.assignedTasks = current.assignedTasks.map((t) =>
          t.id === taskId ? { ...t, status: nextStatus, progressPct: nextPct, updatedAt: now } : t,
        );
      } else if (action === 'heartbeat') {
        updated.liveStatus = {
          currentSection: String(body.currentSection || current.liveStatus.currentSection || 'Dashboard'),
          currentWork: String(body.currentWork || current.liveStatus.currentWork || 'Active on Dashboard'),
          lastHeartbeatAt: now,
        };
      }

      const nextEmployees = [...state.employees];
      nextEmployees[idx] = updated;
      await writeEmployeesState({ ...state, employees: nextEmployees });
      return NextResponse.json({ ok: true, employee: sanitizeEmployee(updated) });
    }

    // --- ADMIN ACTIONS ---
    const auth = requireAdmin(req);
    if (!auth.ok) return auth.response;

    if (action === 'create-category') {
      const name = String(body.name || '').trim();
      const description = String(body.description || '').trim();
      if (!name) return NextResponse.json({ error: 'Category name required.' }, { status: 400 });
      const newCat = { id: `emp-cat-${Date.now()}`, name, description };
      const next = await writeEmployeesState({
        ...state,
        categories: [...state.categories, newCat],
      });
      return NextResponse.json({ ok: true, categories: next.categories });
    }

    if (action === 'delete-category') {
      const id = String(body.id || '');
      const next = await writeEmployeesState({
        ...state,
        categories: state.categories.filter((c) => c.id !== id),
      });
      return NextResponse.json({ ok: true, categories: next.categories });
    }

    if (action === 'save-onboarding') {
      const next = await writeEmployeesState({
        ...state,
        onboardingConfig: {
          companyName: String(body.companyName || state.onboardingConfig.companyName).trim(),
          logoUrl: String(body.logoUrl || state.onboardingConfig.logoUrl).trim(),
          welcomeTitle: String(body.welcomeTitle || state.onboardingConfig.welcomeTitle).trim(),
          welcomeSubtitle: String(body.welcomeSubtitle || state.onboardingConfig.welcomeSubtitle).trim(),
          guidelines: Array.isArray(body.guidelines)
            ? body.guidelines.map(String).filter(Boolean)
            : state.onboardingConfig.guidelines,
          policies: Array.isArray(body.policies)
            ? body.policies.map(String).filter(Boolean)
            : state.onboardingConfig.policies,
        },
      });
      return NextResponse.json({ ok: true, onboardingConfig: next.onboardingConfig });
    }

    if (action === 'create-employee') {
      const name = String(body.name || '').trim();
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      if (!name || !email || password.length < 6) {
        return NextResponse.json(
          { error: 'Name, email, and password (min 6 chars) are required.' },
          { status: 400 },
        );
      }
      if (state.employees.some((e) => e.email.toLowerCase() === email)) {
        return NextResponse.json({ error: 'An employee with this email already exists.' }, { status: 409 });
      }
      const cat = state.categories.find((c) => c.id === body.categoryId);
      const now = new Date().toISOString();
      const newEmp: EmployeeAccount = {
        id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        email,
        passwordHash: hashEmployeePassword(password),
        categoryId: cat?.id || String(body.categoryId || ''),
        categoryName: cat?.name || String(body.categoryName || 'General Operations'),
        allocatedSections: Array.isArray(body.allocatedSections)
          ? body.allocatedSections.map(String)
          : [],
        assignedTasks: [],
        onboarded: false,
        active: true,
        profile: {
          avatarUrl: '',
          thumbnailUrl: '',
          phone: String(body.phone || ''),
          designation: String(body.designation || cat?.name || 'Operations Executive'),
          city: String(body.city || 'Bhubaneswar'),
          bio: '',
        },
        liveStatus: { currentSection: 'Offline', currentWork: 'Not started yet', lastHeartbeatAt: null },
        createdAt: now,
        updatedAt: now,
      };
      const next = await writeEmployeesState({
        ...state,
        employees: [newEmp, ...state.employees],
      });
      return NextResponse.json({ ok: true, employees: next.employees.map(sanitizeEmployee) });
    }

    if (action === 'update-employee') {
      const id = String(body.id || '');
      const cat = state.categories.find((c) => c.id === body.categoryId);
      const nextList = state.employees.map((e) => {
        if (e.id !== id) return e;
        return {
          ...e,
          name: body.name ? String(body.name).trim() : e.name,
          categoryId: cat?.id || body.categoryId || e.categoryId,
          categoryName: cat?.name || body.categoryName || e.categoryName,
          allocatedSections: Array.isArray(body.allocatedSections)
            ? body.allocatedSections.map(String)
            : e.allocatedSections,
          active: typeof body.active === 'boolean' ? body.active : e.active,
          ...(body.password && String(body.password).length >= 6
            ? { passwordHash: hashEmployeePassword(String(body.password)) }
            : {}),
          updatedAt: new Date().toISOString(),
        };
      });
      const next = await writeEmployeesState({ ...state, employees: nextList });
      return NextResponse.json({ ok: true, employees: next.employees.map(sanitizeEmployee) });
    }

    if (action === 'assign-task') {
      const employeeId = String(body.employeeId || '');
      const title = String(body.title || '').trim();
      if (!employeeId || !title) {
        return NextResponse.json({ error: 'Employee and task title are required.' }, { status: 400 });
      }
      const now = new Date().toISOString();
      const newTask: EmployeeTask = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title,
        description: String(body.description || '').trim(),
        section: String(body.section || 'General').trim(),
        status: 'PENDING',
        progressPct: 0,
        dueDate: body.dueDate ? String(body.dueDate) : undefined,
        updatedAt: now,
      };
      const nextList = state.employees.map((e) =>
        e.id === employeeId
          ? { ...e, assignedTasks: [newTask, ...e.assignedTasks], updatedAt: now }
          : e,
      );
      const next = await writeEmployeesState({ ...state, employees: nextList });
      return NextResponse.json({ ok: true, employees: next.employees.map(sanitizeEmployee) });
    }

    if (action === 'delete-employee') {
      const id = String(body.id || '');
      const next = await writeEmployeesState({
        ...state,
        employees: state.employees.filter((e) => e.id !== id),
      });
      return NextResponse.json({ ok: true, employees: next.employees.map(sanitizeEmployee) });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || 'Employee API error.' },
      { status: 500 },
    );
  }
}
