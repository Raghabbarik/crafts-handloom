'use client';

import { useEffect, useState } from 'react';
import {
  Activity,
  Briefcase,
  CheckCircle2,
  ClipboardPlus,
  FolderPlus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { SkeletonImage, isValidLiveImageUrl } from '@/components/SkeletonImage';

const WORK_SECTION_OPTIONS = [
  'Order Verification',
  'Seller Onboarding',
  'Approve Stories & Products',
  'Shiprocket & Dispatch',
  'Customer Support',
  'Email Campaigns',
  'Gallery & Media',
];

export type EmployeeSubTab = 'live' | 'allocate' | 'categories' | 'onboarding';

export function AdminEmployeesSection({
  onToast,
  activeSubTab,
  onSubTabChange,
}: {
  onToast: (msg: string) => void;
  activeSubTab?: EmployeeSubTab;
  onSubTabChange?: (next: EmployeeSubTab) => void;
}) {
  const [subTab, setSubTab] = useState<EmployeeSubTab>(activeSubTab || 'live');

  useEffect(() => {
    if (activeSubTab && activeSubTab !== subTab) {
      setSubTab(activeSubTab);
    }
  }, [activeSubTab]);

  const changeSubTab = (next: EmployeeSubTab) => {
    setSubTab(next);
    onSubTabChange?.(next);
  };
  const [employees, setEmployees] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [onboarding, setOnboarding] = useState<any>({
    companyName: 'KalaSetu',
    logoUrl: '/icons/icon-192.svg',
    welcomeTitle: 'Welcome to KalaSetu!',
    welcomeSubtitle: '',
    guidelines: [],
    policies: [],
  });
  const [loading, setLoading] = useState(true);

  // Create Employee form
  const [showCreateEmp, setShowCreateEmp] = useState(false);
  const [empForm, setEmpForm] = useState({
    name: '',
    email: '',
    password: '',
    categoryId: '',
    allocatedSections: ['Order Verification'] as string[],
    designation: '',
    phone: '',
    city: 'Bhubaneswar',
  });

  // Assign Task modal/inline form
  const [taskTargetId, setTaskTargetId] = useState('');
  const [taskForm, setTaskForm] = useState({
    title: '',
    section: 'Order Verification',
    description: '',
    dueDate: '',
  });

  // Category form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Guidelines / Policies textareas
  const [guidelinesText, setGuidelinesText] = useState('');
  const [policiesText, setPoliciesText] = useState('');

  const loadEmployees = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await fetch('/api/employees', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok) {
        setEmployees(Array.isArray(data?.employees) ? data.employees : []);
        const cats = Array.isArray(data?.categories) ? data.categories : [];
        setCategories(cats);
        if (cats[0]?.id && !empForm.categoryId) {
          setEmpForm((prev) => ({ ...prev, categoryId: cats[0].id }));
        }
        if (data?.onboardingConfig) {
          setOnboarding(data.onboardingConfig);
          setGuidelinesText((data.onboardingConfig.guidelines || []).join('\n'));
          setPoliciesText((data.onboardingConfig.policies || []).join('\n'));
        }
      }
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees(false);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') loadEmployees(true);
    }, 10_000);
    return () => clearInterval(timer);
  }, []);

  const liveCount = employees.filter((e) => e.isLive).length;

  return (
    <div className="space-y-4 text-xs">
      {/* Sub-navigation bar */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5 font-bold">
          <button
            type="button"
            onClick={() => changeSubTab('live')}
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 ${
              subTab === 'live'
                ? 'bg-[#18181B] text-emerald-400 border-[#18181B]'
                : 'bg-zinc-50 border-zinc-200 text-zinc-700'
            }`}
          >
            <Activity className="w-3.5 h-3.5" /> Live Employees ({liveCount}/{employees.length})
          </button>
          <button
            type="button"
            onClick={() => changeSubTab('allocate')}
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 ${
              subTab === 'allocate'
                ? 'bg-[#18181B] text-amber-400 border-[#18181B]'
                : 'bg-zinc-50 border-zinc-200 text-zinc-700'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Allocate Employees &amp; Works
          </button>
          <button
            type="button"
            onClick={() => changeSubTab('categories')}
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 ${
              subTab === 'categories'
                ? 'bg-[#18181B] text-amber-400 border-[#18181B]'
                : 'bg-zinc-50 border-zinc-200 text-zinc-700'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" /> Employee Categories ({categories.length})
          </button>
          <button
            type="button"
            onClick={() => changeSubTab('onboarding')}
            className={`px-3 py-1.5 rounded-xl border flex items-center gap-1.5 ${
              subTab === 'onboarding'
                ? 'bg-[#18181B] text-amber-400 border-[#18181B]'
                : 'bg-zinc-50 border-zinc-200 text-zinc-700'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" /> Welcome &amp; Policies
          </button>
        </div>

        <button
          type="button"
          onClick={() => loadEmployees(false)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-zinc-100 font-semibold"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* 1. LIVE EMPLOYEES SECTION */}
      {subTab === 'live' && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Live Employee Dashboard Activity</h3>
              <p className="text-[11px] text-zinc-500">
                Shows which employees are currently live on /ks-desk-7319, what section they are working in, and completion progress.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold">
              {liveCount} Live Now
            </span>
          </div>

          {employees.length === 0 ? (
            <div className="py-8 text-center text-zinc-500">
              No employees added yet. Go to &ldquo;Allocate Employees &amp; Works&rdquo; to add one.
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {employees.map((emp) => {
                const tasks = emp.assignedTasks || [];
                const done = tasks.filter((t: any) => t.status === 'COMPLETED').length;
                const avgPct =
                  tasks.length > 0
                    ? Math.round(tasks.reduce((s: number, t: any) => s + Number(t.progressPct || 0), 0) / tasks.length)
                    : 0;
                return (
                  <div
                    key={emp.id}
                    className={`rounded-2xl border p-3.5 space-y-2.5 ${
                      emp.isLive ? 'border-emerald-300 bg-emerald-50/30' : 'border-zinc-200 bg-zinc-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#9C3D24] text-white font-bold flex items-center justify-center overflow-hidden shrink-0">
                          {isValidLiveImageUrl(emp.profile?.avatarUrl) ? (
                            <SkeletonImage src={emp.profile.avatarUrl} alt={emp.name} className="w-full h-full object-cover" />
                          ) : (
                            (emp.name || 'E').slice(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-zinc-900 truncate">{emp.name}</div>
                          <div className="text-[11px] text-zinc-500 truncate">{emp.categoryName}</div>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                          emp.isLive ? 'bg-emerald-100 text-emerald-800' : 'bg-zinc-200 text-zinc-600'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${emp.isLive ? 'bg-emerald-600 animate-pulse' : 'bg-zinc-500'}`} />
                        {emp.isLive ? 'LIVE' : 'Offline'}
                      </span>
                    </div>

                    <div className="bg-white rounded-xl border border-zinc-200 p-2.5 space-y-1 text-[11px]">
                      <div>
                        <span className="text-zinc-500">Section:</span>{' '}
                        <strong>{emp.liveStatus?.currentSection || 'Offline'}</strong>
                      </div>
                      <div className="truncate">
                        <span className="text-zinc-500">Current Work:</span>{' '}
                        <strong>{emp.liveStatus?.currentWork || '—'}</strong>
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        Last active:{' '}
                        {emp.liveStatus?.lastHeartbeatAt
                          ? new Date(emp.liveStatus.lastHeartbeatAt).toLocaleTimeString('en-IN')
                          : 'Never'}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span>Work Progress ({done}/{tasks.length} done)</span>
                        <span>{avgPct}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                        <div className="h-full bg-emerald-600" style={{ width: `${avgPct}%` }} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 2. ALLOCATE EMPLOYEES & ASSIGN WORK */}
      {subTab === 'allocate' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">Allocate Employees &amp; Login Credentials</h3>
                <p className="text-[11px] text-zinc-500">
                  Employees sign in at <strong>/ks-desk-7319</strong> using the Email &amp; Password allocated here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateEmp((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#9C3D24] text-white font-bold hover:bg-[#7D2E19]"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {showCreateEmp ? 'Close Form' : 'Allocate New Employee'}
              </button>
            </div>

            {showCreateEmp && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const res = await fetch('/api/employees', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'create-employee', ...empForm }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    onToast(data.error || 'Could not create employee.');
                    return;
                  }
                  setEmployees(data.employees || []);
                  setEmpForm({
                    name: '',
                    email: '',
                    password: '',
                    categoryId: categories[0]?.id || '',
                    allocatedSections: ['Order Verification'],
                    designation: '',
                    phone: '',
                    city: 'Bhubaneswar',
                  });
                  setShowCreateEmp(false);
                  onToast('Employee account allocated! They can now sign in at /ks-desk-7319.');
                }}
                className="bg-zinc-50 rounded-xl border border-zinc-200 p-4 space-y-3"
              >
                <div className="grid sm:grid-cols-3 gap-2.5">
                  <input
                    value={empForm.name}
                    onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })}
                    placeholder="Employee Full Name *"
                    className="px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                    required
                  />
                  <input
                    type="email"
                    value={empForm.email}
                    onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })}
                    placeholder="Allocated Email *"
                    className="px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                    required
                  />
                  <input
                    type="password"
                    value={empForm.password}
                    onChange={(e) => setEmpForm({ ...empForm, password: e.target.value })}
                    placeholder="Password (min 6 chars) *"
                    minLength={6}
                    className="px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                    required
                  />
                  <select
                    value={empForm.categoryId}
                    onChange={(e) => setEmpForm({ ...empForm, categoryId: e.target.value })}
                    className="px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    value={empForm.designation}
                    onChange={(e) => setEmpForm({ ...empForm, designation: e.target.value })}
                    placeholder="Designation (e.g. QC Lead)"
                    className="px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                  />
                  <input
                    value={empForm.phone}
                    onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                    placeholder="Phone Number"
                    className="px-3 py-2 rounded-lg border border-zinc-300 bg-white"
                  />
                </div>

                <div>
                  <div className="font-semibold text-zinc-700 mb-1.5">Allocate Work Sections:</div>
                  <div className="flex flex-wrap gap-2">
                    {WORK_SECTION_OPTIONS.map((sec) => {
                      const checked = empForm.allocatedSections.includes(sec);
                      return (
                        <label
                          key={sec}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer ${
                            checked ? 'bg-[#FCD33A] border-[#241610] font-bold' : 'bg-white border-zinc-200'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setEmpForm((prev) => ({
                                ...prev,
                                allocatedSections: e.target.checked
                                  ? [...prev.allocatedSections, sec]
                                  : prev.allocatedSections.filter((s) => s !== sec),
                              }))
                            }
                          />
                          {sec}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold hover:bg-emerald-800"
                >
                  Save &amp; Allocate Employee
                </button>
              </form>
            )}
          </div>

          {/* Employee List + Assign Task */}
          <div className="grid md:grid-cols-2 gap-3">
            {employees.map((emp) => (
              <div key={emp.id} className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm">{emp.name}</div>
                    <div className="text-[11px] text-zinc-500">
                      {emp.email} · {emp.categoryName}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {(emp.allocatedSections || []).map((sec: string) => (
                        <span key={sec} className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-semibold text-amber-900">
                          {sec}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setTaskTargetId(taskTargetId === emp.id ? '' : emp.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#18181B] text-amber-400 text-[11px] font-bold"
                    >
                      <ClipboardPlus className="w-3.5 h-3.5" /> Assign Work
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch('/api/employees', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'delete-employee', id: emp.id }),
                        });
                        const data = await res.json();
                        if (res.ok) {
                          setEmployees(data.employees || []);
                          onToast('Employee removed.');
                        }
                      }}
                      className="p-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                      title="Delete Employee"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {taskTargetId === emp.id && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const res = await fetch('/api/employees', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ action: 'assign-task', employeeId: emp.id, ...taskForm }),
                      });
                      const data = await res.json();
                      if (res.ok) {
                        setEmployees(data.employees || []);
                        setTaskForm({ title: '', section: 'Order Verification', description: '', dueDate: '' });
                        setTaskTargetId('');
                        onToast(`Work assigned to ${emp.name}!`);
                      }
                    }}
                    className="bg-zinc-50 rounded-xl border border-zinc-200 p-3 space-y-2"
                  >
                    <input
                      value={taskForm.title}
                      onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                      placeholder="Work / Task Title *"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                      required
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={taskForm.section}
                        onChange={(e) => setTaskForm({ ...taskForm, section: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                      >
                        {WORK_SECTION_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <input
                        type="date"
                        value={taskForm.dueDate}
                        onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })}
                        className="px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                      />
                    </div>
                    <input
                      value={taskForm.description}
                      onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                      placeholder="Instructions (optional)"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-zinc-300 bg-white"
                    />
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white font-bold"
                    >
                      Assign Task
                    </button>
                  </form>
                )}

                {emp.assignedTasks?.length > 0 && (
                  <div className="pt-2 border-t border-zinc-100 space-y-1">
                    {emp.assignedTasks.slice(0, 3).map((t: any) => (
                      <div key={t.id} className="flex items-center justify-between text-[11px] bg-zinc-50 px-2.5 py-1 rounded-lg">
                        <span className="truncate font-medium">{t.title}</span>
                        <span className="font-bold text-emerald-700 shrink-0">{t.progressPct}%</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. EMPLOYEE CATEGORIES SECTION */}
      {subTab === 'categories' && (
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-4">
          <h3 className="text-sm font-bold text-zinc-900">Employee Categories</h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const res = await fetch('/api/employees', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'create-category', name: catName, description: catDesc }),
              });
              const data = await res.json();
              if (res.ok) {
                setCategories(data.categories || []);
                setCatName('');
                setCatDesc('');
                onToast('Employee category added!');
              }
            }}
            className="grid sm:grid-cols-3 gap-2.5 bg-zinc-50 p-3 rounded-xl border border-zinc-200"
          >
            <input
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category Name (e.g. Packaging QC) *"
              className="px-3 py-2 rounded-lg border border-zinc-300 bg-white"
              required
            />
            <input
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short description"
              className="px-3 py-2 rounded-lg border border-zinc-300 bg-white"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[#9C3D24] text-white font-bold"
            >
              <FolderPlus className="w-3.5 h-3.5" /> Add Category
            </button>
          </form>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {categories.map((c) => (
              <div key={c.id} className="p-3 rounded-xl border border-zinc-200 bg-zinc-50 flex items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-zinc-900">{c.name}</div>
                  <div className="text-[11px] text-zinc-500">{c.description}</div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await fetch('/api/employees', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'delete-category', id: c.id }),
                    });
                    const data = await res.json();
                    if (res.ok) setCategories(data.categories || []);
                  }}
                  className="p-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. WELCOME & COMPANY POLICIES EDITOR */}
      {subTab === 'onboarding' && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const res = await fetch('/api/employees', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                action: 'save-onboarding',
                ...onboarding,
                guidelines: guidelinesText.split('\n').map((s) => s.trim()).filter(Boolean),
                policies: policiesText.split('\n').map((s) => s.trim()).filter(Boolean),
              }),
            });
            const data = await res.json();
            if (res.ok) {
              setOnboarding(data.onboardingConfig);
              onToast('Employee Welcome, Guidelines & Policies saved!');
            }
          }}
          className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3"
        >
          <h3 className="text-sm font-bold text-zinc-900">
            Employee First-Login Welcome, Guidelines &amp; Policies
          </h3>
          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="font-semibold text-zinc-700">Company Name</label>
              <input
                value={onboarding.companyName}
                onChange={(e) => setOnboarding({ ...onboarding, companyName: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700">Welcome Title</label>
              <input
                value={onboarding.welcomeTitle}
                onChange={(e) => setOnboarding({ ...onboarding, welcomeTitle: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700">Company Logo URL</label>
              <input
                value={onboarding.logoUrl}
                onChange={(e) => setOnboarding({ ...onboarding, logoUrl: e.target.value })}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
              />
            </div>
          </div>
          <div>
            <label className="font-semibold text-zinc-700">Welcome Subtitle</label>
            <input
              value={onboarding.welcomeSubtitle}
              onChange={(e) => setOnboarding({ ...onboarding, welcomeSubtitle: e.target.value })}
              className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-zinc-700">Work Guidelines (1 per line)</label>
              <textarea
                rows={4}
                value={guidelinesText}
                onChange={(e) => setGuidelinesText(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
              />
            </div>
            <div>
              <label className="font-semibold text-zinc-700">Company Policies (1 per line)</label>
              <textarea
                rows={4}
                value={policiesText}
                onChange={(e) => setPoliciesText(e.target.value)}
                className="mt-1 w-full px-3 py-2 rounded-lg border border-zinc-300"
              />
            </div>
          </div>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-700 text-white font-bold hover:bg-emerald-800"
          >
            <CheckCircle2 className="w-4 h-4" /> Save Employee Onboarding &amp; Policies
          </button>
        </form>
      )}
    </div>
  );
}
