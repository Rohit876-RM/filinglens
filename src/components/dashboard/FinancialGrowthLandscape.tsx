import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  Cell,
} from 'recharts';
import { Box, BarChart3, RotateCcw, Eye, EyeOff, AlertTriangle } from 'lucide-react';
import type { DisplayUnit, FinancialYearRow, NormalizedFiling } from '../../types/filing';
import { formatChartValue, formatIndianCurrency, formatPercent, getUnitShortSuffix } from '../../utils/format';
import { buildLandscapeScale, detectWebGLSupport } from '../../utils/landscapeScale';
import type { HoveredBarInfo } from './Landscape3DCanvas';

const LazyLandscape3D = React.lazy(() => import('./Landscape3DCanvas'));

interface FinancialGrowthLandscapeProps {
  financialYears: FinancialYearRow[];
  displayUnit: DisplayUnit;
  isDark: boolean;
  showWhatIf: boolean;
  onToggleWhatIf: () => void;
  onInspectFiling: (filing: NormalizedFiling) => void;
}

export const FinancialGrowthLandscape: React.FC<FinancialGrowthLandscapeProps> = ({
  financialYears,
  displayUnit,
  isDark,
  showWhatIf,
  onToggleWhatIf,
  onInspectFiling,
}) => {
  const prefersReduced = useReducedMotion() ?? false;
  const webglOk = React.useMemo(() => detectWebGLSupport(), []);
  const isSmallScreen = React.useMemo(
    () => (typeof window !== 'undefined' ? window.innerWidth < 640 : false),
    []
  );

  // Respect mobile lightweight fallback + WebGL check; user can always toggle manually
  const [mode, setMode] = React.useState<'3d' | '2d'>(() =>
    webglOk && !isSmallScreen ? '3d' : '2d'
  );
  const [hovered, setHovered] = React.useState<HoveredBarInfo | null>(null);
  const [resetSignal, setResetSignal] = React.useState(0);

  // Keep 3D legible for huge datasets (e.g. 250 synthetic rows): slice latest 12 FYs in 3D
  const landscapeRows = React.useMemo(
    () => (financialYears.length > 14 ? financialYears.slice(-14) : financialYears),
    [financialYears]
  );

  const { items } = React.useMemo(
    () => buildLandscapeScale(landscapeRows, showWhatIf),
    [landscapeRows, showWhatIf]
  );

  const chart2DData = React.useMemo(
    () =>
      items.map((item) => ({
        fy: item.fy,
        shortFy: item.shortFy,
        revenue: formatChartValue(item.revenueInr, displayUnit),
        profit: formatChartValue(item.profitInr, displayUnit),
        item,
      })),
    [items, displayUnit]
  );

  const hasFlagged = financialYears.some((r) => r.isUnitFlagged && r.whatIfRevenueInr !== null);
  const flaggedLabel = financialYears
    .filter((r) => r.isUnitFlagged)
    .map((r) => `FY ${r.financialYear}`)
    .join(', ');

  const unitSuffix = getUnitShortSuffix(displayUnit);
  const gridStroke = isDark ? 'rgba(34,211,238,0.12)' : 'rgba(15,23,42,0.08)';
  const tickFill = isDark ? '#94A3B8' : '#64748B';

  const fmtY = (v: number) => {
    if (displayUnit === 'rupees') {
      if (Math.abs(v) >= 1e7) return `${(v / 1e7).toFixed(1)}Cr`;
      if (Math.abs(v) >= 1e5) return `${(v / 1e5).toFixed(0)}L`;
      return `${v}`;
    }
    return `${v}${unitSuffix}`;
  };

  return (
    <div className="surface-card-hero rounded-2xl overflow-hidden flex flex-col relative">
      {/* Header Row */}
      <div className="px-5 pt-4 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200/70 dark:border-cyan-400/12">
        <div>
          <h2 className="font-display text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            Financial Growth Landscape
          </h2>
          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-cyan-200/65 mt-0.5">
            Revenue &amp; Net Profit ({displayUnit === 'crores' ? '₹ Crores' : displayUnit === 'rupees' ? '₹ Rupees' : '₹ Lakhs'}) — Negative profits extend below ₹0 baseline
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasFlagged && (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={onToggleWhatIf}
              className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                showWhatIf
                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-400/50'
                  : 'bg-slate-100/80 dark:bg-slate-900/70 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700/70 hover:border-amber-400/50'
              }`}
            >
              {showWhatIf ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
              {showWhatIf ? 'What-If On' : `What-If (${flaggedLabel} Cr)`}
            </motion.button>
          )}

          {mode === '3d' && webglOk && (
            <button
              type="button"
              onClick={() => setResetSignal((s) => s + 1)}
              aria-label="Reset 3D camera"
              title="Reset 3D camera"
              className="h-8 w-8 rounded-lg flex items-center justify-center border border-slate-200 dark:border-cyan-400/20 bg-slate-100/80 dark:bg-slate-900/70 text-slate-600 dark:text-cyan-300 hover:border-cyan-400/50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}

          <div
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-900/90 border border-slate-300/60 dark:border-cyan-400/20"
            role="group"
            aria-label="Switch between 3D landscape and 2D chart"
          >
            <button
              type="button"
              disabled={!webglOk}
              onClick={() => setMode('3d')}
              className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                mode === '3d'
                  ? 'text-slate-950 dark:text-cyan-100'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {mode === '3d' && (
                <motion.span
                  layoutId="landscape-mode-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-white dark:bg-cyan-500/25 border border-transparent dark:border-cyan-400/45 shadow-xs"
                />
              )}
              <Box className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">3D View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('2d');
                setHovered(null);
              }}
              className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                mode === '2d'
                  ? 'text-slate-950 dark:text-cyan-100'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {mode === '2d' && (
                <motion.span
                  layoutId="landscape-mode-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 rounded-md bg-white dark:bg-cyan-500/25 border border-transparent dark:border-cyan-400/45 shadow-xs"
                />
              )}
              <BarChart3 className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">2D Chart</span>
            </button>
          </div>
        </div>
      </div>

      {/* Warning banner when What-If is active */}
      {showWhatIf && hasFlagged && (
        <div className="mx-5 mt-3 px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-400/40 text-[11px] text-amber-800 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            <strong>Hypothetical Assumption (Not Verified Fact):</strong> {flaggedLabel} is scaled ×100 (as if declared in crores). Original filings remain unchanged in the Evidence Inspector.
          </span>
        </div>
      )}

      {/* Stage Area */}
      <div className="relative h-[320px] sm:h-[360px] w-full command-grid-bg">
        {mode === '3d' && webglOk ? (
          <>
            <React.Suspense
              fallback={
                <div className="w-full h-full flex items-center justify-center text-xs text-slate-500 dark:text-cyan-300/70">
                  Initializing 3D Financial Landscape…
                </div>
              }
            >
              <LazyLandscape3D
                items={items}
                displayUnit={displayUnit}
                isDark={isDark}
                reducedMotion={prefersReduced}
                resetSignal={resetSignal}
                onHoverChange={setHovered}
                onSelectBar={(it) => it.row.activeFiling && onInspectFiling(it.row.activeFiling)}
              />
            </React.Suspense>

            {/* Floating Glass Hover Tooltip */}
            {hovered && (
              <div
                style={{
                  left: Math.min(Math.max(hovered.x + 16, 12), 540),
                  top: Math.max(hovered.y - 12, 12),
                }}
                className="pointer-events-none absolute z-30 surface-card rounded-xl p-3 text-xs shadow-2xl min-w-[195px] border-cyan-400/40"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    FY {hovered.item.fy}
                  </span>
                  {hovered.item.filingId && (
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                      {hovered.item.filingId}
                    </span>
                  )}
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Revenue</span>
                  <span className="font-mono font-bold text-cyan-700 dark:text-cyan-300 tabular-nums">
                    {formatIndianCurrency(hovered.item.revenueInr, displayUnit)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Profit</span>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      hovered.item.isLoss
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-amber-600 dark:text-amber-300'
                    }`}
                  >
                    {formatIndianCurrency(hovered.item.profitInr, displayUnit)}
                  </span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500 dark:text-slate-400">Margin</span>
                  <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                    {formatPercent(hovered.item.marginPct)}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 pt-1 border-t border-slate-200/60 dark:border-slate-700/50">
                  {hovered.item.revenueGrowthText}
                  {hovered.item.isUnitFlagged && (
                    <span className="block text-amber-600 dark:text-amber-300 font-semibold mt-0.5">
                      {hovered.item.isWhatIfApplied
                        ? 'Hypothetical ×100 applied'
                        : `⚠ Unit flagged (src: ${hovered.item.unitLabel})`}
                    </span>
                  )}
                  <span className="block text-teal-600 dark:text-cyan-400 mt-0.5">
                    Click bar to inspect raw JSON
                  </span>
                </div>
              </div>
            )}

            <div className="pointer-events-none absolute bottom-3 left-4 text-[10px] font-mono text-slate-500 dark:text-cyan-200/55 hidden sm:block">
              Drag to orbit · Scroll to zoom · Click bar for evidence
            </div>
          </>
        ) : (
          <div className="w-full h-full p-4" role="img" aria-label="Accessible 2D financial growth bar chart">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart2DData} margin={{ top: 14, right: 12, left: 2, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="shortFy"
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={fmtY}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={false}
                  tickLine={false}
                  width={62}
                />
                <ReferenceLine y={0} stroke={isDark ? '#22D3EE' : '#0D9488'} strokeWidth={1.2} />
                <Tooltip
                  cursor={{ fill: isDark ? 'rgba(34,211,238,0.06)' : 'rgba(15,23,42,0.04)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const entry = payload[0].payload as (typeof chart2DData)[number];
                    const it = entry.item;
                    if (it.isMissing) {
                      return (
                        <div className="surface-card rounded-xl p-3 text-xs shadow-xl">
                          <div className="font-mono font-bold text-slate-900 dark:text-white">FY {it.fy}</div>
                          <div className="text-rose-500 font-medium mt-1">No Filing Present</div>
                        </div>
                      );
                    }
                    return (
                      <div className="surface-card rounded-xl p-3 text-xs shadow-xl space-y-1">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">FY {it.fy} ({it.filingId})</div>
                        <div className="font-mono text-cyan-700 dark:text-cyan-300">Rev: {formatIndianCurrency(it.revenueInr, displayUnit)}</div>
                        <div className={`font-mono ${it.isLoss ? 'text-rose-500' : 'text-amber-600 dark:text-amber-300'}`}>
                          Profit: {formatIndianCurrency(it.profitInr, displayUnit)}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">Margin: {formatPercent(it.marginPct)}</div>
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="revenue"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={28}
                  onClick={(d) => {
                    const it = (d as { item?: (typeof items)[number] })?.item;
                    if (it?.row.activeFiling) onInspectFiling(it.row.activeFiling);
                  }}
                  className="cursor-pointer"
                >
                  {chart2DData.map((d) => (
                    <Cell
                      key={d.fy}
                      fill={d.item.isUnitFlagged ? '#F59E0B' : isDark ? '#06B6D4' : '#0B3A5B'}
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey="profit"
                  radius={[4, 4, 4, 4]}
                  maxBarSize={24}
                  onClick={(d) => {
                    const it = (d as { item?: (typeof items)[number] })?.item;
                    if (it?.row.activeFiling) onInspectFiling(it.row.activeFiling);
                  }}
                  className="cursor-pointer"
                >
                  {chart2DData.map((d) => (
                    <Cell
                      key={d.fy}
                      fill={d.item.isLoss ? '#F43F5E' : '#F59E0B'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Bottom Legend Bar */}
      <div className="px-5 py-2.5 border-t border-slate-200/70 dark:border-cyan-400/12 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-cyan-500" />
            Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" />
            Net Profit
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
            Net Loss (&lt; ₹0)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-amber-400" />
            Flagged Anomaly
          </span>
        </div>
        {financialYears.length > 14 && (
          <span className="font-mono text-[10px] text-slate-500">
            Showing latest 14 of {financialYears.length} FYs
          </span>
        )}
      </div>
    </div>
  );
};
