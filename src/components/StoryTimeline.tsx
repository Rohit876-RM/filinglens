import React from 'react';
import { motion, AnimatePresence, useScroll, useSpring, useReducedMotion } from 'motion/react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
  Tooltip,
} from 'recharts';
import {
  Building2,
  FileBarChart2,
  Users,
  Landmark,
  TrendingUp,
  AlertTriangle,
  CalendarX2,
  UserCheck,
  FileText,
  ChevronDown,
  ChevronUp,
  Search,
  Sparkles,
  FileSearch,
  Compass,
  RotateCcw,
} from 'lucide-react';
import type {
  DisplayUnit,
  FinancialYearRow,
  NormalizedFiling,
  TimelineEvent,
} from '../types/filing';
import {
  formatChartValue,
  formatIndianCurrency,
  formatPercent,
} from '../utils/format';
import { EASE_PREMIUM } from './motion/MotionPrimitives';

interface StoryTimelineProps {
  companyName: string;
  events: TimelineEvent[];
  financialYears: FinancialYearRow[];
  filingsByUid: Map<string, NormalizedFiling>;
  displayUnit: DisplayUnit;
  isDark: boolean;
  showWhatIf: boolean;
  onInspectFiling: (filing: NormalizedFiling) => void;
}

const FILTER_OPTIONS: Array<{ key: string; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'financials', label: 'Financials' },
  { key: 'capital_debt', label: 'Capital & Debt' },
  { key: 'governance', label: 'Board & Governance' },
  { key: 'issues', label: 'Anomalies & Gaps' },
];

type AccentTone = 'teal' | 'red' | 'amber' | 'blue';

function getEventTone(ev: TimelineEvent, fyRow?: FinancialYearRow): AccentTone {
  if (ev.isFlaggedUnit || ev.isConflict) return 'amber';
  if (ev.isGap) return 'amber';
  if (ev.category === 'financials') {
    const isLoss = fyRow ? (fyRow.profitInr ?? 0) < 0 : ev.severity === 'medium';
    if (isLoss) return 'red';
    return 'teal';
  }
  if (ev.category === 'funding') return 'teal';
  if (
    ev.category === 'incorporation' ||
    ev.category === 'governance' ||
    ev.category === 'leadership' ||
    ev.category === 'debt'
  ) {
    return 'blue';
  }
  return 'blue';
}

const TONE_STYLES: Record<
  AccentTone,
  {
    border: string;
    nodeBg: string;
    nodeRing: string;
    pill: string;
    iconWrap: string;
    barColor: string;
  }
> = {
  teal: {
    border: 'border-teal-500/30 dark:border-teal-400/28 hover:border-teal-400/60',
    nodeBg: 'bg-teal-500 dark:bg-teal-400',
    nodeRing: 'ring-teal-500/25',
    pill: 'bg-teal-500/12 text-teal-700 dark:text-teal-300 border-teal-500/25',
    iconWrap: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30',
    barColor: '#14B8A6',
  },
  red: {
    border: 'border-rose-500/35 dark:border-rose-400/35 hover:border-rose-400/65',
    nodeBg: 'bg-rose-500',
    nodeRing: 'ring-rose-500/25',
    pill: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30',
    iconWrap: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    barColor: '#F43F5E',
  },
  amber: {
    border: 'border-amber-500/40 dark:border-amber-400/40 hover:border-amber-400/70',
    nodeBg: 'bg-amber-400',
    nodeRing: 'ring-amber-400/30',
    pill: 'bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35',
    iconWrap: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
    barColor: '#F59E0B',
  },
  blue: {
    border: 'border-sky-500/30 dark:border-sky-400/25 hover:border-sky-400/55',
    nodeBg: 'bg-sky-500 dark:bg-sky-400',
    nodeRing: 'ring-sky-500/25',
    pill: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25',
    iconWrap: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
    barColor: '#38BDF8',
  },
};

function getCategoryIcon(cat: TimelineEvent['category']) {
  switch (cat) {
    case 'incorporation':
      return Building2;
    case 'financials':
      return FileBarChart2;
    case 'governance':
      return Users;
    case 'funding':
      return TrendingUp;
    case 'debt':
      return Landmark;
    case 'leadership':
      return UserCheck;
    case 'gap':
      return CalendarX2;
    case 'conflict':
      return AlertTriangle;
    default:
      return FileText;
  }
}

