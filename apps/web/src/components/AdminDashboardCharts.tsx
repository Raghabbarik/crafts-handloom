'use client';

import {
  Activity,
  BarChart3,
  Filter,
  Package,
  RotateCcw,
  ShieldCheck,
  ShoppingCart,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useMemo, useState } from 'react';

interface AdminDashboardChartsProps {
  orders: any[];
  sellers: any[];
  products: any[];
  returns: any[];
  problems: any[];
  categories: Array<{ slug: string; label: string }>;
  onNavigate?: (tab: string) => void;
}

const MPL_COLORS = [
  '#1f77b4', // matplotlib tab:blue
  '#ff7f0e', // matplotlib tab:orange
  '#2ca02c', // matplotlib tab:green
  '#d62728', // matplotlib tab:red
  '#9467bd', // matplotlib tab:purple
  '#8c564b', // matplotlib tab:brown
  '#e377c2', // matplotlib tab:pink
];

export function AdminDashboardCharts({
  orders,
  sellers,
  products,
  returns,
  problems,
  categories,
  onNavigate,
}: AdminDashboardChartsProps) {
  const [dateRange, setDateRange] = useState<'ALL' | 'TODAY' | '7D' | '30D' | 'CUSTOM'>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [catFilter, setCatFilter] = useState('ALL');
  const [sellerStatusFilter, setSellerStatusFilter] = useState('ALL');
  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');

  const inDateRange = (iso?: string) => {
    if (dateRange === 'ALL') return true;
    if (!iso) return false;
    const t = new Date(iso).getTime();
    if (Number.isNaN(t)) return false;
    const now = Date.now();
    if (dateRange === 'TODAY') {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      return t >= start.getTime();
    }
    if (dateRange === '7D') return t >= now - 7 * 86400000;
    if (dateRange === '30D') return t >= now - 30 * 86400000;
    if (dateRange === 'CUSTOM') {
      if (fromDate && t < new Date(fromDate).getTime()) return false;
      if (toDate && t > new Date(`${toDate}T23:59:59`).getTime()) return false;
    }
    return true;
  };

  const filteredOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (!inDateRange(o.createdAt)) return false;
        if (orderStatusFilter !== 'ALL' && o.status !== orderStatusFilter) return false;
        return true;
      }),
    [orders, dateRange, fromDate, toDate, orderStatusFilter],
  );

  const filteredProducts = useMemo(
    () =>
      products.filter((p) => {
        if (!inDateRange(p.createdAt)) return false;
        if (catFilter !== 'ALL' && p.category !== catFilter) return false;
        return true;
      }),
    [products, dateRange, fromDate, toDate, catFilter],
  );

  const filteredSellers = useMemo(
    () =>
      sellers.filter((s) => {
        if (!inDateRange(s.createdAt)) return false;
        if (sellerStatusFilter !== 'ALL' && s.status !== sellerStatusFilter) return false;
        return true;
      }),
    [sellers, dateRange, fromDate, toDate, sellerStatusFilter],
  );

  const filteredReturns = useMemo(
    () => returns.filter((r) => inDateRange(r.createdAt)),
    [returns, dateRange, fromDate, toDate],
  );

  // KPIs
  const totalGmv = filteredOrders.reduce((s, o) => s + Number(o.amountInr || o.totalInr || 0), 0);
  const commissionEst = Math.round(totalGmv * 0.15);
  const verifiedSellers = filteredSellers.filter((s) => s.status === 'VERIFIED').length;
  const approvedProducts = filteredProducts.filter((p) => p.status === 'APPROVED').length;
  const pendingSellers = filteredSellers.filter((s) => s.status === 'PENDING').length;

  // Fig 1: Revenue & Order Count Time Series (matplotlib line + markers)
  const timeSeries = useMemo(() => {
    const bucket = new Map<string, { label: string; revenue: number; count: number }>();
    const sorted = [...filteredOrders].sort((a, b) =>
      String(a.createdAt || '').localeCompare(String(b.createdAt || '')),
    );
    for (const o of sorted) {
      const d = o.createdAt ? new Date(o.createdAt) : new Date();
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`;
      const lbl = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const prev = bucket.get(key) || { label: lbl, revenue: 0, count: 0 };
      prev.revenue += Number(o.amountInr || o.totalInr || 0);
      prev.count += 1;
      bucket.set(key, prev);
    }
    const pts = Array.from(bucket.values());
    if (pts.length === 0) {
      return [
        { label: 'Day 1', revenue: 0, count: 0 },
        { label: 'Day 2', revenue: 0, count: 0 },
        { label: 'Today', revenue: 0, count: 0 },
      ];
    }
    return pts.slice(-10);
  }, [filteredOrders]);

  // Fig 2: Orders by Status Bar Chart
  const statusBars = useMemo(() => {
    const stages = [
      { key: 'PLACED_AND_PAID', label: 'Placed', color: '#1f77b4' },
      { key: 'ACCEPTED', label: 'Accepted', color: '#ff7f0e' },
      { key: 'PACKED', label: 'Packed', color: '#9467bd' },
      { key: 'IN_TRANSIT', label: 'In Transit', color: '#17becf' },
      { key: 'DELIVERED', label: 'Delivered', color: '#2ca02c' },
      { key: 'RETURNED_TO_SELLER', label: 'Returned', color: '#d62728' },
    ];
    return stages.map((st) => ({
      ...st,
      count: filteredOrders.filter((o) =>
        st.key === 'IN_TRANSIT'
          ? ['IN_TRANSIT', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DISPATCHED'].includes(o.status)
          : o.status === st.key,
      ).length,
    }));
  }, [filteredOrders]);

  // Fig 3: Products by Category Horizontal Bar Chart
  const categoryBars = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of filteredProducts) {
      const k = p.category || 'other';
      map.set(k, (map.get(k) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([slug, count], idx) => ({
        slug,
        label: categories.find((c) => c.slug === slug)?.label || slug.replace(/-/g, ' '),
        count,
        color: MPL_COLORS[idx % MPL_COLORS.length],
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 7);
  }, [filteredProducts, categories]);

  // Fig 4: Seller Status Donut
  const sellerSlices = useMemo(() => {
    const items = [
      { label: 'Verified', count: sellers.filter((s) => s.status === 'VERIFIED').length, color: '#2ca02c' },
      { label: 'Pending', count: sellers.filter((s) => s.status === 'PENDING').length, color: '#ff7f0e' },
      { label: 'Rejected', count: sellers.filter((s) => s.status === 'REJECTED').length, color: '#d62728' },
    ].filter((i) => i.count > 0);
    const sum = items.reduce((s, i) => s + i.count, 0) || 1;
    let offset = 0;
    return items.map((it) => {
      const pct = it.count / sum;
      const dash = pct * 276.46;
      const seg = { ...it, pct: Math.round(pct * 100), dash, offset };
      offset -= dash;
      return seg;
    });
  }, [sellers]);

  // Fig 5: Payment split
  const onlineCount = filteredOrders.filter((o) => (o.paymentMethod || o.order?.paymentMethod || 'ONLINE') !== 'COD').length;
  const codCount = filteredOrders.length - onlineCount;
  const paySum = Math.max(1, onlineCount + codCount);

  // Recent Activity Feed
  const activityFeed = useMemo(() => {
    const events: Array<{ id: string; kind: string; text: string; at: string; tone: string }> = [];
    for (const o of filteredOrders.slice(0, 5)) {
      events.push({
        id: `ord-${o.id}`,
        kind: 'ORDER',
        text: `Order ${o.subOrderNumber || o.orderNumber || ''} · ₹${Number(o.amountInr || o.totalInr || 0).toLocaleString('en-IN')} (${String(o.status || '').replace(/_/g, ' ')})`,
        at: o.createdAt || '',
        tone: 'bg-blue-100 text-blue-800',
      });
    }
    for (const s of filteredSellers.slice(0, 4)) {
      events.push({
        id: `sel-${s.id}`,
        kind: 'SELLER',
        text: `Seller "${s.shopName || s.makerName}" — ${s.status}`,
        at: s.createdAt || '',
        tone: 'bg-emerald-100 text-emerald-800',
      });
    }
    for (const p of filteredProducts.slice(0, 4)) {
      events.push({
        id: `prd-${p.id}`,
        kind: 'CRAFT',
        text: `Product "${String(p.name || '').replace('[SAMPLE] ', '')}" — ${p.status}`,
        at: p.createdAt || '',
        tone: 'bg-amber-100 text-amber-800',
      });
    }
    return events
      .sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))
      .slice(0, 8);
  }, [filteredOrders, filteredSellers, filteredProducts]);

  // SVG plot geometry for Fig 1 (matplotlib style axes)
  const plotW = 540;
  const plotH = 190;
  const padL = 54;
  const padR = 20;
  const padT = 18;
  const padB = 34;
  const innerW = plotW - padL - padR;
  const innerH = plotH - padT - padB;
  const maxRev = Math.max(1000, ...timeSeries.map((p) => p.revenue));
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxRev * f));

  const coords = timeSeries.map((pt, i) => ({
    ...pt,
    x: padL + (timeSeries.length > 1 ? (i / (timeSeries.length - 1)) * innerW : innerW / 2),
    y: padT + innerH - (pt.revenue / maxRev) * innerH,
  }));
  const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x} ${padT + innerH} L ${coords[0].x} ${padT + innerH} Z`
      : '';

  const maxStatusCount = Math.max(1, ...statusBars.map((b) => b.count));
  const maxCatCount = Math.max(1, ...categoryBars.map((b) => b.count));

  return (
    <div className="space-y-5 text-xs">
      {/* COMPACT MULTI-FILTER TOOLBAR */}
      <div className="bg-white rounded-xl border border-zinc-200 px-3 py-2 flex flex-wrap items-center gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 font-bold text-zinc-800 mr-1 shrink-0">
          <Filter className="w-3.5 h-3.5 text-[#1f77b4]" />
          <span>Filters:</span>
        </div>
        <select
          aria-label="Date Period"
          value={dateRange}
          onChange={(e) => setDateRange(e.target.value as any)}
          className="px-2 py-1 rounded-lg border border-zinc-300 bg-zinc-50 font-semibold"
        >
          <option value="ALL">All Time</option>
          <option value="TODAY">Today</option>
          <option value="7D">Last 7 Days</option>
          <option value="30D">Last 30 Days</option>
          <option value="CUSTOM">Custom Range</option>
        </select>
        <select
          aria-label="Category Filter"
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="px-2 py-1 rounded-lg border border-zinc-300 bg-zinc-50 font-semibold"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Seller Status Filter"
          value={sellerStatusFilter}
          onChange={(e) => setSellerStatusFilter(e.target.value)}
          className="px-2 py-1 rounded-lg border border-zinc-300 bg-zinc-50 font-semibold"
        >
          <option value="ALL">All Sellers</option>
          <option value="VERIFIED">Verified</option>
          <option value="PENDING">Pending</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <select
          aria-label="Order Status Filter"
          value={orderStatusFilter}
          onChange={(e) => setOrderStatusFilter(e.target.value)}
          className="px-2 py-1 rounded-lg border border-zinc-300 bg-zinc-50 font-semibold"
        >
          <option value="ALL">All Orders</option>
          <option value="PLACED_AND_PAID">Placed &amp; Paid</option>
          <option value="ACCEPTED">Accepted</option>
          <option value="PACKED">Packed</option>
          <option value="IN_TRANSIT">In Transit</option>
          <option value="DELIVERED">Delivered</option>
        </select>
        {dateRange === 'CUSTOM' && (
          <>
            <input
              type="date"
              aria-label="From Date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2 py-1 rounded-lg border border-zinc-300 bg-zinc-50"
            />
            <input
              type="date"
              aria-label="To Date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2 py-1 rounded-lg border border-zinc-300 bg-zinc-50"
            />
          </>
        )}
        <button
          type="button"
          onClick={() => {
            setDateRange('ALL');
            setFromDate('');
            setToDate('');
            setCatFilter('ALL');
            setSellerStatusFilter('ALL');
            setOrderStatusFilter('ALL');
          }}
          className="ml-auto text-[11px] font-semibold text-[#1f77b4] hover:underline"
        >
          Reset
        </button>
      </div>

      {/* 6 SUMMARY KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total GMV', value: `₹${totalGmv.toLocaleString('en-IN')}`, sub: `Est. Fee ₹${commissionEst}`, icon: Wallet, dark: true },
          { label: 'Filtered Orders', value: filteredOrders.length, sub: `${onlineCount} Online · ${codCount} COD`, icon: ShoppingCart },
          { label: 'Verified Sellers', value: verifiedSellers, sub: `${pendingSellers} awaiting review`, icon: Users },
          { label: 'Live Products', value: approvedProducts, sub: `${filteredProducts.length} total crafts`, icon: Package },
          { label: 'Returns', value: filteredReturns.length, sub: 'In selected period', icon: RotateCcw },
          { label: 'Problems', value: problems.length, sub: 'Needs attention', icon: TrendingUp },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className={`rounded-2xl p-4 space-y-1.5 border ${
                kpi.dark ? 'bg-[#18181B] text-white border-[#18181B]' : 'bg-white border-zinc-200 text-zinc-900'
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide opacity-70">
                <span>{kpi.label}</span>
                <Icon className="w-3.5 h-3.5 text-amber-500" />
              </div>
              <div className="text-xl font-bold">{kpi.value}</div>
              <div className={`text-[10px] ${kpi.dark ? 'text-emerald-400' : 'text-zinc-500'}`}>
                {kpi.sub}
              </div>
            </div>
          );
        })}
      </div>

      {/* MATPLOTLIB-STYLE CHARTS GRID ROW 1 */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Fig 1: Revenue Line & Area Plot */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-4 space-y-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-bold text-sm text-zinc-900 flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#1f77b4]" />
                Figure 1: Revenue Trend (INR) Over Time
              </h3>
              <p className="text-[10px] text-zinc-500 font-mono">
                matplotlib-style time series · dashed grid · circular markers
              </p>
            </div>
            <span className="px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] font-mono font-bold text-[#1f77b4]">
              y = GMV (₹)
            </span>
          </div>

          <svg viewBox={`0 0 ${plotW} ${plotH}`} className="w-full h-52 font-mono">
            {/* White plot box & crisp black axes spines */}
            <rect
              x={padL}
              y={padT}
              width={innerW}
              height={innerH}
              fill="#FAFAFA"
              stroke="#3F3F46"
              strokeWidth="1"
            />
            {yTicks.map((tv) => {
              const y = padT + innerH - (tv / maxRev) * innerH;
              return (
                <g key={tv}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={padL + innerW}
                    y2={y}
                    stroke="#D4D4D8"
                    strokeDasharray="4 3"
                    strokeWidth="0.9"
                  />
                  <text x={padL - 6} y={y + 3} textAnchor="end" fontSize="9" fill="#52525B">
                    ₹{tv >= 1000 ? `${(tv / 1000).toFixed(1)}k` : tv}
                  </text>
                </g>
              );
            })}
            {areaPath && <path d={areaPath} fill="#1f77b4" fillOpacity="0.14" />}
            {linePath && <path d={linePath} fill="none" stroke="#1f77b4" strokeWidth="2.2" />}
            {coords.map((c, idx) => (
              <g key={idx}>
                <circle cx={c.x} cy={c.y} r="3.6" fill="#ff7f0e" stroke="#FFFFFF" strokeWidth="1.2">
                  <title>{`${c.label}: ₹${c.revenue.toLocaleString('en-IN')} (${c.count} orders)`}</title>
                </circle>
                <text x={c.x} y={padT + innerH + 14} textAnchor="middle" fontSize="8.5" fill="#52525B">
                  {c.label}
                </text>
              </g>
            ))}
            <text x={padL + innerW / 2} y={plotH - 4} textAnchor="middle" fontSize="9.5" fill="#27272A" fontWeight="bold">
              Order Date
            </text>
          </svg>
        </div>

        {/* Fig 4: Seller Verification Donut */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
          <div>
            <h3 className="font-bold text-sm text-zinc-900 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#2ca02c]" />
              Figure 2: Seller Status Split
            </h3>
            <p className="text-[10px] text-zinc-500 font-mono">Total sellers: {sellers.length}</p>
          </div>
          <div className="flex items-center gap-4 pt-2">
            <svg viewBox="0 0 120 120" className="w-32 h-32 shrink-0">
              <circle cx="60" cy="60" r="44" fill="none" stroke="#E4E4E7" strokeWidth="16" />
              {sellerSlices.map((s) => (
                <circle
                  key={s.label}
                  cx="60"
                  cy="60"
                  r="44"
                  fill="none"
                  stroke={s.color}
                  strokeWidth="16"
                  strokeDasharray={`${s.dash} 276.46`}
                  strokeDashoffset={s.offset}
                  transform="rotate(-90 60 60)"
                >
                  <title>{`${s.label}: ${s.count} (${s.pct}%)`}</title>
                </circle>
              ))}
              <text x="60" y="57" textAnchor="middle" fontSize="14" fontWeight="bold" fill="#18181B">
                {sellers.length}
              </text>
              <text x="60" y="70" textAnchor="middle" fontSize="8" fill="#71717A">
                SELLERS
              </text>
            </svg>
            <div className="space-y-2 flex-1">
              {sellerSlices.length === 0 ? (
                <div className="text-zinc-400">No sellers yet</div>
              ) : (
                sellerSlices.map((s) => (
                  <div key={s.label} className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ background: s.color }} />
                      {s.label}
                    </span>
                    <span className="font-mono font-bold text-zinc-900">
                      {s.count} ({s.pct}%)
                    </span>
                  </div>
                ))
              )}
              {onNavigate && (
                <button
                  type="button"
                  onClick={() => onNavigate('sellers')}
                  className="mt-2 text-[11px] font-semibold text-[#1f77b4] hover:underline"
                >
                  Manage Sellers →
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* MATPLOTLIB-STYLE CHARTS GRID ROW 2 */}
      <div className="grid lg:grid-cols-3 gap-4">
        {/* Fig 2: Orders by Stage Vertical Bar Chart */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-2">
          <h3 className="font-bold text-sm text-zinc-900">Figure 3: Orders by Fulfillment Stage</h3>
          <svg viewBox="0 0 360 175" className="w-full h-44 font-mono">
            <rect x="34" y="14" width="314" height="128" fill="#FAFAFA" stroke="#3F3F46" strokeWidth="1" />
            {[0, 0.5, 1].map((f) => {
              const y = 14 + 128 - f * 128;
              return (
                <g key={f}>
                  <line x1="34" y1={y} x2="348" y2={y} stroke="#D4D4D8" strokeDasharray="3 3" />
                  <text x="29" y={y + 3} textAnchor="end" fontSize="8.5" fill="#52525B">
                    {Math.round(maxStatusCount * f)}
                  </text>
                </g>
              );
            })}
            {statusBars.map((b, i) => {
              const barW = 34;
              const gap = (314 - statusBars.length * barW) / (statusBars.length + 1);
              const x = 34 + gap + i * (barW + gap);
              const h = (b.count / maxStatusCount) * 114;
              const y = 14 + 128 - h;
              return (
                <g key={b.key}>
                  <rect x={x} y={y} width={barW} height={h} fill={b.color} rx="2">
                    <title>{`${b.label}: ${b.count}`}</title>
                  </rect>
                  <text x={x + barW / 2} y={Math.max(24, y - 4)} textAnchor="middle" fontSize="8.5" fill="#18181B" fontWeight="bold">
                    {b.count}
                  </text>
                  <text x={x + barW / 2} y={156} textAnchor="middle" fontSize="8" fill="#52525B">
                    {b.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Fig 3: Products by Craft Category Horizontal Bars */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
          <h3 className="font-bold text-sm text-zinc-900">Figure 4: Crafts by Category</h3>
          <div className="space-y-2.5 pt-1">
            {categoryBars.length === 0 ? (
              <div className="text-zinc-400 py-8 text-center">No products in selected filter</div>
            ) : (
              categoryBars.map((b) => (
                <div key={b.slug} className="space-y-1">
                  <div className="flex justify-between text-[11px] font-mono">
                    <span className="capitalize truncate pr-2 text-zinc-700 font-semibold">{b.label}</span>
                    <span className="font-bold text-zinc-900">{b.count}</span>
                  </div>
                  <div className="h-3.5 rounded bg-zinc-100 border border-zinc-200 overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.max(6, (b.count / maxCatCount) * 100)}%`,
                        backgroundColor: b.color,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
          {/* Payment Method Split */}
          <div className="pt-2 border-t border-zinc-200 space-y-1.5">
            <div className="flex justify-between text-[11px] font-semibold">
              <span>Payment Mix</span>
              <span className="font-mono text-zinc-600">
                Online {Math.round((onlineCount / paySum) * 100)}% · COD {Math.round((codCount / paySum) * 100)}%
              </span>
            </div>
            <div className="h-3 rounded overflow-hidden flex border border-zinc-200">
              <div style={{ width: `${(onlineCount / paySum) * 100}%`, background: '#1f77b4' }} />
              <div style={{ width: `${(codCount / paySum) * 100}%`, background: '#ff7f0e' }} />
            </div>
          </div>
        </div>

        {/* Live Website Activity Stream */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-sm text-zinc-900 flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#9C3D24]" /> Recent Website Activity
            </h3>
            <span className="text-[10px] font-mono text-zinc-400">Live</span>
          </div>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {activityFeed.length === 0 ? (
              <div className="py-8 text-center text-zinc-400">No recent activity matching filters.</div>
            ) : (
              activityFeed.map((ev) => (
                <div key={ev.id} className="p-2.5 rounded-xl bg-zinc-50 border border-zinc-200 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${ev.tone}`}>
                      {ev.kind}
                    </span>
                    <span className="text-[9px] text-zinc-400 font-mono">
                      {ev.at ? new Date(ev.at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : ''}
                    </span>
                  </div>
                  <div className="text-[11px] font-medium text-zinc-800 leading-snug">{ev.text}</div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
