import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  Timer,
} from 'lucide-react';
import {
  ALL_STATUSES,
  STATUS_DISPLAY,
  benchmarkFilter,
  type AppConfig,
  type BenchmarkSummary,
  type DeliveryOrder,
  type DeliveryStatus,
  type FilterResult,
  type SeedResult,
} from '../engine/trackerEngine';

interface LiveTrackerViewProps {
  config: AppConfig;
  seedResult: SeedResult;
  query: string;
  statusFilter: string;
  zoneFilter: string;
  onQueryChange: (value: string) => void;
  onStatusChange: (value: string) => void;
  onZoneChange: (value: string) => void;
  onRecordCountChange: (count: number) => void;
  onReseed: () => void;
  filterResult: FilterResult;
  onResetFilters: () => void;
}

const PAGE_SIZE = 50;

const STATUS_TEXT_COLOR: Record<DeliveryStatus, string> = {
  DELIVERED: 'text-[#15803D]',
  OUT_FOR_DELIVERY: 'text-[#0B57D0]',
  PREPARING: 'text-[#B45309]',
  PENDING: 'text-[#475569]',
  CANCELLED: 'text-[#B91C1C]',
};

const STATUS_BAR_COLOR: Record<DeliveryStatus, string> = {
  DELIVERED: 'bg-[#15803D]',
  OUT_FOR_DELIVERY: 'bg-[#0B57D0]',
  PREPARING: 'bg-[#D97706]',
  PENDING: 'bg-[#64748B]',
  CANCELLED: 'bg-[#DC2626]',
};

