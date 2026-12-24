'use client';

import { useMemo, useState } from 'react';
import { Award, Calendar, Filter, Package, TrendingUp } from 'lucide-react';

interface BestSellingAnalyticsProps {
  orders: any[];
  products: any[];
  role: 'admin' | 'seller';
}

type DatePreset = 'TODAY' | 'YESTERDAY' | 'LAST_7' | 'LAST_30' | 'ALL' | 'CUSTOM';

export function BestSellingAnalytics({ orders, products, role }: BestSellingAnalyticsProps) {
  const [preset, setPreset] = useState<DatePreset>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState<'units' | 'revenue'>('units');

  const categories = useMemo(() => {
    const s = new Set<string>();
    products.forEach((p) => {
      if (p?.category) s.add(String(p.category));
    });
    return Array.from(s).sort();
  }, [products]);

  const { ranked, totalUnits, totalRevenue, filteredOrderCount } = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const yesterdayStr = yest.toISOString().slice(0, 10);
    const d7 = new Date(now);
    d7.setDate(now.getDate() - 6);
    const last7Str = d7.toISOString().slice(0, 10);
    const d30 = new Date(now);
    d30.setDate(now.getDate() - 29);
    const last30Str = d30.toISOString().slice(0, 10);

    const productById = new Map<string, any>();
    const productByName = new Map<string, any>();
    for (const p of products) {
      if (p?.id) productById.set(p.id, p);
      if (p?.name) productByName.set(String(p.name).toLowerCase(), p);
    }

    const agg = new Map<
      string,
      {
        key: string;
        name: string;
        category: string;
        image: string;
        units: number;
        revenueInr: number;
        ordersCount: number;
      }
    >();

    let matchedOrders = 0;

    for (const o of orders) {
      const status = String(o?.status || '').toUpperCase();
      if (status === 'CANCELLED' || status === 'REJECTED') continue;
      const dtRaw = o?.createdAt || o?.order?.createdAt;
      const dStr = dtRaw ? new Date(dtRaw).toISOString().slice(0, 10) : todayStr;

      if (preset === 'TODAY' && dStr !== todayStr) continue;
      if (preset === 'YESTERDAY' && dStr !== yesterdayStr) continue;
      if (preset === 'LAST_7' && dStr < last7Str) continue;
      if (preset === 'LAST_30' && dStr < last30Str) continue;
      if (preset === 'CUSTOM') {
        if (fromDate && dStr < fromDate) continue;
        if (toDate && dStr > toDate) continue;
      }

      const items = Array.isArray(o?.items) ? o.items : [];
      if (items.length === 0) continue;
      let orderMatchedItem = false;

      for (const it of items) {
        const prod =
          (it.productId && productById.get(it.productId)) ||
          (it.productName && productByName.get(String(it.productName).toLowerCase()));
        const cat = String(prod?.category || 'Handcrafted');
        if (categoryFilter !== 'ALL' && cat !== categoryFilter) continue;

        orderMatchedItem = true;
        const name = String(it.productName || prod?.name || 'KalaSetu Craft');
        const key = prod?.id || name.toLowerCase();
        const qty = Math.max(1, Number(it.quantity || 1));
        const unitPrice = Number(it.unitPriceInr || it.priceInr || prod?.priceInr || 0);
        const rev = unitPrice * qty;

        const prev = agg.get(key) || {
          key,
          name,
          category: cat,
          image: prod?.images?.[0] || it.image || '',
          units: 0,
          revenueInr: 0,
          ordersCount: 0,
        };
        prev.units += qty;
        prev.revenueInr += rev;
        prev.ordersCount += 1;
        agg.set(key, prev);
      }

      if (orderMatchedItem) matchedOrders += 1;
    }

    const list = Array.from(agg.values()).sort((a, b) =>
      sortBy === 'revenue' ? b.revenueInr - a.revenueInr : b.units - a.units,
    );

    return {
      ranked: list,
      totalUnits: list.reduce((s, r) => s + r.units, 0),
      totalRevenue: list.reduce((s, r) => s + r.revenueInr, 0),
      filteredOrderCount: matchedOrders,
    };
  }, [orders, products, preset, fromDate, toDate, categoryFilter, sortBy]);

  const maxMetric = Math.max(
    1,
    ...ranked.map((r) => (sortBy === 'revenue' ? r.revenueInr : r.units)),
  );
  const topProduct = ranked[0];

  return (
    <div className="space-y-4 text-xs">
      {/* Filter Controls */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-3.5 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-zinc-900 text-sm">
            <TrendingUp className="w-4 h-4 text-[#9C3D24]" />
            <span>
              {role === 'admin' ? 'Platform Best-Selling Products' : 'Your Best-Selling Products'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['TODAY', 'Today'],
                ['YESTERDAY', 'Yesterday'],
                ['LAST_7', 'Last 7 Days'],
                ['LAST_30', 'Last 30 Days'],
                ['ALL', 'All Time'],
                ['CUSTOM', 'Custom Dates'],
              ] as Array<[DatePreset, string]>
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPreset(k)}
                className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold transition ${
                  preset === k
                    ? 'bg-[#241610] text-amber-300 border-[#241610]'
                    : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1 border-t border-zinc-100">
          {preset === 'CUSTOM' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 font-semibold text-zinc-600">
                <Calendar className="w-3.5 h-3.5" /> From:
              </span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-zinc-200 bg-zinc-50 text-xs"
              />
              <span className="font-semibold text-zinc-600">To:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2.5 py-1 rounded-lg border border-zinc-200 bg-zinc-50 text-xs"
              />
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-zinc-500" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'units' | 'revenue')}
            className="px-2.5 py-1.5 rounded-xl border border-zinc-200 bg-zinc-50 text-xs font-semibold"
          >
            <option value="units">Rank by Units Sold</option>
            <option value="revenue">Rank by Revenue (₹)</option>
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-[#241610] text-white rounded-2xl p-4 space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-amber-300 font-bold">
            #1 Best Seller
          </div>
          <div className="font-bold text-sm truncate">
            {topProduct ? topProduct.name : 'No sales in range'}
          </div>
          <div className="text-[11px] text-zinc-300">
            {topProduct
              ? `${topProduct.units} sold · ₹${topProduct.revenueInr.toLocaleString('en-IN')}`
              : 'Try expanding date filter'}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
            Units Sold
          </div>
          <div className="text-xl font-extrabold text-zinc-900">{totalUnits}</div>
          <div className="text-[11px] text-zinc-500">Across {ranked.length} product(s)</div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
            Product Revenue
          </div>
          <div className="text-xl font-extrabold text-emerald-700">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-zinc-500">In selected period</div>
        </div>
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-1">
          <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
            Matching Orders
          </div>
          <div className="text-xl font-extrabold text-[#9C3D24]">{filteredOrderCount}</div>
          <div className="text-[11px] text-zinc-500">Excludes cancelled/rejected</div>
        </div>
      </div>

      {/* Visual Ranking List */}
      <div className="bg-white rounded-2xl border border-zinc-200 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-sm text-zinc-900 flex items-center gap-1.5">
            <Award className="w-4 h-4 text-amber-600" /> Top Selling Products Breakdown
          </h3>
          <span className="text-[11px] text-zinc-500">{ranked.length} items</span>
        </div>

        {ranked.length === 0 ? (
          <div className="py-8 text-center text-zinc-500">
            <Package className="w-7 h-7 mx-auto mb-2 text-zinc-300" />
            No product sales found for the selected date range &amp; filters.
          </div>
        ) : (
          <div className="space-y-2.5">
            {ranked.slice(0, 10).map((item, idx) => {
              const val = sortBy === 'revenue' ? item.revenueInr : item.units;
              const pct = Math.max(6, Math.round((val / maxMetric) * 100));
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-extrabold flex items-center justify-center shrink-0 ${
                          idx === 0
                            ? 'bg-[#FCD33A] text-[#18181B] border border-[#241610]'
                            : 'bg-zinc-100 text-zinc-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-zinc-900 truncate">{item.name}</span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-zinc-100 text-zinc-600 shrink-0">
                        {item.category}
                      </span>
                    </div>
                    <div className="shrink-0 font-bold text-zinc-900">
                      {item.units} units ·{' '}
                      <span className="text-emerald-700">
                        ₹{item.revenueInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-zinc-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        idx === 0 ? 'bg-[#9C3D24]' : 'bg-amber-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
