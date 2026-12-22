'use client';

import {
  CheckCircle2,
  Circle,
  Clock,
  MessageSquare,
  Package,
  Plus,
  Search,
  Sparkles,
  Store,
  TrendingUp,
} from 'lucide-react';
import { useMemo, useState } from 'react';

export interface NeoKpiCard {
  label: string;
  value: string;
  sub: string;
  tone: 'blue' | 'yellow' | 'teal';
  icon: 'package' | 'clock' | 'trending' | 'store';
}

export interface NeoTableRow {
  id: string;
  title: string;
  subtitle: string;
  date: string;
  status: 'Complete' | 'On going' | 'Pending';
  statusLabel: string;
  progress: number;
  avatarText: string;
}

export interface NeoTaskItem {
  id: string;
  title: string;
  meta: string;
  priority: 'High' | 'Medium' | 'Low';
  status: 'Complete' | 'In review' | 'Pending';
  done: boolean;
  onClick?: () => void;
}

export interface NeoFeedItem {
  id: string;
  name: string;
  text: string;
  time: string;
  type: 'Orders' | 'Messages';
  avatarText: string;
  avatarBg?: string;
}

interface NeoDashboardOverviewProps {
  mode: 'admin' | 'seller';
  primaryCtaLabel: string;
  onPrimaryCta: () => void;
  quickTabs: Array<{ label: string; onClick: () => void; active?: boolean }>;
  kpis: [NeoKpiCard, NeoKpiCard, NeoKpiCard];
  progressStats: {
    total: number;
    completed: number;
    delayed: number;
    ongoing: number;
    label: string;
  };
  tableTitle: string;
  tableActionLabel?: string;
  onTableAction?: () => void;
  rows: NeoTableRow[];
  tasksTitle: string;
  tasks: NeoTaskItem[];
  feedTitle: string;
  feed: NeoFeedItem[];
}

const KPI_STYLE: Record<NeoKpiCard['tone'], { card: string; iconBg: string }> = {
  blue: { card: 'bg-[#93AEFA]', iconBg: 'bg-[#2BB896]' },
  yellow: { card: 'bg-[#F6EE3A]', iconBg: 'bg-[#93AEFA]' },
  teal: { card: 'bg-[#2BB896]', iconBg: 'bg-[#F6EE3A]' },
};

const STATUS_PILL: Record<NeoTableRow['status'], string> = {
  Complete: 'bg-[#2BB896] text-[#11181C]',
  Pending: 'bg-[#93AEFA] text-[#11181C]',
  'On going': 'bg-[#F6EE3A] text-[#11181C]',
};

const BAR_COLOR: Record<NeoTableRow['status'], string> = {
  Complete: 'bg-[#2BB896]',
  Pending: 'bg-[#93AEFA]',
  'On going': 'bg-[#F6EE3A]',
};

const PRIORITY_PILL: Record<NeoTaskItem['priority'], string> = {
  High: 'bg-[#F6EE3A] text-[#11181C]',
  Medium: 'bg-[#93AEFA] text-[#11181C]',
  Low: 'bg-[#2BB896] text-[#11181C]',
};

function KpiIcon({ icon }: { icon: NeoKpiCard['icon'] }) {
  if (icon === 'clock') return <Clock className="w-5 h-5 text-[#11181C]" />;
  if (icon === 'trending') return <TrendingUp className="w-5 h-5 text-[#11181C]" />;
  if (icon === 'store') return <Store className="w-5 h-5 text-[#11181C]" />;
  return <Package className="w-5 h-5 text-[#11181C]" />;
}

/**
 * Neo-brutalist bold-pill pastel SaaS dashboard shared by Admin & Seller portals.
 */