function formatCurrency(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function formatShortTime(iso: string): string {
  return iso.replace('T', ' ').slice(5, 16);
}

export function LiveTrackerView({
  config,
  seedResult,
  query,
  statusFilter,
  zoneFilter,
  onQueryChange,
  onStatusChange,
  onZoneChange,
  onRecordCountChange,
  onReseed,
  filterResult,
  onResetFilters,
}: LiveTrackerViewProps) {
  const [page, setPage] = useState(0);
  const [benchmark, setBenchmark] = useState<BenchmarkSummary | null>(null);

  const totalMatches = filterResult.matches.length;
  const totalPages = Math.max(1, Math.ceil(totalMatches / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);

  const pageRows: DeliveryOrder[] = useMemo(() => {
    const start = safePage * PAGE_SIZE;
    return filterResult.matches.slice(start, start + PAGE_SIZE);
  }, [filterResult.matches, safePage]);

  const statusBreakdown = useMemo(() => {
    const counts: Record<DeliveryStatus, number> = {
      PENDING: 0,
      PREPARING: 0,
      OUT_FOR_DELIVERY: 0,
      DELIVERED: 0,
      CANCELLED: 0,
    };
    for (let i = 0; i < filterResult.matches.length; i++) {
      counts[filterResult.matches[i].status] += 1;
    }
    return counts;
  }, [filterResult.matches]);

  const handleRunBenchmark = () => {
    const summary = benchmarkFilter(
      seedResult.orders,
      { query, statusRaw: statusFilter, zoneRaw: zoneFilter },
      config,
      config.warmupRuns,
      config.measuredRuns,
    );
    setBenchmark(summary);
  };

  const handleTestOversized = () => {
    setPage(0);
    onQueryChange('x'.repeat(config.maxQueryLength + 12));
  };

  const handleReset = () => {
    setPage(0);
    setBenchmark(null);
    onResetFilters();
  };

  const allIssues = [...seedResult.issues, ...filterResult.issues];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.025em] text-[#0F172A] [text-wrap:balance]">
            Delivery Order Tracker &amp; Timing Benchmark
          </h1>
          <p className="mt-1 text-[13px] text-[#475569]">
            Seed <span className="font-mono tabular-nums">{config.seed}</span>
            <span aria-hidden="true" className="mx-2 text-[#CBD5E1]">·</span>
            Deterministic PRNG mirror of <span className="font-mono text-[#0F172A]">OrderGenerator.java</span>
            <span aria-hidden="true" className="mx-2 text-[#CBD5E1]">·</span>
            Timings measured live in browser JS engine (run <span className="font-mono text-[#0F172A]">./run.sh</span> locally for JDK 21 <span className="font-mono text-[#0F172A]">System.nanoTime()</span>)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onReseed}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#CBD5E1] bg-white px-3.5 text-[13px] font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Re-seed</span>
          </button>
          <button
            type="button"
            onClick={handleRunBenchmark}
            className="inline-flex h-9 items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border border-[#0B57D0] bg-white px-3.5 text-[13px] font-medium text-[#0B57D0] transition-colors hover:bg-[#EFF6FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B57D0]"
          >
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Run Benchmark ({config.warmupRuns}/{config.measuredRuns})</span>
          </button>
        </div>
      </div>

      {/* 4-column unboxed hairline KPI strip */}
      <section
        aria-label="Runtime metrics"
        className="grid grid-cols-2 divide-y divide-[#E2E6EC] rounded-lg border border-[#E2E6EC] bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0"
      >
        <div className="px-5 py-4">
          <div className="text-[12px] font-medium text-[#64748B]">Dataset Size</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums tracking-tight text-[#0F172A]">
            {seedResult.orders.length.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[12px] text-[#64748B]">
            Limit {config.maxRecordCount.toLocaleString()} · {config.zones.length} zones
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-[12px] font-medium text-[#64748B]">Matched Records</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums tracking-tight text-[#0F172A]">
            {totalMatches.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[12px] text-[#64748B] tabular-nums">
            {filterResult.totalScanned > 0
              ? `${((totalMatches / filterResult.totalScanned) * 100).toFixed(1)}% of scanned rows`
              : filterResult.valid
                ? 'Empty dataset scanned'
                : 'Blocked by validation'}
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-[12px] font-medium text-[#64748B]">Seed Duration</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums tracking-tight text-[#0F172A]">
            {seedResult.elapsedMs.toFixed(2)} ms
          </div>
          <div className="mt-0.5 font-mono text-[12px] tabular-nums text-[#64748B]">
            {seedResult.elapsedNanos.toLocaleString()} ns eq.
          </div>
        </div>

        <div className="px-5 py-4">
          <div className="text-[12px] font-medium text-[#64748B]">Filter Duration</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums tracking-tight text-[#0F172A]">
            {filterResult.elapsedMs.toFixed(3)} ms
          </div>
          <div className="mt-0.5 font-mono text-[12px] tabular-nums text-[#64748B]">
            {filterResult.elapsedNanos.toLocaleString()} ns eq.
          </div>
        </div>
      </section>

      {/* Filter Toolbar */}
      <section className="rounded-lg border border-[#E2E6EC] bg-white">
        <div className="flex flex-col gap-3 border-b border-[#E2E6EC] p-4 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setPage(0);
                onQueryChange(e.target.value);
              }}
              aria-label="Filter orders by query"
              placeholder="Search order ID, customer, restaurant, dish, or zone..."
              className="h-10 w-full rounded-md border border-[#CBD5E1] bg-white pl-9 pr-24 text-[13px] text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/15"
            />
            <span
              className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[11px] tabular-nums ${
                query.length > config.maxQueryLength ? 'font-semibold text-[#B91C1C]' : 'text-[#64748B]'
              }`}
            >
              {query.length}/{config.maxQueryLength}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by zone"
              value={zoneFilter}
              onChange={(e) => {
                setPage(0);
                onZoneChange(e.target.value);
              }}
              className="h-10 rounded-md border border-[#CBD5E1] bg-white px-3 text-[13px] text-[#0F172A] focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/15"
            >
              <option value="ALL">All zones</option>
              {config.zones.map((zone) => (
                <option key={zone} value={zone}>
                  {zone}
                </option>
              ))}
            </select>

            <select
              aria-label="Dataset record count"
              value={config.recordCount}
              onChange={(e) => {
                setPage(0);
                setBenchmark(null);
                onRecordCountChange(Number(e.target.value));
              }}
              className="h-10 rounded-md border border-[#CBD5E1] bg-white px-3 text-[13px] text-[#0F172A] focus:border-[#0B57D0] focus:outline-none focus:ring-2 focus:ring-[#0B57D0]/15"
            >
              <option value={0}>0 records (Empty)</option>
              <option value={1000}>1,000 records</option>
              <option value={25000}>25,000 records</option>
              <option value={50000}>50,000 records</option>
            </select>

            <button
              type="button"
              onClick={handleTestOversized}
              className="h-10 whitespace-nowrap shrink-0 rounded-md border border-[#CBD5E1] bg-white px-3 text-[12px] font-medium text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A]"
            >
              Test Oversized Query
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="h-10 whitespace-nowrap shrink-0 rounded-md px-3 text-[12px] font-medium text-[#0B57D0] transition-colors hover:bg-[#EFF6FF]"
            >
              Reset
            </button>
          </div>
        </div>

        {/* Interactive segmented status filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E6EC] bg-[#F8FAFC] px-4 py-2.5">
          <div className="flex items-center gap-1 overflow-x-auto" role="group" aria-label="Status filter">
            <button
              type="button"
              onClick={() => {
                setPage(0);
                onStatusChange('ALL');
              }}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                statusFilter === 'ALL'
                  ? 'bg-white text-[#0F172A] shadow-xs ring-1 ring-[#CBD5E1]'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              All statuses
            </button>
            {ALL_STATUSES.map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setPage(0);
                    onStatusChange(st);
                  }}
                  className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-[12px] font-medium transition-colors ${
                    active
                      ? 'bg-white text-[#0B57D0] shadow-xs ring-1 ring-[#CBD5E1]'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {STATUS_DISPLAY[st]}
                </button>
              );
            })}
          </div>

          <div className="hidden items-center gap-4 text-[12px] text-[#64748B] xl:flex tabular-nums">
            {ALL_STATUSES.map((st) => (
              <span key={st} className="whitespace-nowrap">
                {STATUS_DISPLAY[st]}: <span className="font-mono text-[#0F172A]">{statusBreakdown[st].toLocaleString()}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Non-crashing validation feedback */}
        {allIssues.length > 0 && (
          <div className="border-b border-[#FECACA] bg-[#FEF2F2] px-4 py-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#991B1B]">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Non-crashing validation guard triggered ({allIssues.length})</span>
                </div>
                <ul className="space-y-0.5 pl-6 text-[12px] text-[#7F1D1D]">
                  {allIssues.map((issue, idx) => (
                    <li key={`${issue.field}-${idx}`}>
                      <span className="font-mono font-semibold">[{issue.severity}] {issue.field}:</span> {issue.message}
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={handleReset}
                className="whitespace-nowrap shrink-0 rounded-md border border-[#FCA5A5] bg-white px-3 py-1.5 text-[12px] font-medium text-[#991B1B] hover:bg-[#FEE2E2]"
              >
                Clear &amp; Restore
              </button>
            </div>
          </div>
        )}

        {/* Benchmark summary strip */}
        {benchmark && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E6EC] bg-[#F8FAFC] px-4 py-3 text-[12px]">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              <span className="font-semibold text-[#0F172A]">
                Benchmark ({benchmark.warmupRuns} warmup, {benchmark.measuredRuns} measured)
              </span>
              <span className="font-mono tabular-nums text-[#334155]">
                min <strong className="text-[#0F172A]">{benchmark.minMs.toFixed(3)} ms</strong>
              </span>
              <span className="font-mono tabular-nums text-[#334155]">
                median <strong className="text-[#0B57D0]">{benchmark.medianMs.toFixed(3)} ms</strong>
              </span>
              <span className="font-mono tabular-nums text-[#334155]">
                avg <strong className="text-[#0F172A]">{benchmark.avgMs.toFixed(3)} ms</strong>
              </span>
              <span className="font-mono tabular-nums text-[#334155]">
                max <strong className="text-[#0F172A]">{benchmark.maxMs.toFixed(3)} ms</strong>
              </span>
            </div>
            <span className="font-mono tabular-nums text-[#64748B]">
              {benchmark.matchCount.toLocaleString()} matches verified across runs
            </span>
          </div>
        )}

        {/* Inline proportional distribution bar */}
        {totalMatches > 0 && (
          <div className="border-b border-[#E2E6EC] px-4 py-2.5">
            <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-[#E2E6EC]" aria-hidden="true">
              {ALL_STATUSES.map((st) => {
                const pct = (statusBreakdown[st] / totalMatches) * 100;
                if (pct === 0) return null;
                return (
                  <div
                    key={st}
                    style={{ width: `${pct}%` }}
                    className={STATUS_BAR_COLOR[st]}
                    title={`${STATUS_DISPLAY[st]}: ${statusBreakdown[st].toLocaleString()}`}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* High-density data grid */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E2E6EC] bg-white text-[12px] font-semibold text-[#475569]">
                <th className="py-2.5 pl-4 pr-3">Order ID</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Restaurant</th>
                <th className="px-3 py-2.5">Dish</th>
                <th className="px-3 py-2.5">Zone</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5 text-right">Total</th>
                <th className="px-3 py-2.5 text-right">ETA</th>
                <th className="py-2.5 pl-3 pr-4 text-right">Created (UTC)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[13px]">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-14 text-center">
                    <div className="mx-auto max-w-md space-y-2">
                      <p className="text-[14px] font-semibold text-[#0F172A]">
                        {seedResult.orders.length === 0
                          ? 'Dataset is empty (0 records seeded)'
                          : filterResult.valid
                            ? 'No orders match the current filters'
                            : 'Query paused by upfront validation'}
                      </p>
                      <p className="text-[13px] text-[#64748B]">
                        {seedResult.orders.length === 0
                          ? 'Switch dataset size back to 25,000 records to run live filtering and timing benchmarks.'
                          : 'Try clearing the search query or selecting all zones and statuses.'}
                      </p>
                      <div className="pt-2 flex items-center justify-center gap-2">
                        {seedResult.orders.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => onRecordCountChange(25_000)}
                            className="h-9 rounded-md bg-[#0B57D0] px-4 text-[13px] font-semibold text-white hover:bg-[#0842A0]"
                          >
                            Seed 25,000 Orders
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleReset}
                            className="h-9 rounded-md bg-[#0B57D0] px-4 text-[13px] font-semibold text-white hover:bg-[#0842A0]"
                          >
                            Reset Filters
                          </button>
                        )}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                pageRows.map((order) => (
                  <tr
                    key={order.orderId}
                    className="h-[38px] transition-colors duration-100 hover:bg-[#F8FAFC]"
                  >
                    <td className="whitespace-nowrap py-1.5 pl-4 pr-3 font-mono text-[12px] font-medium tabular-nums text-[#0F172A]">
                      {order.orderId}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-[#0F172A]">
                      {order.customerName}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-[#334155]">
                      {order.restaurantName}
                    </td>
                    <td className="max-w-[210px] truncate px-3 py-1.5 text-[#475569]">
                      {order.dishSummary}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-[#334155]">
                      {order.zone}
                    </td>
                    <td
                      className={`whitespace-nowrap px-3 py-1.5 text-[12px] font-semibold ${
                        STATUS_TEXT_COLOR[order.status]
                      }`}
                    >
                      {STATUS_DISPLAY[order.status]}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-right font-mono text-[12px] tabular-nums text-[#0F172A]">
                      {formatCurrency(order.amountCents)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-1.5 text-right font-mono text-[12px] tabular-nums text-[#475569]">
                      {order.etaMinutes > 0 ? `${order.etaMinutes}m` : '—'}
                    </td>
                    <td className="whitespace-nowrap py-1.5 pl-3 pr-4 text-right font-mono text-[12px] tabular-nums text-[#64748B]">
                      {formatShortTime(order.createdAtIso)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E6EC] px-4 py-3 text-[12px] text-[#475569]">
          <div className="tabular-nums">
            {totalMatches === 0 ? (
              <span>Showing 0 results</span>
            ) : (
              <span>
                Showing <span className="font-mono text-[#0F172A]">{(safePage * PAGE_SIZE + 1).toLocaleString()}</span>
                –<span className="font-mono text-[#0F172A]">{Math.min((safePage + 1) * PAGE_SIZE, totalMatches).toLocaleString()}</span>
                {' '}of <span className="font-mono text-[#0F172A]">{totalMatches.toLocaleString()}</span> matched orders
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Prev</span>
            </button>
            <span className="font-mono tabular-nums text-[#475569]">
              {safePage + 1} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              className="inline-flex h-8 items-center gap-1 rounded-md border border-[#CBD5E1] bg-white px-2.5 text-[12px] font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] disabled:opacity-40"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