export const StoryTimeline: React.FC<StoryTimelineProps> = ({
  companyName,
  events,
  financialYears,
  filingsByUid,
  displayUnit,
  isDark,
  showWhatIf,
  onInspectFiling,
}) => {
  const prefersReduced = useReducedMotion() ?? false;
  const [filter, setFilter] = React.useState('all');
  const [query, setQuery] = React.useState('');
  const [selectedFy, setSelectedFy] = React.useState<string | null>(
    financialYears[financialYears.length - 1]?.financialYear ?? null
  );
  const [focusYearOnly, setFocusYearOnly] = React.useState(false);
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(() => new Set());
  const [showAll, setShowAll] = React.useState(false);
  const timelineRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (selectedFy && !financialYears.some((r) => r.financialYear === selectedFy)) {
      setSelectedFy(financialYears[financialYears.length - 1]?.financialYear ?? null);
    }
  }, [financialYears, selectedFy]);

  const { scrollYProgress } = useScroll({
    target: timelineRef,
    offset: ['start 0.78', 'end 0.85'],
  });
  const scaleY = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });

  const fyMap = React.useMemo(() => {
    const m = new Map<string, FinancialYearRow>();
    for (const r of financialYears) m.set(r.financialYear, r);
    return m;
  }, [financialYears]);

  const fyByIndex = React.useMemo(() => financialYears.map((r) => r.financialYear), [financialYears]);
  const selectedFyIdx = selectedFy ? fyByIndex.indexOf(selectedFy) : -1;
  const progressPct =
    financialYears.length > 1 && selectedFyIdx >= 0
      ? (selectedFyIdx / (financialYears.length - 1)) * 100
      : 0;

  // Map events to a financial year bucket cleanly (prefer explicit FY on event)
  const eventCountByFy = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const ev of events) {
      if (ev.financialYear) {
        m.set(ev.financialYear, (m.get(ev.financialYear) ?? 0) + 1);
      }
    }
    return m;
  }, [events]);

  const selectedFyRow = selectedFy ? fyMap.get(selectedFy) ?? null : null;
  const selectedFyEvents = React.useMemo(
    () => (selectedFy ? events.filter((e) => e.financialYear === selectedFy) : []),
    [events, selectedFy]
  );

  // Filtered list for vertical journey cards
  const filteredEvents = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      if (focusYearOnly && selectedFy && e.financialYear !== selectedFy) return false;
      if (filter === 'financials' && e.category !== 'financials') return false;
      if (filter === 'capital_debt' && e.category !== 'funding' && e.category !== 'debt' && e.category !== 'conflict') return false;
      if (filter === 'governance' && e.category !== 'leadership' && e.category !== 'governance' && e.category !== 'incorporation') return false;
      if (filter === 'issues' && !e.isGap && !e.isConflict && !e.isFlaggedUnit && !e.isRevised) return false;
      if (!q) return true;
      return (
        e.businessTitle.toLowerCase().includes(q) ||
        e.factText.toLowerCase().includes(q) ||
        (e.interpretationText?.toLowerCase().includes(q) ?? false) ||
        (e.financialYear?.toLowerCase().includes(q) ?? false) ||
        e.formLabel.toLowerCase().includes(q) ||
        e.filingIds.some((id) => id.toLowerCase().includes(q))
      );
    });
  }, [events, filter, query, focusYearOnly, selectedFy]);

  const maxInitial = 30;
  const visibleEvents = showAll ? filteredEvents : filteredEvents.slice(0, maxInitial);
  const hasMore = filteredEvents.length > maxInitial && !showAll;

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectFy = (fy: string) => {
    setSelectedFy(fy);
    // Smoothly scroll to the first matching event card if showing all years
    if (!focusYearOnly) {
      requestAnimationFrame(() => {
        const el = document.querySelector(`[data-event-fy="${fy}"]`);
        if (el) el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'center' });
      });
    }
  };

  // Compute node tone for each FY in the horizontal navigator
  const getFyNodeTone = (row: FinancialYearRow): AccentTone => {
    if (row.isMissingFy || row.isUnitFlagged) return 'amber';
    if ((row.profitInr ?? 0) < 0) return 'red';
    return 'teal';
  };

  // Real displayed metrics for Year Summary Panel
  const summaryMetrics = React.useMemo(() => {
    if (!selectedFyRow || selectedFyRow.isMissingFy) return null;
    const useWi = showWhatIf && selectedFyRow.isUnitFlagged && selectedFyRow.whatIfRevenueInr !== null;
    return {
      rev: useWi ? selectedFyRow.whatIfRevenueInr : selectedFyRow.revenueInr,
      prof: useWi ? selectedFyRow.whatIfProfitInr : selectedFyRow.profitInr,
      margin: useWi ? selectedFyRow.whatIfMarginPct : selectedFyRow.marginPct,
      isWi: useWi,
      isLoss: ((useWi ? selectedFyRow.whatIfProfitInr : selectedFyRow.profitInr) ?? 0) < 0,
    };
  }, [selectedFyRow, showWhatIf]);

  // Helper to build a tiny Recharts data comparison for a financial event card
  const buildMiniComparison = (fyRow: FinancialYearRow) => {
    const idx = financialYears.findIndex((r) => r.financialYear === fyRow.financialYear);
    const prev = idx > 0 ? financialYears[idx - 1] : null;
    const useWi = showWhatIf && fyRow.isUnitFlagged && fyRow.whatIfRevenueInr !== null;
    const revCurr = useWi ? fyRow.whatIfRevenueInr : fyRow.revenueInr;
    const profCurr = useWi ? fyRow.whatIfProfitInr : fyRow.profitInr;

    const bars: Array<{ label: string; value: number; kind: 'rev' | 'prof' | 'loss' }> = [];
    if (prev && !prev.isMissingFy && !prev.isUnitFlagged && prev.revenueInr !== null) {
      bars.push({
        label: `FY '${prev.financialYear.slice(2, 4)} Rev`,
        value: formatChartValue(prev.revenueInr, displayUnit) ?? 0,
        kind: 'rev',
      });
    }
    bars.push({
      label: `FY '${fyRow.financialYear.slice(2, 4)} Rev`,
      value: formatChartValue(revCurr, displayUnit) ?? 0,
      kind: 'rev',
    });
    if (profCurr !== null) {
      bars.push({
        label: `FY '${fyRow.financialYear.slice(2, 4)} ${profCurr < 0 ? 'Loss' : 'Profit'}`,
        value: formatChartValue(profCurr, displayUnit) ?? 0,
        kind: profCurr < 0 ? 'loss' : 'prof',
      });
    }
    return bars;
  };

  const totalFlaggedCount = events.filter((e) => e.isGap || e.isConflict || e.isFlaggedUnit).length;

  return (
    <div className="space-y-5">
      {/* Cinematic Header */}
      <section className="surface-card-hero rounded-2xl p-6 sm:p-7 command-grid-bg relative overflow-hidden">
        <div
          className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-cyan-500/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-cyan-700 dark:text-cyan-300 px-2.5 py-1 rounded-full bg-cyan-500/12 border border-cyan-500/25">
              <Compass className="w-3.5 h-3.5" />
              {companyName}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight">
              The Corporate Journey
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-cyan-100/75">
              Every Filing Tells a Story. Explore verified milestones, board shifts, capital events, and flagged discrepancies year by year.
            </p>
          </div>

          {/* Live Telemetry Chips */}
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <div className="px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-900/70 border border-slate-200/80 dark:border-cyan-400/20 text-center min-w-[88px]">
              <div className="font-mono text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {financialYears.length}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                FY Span
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-900/70 border border-slate-200/80 dark:border-cyan-400/20 text-center min-w-[88px]">
              <div className="font-mono text-lg font-bold text-teal-600 dark:text-cyan-300 tabular-nums">
                {events.length}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Events
              </div>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-white/75 dark:bg-slate-900/70 border border-amber-500/35 text-center min-w-[88px]">
              <div className="font-mono text-lg font-bold text-amber-600 dark:text-amber-300 tabular-nums">
                {totalFlaggedCount}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-amber-700/80 dark:text-amber-300/80">
                Flags/Gaps
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Horizontal Financial-Year Navigator */}
      {financialYears.length > 0 && (
        <section className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Sparkles className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
              <span>Financial Year Navigator</span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                (FY {financialYears[0].financialYear} → FY {financialYears[financialYears.length - 1].financialYear})
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFocusYearOnly((v) => !v)}
                className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                  focusYearOnly
                    ? 'bg-cyan-500/20 text-cyan-800 dark:text-cyan-200 border-cyan-400/45'
                    : 'bg-slate-100/80 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {focusYearOnly ? `Showing FY ${selectedFy} Only` : 'Filter to Selected FY'}
              </button>
              {focusYearOnly && (
                <button
                  type="button"
                  onClick={() => setFocusYearOnly(false)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 dark:text-cyan-400 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  All
                </button>
              )}
            </div>
          </div>

          {/* Scrollable Horizontal Rail */}
          <div className="overflow-x-auto pb-2 -mx-1 px-1">
            <div className="relative min-w-[660px] pt-4 pb-1 px-4">
              {/* Track background */}
              <div className="absolute left-8 right-8 top-[27px] h-[2px] bg-slate-300/70 dark:bg-slate-700/70 rounded-full" />
              {/* Animated glowing cyan progress line */}
              <motion.div
                initial={false}
                animate={{ width: `calc(${progressPct}% * 0.92)` }}
                transition={prefersReduced ? { duration: 0 } : { duration: 0.45, ease: EASE_PREMIUM }}
                className="absolute left-8 top-[26px] h-[4px] rounded-full bg-gradient-to-r from-teal-500 via-cyan-400 to-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.6)]"
                style={{ maxWidth: 'calc(100% - 4rem)' }}
              />

              <div className="relative flex items-start justify-between gap-2">
                {financialYears.map((row) => {
                  const tone = getFyNodeTone(row);
                  const style = TONE_STYLES[tone];
                  const isSelected = selectedFy === row.financialYear;
                  const evCount = eventCountByFy.get(row.financialYear) ?? 0;

                  return (
                    <button
                      key={row.financialYear}
                      type="button"
                      onClick={() => handleSelectFy(row.financialYear)}
                      aria-pressed={isSelected}
                      className="flex flex-col items-center gap-2 group cursor-pointer focus:outline-none min-w-[64px]"
                    >
                      <span
                        className={`relative w-5 h-5 rounded-full flex items-center justify-center transition-transform duration-200 ${
                          isSelected ? 'scale-125' : 'group-hover:scale-110'
                        }`}
                      >
                        {isSelected && (
                          <span
                            className={`absolute inset-0 rounded-full ring-4 ${style.nodeRing}`}
                          />
                        )}
                        <span
                          className={`w-3.5 h-3.5 rounded-full ${style.nodeBg} ${
                            row.isMissingFy ? 'opacity-60 border-2 border-dashed border-white dark:border-slate-900' : ''
                          } ${isSelected ? 'shadow-[0_0_12px_rgba(34,211,238,0.75)]' : ''}`}
                        />
                      </span>

                      <span className="text-center leading-tight">
                        <span
                          className={`block font-mono text-[11px] font-bold transition-colors ${
                            isSelected
                              ? 'text-cyan-700 dark:text-cyan-300'
                              : 'text-slate-700 dark:text-slate-300 group-hover:text-slate-900 dark:group-hover:text-white'
                          }`}
                        >
                          {row.financialYear}
                        </span>
                        <span className="block text-[9px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                          {row.isMissingFy
                            ? 'Missing'
                            : row.isUnitFlagged
                              ? 'Flagged'
                              : (row.profitInr ?? 0) < 0
                                ? 'Loss'
                                : `${evCount} ev`}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Year Summary Panel */}
          <AnimatePresence mode="wait">
            {selectedFyRow && (
              <motion.div
                key={selectedFyRow.financialYear}
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.2 }}
                className={`rounded-xl p-4 border ${
                  selectedFyRow.isMissingFy || selectedFyRow.isUnitFlagged
                    ? 'bg-amber-500/[0.06] border-amber-500/35'
                    : (selectedFyRow.profitInr ?? 0) < 0
                      ? 'bg-rose-500/[0.06] border-rose-500/30'
                      : 'bg-slate-100/75 dark:bg-slate-900/60 border-slate-200/80 dark:border-cyan-400/18'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                        FY {selectedFyRow.financialYear} Snapshot
                      </span>
                      {selectedFyRow.isMissingFy && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/35">
                          No Filing Present
                        </span>
                      )}
                      {selectedFyRow.isUnitFlagged && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/35">
                          Suspected Unit Error
                        </span>
                      )}
                      {selectedFyRow.hasRevisedFiling && (
                        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                          Revised Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {selectedFyRow.isMissingFy
                        ? 'Neither Accounts nor Annual Return filings exist for this year. Values are kept null — never imputed as ₹0.'
                        : `${selectedFyEvents.length} recorded milestone(s)${selectedFyRow.activeFiling ? ` · Source ID ${selectedFyRow.activeFiling.id} (declared unit: "${selectedFyRow.activeFiling.unit}")` : ''}`}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                    {summaryMetrics ? (
                      <>
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Revenue{summaryMetrics.isWi ? ' (What-If)' : ''}
                          </div>
                          <div className="font-mono text-base font-bold text-slate-900 dark:text-cyan-300 tabular-nums">
                            {formatIndianCurrency(summaryMetrics.rev, displayUnit)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            {summaryMetrics.isLoss ? 'Net Loss' : 'Net Profit'}
                          </div>
                          <div
                            className={`font-mono text-base font-bold tabular-nums ${
                              summaryMetrics.isLoss
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-teal-700 dark:text-teal-300'
                            }`}
                          >
                            {formatIndianCurrency(summaryMetrics.prof, displayUnit)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Margin
                          </div>
                          <div className="font-mono text-base font-bold text-slate-900 dark:text-white tabular-nums">
                            {formatPercent(summaryMetrics.margin)}
                          </div>
                        </div>
                      </>
                    ) : null}

                    {selectedFyRow.activeFiling && (
                      <button
                        type="button"
                        onClick={() => onInspectFiling(selectedFyRow.activeFiling!)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        <FileSearch className="w-3.5 h-3.5" />
                        Inspect {selectedFyRow.activeFiling.id}
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-200/75 dark:bg-slate-900/75 border border-slate-300/40 dark:border-cyan-400/15 w-fit">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setFilter(opt.key)}
              className={`relative text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                filter === opt.key
                  ? 'text-slate-950 dark:text-cyan-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
              }`}
            >
              {filter === opt.key && (
                <motion.span
                  layoutId="journey-filter-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                  className="absolute inset-0 rounded-lg bg-white dark:bg-cyan-500/20 border border-transparent dark:border-cyan-400/40 shadow-xs"
                />
              )}
              <span className="relative z-10">{opt.label}</span>
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter milestones..."
            aria-label="Filter timeline milestones"
            className="w-full h-9 pl-8 pr-3 rounded-xl surface-card text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-cyan-400/40"
          />
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-teal-400" />Positive Financials</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-rose-500" />Net Loss</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-amber-400" />Data Issue / Gap</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-sky-400" />Governance / Board / Debt</span>
      </div>

      {/* Vertical Glowing Timeline Cards */}
      {visibleEvents.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center space-y-2">
          <p className="font-display text-base font-bold text-slate-900 dark:text-white">
            No milestones match your filters
          </p>
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setQuery('');
              setFocusYearOnly(false);
            }}
            className="text-xs font-semibold text-teal-600 dark:text-cyan-400 hover:underline cursor-pointer"
          >
            Reset timeline filters
          </button>
        </div>
      ) : (
        <div ref={timelineRef} className="relative pl-9 sm:pl-12 space-y-4">
          {/* Background spine */}
          <div
            className="absolute left-[14px] sm:left-[18px] top-4 bottom-4 w-[2px] rounded-full bg-slate-300/70 dark:bg-slate-700/60"
            aria-hidden="true"
          />
          {/* Scroll-driven glowing cyan spine */}
          <motion.div
            style={prefersReduced ? { scaleY: 1 } : { scaleY, transformOrigin: 'top' }}
            className="absolute left-[14px] sm:left-[18px] top-4 bottom-4 w-[2px] rounded-full bg-gradient-to-b from-teal-400 via-cyan-400 to-sky-500 shadow-[0_0_10px_rgba(34,211,238,0.5)]"
            aria-hidden="true"
          />

          {visibleEvents.map((ev, idx) => {
            const fyRow = ev.financialYear ? fyMap.get(ev.financialYear) : undefined;
            const tone = getEventTone(ev, fyRow);
            const st = TONE_STYLES[tone];
            const Icon = getCategoryIcon(ev.category);
            const isExpanded = expandedIds.has(ev.id);
            const isSelectedMatch = Boolean(selectedFy && ev.financialYear === selectedFy);
            const isFinancialCard = ev.category === 'financials' && fyRow && !fyRow.isMissingFy;
            const miniBars = isFinancialCard ? buildMiniComparison(fyRow) : [];
            const primaryFiling = ev.filingUids[0] ? filingsByUid.get(ev.filingUids[0]) : undefined;

            return (
              <motion.article
                key={ev.id}
                data-event-fy={ev.financialYear ?? undefined}
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.14 }}
                transition={{ duration: 0.34, delay: Math.min(idx * 0.02, 0.1), ease: EASE_PREMIUM }}
                className={`relative surface-card rounded-2xl border transition-all overflow-hidden ${st.border} ${
                  ev.isGap ? '!border-dashed' : ''
                } ${isSelectedMatch && !focusYearOnly ? 'ring-1 ring-cyan-400/35' : ''}`}
              >
                {/* Glowing Timeline Node */}
                <span
                  className={`absolute -left-9 sm:-left-12 top-5 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center ring-4 ring-[#EEF4FA] dark:ring-[#030A14] border ${st.iconWrap} shadow-sm`}
                  aria-hidden="true"
                >
                  <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </span>

                {/* Compact Card Body */}
                <div className="p-4 sm:p-5">
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Left Content */}
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-center gap-2 flex-wrap text-xs">
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {ev.dateDisplay}
                        </span>
                        <span className={`font-medium px-2 py-0.5 rounded-full border text-[10px] ${st.pill}`}>
                          {ev.formLabel}
                        </span>
                        {ev.financialYear && (
                          <span className="font-mono text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-200/75 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            FY {ev.financialYear}
                          </span>
                        )}
                        {ev.isRevised && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/30">
                            Revised
                          </span>
                        )}
                        {ev.isFlaggedUnit && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/35">
                            Unit Flagged
                          </span>
                        )}
                        {ev.isConflict && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-200 border border-amber-500/35">
                            Date Conflict
                          </span>
                        )}
                      </div>

                      <h2 className="font-display text-base sm:text-[17px] font-bold text-slate-900 dark:text-white leading-snug">
                        {ev.businessTitle}
                      </h2>

                      <div className="flex items-start gap-2 text-xs sm:text-sm">
                        <span className="shrink-0 mt-0.5 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          Fact
                        </span>
                        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                          {ev.factText}
                        </p>
                      </div>
                    </div>

                    {/* Right Differentiated Slot: Mini Chart for Financials / Badge Strip for Others */}
                    {isFinancialCard && miniBars.length > 0 && (
                      <div className="lg:w-44 h-20 rounded-xl bg-slate-100/80 dark:bg-slate-900/65 border border-slate-200/70 dark:border-cyan-400/12 p-2 shrink-0 flex flex-col justify-between">
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400 px-1">
                          <span>vs Prior</span>
                          <span className={tone === 'red' ? 'text-rose-500 font-bold' : tone === 'amber' ? 'text-amber-400 font-bold' : 'text-teal-500 font-bold'}>
                            {formatPercent(
                              showWhatIf && fyRow.isUnitFlagged && fyRow.whatIfMarginPct !== null
                                ? fyRow.whatIfMarginPct
                                : fyRow.marginPct,
                              { decimals: 1 }
                            )}
                          </span>
                        </div>
                        <div className="h-12 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={miniBars} margin={{ top: 2, right: 2, left: 2, bottom: 0 }}>
                              <ReferenceLine y={0} stroke={isDark ? 'rgba(148,163,184,0.35)' : 'rgba(15,23,42,0.2)'} />
                              <Tooltip
                                cursor={{ fill: 'rgba(34,211,238,0.08)' }}
                                content={({ active, payload }) => {
                                  if (!active || !payload?.length) return null;
                                  const d = payload[0].payload as (typeof miniBars)[number];
                                  return (
                                    <div className="surface-card rounded-lg px-2 py-1 text-[10px] font-mono shadow-lg">
                                      <span className="font-semibold text-slate-900 dark:text-white">{d.label}:</span> {d.value}
                                    </div>
                                  );
                                }}
                              />
                              <Bar dataKey="value" radius={[3, 3, 2, 2]} maxBarSize={24}>
                                {miniBars.map((b, i) => (
                                  <Cell
                                    key={i}
                                    fill={
                                      b.kind === 'loss'
                                        ? '#F43F5E'
                                        : b.kind === 'prof'
                                          ? '#F59E0B'
                                          : fyRow.isUnitFlagged
                                            ? '#F59E0B'
                                            : '#14B8A6'
                                    }
                                  />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      </div>
                    )}

                    {/* Compact Capital / Debt metric tile */}
                    {!isFinancialCard && primaryFiling && (primaryFiling.raisedInr !== null || primaryFiling.amountInr !== null || primaryFiling.capitalInr !== null) && (
                      <div className="lg:w-40 rounded-xl bg-slate-100/80 dark:bg-slate-900/65 border border-slate-200/70 dark:border-cyan-400/12 px-3 py-2.5 shrink-0">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {primaryFiling.raisedInr !== null
                            ? 'Equity Raised'
                            : primaryFiling.capitalInr !== null
                              ? 'Initial Capital'
                              : 'Loan Amount'}
                        </div>
                        <div className="font-mono text-sm font-bold text-slate-900 dark:text-cyan-300 tabular-nums mt-0.5">
                          {formatIndianCurrency(
                            primaryFiling.raisedInr ?? primaryFiling.capitalInr ?? primaryFiling.amountInr,
                            displayUnit
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Action Footer Row */}
                  <div className="mt-3.5 pt-3 border-t border-slate-200/60 dark:border-cyan-400/10 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {ev.filingUids.map((uid) => {
                        const f = filingsByUid.get(uid);
                        if (!f) return null;
                        return (
                          <button
                            key={uid}
                            type="button"
                            onClick={() => onInspectFiling(f)}
                            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold px-2.5 py-1 rounded-lg border border-slate-200 dark:border-cyan-400/20 bg-slate-50/80 dark:bg-slate-900/60 text-teal-700 dark:text-cyan-300 hover:border-cyan-400/60 transition-colors cursor-pointer"
                          >
                            <FileText className="w-3 h-3" />
                            {f.id}
                            {f.recordState === 'duplicate' ? ' (dup)' : ''}
                            {f.recordState === 'superseded' ? ' (orig)' : ''}
                          </button>
                        );
                      })}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpand(ev.id)}
                      aria-expanded={isExpanded}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-cyan-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      {isExpanded ? 'Hide Details' : 'Expand Details'}
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Expandable Details Drawer */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={prefersReduced ? { opacity: 1 } : { height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={prefersReduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: EASE_PREMIUM }}
                      className="overflow-hidden border-t border-slate-200/70 dark:border-cyan-400/12 bg-slate-50/80 dark:bg-[#050E1C]/75"
                    >
                      <div className="p-4 sm:p-5 space-y-3 text-xs leading-relaxed">
                        {ev.interpretationText && (
                          <div className="flex items-start gap-2.5">
                            <span
                              className={`shrink-0 mt-0.5 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded ${
                                ev.isConflict || ev.isFlaggedUnit || ev.isGap
                                  ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                                  : 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                              }`}
                            >
                              {ev.isConflict || ev.isFlaggedUnit || ev.isGap ? 'Review Note' : 'Context'}
                            </span>
                            <p className="text-slate-700 dark:text-slate-300">{ev.interpretationText}</p>
                          </div>
                        )}

                        {primaryFiling && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            <span>
                              Source row #{primaryFiling.rawIndex + 1} · Raw date: &ldquo;{primaryFiling.rawFiled}&rdquo;
                              {primaryFiling.unit ? ` · Declared unit: "${primaryFiling.unit}"` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => onInspectFiling(primaryFiling)}
                              className="inline-flex items-center gap-1 font-sans font-semibold text-teal-600 dark:text-cyan-400 hover:underline cursor-pointer"
                            >
                              <FileSearch className="w-3.5 h-3.5" />
                              Inspect Raw JSON
                            </button>
                          </div>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.article>
            );
          })}
        </div>
      )}

      {hasMore && (
        <div className="text-center pt-2">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="text-xs font-semibold surface-card px-5 py-2.5 rounded-xl text-slate-800 dark:text-cyan-200 hover:border-cyan-400/50 cursor-pointer"
          >
            Show all {filteredEvents.length} milestones
          </button>
        </div>
      )}
    </div>
  );
};
