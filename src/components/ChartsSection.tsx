import React from 'react';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import { AlertTriangle, Eye, EyeOff, Filter, Info } from 'lucide-react';
import type { DisplayUnit, FinancialYearRow, NormalizedFiling } from '../types/filing';
import {
  formatChartValue,
  formatIndianCurrency,
  formatPercent,
  getUnitShortSuffix,
} from '../utils/format';
import { YearComparisonPanel } from './dashboard/YearComparisonPanel';

interface ChartsSectionProps {
  financialYears: FinancialYearRow[];
  displayUnit: DisplayUnit;
  isDark: boolean;
  showWhatIf: boolean;
  onToggleWhatIf: () => void;
  onInspectFiling: (filing: NormalizedFiling) => void;
}

interface ChartPoint {
  fy: string;
  revenue: number | null;
  revenueInr: number | null;
  profit: number | null;
  profitInr: number | null;
  marginPct: number | null;
  isMissing: boolean;
  isFlagged: boolean;
  isWhatIfApplied: boolean;
  originalUnit: string | null;
  filingId: string | null;
  hasRevised: boolean;
  isLoss: boolean;
  revenueGrowthText: string;
  profitGrowthText: string;
}

export const ChartsSection: React.FC<ChartsSectionProps> = ({
  financialYears,
  displayUnit,
  isDark,
  showWhatIf,
  onToggleWhatIf,
  onInspectFiling,
}) => {
  const [fyFrom, setFyFrom] = React.useState<string>('all');
  const [fyTo, setFyTo] = React.useState<string>('all');

  const fyOptions = React.useMemo(
    () => financialYears.map((r) => r.financialYear),
    [financialYears]
  );

  React.useEffect(() => {
    if (fyFrom !== 'all' && !fyOptions.includes(fyFrom)) setFyFrom('all');
    if (fyTo !== 'all' && !fyOptions.includes(fyTo)) setFyTo('all');
  }, [fyOptions, fyFrom, fyTo]);

  const hasAnyFlaggedUnit = financialYears.some((r) => r.isUnitFlagged && r.whatIfRevenueInr !== null);
  const flaggedLabel = financialYears
    .filter((r) => r.isUnitFlagged)
    .map((r) => `FY ${r.financialYear}`)
    .join(', ');

  const filteredRows = React.useMemo(() => {
    const startIdx = fyFrom === 'all' ? 0 : Math.max(0, fyOptions.indexOf(fyFrom));
    const endIdx = fyTo === 'all' ? financialYears.length - 1 : Math.max(0, fyOptions.indexOf(fyTo));
    const lo = Math.min(startIdx, endIdx);
    const hi = Math.max(startIdx, endIdx);
    return financialYears.slice(lo, hi + 1);
  }, [financialYears, fyOptions, fyFrom, fyTo]);

  const isChartTruncated = filteredRows.length > 40;
  const displayRows = isChartTruncated ? filteredRows.slice(-40) : filteredRows;

  const chartData: ChartPoint[] = React.useMemo(
    () =>
      displayRows.map((row) => {
        const useWhatIf = showWhatIf && row.isUnitFlagged && row.whatIfRevenueInr !== null;
        const revInr = useWhatIf ? row.whatIfRevenueInr : row.revenueInr;
        const profInr = useWhatIf ? row.whatIfProfitInr : row.profitInr;
        const margin = useWhatIf ? row.whatIfMarginPct : row.marginPct;

        return {
          fy: row.financialYear,
          revenue: formatChartValue(revInr, displayUnit),
          revenueInr: revInr,
          profit: formatChartValue(profInr, displayUnit),
          profitInr: profInr,
          marginPct: margin !== null ? Number(margin.toFixed(2)) : null,
          isMissing: row.isMissingFy,
          isFlagged: row.isUnitFlagged,
          isWhatIfApplied: useWhatIf,
          originalUnit: row.activeFiling?.unit ?? null,
          filingId: row.activeFiling?.id ?? null,
          hasRevised: row.hasRevisedFiling,
          isLoss: profInr !== null && profInr < 0,
          revenueGrowthText: row.revenueGrowthComparable
            ? formatPercent(row.revenueGrowthPct, { signed: true })
            : row.revenueGrowthNote,
          profitGrowthText: row.profitGrowthComparable
            ? formatPercent(row.profitGrowthPct, { signed: true })
            : row.profitGrowthNote,
        };
      }),
    [displayRows, displayUnit, showWhatIf]
  );

  const unitSuffix = getUnitShortSuffix(displayUnit);
  const gridStroke = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const tickFill = isDark ? '#94A3B8' : '#64748B';

  const formatYAxis = (v: number) => {
    if (displayUnit === 'rupees') {
      if (Math.abs(v) >= 1e7) return `${(v / 1e7).toFixed(1)}Cr`;
      if (Math.abs(v) >= 1e5) return `${(v / 1e5).toFixed(0)}L`;
      return `${v}`;
    }
    return `${v}${unitSuffix ? `${unitSuffix}` : ''}`;
  };

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Financial Performance & Comparisons
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Zero-based scales with canonical INR normalization. Missing years never become zero.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fyOptions.length > 1 && (
            <div className="inline-flex items-center gap-1.5 surface-card rounded-xl px-3 h-9 text-xs">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <label htmlFor="fy-from" className="sr-only">From financial year</label>
              <select
                id="fy-from"
                value={fyFrom}
                onChange={(e) => setFyFrom(e.target.value)}
                className="bg-transparent font-mono font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="all" className="text-slate-900">Start FY</option>
                {fyOptions.map((fy) => (
                  <option key={fy} value={fy} className="text-slate-900">
                    {fy}
                  </option>
                ))}
              </select>
              <span className="text-slate-400">–</span>
              <label htmlFor="fy-to" className="sr-only">To financial year</label>
              <select
                id="fy-to"
                value={fyTo}
                onChange={(e) => setFyTo(e.target.value)}
                className="bg-transparent font-mono font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="all" className="text-slate-900">Latest FY</option>
                {fyOptions.map((fy) => (
                  <option key={fy} value={fy} className="text-slate-900">
                    {fy}
                  </option>
                ))}
              </select>
            </div>
          )}

          {hasAnyFlaggedUnit && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onToggleWhatIf}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                showWhatIf
                  ? 'bg-amber-500/20 border-amber-500/45 text-amber-800 dark:text-amber-200'
                  : 'surface-card text-slate-700 dark:text-slate-200 hover:border-amber-500/40'
              }`}
            >
              {showWhatIf ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {showWhatIf ? 'Hide What-If Assumption' : `Show What-If (${flaggedLabel} as Cr)`}
            </motion.button>
          )}
        </div>
      </div>

      {showWhatIf && hasAnyFlaggedUnit && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-900 dark:text-amber-200 leading-relaxed"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div>
            <strong>Hypothetical Scenario Active (Not Verified Fact):</strong> {flaggedLabel} is shown scaled ×100 (as if declared in crores instead of lakhs). Raw JSON and KPI headlines remain tied strictly to documented source values.
          </div>
        </motion.div>
      )}

      {isChartTruncated && (
        <div className="flex items-center gap-2 p-3 rounded-xl surface-card text-xs text-slate-600 dark:text-slate-300">
          <Info className="w-4 h-4 shrink-0 text-teal-500" />
          Showing latest 40 of {filteredRows.length} financial years in charts. Use the FY range filter to slice earlier years.
        </div>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Revenue Trend */}
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Revenue Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Zero-based scale · Broken bars show missing filings
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-teal-500" />
                Reported
              </span>
              {hasAnyFlaggedUnit && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
                  {showWhatIf ? 'What-if' : 'Flagged'}
                </span>
              )}
            </div>
          </div>

          <div className="h-72 w-full" role="img" aria-label="Revenue trend bar and line chart">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="fy"
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatYAxis}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={false}
                  tickLine={false}
                  width={66}
                  domain={[0, 'auto']}
                />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as ChartPoint;
                    if (d.isMissing) {
                      return (
                        <div className="surface-card rounded-xl p-3 text-xs shadow-xl">
                          <div className="font-mono font-bold text-slate-900 dark:text-white">FY {d.fy}</div>
                          <div className="text-rose-600 dark:text-rose-400 font-medium mt-1">No filing present</div>
                        </div>
                      );
                    }
                    return (
                      <div className="surface-card rounded-xl p-3 text-xs shadow-xl space-y-1 max-w-[230px]">
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-mono font-bold text-slate-900 dark:text-white">FY {d.fy}</span>
                          {d.filingId && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                              {d.filingId}
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-sm font-bold text-teal-700 dark:text-teal-300 tabular-nums">
                          {formatIndianCurrency(d.revenueInr, displayUnit)}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">YoY: {d.revenueGrowthText}</div>
                        {d.isFlagged && (
                          <div className="text-amber-800 dark:text-amber-200 bg-amber-500/15 border border-amber-500/25 rounded-lg px-2 py-1 mt-1">
                            {d.isWhatIfApplied
                              ? 'What-if assumption (×100 as crores)'
                              : `Unit flagged (declared: ${d.originalUnit})`}
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Bar dataKey="revenue" radius={[6, 6, 0, 0]} maxBarSize={42} isAnimationActive animationDuration={700}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.fy}
                      fill={
                        entry.isFlagged
                          ? '#F59E0B'
                          : isDark
                            ? '#0D9488'
                            : '#0B1F3A'
                      }
                      fillOpacity={entry.isWhatIfApplied ? 0.65 : 0.92}
                    />
                  ))}
                </Bar>
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke={isDark ? '#5EEAD4' : '#0D9488'}
                  strokeWidth={2}
                  connectNulls={false}
                  dot={{ r: 3.5, fill: isDark ? '#5EEAD4' : '#0D9488', stroke: isDark ? '#0B1628' : '#fff', strokeWidth: 1.5 }}
                  isAnimationActive
                  animationDuration={800}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Profit & Loss Trend */}
        <div className="surface-card rounded-2xl p-5">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Profit & Loss Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Teal = net profit · Rose = net loss · ₹0 baseline
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-teal-500" />
                Profit
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                Loss
              </span>
            </div>
          </div>

          <div className="h-72 w-full" role="img" aria-label="Profit and loss bar chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 12, left: 4, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="fy"
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatYAxis}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={false}
                  tickLine={false}
                  width={66}
                />
                <ReferenceLine y={0} stroke={isDark ? '#64748B' : '#94A3B8'} strokeWidth={1.3} />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(15,23,42,0.04)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as ChartPoint;
                    if (d.isMissing) {
                      return (
                        <div className="surface-card rounded-xl p-3 text-xs shadow-xl">
                          <div className="font-mono font-bold text-slate-900 dark:text-white">FY {d.fy}</div>
                          <div className="text-rose-600 dark:text-rose-400 font-medium mt-1">No filing present</div>
                        </div>
                      );
                    }
                    return (
                      <div className="surface-card rounded-xl p-3 text-xs shadow-xl space-y-1 max-w-[230px]">
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-mono font-bold text-slate-900 dark:text-white">FY {d.fy}</span>
                          {d.filingId && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
                              {d.filingId}
                            </span>
                          )}
                        </div>
                        <div
                          className={`font-mono text-sm font-bold tabular-nums ${
                            d.isLoss ? 'text-rose-600 dark:text-rose-400' : 'text-teal-700 dark:text-teal-300'
                          }`}
                        >
                          {formatIndianCurrency(d.profitInr, displayUnit)}
                        </div>
                        <div className="text-slate-600 dark:text-slate-300">
                          Net Margin: <strong className="font-mono tabular-nums">{formatPercent(d.marginPct)}</strong>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">YoY: {d.profitGrowthText}</div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="profit" radius={[5, 5, 4, 4]} maxBarSize={42} isAnimationActive animationDuration={700}>
                  {chartData.map((entry) => (
                    <Cell
                      key={entry.fy}
                      fill={
                        entry.isFlagged
                          ? '#F59E0B'
                          : entry.isLoss
                            ? '#F43F5E'
                            : '#14B8A6'
                      }
                      fillOpacity={entry.isWhatIfApplied ? 0.65 : 0.92}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Animated Year-to-Year Comparison Panel */}
      <YearComparisonPanel
        financialYears={financialYears}
        displayUnit={displayUnit}
        showWhatIf={showWhatIf}
      />

      {/* Year-by-Year Comparison Table */}
      <div className="surface-card rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-700/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Year-by-Year Financial Ledger
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any filing ID to slide open the Evidence Inspector Drawer
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
            {displayRows.length} / {financialYears.length} years
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-100/80 dark:bg-slate-900/60 border-b border-slate-200/70 dark:border-slate-700/40 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">FY</th>
                <th className="px-4 py-3">Source ID</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">Rev YoY</th>
                <th className="px-4 py-3 text-right">Net Profit</th>
                <th className="px-4 py-3 text-right">Profit YoY</th>
                <th className="px-4 py-3 text-right">Margin</th>
                <th className="px-4 py-3">Audit Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/35">
              {displayRows.map((row) => {
                if (row.isMissingFy) {
                  return (
                    <tr key={row.financialYear} className="bg-rose-500/[0.05] text-slate-500 dark:text-slate-400">
                      <td className="px-4 py-3 font-mono font-semibold">{row.financialYear}</td>
                      <td className="px-4 py-3 font-mono text-xs">—</td>
                      <td className="px-4 py-3 text-right italic text-xs">No filing</td>
                      <td className="px-4 py-3 text-right">—</td>
                      <td className="px-4 py-3 text-right italic text-xs">No filing</td>
                      <td className="px-4 py-3 text-right">—</td>
                      <td className="px-4 py-3 text-right">—</td>
                      <td className="px-4 py-3">
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/25">
                          Missing FY
                        </span>
                      </td>
                    </tr>
                  );
                }

                const useWhatIf = showWhatIf && row.isUnitFlagged && row.whatIfRevenueInr !== null;
                const revInr = useWhatIf ? row.whatIfRevenueInr : row.revenueInr;
                const profInr = useWhatIf ? row.whatIfProfitInr : row.profitInr;
                const margin = useWhatIf ? row.whatIfMarginPct : row.marginPct;

                return (
                  <tr
                    key={row.financialYear}
                    className={`hover:bg-slate-100/70 dark:hover:bg-slate-800/40 transition-colors ${
                      row.isUnitFlagged ? 'bg-amber-500/[0.06]' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {row.financialYear}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {row.activeFiling && (
                        <button
                          type="button"
                          onClick={() => onInspectFiling(row.activeFiling!)}
                          className="font-mono text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
                        >
                          {row.activeFiling.id}
                        </button>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                      {formatIndianCurrency(revInr, displayUnit)}
                      {useWhatIf && (
                        <span className="block text-[10px] font-sans text-amber-700 dark:text-amber-300">
                          what-if (raw: {formatIndianCurrency(row.revenueInr, displayUnit)})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap text-xs">
                      {row.revenueGrowthComparable ? (
                        <span
                          className={`font-semibold ${
                            (row.revenueGrowthPct ?? 0) < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-teal-600 dark:text-teal-400'
                          }`}
                        >
                          {formatPercent(row.revenueGrowthPct, { signed: true })}
                        </span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500" title={row.revenueGrowthNote}>
                          {row.isUnitFlagged ? 'Flagged' : 'N/A'}
                        </span>
                      )}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        (profInr ?? 0) < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatIndianCurrency(profInr, displayUnit)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap text-xs">
                      {row.profitGrowthComparable ? (
                        <span
                          className={`font-semibold ${
                            (row.profitGrowthPct ?? 0) < 0
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-teal-600 dark:text-teal-400'
                          }`}
                        >
                          {formatPercent(row.profitGrowthPct, { signed: true })}
                        </span>
                      ) : row.profitTransition === 'loss_to_profit' ? (
                        <span className="font-sans text-teal-600 dark:text-teal-400 font-semibold">Loss → Profit</span>
                      ) : row.profitTransition === 'profit_to_loss' ? (
                        <span className="font-sans text-rose-600 dark:text-rose-400 font-semibold">Profit → Loss</span>
                      ) : (
                        <span className="text-slate-400 dark:text-slate-500" title={row.profitGrowthNote}>
                          {row.isUnitFlagged ? 'Flagged' : 'N/A'}
                        </span>
                      )}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                        (margin ?? 0) < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {row.marginStatus === 'zero_revenue' ? 'N/A' : formatPercent(margin)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1">
                        {row.isUnitFlagged && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">
                            Unit flagged
                          </span>
                        )}
                        {row.hasRevisedFiling && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/25">
                            Revised
                          </span>
                        )}
                        {row.duplicateFilings.length > 0 && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-600 dark:text-slate-300 border border-slate-500/25">
                            Deduped
                          </span>
                        )}
                        {row.unitNormalizedFrom && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                            From {row.unitNormalizedFrom}
                          </span>
                        )}
                        {row.isLateFiling && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20">
                            Late filing
                          </span>
                        )}
                        {!row.isUnitFlagged &&
                          !row.hasRevisedFiling &&
                          row.duplicateFilings.length === 0 &&
                          !row.unitNormalizedFrom &&
                          !row.isLateFiling && (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">Clean</span>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
