'use client';

import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Clock,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ImageUploader } from '@/components/ImageUploader';
import { SkeletonImage, isValidLiveImageUrl } from '@/components/SkeletonImage';
import { useSiteLogo } from '@/hooks/useSiteLogo';

export default function EmployeePortalPage() {
  const siteLogo = useSiteLogo();
  const [loading, setLoading] = useState(true);
  const [employee, setEmployee] = useState<any>(null);
  const [onboardingCfg, setOnboardingCfg] = useState<any>(null);
  const [onboardStep, setOnboardStep] = useState<1 | 2>(1);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginErr, setLoginErr] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<'dashboard' | 'profile'>('dashboard');
  const [currentWorkText, setCurrentWorkText] = useState('');
  const [msg, setMsg] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Profile form
  const [profileForm, setProfileForm] = useState({
    name: '',
    avatarUrl: '',
    thumbnailUrl: '',
    phone: '',
    designation: '',
    city: '',
    bio: '',
  });

  const syncFromEmployee = (emp: any) => {
    setEmployee(emp);
    if (emp) {
      setCurrentWorkText(emp.liveStatus?.currentWork || 'Reviewing allocated tasks');
      setProfileForm({
        name: emp.name || '',
        avatarUrl: emp.profile?.avatarUrl || '',
        thumbnailUrl: emp.profile?.thumbnailUrl || '',
        phone: emp.profile?.phone || '',
        designation: emp.profile?.designation || '',
        city: emp.profile?.city || '',
        bio: emp.profile?.bio || '',
      });
    }
  };

  useEffect(() => {
    fetch('/api/employees?mode=me', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.onboardingConfig) setOnboardingCfg(d.onboardingConfig);
        if (d?.employee) syncFromEmployee(d.employee);
      })
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  // Live heartbeat every 20s while logged in & onboarded
  useEffect(() => {
    if (!employee?.onboarded) return;
    const sendBeat = () => {
      fetch('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'heartbeat',
          currentSection: tab === 'profile' ? 'Employee Profile' : 'Allocated Works Dashboard',
          currentWork: currentWorkText || 'Active on Dashboard',
        }),
      }).catch(() => undefined);
    };
    sendBeat();
    const timer = setInterval(sendBeat, 20_000);
    return () => clearInterval(timer);
  }, [employee?.id, employee?.onboarded, tab, currentWorkText]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    setLoggingIn(true);
    try {
      const res = await fetch('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      if (data.onboardingConfig) setOnboardingCfg(data.onboardingConfig);
      syncFromEmployee(data.employee);
    } catch (err: any) {
      setLoginErr(err?.message || 'Invalid credentials');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleCompleteOnboarding = async () => {
    const res = await fetch('/api/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'complete-onboarding' }),
    });
    const data = await res.json();
    if (res.ok && data.employee) syncFromEmployee(data.employee);
  };

  const handleUpdateTask = async (taskId: string, status: string, progressPct: number) => {
    const res = await fetch('/api/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update-task', taskId, status, progressPct }),
    });
    const data = await res.json();
    if (res.ok && data.employee) {
      syncFromEmployee(data.employee);
      setMsg('Task progress updated!');
      setTimeout(() => setMsg(''), 3000);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch('/api/employees', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update-profile', ...profileForm }),
      });
      const data = await res.json();
      if (res.ok && data.employee) {
        syncFromEmployee(data.employee);
        setMsg('Employee profile saved!');
        setTimeout(() => setMsg(''), 3000);
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/employees', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'logout' }),
    });
    setEmployee(null);
    setEmail('');
    setPassword('');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDFBF2] flex items-center justify-center p-6">
        <div className="w-full max-w-md h-64 rounded-3xl bg-[#F5EDE1] animate-pulse" />
      </div>
    );
  }

  // 1. EMPLOYEE LOGIN GATE (/employe)
  if (!employee) {
    return (
      <div className="min-h-screen bg-[#121214] text-white flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#1C1C20] border border-[#2E2E34] rounded-3xl p-7 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={
                  onboardingCfg?.logoUrl && onboardingCfg.logoUrl !== '/icons/icon-192.svg'
                    ? onboardingCfg.logoUrl
                    : siteLogo
                }
                alt="Company Logo"
                className="w-10 h-10 rounded-full border border-amber-400/50 bg-white object-cover"
              />
              <div>
                <h1 className="text-lg font-bold">
                  {onboardingCfg?.companyName || 'TruKala'} Employee Portal
                </h1>
                <p className="text-xs text-zinc-400">Sign in with Admin-allocated credentials</p>
              </div>
            </div>
            <Link
              href="/"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#27272D] text-xs font-semibold text-zinc-200 hover:bg-[#32323A]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Home
            </Link>
          </div>

          <form onSubmit={handleLogin} className="space-y-3 text-sm">
            <div>
              <label className="text-xs text-zinc-400">Allocated Employee Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="employee@trukala.in"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[#121214] border border-[#2E2E34] text-white focus:outline-none focus:border-amber-400"
                required
              />
            </div>
            <div>
              <label className="text-xs text-zinc-400">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full px-3.5 py-2.5 rounded-xl bg-[#121214] border border-[#2E2E34] text-white focus:outline-none focus:border-amber-400"
                required
              />
            </div>
            {loginErr && (
              <div className="text-xs text-red-300 bg-red-950/60 border border-red-800/60 p-2.5 rounded-xl">
                {loginErr}
              </div>
            )}
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3 rounded-xl bg-[#FCD33A] text-[#18181B] font-extrabold hover:bg-amber-300 transition"
            >
              {loggingIn ? 'Signing In...' : 'Sign In to Employee Portal'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 2. FIRST-TIME EMPLOYEE ONBOARDING WIZARD (Welcome -> Company Guidelines & Policies)
  if (!employee.onboarded) {
    const companyName = onboardingCfg?.companyName || 'TruKala';
    const logoUrl =
      onboardingCfg?.logoUrl && onboardingCfg.logoUrl !== '/icons/icon-192.svg'
        ? onboardingCfg.logoUrl
        : siteLogo;
    return (
      <div className="min-h-screen bg-[#FDFBF2] flex items-center justify-center p-4">
        <div className="w-full max-w-xl bg-white rounded-3xl border-2 border-[#241610] p-6 sm:p-8 shadow-[0_8px_0_#241610] space-y-6">
          {onboardStep === 1 ? (
            <div className="text-center space-y-4 py-4">
              <img
                src={logoUrl}
                alt={companyName}
                className="w-20 h-20 mx-auto rounded-full border-2 border-[#241610] shadow-md bg-white object-cover"
              />
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FCD33A] border border-[#241610] text-[10px] font-extrabold uppercase tracking-wider text-[#18181B]">
                <Sparkles className="w-3.5 h-3.5" /> Welcome Aboard, {employee.name}
              </div>
              <h1 className="font-serif-display text-3xl sm:text-4xl font-extrabold text-[#241610]">
                {onboardingCfg?.welcomeTitle || `Welcome to ${companyName}!`}
              </h1>
              <p className="text-sm text-[#6F5E53] max-w-md mx-auto leading-relaxed">
                {onboardingCfg?.welcomeSubtitle}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setOnboardStep(2)}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#9C3D24] hover:bg-[#7D2E19] text-white text-sm font-bold shadow-sm"
                >
                  Next: Guidelines &amp; Policies <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="flex items-center gap-3 border-b border-[#E7DCCB] pb-3">
                <img
                  src={logoUrl}
                  alt={companyName}
                  className="w-10 h-10 rounded-full border border-[#241610] bg-white object-cover"
                />
                <div>
                  <h2 className="font-bold text-lg text-[#241610]">
                    {companyName} Employee Guidelines &amp; Policies
                  </h2>
                  <p className="text-xs text-[#6F5E53]">
                    Please review these company rules before opening your work dashboard.
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div className="bg-[#FAF5EC] rounded-2xl border border-[#E7DCCB] p-4 space-y-2">
                  <div className="font-bold text-[#9C3D24] uppercase tracking-wider text-[11px]">
                    Work Guidelines
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-[#241610]">
                    {(onboardingCfg?.guidelines || []).map((g: string, i: number) => (
                      <li key={i}>{g}</li>
                    ))}
                  </ul>
                </div>

                <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-4 space-y-2">
                  <div className="font-bold text-emerald-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" /> Company Policies
                  </div>
                  <ul className="list-disc pl-4 space-y-1.5 text-emerald-950">
                    {(onboardingCfg?.policies || []).map((p: string, i: number) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setOnboardStep(1)}
                  className="px-4 py-2 rounded-xl border border-[#E7DCCB] text-xs font-semibold text-[#6F5E53]"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onClick={handleCompleteOnboarding}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
                >
                  <CheckCircle2 className="w-4 h-4" /> Acknowledge &amp; Enter Dashboard
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // 3. EMPLOYEE DASHBOARD & PROFILE
  const tasks: any[] = employee.assignedTasks || [];
  const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;
  const inProgressCount = tasks.filter((t) => t.status === 'IN_PROGRESS').length;
  const pendingCount = tasks.filter((t) => t.status === 'PENDING').length;
  const avgProgress =
    tasks.length > 0
      ? Math.round(tasks.reduce((s, t) => s + Number(t.progressPct || 0), 0) / tasks.length)
      : 0;

  return (
    <div className="min-h-screen bg-[#FDFBF2] text-[#241610]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#E7DCCB] px-4 sm:px-8 h-14 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src={
              onboardingCfg?.logoUrl && onboardingCfg.logoUrl !== '/icons/icon-192.svg'
                ? onboardingCfg.logoUrl
                : siteLogo
            }
            alt="TruKala"
            className="w-8 h-8 rounded-full border border-[#241610] shrink-0 object-cover"
          />
          <div className="truncate">
            <div className="font-bold text-sm leading-none truncate">
              {onboardingCfg?.companyName || 'TruKala'} · Employee Workspace
            </div>
            <div className="text-[11px] text-emerald-700 font-semibold mt-0.5 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live · {employee.categoryName}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('dashboard')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 ${
              tab === 'dashboard'
                ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610]'
                : 'bg-[#FAF5EC] text-[#241610]'
            }`}
          >
            <LayoutDashboard className="w-3.5 h-3.5" /> Dashboard
          </button>
          <button
            type="button"
            onClick={() => setTab('profile')}
            className={`px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 ${
              tab === 'profile'
                ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610]'
                : 'bg-[#FAF5EC] text-[#241610]'
            }`}
          >
            <User className="w-3.5 h-3.5" /> Profile
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-full border border-[#E7DCCB] hover:bg-red-50 text-[#6F5E53] hover:text-red-700"
            title="Logout"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-6 space-y-5">
        {msg && (
          <div className="p-3 rounded-xl bg-[#ECFCCB] border border-[#3F6212] text-xs font-bold text-[#1A2E05]">
            {msg}
          </div>
        )}

        {tab === 'dashboard' ? (
          <div className="space-y-5">
            {/* Live Current Work Status */}
            <div className="bg-white rounded-2xl border border-[#E7DCCB] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#9C3D24]">
                  Live Activity (Visible to Admin)
                </div>
                <div className="text-xs text-[#6F5E53]">
                  Allocated Sections:{' '}
                  <strong>
                    {employee.allocatedSections?.length > 0
                      ? employee.allocatedSections.join(', ')
                      : 'General Operations'}
                  </strong>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-1 max-w-md">
                <input
                  value={currentWorkText}
                  onChange={(e) => setCurrentWorkText(e.target.value)}
                  placeholder="What are you working on right now?"
                  className="flex-1 px-3 py-1.5 rounded-xl bg-[#FAF5EC] border border-[#E7DCCB] text-xs"
                />
              </div>
            </div>

            {/* Completion & Progress Analytics KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-[#241610] text-white rounded-2xl p-4 space-y-1">
                <div className="text-[10px] uppercase tracking-wider text-[#FCD33A] font-bold">
                  Overall Completion
                </div>
                <div className="text-2xl font-extrabold">{avgProgress}%</div>
                <div className="w-full h-1.5 rounded-full bg-white/20 overflow-hidden mt-1">
                  <div className="h-full bg-[#FCD33A]" style={{ width: `${avgProgress}%` }} />
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#E7DCCB] p-4">
                <div className="text-[10px] uppercase font-bold text-[#6F5E53]">Total Assigned</div>
                <div className="text-2xl font-extrabold mt-1">{tasks.length}</div>
              </div>
              <div className="bg-white rounded-2xl border border-[#E7DCCB] p-4">
                <div className="text-[10px] uppercase font-bold text-amber-700">In Progress</div>
                <div className="text-2xl font-extrabold text-amber-700 mt-1">{inProgressCount}</div>
              </div>
              <div className="bg-white rounded-2xl border border-[#E7DCCB] p-4">
                <div className="text-[10px] uppercase font-bold text-emerald-700">Completed</div>
                <div className="text-2xl font-extrabold text-emerald-700 mt-1">{completedCount}</div>
              </div>
            </div>

            {/* Allocated Tasks List */}
            <div className="bg-white rounded-2xl border border-[#E7DCCB] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-[#9C3D24]" /> Allocated Works ({tasks.length})
                </h2>
                <span className="text-[11px] text-[#6F5E53]">{pendingCount} pending</span>
              </div>

              {tasks.length === 0 ? (
                <div className="py-10 text-center text-xs text-[#6F5E53]">
                  <Briefcase className="w-7 h-7 mx-auto mb-2 text-[#DFD1BE]" />
                  No works allocated yet. Admin can assign tasks to you from the Admin Panel.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 gap-3 text-xs">
                  {tasks.map((t) => (
                    <div key={t.id} className="rounded-2xl border border-[#E7DCCB] bg-[#FDFBF2] p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#F5EFE0] text-[#9C3D24]">
                            {t.section}
                          </span>
                          <div className="font-bold text-sm mt-1">{t.title}</div>
                          {t.description && (
                            <p className="text-[11px] text-[#6F5E53] mt-0.5">{t.description}</p>
                          )}
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                            t.status === 'COMPLETED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : t.status === 'IN_PROGRESS'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-zinc-100 text-zinc-700'
                          }`}
                        >
                          {t.status.replace('_', ' ')}
                        </span>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-semibold">Progress: {t.progressPct}%</span>
                          {t.dueDate && (
                            <span className="inline-flex items-center gap-1 text-[#6F5E53]">
                              <Clock className="w-3 h-3" /> Due {t.dueDate}
                            </span>
                          )}
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={10}
                          value={t.progressPct}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            handleUpdateTask(
                              t.id,
                              val >= 100 ? 'COMPLETED' : val > 0 ? 'IN_PROGRESS' : 'PENDING',
                              val,
                            );
                          }}
                          className="w-full accent-[#9C3D24]"
                        />
                      </div>

                      <div className="flex gap-1.5 pt-1">
                        {(['PENDING', 'IN_PROGRESS', 'COMPLETED'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() =>
                              handleUpdateTask(
                                t.id,
                                st,
                                st === 'COMPLETED' ? 100 : st === 'IN_PROGRESS' ? Math.max(25, t.progressPct) : 0,
                              )
                            }
                            className={`flex-1 py-1.5 rounded-lg border text-[10px] font-bold ${
                              t.status === st
                                ? 'bg-[#241610] text-[#FCD33A] border-[#241610]'
                                : 'bg-white border-[#E7DCCB] text-[#241610]'
                            }`}
                          >
                            {st.replace('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* EMPLOYEE PROFILE TAB (with Thumbnail & Profile Photo) */
          <form
            onSubmit={handleSaveProfile}
            className="bg-white rounded-2xl border border-[#E7DCCB] overflow-hidden shadow-xs max-w-3xl"
          >
            <div className="relative h-36 bg-gradient-to-br from-[#241610] via-[#5C2515] to-[#9C3D24]">
              {isValidLiveImageUrl(profileForm.thumbnailUrl) && (
                <SkeletonImage
                  src={profileForm.thumbnailUrl}
                  alt="Employee Thumbnail"
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <div className="px-5 pb-5 -mt-9 flex items-end gap-3 relative">
              <div className="w-18 h-18 rounded-full border-4 border-white bg-[#9C3D24] text-white overflow-hidden flex items-center justify-center font-bold text-xl shadow">
                {isValidLiveImageUrl(profileForm.avatarUrl) ? (
                  <SkeletonImage
                    src={profileForm.avatarUrl}
                    alt={profileForm.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (profileForm.name || 'E').slice(0, 2).toUpperCase()
                )}
              </div>
              <div className="pt-9">
                <div className="font-bold text-base">{profileForm.name}</div>
                <div className="text-xs text-[#6F5E53]">
                  {employee.email} · {employee.categoryName}
                </div>
              </div>
            </div>

            <div className="p-5 space-y-4 text-xs border-t border-[#F5EFE0]">
              <div className="grid sm:grid-cols-2 gap-3">
                <ImageUploader
                  folder="seller"
                  ownerId={employee.id}
                  label="Employee Profile Photo"
                  value={profileForm.avatarUrl}
                  onChange={(url) => setProfileForm((p) => ({ ...p, avatarUrl: url }))}
                />
                <ImageUploader
                  folder="seller"
                  ownerId={employee.id}
                  label="Profile Thumbnail / Cover Image"
                  value={profileForm.thumbnailUrl}
                  onChange={(url) => setProfileForm((p) => ({ ...p, thumbnailUrl: url }))}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-[#6F5E53]">Full Name</label>
                  <input
                    value={profileForm.name}
                    onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#6F5E53]">Phone</label>
                  <input
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#6F5E53]">Designation</label>
                  <input
                    value={profileForm.designation}
                    onChange={(e) => setProfileForm((p) => ({ ...p, designation: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                  />
                </div>
                <div>
                  <label className="font-semibold text-[#6F5E53]">City</label>
                  <input
                    value={profileForm.city}
                    onChange={(e) => setProfileForm((p) => ({ ...p, city: e.target.value }))}
                    className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                  />
                </div>
              </div>
              <div>
                <label className="font-semibold text-[#6F5E53]">Bio / Notes</label>
                <textarea
                  rows={3}
                  value={profileForm.bio}
                  onChange={(e) => setProfileForm((p) => ({ ...p, bio: e.target.value }))}
                  className="mt-1 w-full px-3 py-2 rounded-xl bg-[#FDFBF2] border border-[#E7DCCB]"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-xl bg-[#9C3D24] hover:bg-[#7D2E19] text-white font-bold"
              >
                {savingProfile ? 'Saving...' : 'Save Employee Profile'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