export function NeoDashboardOverview({
  mode,
  primaryCtaLabel,
  onPrimaryCta,
  quickTabs,
  kpis,
  progressStats,
  tableTitle,
  tableActionLabel,
  onTableAction,
  rows,
  tasksTitle,
  tasks,
  feedTitle,
  feed,
}: NeoDashboardOverviewProps) {
  const [range, setRange] = useState<'all' | '7d' | '30d'>('30d');
  const [feedTab, setFeedTab] = useState<'All' | 'Orders' | 'Messages'>('All');
  const [feedQuery, setFeedQuery] = useState('');

  const pct = useMemo(() => {
    if (!progressStats.total || progressStats.total <= 0) return 0;
    return Math.min(100, Math.round((progressStats.completed / progressStats.total) * 100));
  }, [progressStats.completed, progressStats.total]);

  const filteredFeed = useMemo(() => {
    const q = feedQuery.trim().toLowerCase();
    return feed.filter((item) => {
      if (feedTab !== 'All' && item.type !== feedTab) return false;
      if (q && !`${item.name} ${item.text}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [feed, feedTab, feedQuery]);

  // Semi-circular segmented SVG gauge calculations (radius = 78, half-circle length = PI * r ≈ 245)
  const r = 78;
  const halfCirc = Math.PI * r;
  const safeTotal = Math.max(1, progressStats.completed + progressStats.delayed + progressStats.ongoing);
  const segBlue = (progressStats.delayed / safeTotal) * halfCirc;
  const segYellow = (progressStats.ongoing / safeTotal) * halfCirc;
  const segTeal = (progressStats.completed / safeTotal) * halfCirc;

  return (
    <div className="space-y-4 sm:space-y-5 text-[#18181B]">
      {/* TOP ACTION & PILL NAVIGATION STRIP */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#FFFDF9] rounded-3xl border border-[#241610] px-3.5 py-3 shadow-[0_3px_0_#241610]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onPrimaryCta}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-[#241610] text-xs font-bold shadow-[0_2px_0_#241610] hover:bg-[#FF7A59] hover:text-white transition"
          >
            <span className="w-5 h-5 rounded-full bg-[#FF7A59] text-white flex items-center justify-center border border-[#241610]">
              <Plus className="w-3 h-3" />
            </span>
            <span>{primaryCtaLabel}</span>
          </button>

          <div className="hidden sm:flex flex-wrap items-center gap-1.5">
            {quickTabs.map((qt, idx) => (
              <button
                key={qt.label}
                type="button"
                onClick={qt.onClick}
                className={`px-3 py-1.5 rounded-full border border-[#241610] text-[11px] font-bold transition ${
                  qt.active || idx === 0
                    ? 'bg-white shadow-[0_2px_0_#241610]'
                    : 'bg-[#FAF6EE] hover:bg-white'
                }`}
              >
                {qt.label}
              </button>
            ))}
          </div>
        </div>

        <select
          aria-label="Date range"
          value={range}
          onChange={(e) => setRange(e.target.value as any)}
          className="px-3.5 py-1.5 rounded-full bg-[#FF7A59] text-white border border-[#241610] text-[11px] font-bold shadow-[0_2px_0_#241610] cursor-pointer focus:outline-none"
        >
          <option value="7d" className="text-[#18181B] bg-white">Last 7 days</option>
          <option value="30d" className="text-[#18181B] bg-white">Last 30 days</option>
          <option value="all" className="text-[#18181B] bg-white">All Time</option>
        </select>
      </div>

      {/* 3 SIGNATURE BOLD PASTEL KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {kpis.map((kpi) => {
          const st = KPI_STYLE[kpi.tone];
          return (
            <div
              key={kpi.label}
              className={`${st.card} rounded-2xl border border-[#241610] p-4 shadow-[0_3px_0_#241610] flex items-center gap-3.5 min-w-0`}
            >
              <div
                className={`w-12 h-12 rounded-full ${st.iconBg} border border-[#241610] flex items-center justify-center shrink-0`}
              >
                <KpiIcon icon={kpi.icon} />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-[#18181B]/80 truncate">{kpi.label}</div>
                <div className="text-xl sm:text-2xl font-extrabold leading-tight text-[#11181C] truncate">
                  {kpi.value}
                </div>
                <div className="text-[10px] font-semibold text-[#18181B]/75 truncate">{kpi.sub}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* MAIN GRID: PROGRESS TABLE + CHECKLIST (LEFT) | GAUGE + LIVE FEED (RIGHT) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT COLUMN */}
        <div className="xl:col-span-8 space-y-4 min-w-0">
          {/* TABLE CARD */}
          <div className="bg-white rounded-3xl border border-[#241610] p-4 sm:p-5 shadow-[0_3px_0_#241610] space-y-3 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-extrabold">{tableTitle}</h3>
              {tableActionLabel && onTableAction && (
                <button
                  type="button"
                  onClick={onTableAction}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#241610] text-[11px] font-bold hover:bg-[#F6EE3A] transition shadow-[0_2px_0_#241610]"
                >
                  <Plus className="w-3 h-3 text-[#FF7A59]" /> {tableActionLabel}
                </button>
              )}
            </div>

            {rows.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500">
                No {mode === 'admin' ? 'orders or projects' : 'orders'} recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto -mx-1 px-1">
                <table className="w-full min-w-[520px] text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-zinc-200 text-[11px] text-zinc-500 font-bold">
                      <th className="py-2 pr-3">Name</th>
                      <th className="py-2 px-2">Owner</th>
                      <th className="py-2 px-2">Date</th>
                      <th className="py-2 px-2">Status</th>
                      <th className="py-2 pl-2 w-28">Progress</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {rows.map((row) => (
                      <tr key={row.id} className="hover:bg-[#FAF6EE]/70 transition">
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-[#18181B] truncate max-w-[190px]">
                            {row.title}
                          </div>
                          <div className="text-[10px] text-zinc-500 truncate max-w-[190px]">
                            {row.subtitle}
                          </div>
                        </td>
                        <td className="py-2.5 px-2">
                          <div className="w-7 h-7 rounded-full bg-[#FAF6EE] border border-[#241610] text-[10px] font-extrabold flex items-center justify-center">
                            {row.avatarText}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-[11px] text-zinc-600 whitespace-nowrap">
                          {row.date}
                        </td>
                        <td className="py-2.5 px-2">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full border border-[#241610] text-[10px] font-bold whitespace-nowrap ${STATUS_PILL[row.status]}`}
                          >
                            {row.statusLabel}
                          </span>
                        </td>
                        <td className="py-2.5 pl-2">
                          <div className="h-4 rounded-full bg-zinc-100 border border-[#241610] overflow-hidden relative">
                            <div
                              className={`h-full ${BAR_COLOR[row.status]} transition-all duration-500`}
                              style={{ width: `${Math.max(8, Math.min(100, row.progress))}%` }}
                            />
                            <span className="absolute inset-0 flex items-center justify-center text-[9px] font-extrabold text-[#11181C]">
                              {Math.round(row.progress)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* TASKS / ACTION CHECKLIST CARD */}
          <div className="bg-white rounded-3xl border border-[#241610] p-4 sm:p-5 shadow-[0_3px_0_#241610] space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm sm:text-base font-extrabold flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#FF7A59]" /> {tasksTitle}
              </h3>
              <span className="text-[11px] font-bold text-zinc-500">
                {tasks.filter((t) => t.done).length} / {tasks.length} Done
              </span>
            </div>
            <div className="divide-y divide-zinc-100">
              {tasks.map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={task.onClick}
                  className="w-full py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 text-left hover:bg-[#FAF6EE]/70 rounded-xl px-2 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {task.done ? (
                      <CheckCircle2 className="w-4 h-4 text-[#2BB896] shrink-0" />
                    ) : (
                      <Circle className="w-4 h-4 text-[#241610] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#18181B] truncate">{task.title}</div>
                      <div className="text-[10px] text-zinc-500 truncate">{task.meta}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 ml-6 sm:ml-0">
                    <span
                      className={`px-2.5 py-0.5 rounded-full border border-[#241610] text-[10px] font-bold ${PRIORITY_PILL[task.priority]}`}
                    >
                      {task.priority}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full border border-[#241610] bg-white text-[10px] font-bold">
                      {task.status}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: OVERALL PROGRESS GAUGE + LIVE FEED */}
        <div className="xl:col-span-4 space-y-4 min-w-0">
          {/* OVERALL PROGRESS SEMI-CIRCULAR GAUGE */}
          <div className="bg-white rounded-3xl border border-[#241610] p-4 sm:p-5 shadow-[0_3px_0_#241610] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-extrabold">{progressStats.label}</h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[#FF7A59] text-white border border-[#241610] text-[10px] font-bold">
                Live
              </span>
            </div>

            <div className="relative flex flex-col items-center justify-center pt-1">
              <svg viewBox="0 0 200 116" className="w-full max-w-[240px] h-auto">
                {/* Base Track */}
                <path
                  d="M 22 98 A 78 78 0 0 1 178 98"
                  fill="none"
                  stroke="#EFECE6"
                  strokeWidth="16"
                  strokeLinecap="round"
                />
                {/* Blue segment (Pending) */}
                {segBlue > 0 && (
                  <path
                    d="M 22 98 A 78 78 0 0 1 178 98"
                    fill="none"
                    stroke="#93AEFA"
                    strokeWidth="14"
                    strokeDasharray={`${segBlue} ${halfCirc * 2}`}
                    strokeDashoffset={0}
                  />
                )}
                {/* Yellow segment (In progress) */}
                {segYellow > 0 && (
                  <path
                    d="M 22 98 A 78 78 0 0 1 178 98"
                    fill="none"
                    stroke="#F6EE3A"
                    strokeWidth="14"
                    strokeDasharray={`${segYellow} ${halfCirc * 2}`}
                    strokeDashoffset={-segBlue}
                  />
                )}
                {/* Teal segment (Completed) */}
                {segTeal > 0 && (
                  <path
                    d="M 22 98 A 78 78 0 0 1 178 98"
                    fill="none"
                    stroke="#2BB896"
                    strokeWidth="14"
                    strokeDasharray={`${segTeal} ${halfCirc * 2}`}
                    strokeDashoffset={-(segBlue + segYellow)}
                  />
                )}
                {/* Crisp outer dark hairline */}
                <path
                  d="M 15 98 A 85 85 0 0 1 185 98"
                  fill="none"
                  stroke="#241610"
                  strokeWidth="1.2"
                />
              </svg>

              <div className="w-24 h-24 rounded-full bg-white border-2 border-[#241610] flex flex-col items-center justify-center -mt-20 shadow-[0_2px_0_#241610]">
                <span className="text-2xl font-extrabold leading-none">{pct}%</span>
                <span className="text-[10px] font-bold text-zinc-500 mt-1">Completed</span>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-1.5 pt-2 text-center border-t border-zinc-100">
              <div>
                <div className="text-sm font-extrabold">{progressStats.total}</div>
                <div className="text-[9px] text-zinc-500 font-semibold">Total</div>
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#1D8C71]">{progressStats.completed}</div>
                <div className="text-[9px] text-zinc-500 font-semibold">Done</div>
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#4969D1]">{progressStats.delayed}</div>
                <div className="text-[9px] text-zinc-500 font-semibold">Pending</div>
              </div>
              <div>
                <div className="text-sm font-extrabold text-[#A38A00]">{progressStats.ongoing}</div>
                <div className="text-[9px] text-zinc-500 font-semibold">Active</div>
              </div>
            </div>
          </div>

          {/* LIVE FEED / CHATS-STYLE ACTIVITY PANEL */}
          <div className="bg-white rounded-3xl border border-[#241610] p-4 shadow-[0_3px_0_#241610] space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-extrabold flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-[#FF7A59]" /> {feedTitle}
              </h3>
              <span className="text-[10px] font-bold text-zinc-500">{filteredFeed.length}</span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={feedQuery}
                onChange={(e) => setFeedQuery(e.target.value)}
                placeholder="Search activity..."
                className="w-full pl-8 pr-3 py-1.5 rounded-full bg-[#FAF6EE] border border-[#241610] text-[11px] focus:outline-none"
              />
            </div>

            <div className="flex gap-1.5 text-[10px] font-bold">
              {(['All', 'Orders', 'Messages'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFeedTab(tab)}
                  className={`px-3 py-1 rounded-full border border-[#241610] transition ${
                    feedTab === tab
                      ? 'bg-[#FF7A59] text-white'
                      : 'bg-white text-[#18181B] hover:bg-[#FAF6EE]'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
              {filteredFeed.length === 0 ? (
                <div className="py-5 text-center text-[11px] text-zinc-500">
                  No recent activity matches.
                </div>
              ) : (
                filteredFeed.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-2xl border border-[#241610] bg-[#FFFDF9] flex items-center gap-2.5 hover:bg-[#F6EE3A]/35 transition"
                  >
                    <div
                      className={`w-8 h-8 rounded-full border border-[#241610] flex items-center justify-center text-[10px] font-extrabold shrink-0 ${
                        item.avatarBg || 'bg-[#93AEFA]'
                      }`}
                    >
                      {item.avatarText}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold truncate">{item.name}</span>
                        <span className="text-[9px] text-zinc-500 shrink-0">{item.time}</span>
                      </div>
                      <div className="text-[10px] text-zinc-600 truncate">{item.text}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
