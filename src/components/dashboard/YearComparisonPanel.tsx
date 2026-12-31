import React from 'react';
import { motion } from 'motion/react';
import { ArrowLeftRight, AlertTriangle } from 'lucide-react';
import type { DisplayUnit, FinancialYearRow } from '../../types/filing';
import { formatIndianCurrency, formatPercent } from '../../utils/format';
import { EASE_PREMIUM } from '../motion/MotionPrimitives';

interface YearComparisonPanelProps {
  financialYears: FinancialYearRow[];
  displayUnit: DisplayUnit;
  showWhatIf: boolean;
}

export const YearComparisonPanel: React.FC<YearComparisonPanelProps> = ({
  financialYears,
  displayUnit,
  showWhatIf,
}) => {
  const reported = React.useMemo(
    () => financialYears.filter((r) => !r.isMissingFy),
    [financialYears]
  );

  const [fyA, setFyA] = React.useState<string>(() => reported[0]?.financialYear ?? '');
  const [fyB, setFyB] = React.useState<string>(() => reported[reported.length - 1]?.financialYear ?? '');

  React.useEffect(() => {
    if (!reported.some((r) => r.financialYear === fyA)) setFyA(reported[0]?.financialYear ?? '');
    if (!reported.some((r) => r.financialYear === fyB)) setFyB(reported[reported.length - 1]?.financialYear ?? '');
  }, [reported, fyA, fyB]);

  if (reported.length < 2) return null;

  const rowA = reported.find((r) => r.financialYear === fyA) ?? reported[0];
  const rowB = reported.find((r) => r.financialYear === fyB) ?? reported[reported.length - 1];

  const getVals = (row: FinancialYearRow) => {
    const useWi = showWhatIf && row.isUnitFlagged && row.whatIfRevenueInr !== null;
    return {
      rev: useWi ? row.whatIfRevenueInr : row.revenueInr,
      prof: useWi ? row.whatIfProfitInr : row.profitInr,
      margin: useWi ? row.whatIfMarginPct : row.marginPct,
      isWi: useWi,
    };
  };

  const a = getVals(rowA);
  const b = getVals(rowB);

  const hasUnitWarning = (rowA.isUnitFlagged || rowB.isUnitFlagged) && !(a.isWi || b.isWi);
  const revMax = Math.max(1, Math.abs(a.rev ?? 0), Math.abs(b.rev ?? 0));
  const profMax = Math.max(1, Math.abs(a.prof ?? 0), Math.abs(b.prof ?? 0));

  const revDelta = a.rev !== null && b.rev !== null ? b.rev - a.rev : null;
  const revPct =
    a.rev !== null && b.rev !== null && a.rev > 0 ? ((b.rev - a.rev) / a.rev) * 100 : null;
  const profDelta = a.prof !== null && b.prof !== null ? b.prof - a.prof : null;
  const marginDiff = a.margin !== null && b.margin !== null ? b.margin - a.margin : null;

  const swapYears = () => {
    setFyA(fyB);
    setFyB(fyA);
  };

  return (
    <div className="surface-card rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
            Interactive Year-to-Year Comparison
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Compare any two reported financial years side by side
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={fyA}
            onChange={(e) => setFyA(e.target.value)}
            aria-label="Select first financial year"
            className="h-9 px-3 rounded-xl bg-slate-100/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40 cursor-pointer"
          >
            {reported.map((r) => (
              <option key={r.financialYear} value={r.financialYear}>
                FY {r.financialYear}{r.isUnitFlagged ? ' ⚠' : ''}
              </option>
            ))}
          </select>

          <motion.button
            type="button"
            whileTap={{ scale: 0.9, rotate: 180 }}
            onClick={swapYears}
            aria-label="Swap comparison years"
            className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800 flex items-center justify-center text-slate-500 hover:text-teal-600 dark:hover:text-teal-400 cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </motion.button>

          <select
            value={fyB}
            onChange={(e) => setFyB(e.target.value)}
            aria-label="Select second financial year"
            className="h-9 px-3 rounded-xl bg-slate-100/90 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40 cursor-pointer"
          >
            {reported.map((r) => (
              <option key={r.financialYear} value={r.financialYear}>
                FY {r.financialYear}{r.isUnitFlagged ? ' ⚠' : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {hasUnitWarning && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            One selected year has a flagged suspected unit mislabeling. Comparison reflects raw documented values; enable the <strong>What-If</strong> toggle above to test hypothetical crore scaling.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Revenue comparison */}
        <div className="rounded-xl p-4 bg-slate-100/70 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/40 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Revenue</span>
            {!hasUnitWarning && revPct !== null && (
              <span className={`font-mono font-bold ${revPct >= 0 ? 'text-teal-600 dark:text-teal-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {formatPercent(revPct, { signed: true })}
              </span>
            )}
          </div>
          <div className="space-y-2">
            <div>
              <div className="flex justify-between text-[11px] font-mono mb-1">
                <span className="text-slate-500">FY {rowA.financialYear}</span>
                <span className="text-slate-900 dark:text-white font-semibold tabular-nums">{formatIndianCurrency(a.rev, displayUnit)}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <motion.div
                  animate={{ width: `${a.rev !== null ? (Math.abs(a.rev) / revMax) * 100 : 0}%` }}
                  transition={{ duration: 0.45, ease: EASE_PREMIUM }}
                  className="h-full rounded-full bg-slate-400 dark:bg-slate-500"
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-mono mb-1">
                <span className="text-slate-500">FY {rowB.financialYear}</span>
                <span className="text-slate-900 dark:text-white font-semibold tabular-nums">{formatIndianCurrency(b.rev, displayUnit)}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <motion.div
                  animate={{ width: `${b.rev !== null ? (Math.abs(b.rev) / revMax) * 100 : 0}%` }}
                  transition={{ duration: 0.45, ease: EASE_PREMIUM }}
                  className="h-full rounded-full bg-teal-500"
                />
              </div>
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-700/40">
            Delta: {revDelta !== null ? formatIndianCurrency(revDelta, displayUnit, { signed: true }) : 'N/A'}
          </div>
        </div>

        {/* Profit comparison */}
        <div className="rounded-xl p-4 bg-slate-100/70 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/40 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Net Profit / Loss</span>
            {a.prof !== null && b.prof !== null && a.prof < 0 && b.prof >= 0 && (
              <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-700 dark:text-teal-300">
                Loss → Profit
              </span>
            )}
          </div>
          <div className="space-y-2">
            <div>
              <div className="flex justify-between text-[11px] font-mono mb-1">
                <span className="text-slate-500">FY {rowA.financialYear}</span>
                <span className={`font-semibold tabular-nums ${(a.prof ?? 0) < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                  {formatIndianCurrency(a.prof, displayUnit)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <motion.div
                  animate={{ width: `${a.prof !== null ? (Math.abs(a.prof) / profMax) * 100 : 0}%` }}
                  transition={{ duration: 0.45, ease: EASE_PREMIUM }}
                  className={`h-full rounded-full ${(a.prof ?? 0) < 0 ? 'bg-rose-500' : 'bg-slate-400 dark:bg-slate-500'}`}
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px] font-mono mb-1">
                <span className="text-slate-500">FY {rowB.financialYear}</span>
                <span className={`font-semibold tabular-nums ${(b.prof ?? 0) < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                  {formatIndianCurrency(b.prof, displayUnit)}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <motion.div
                  animate={{ width: `${b.prof !== null ? (Math.abs(b.prof) / profMax) * 100 : 0}%` }}
                  transition={{ duration: 0.45, ease: EASE_PREMIUM }}
                  className={`h-full rounded-full ${(b.prof ?? 0) < 0 ? 'bg-rose-500' : 'bg-sky-500'}`}
                />
              </div>
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-700/40">
            Delta: {profDelta !== null ? formatIndianCurrency(profDelta, displayUnit, { signed: true }) : 'N/A'}
          </div>
        </div>

        {/* Margin comparison */}
        <div className="rounded-xl p-4 bg-slate-100/70 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/40 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-500 dark:text-slate-400">Net Margin</span>
            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-500">
              Unit-Invariant
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 pt-1">
            <div>
              <div className="text-[11px] text-slate-500 font-mono">FY {rowA.financialYear}</div>
              <div className={`font-mono text-xl font-bold tabular-nums ${(a.margin ?? 0) < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                {formatPercent(a.margin)}
              </div>
            </div>
            <span className="text-slate-400 text-sm">→</span>
            <div className="text-right">
              <div className="text-[11px] text-slate-500 font-mono">FY {rowB.financialYear}</div>
              <div className={`font-mono text-xl font-bold tabular-nums ${(b.margin ?? 0) < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-teal-700 dark:text-teal-400'}`}>
                {formatPercent(b.margin)}
              </div>
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200/70 dark:border-slate-700/40">
            Change:{' '}
            {marginDiff !== null
              ? `${marginDiff >= 0 ? '+' : ''}${marginDiff.toFixed(2)} percentage pts`
              : 'N/A'}
          </div>
        </div>
      </div>
    </div>
  );
};
