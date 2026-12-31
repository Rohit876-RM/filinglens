import React from 'react';
import { motion } from 'motion/react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from 'recharts';
import {
  Building2,
  Calendar,
  Users,
  Landmark,
  AlertTriangle,
  TrendingUp,
  ShieldCheck,
  FileText,
  Trophy,
  Gauge,
  Layers,
  Target,
  CheckCircle2,
  Clock,
  Info,
} from 'lucide-react';
import type {
  AnomalyItem,
  CompanyProfile,
  DisplayUnit,
  ExecutiveSummary,
  FinancialYearRow,
  HandlingStatus,
  KpiSummary,
  NormalizedFiling,
  PipelineStats,
  TimelineEvent,
} from '../../types/filing';
import {
  formatChartValue,
  formatIndianCurrency,
  formatIsoDateDisplay,
  formatPercent,
  getUnitShortSuffix,
} from '../../utils/format';
import {
  AnimatedNumber,
  BentoCard,
  CoverageRing,
  staggerContainer,
} from '../motion/MotionPrimitives';
import { FinancialGrowthLandscape } from './FinancialGrowthLandscape';
import { getPlainFormLabel } from '../../pipeline/story';
import type { NavSection } from '../layout/Sidebar';

interface OverviewBentoProps {
  company: CompanyProfile;
  kpis: KpiSummary;
  financialYears: FinancialYearRow[];
  filings: NormalizedFiling[];
  anomalies: AnomalyItem[];
  timeline: TimelineEvent[];
  summary: ExecutiveSummary;
  stats: PipelineStats;
  displayUnit: DisplayUnit;
  isDark: boolean;
  showWhatIf: boolean;
  onToggleWhatIf: () => void;
  onInspectFiling: (filing: NormalizedFiling) => void;
  onNavigate: (section: NavSection, statusFilter?: 'all' | HandlingStatus) => void;
  filingsByUid: Map<string, NormalizedFiling>;
}

export const OverviewBento: React.FC<OverviewBentoProps> = ({
  company,
  kpis,
  financialYears,
  filings,
  anomalies,
  timeline,
  summary,
  stats,
  displayUnit,
  isDark,
  showWhatIf,
  onToggleWhatIf,
  onInspectFiling,
  onNavigate,
  filingsByUid,
}) => {
  // Real active-record validity percentage (no fabricated score!)
  const activePct = stats.rawCount > 0 ? Math.round((stats.activeCount / stats.rawCount) * 100) : 0;

  // Real profit margin pp delta vs immediate prior reported FY (ratio is unit-invariant!)
  const reportedFys = React.useMemo(
    () => financialYears.filter((r) => !r.isMissingFy && r.marginPct !== null),
    [financialYears]
  );
  const latestMarginRow = reportedFys[reportedFys.length - 1] ?? null;
  const prevMarginRow = reportedFys.length >= 2 ? reportedFys[reportedFys.length - 2] : null;
  const marginPpDelta =
    latestMarginRow && prevMarginRow && latestMarginRow.marginPct !== null && prevMarginRow.marginPct !== null
      ? latestMarginRow.marginPct - prevMarginRow.marginPct
      : null;

  // Dynamic anomaly category counts (zero hardcoding!)
  const qualityCounts = React.useMemo(() => {
    const unresolved = anomalies.filter((a) => a.handlingStatus === 'unresolved').length;
    const missingFy = anomalies.filter((a) => a.category === 'Missing Financial Year').length;
    const duplicates = anomalies.filter((a) => a.category === 'Duplicate Record').length;
    const unitOrDate = anomalies.filter(
      (a) =>
        a.category === 'Suspected Unit Mislabeling' ||
        a.category === 'Chronological Conflict' ||
        a.category === 'Unit Inconsistency' ||
        a.category === 'Date Format Inconsistency'
    ).length;
    return { unresolved, missingFy, duplicates, unitOrDate };
  }, [anomalies]);

  // Dynamic compact trend data for bottom-left Recharts widget
  const trendData = React.useMemo(
    () =>
      financialYears.map((row) => {
        const useWi = showWhatIf && row.isUnitFlagged && row.whatIfRevenueInr !== null;
        return {
          fy: row.financialYear,
          shortFy: `'${row.financialYear.slice(2, 4)}`,
          revenue: formatChartValue(useWi ? row.whatIfRevenueInr : row.revenueInr, displayUnit),
          profit: formatChartValue(useWi ? row.whatIfProfitInr : row.profitInr, displayUnit),
          revenueInr: useWi ? row.whatIfRevenueInr : row.revenueInr,
          profitInr: useWi ? row.whatIfProfitInr : row.profitInr,
          isMissing: row.isMissingFy,
        };
      }),
    [financialYears, displayUnit, showWhatIf]
  );

  // Recent 5 filings sorted by date descending (or raw index)
  const recentFilings = React.useMemo(
    () =>
      [...filings]
        .sort((a, b) => (b.filedIso ?? '0000').localeCompare(a.filedIso ?? '0000'))
        .slice(0, 5),
    [filings]
  );

  // Compact key timeline milestones (up to 6 evenly picked highlights)
  const compactTimeline = React.useMemo(() => {
    const keyEvents = timeline.filter(
      (e) =>
        e.category === 'incorporation' ||
        e.category === 'funding' ||
        e.category === 'gap' ||
        e.category === 'conflict' ||
        e.isFlaggedUnit ||
        e.isRevised ||
        (e.category === 'financials' && e.severity !== 'info') ||
        e.id === timeline[timeline.length - 1]?.id
    );
    return keyEvents.slice(0, 6);
  }, [timeline]);

  const isLatestLoss = (kpis.latestProfitInr ?? 0) < 0;
  const gridStroke = isDark ? 'rgba(34,211,238,0.10)' : 'rgba(15,23,42,0.08)';
  const tickFill = isDark ? '#94A3B8' : '#64748B';
  const unitSuffix = getUnitShortSuffix(displayUnit);

  const fmtDisplayAmount = React.useCallback(
    (inrVal: number) => formatIndianCurrency(inrVal, displayUnit),
    [displayUnit]
  );

  const fmtY = (v: number) => {
    if (displayUnit === 'rupees') {
      if (Math.abs(v) >= 1e7) return `${(v / 1e7).toFixed(0)}Cr`;
      if (Math.abs(v) >= 1e5) return `${(v / 1e5).toFixed(0)}L`;
      return `${v}`;
    }
    return `${v}${unitSuffix}`;
  };

  // Dynamic Key Takeaways derived purely from verified pipeline output
  const takeaways = React.useMemo(() => {
    const list: Array<{ Icon: React.FC<{ className?: string }>; tone: string; title: string; text: string; target: NavSection }> = [];
    if (kpis.revenueMultiple !== null && company.earliestFy && company.latestFy) {
      list.push({
        Icon: TrendingUp,
        tone: 'text-cyan-600 dark:text-cyan-400',
        title: 'Revenue expansion',
        text: `Grew ${kpis.revenueMultiple.toFixed(1)}× from FY ${company.earliestFy} to FY ${company.latestFy}${kpis.cagrPct !== null ? ` (~${kpis.cagrPct.toFixed(1)}% implied CAGR)` : ''}.`,
        target: 'financials',
      });
    }
    if (kpis.lossYears.length > 0) {
      list.push({
        Icon: AlertTriangle,
        tone: 'text-rose-600 dark:text-rose-400',
        title: `${kpis.lossYears.length} loss year${kpis.lossYears.length > 1 ? 's' : ''}`,
        text: `Net losses reported in ${kpis.lossYears.map((fy) => `FY ${fy}`).join(' & ')}; latest FY is ${isLatestLoss ? 'loss-making' : 'profitable'}.`,
        target: 'financials',
      });
    }
    if (kpis.flaggedYears.length > 0) {
      list.push({
        Icon: AlertTriangle,
        tone: 'text-amber-600 dark:text-amber-400',
        title: 'Suspected unit anomaly',
        text: `FY ${kpis.flaggedYears.join(', ')} drops ~100× vs neighbors while margin stays consistent — kept unchanged & flagged.`,
        target: 'quality',
      });
    }
    if (anomalies.length > 0) {
      list.push({
        Icon: ShieldCheck,
        tone: 'text-teal-600 dark:text-teal-400',
        title: 'Audit controls active',
        text: `${stats.unresolvedAnomalyCount} unresolved flag(s), ${stats.excludedDuplicateCount} duplicate & ${stats.supersededCount} superseded filing(s) tracked transparently.`,
        target: 'quality',
      });
    }
    return list;
  }, [kpis, company, isLatestLoss, anomalies.length, stats]);

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="show"
      className="space-y-4 sm:space-y-5"
    >
      {/* HERO ROW: 3D Financial Growth Landscape (8 cols) + Right Metric Rail (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-8 flex flex-col">
          <FinancialGrowthLandscape
            financialYears={financialYears}
            displayUnit={displayUnit}
            isDark={isDark}
            showWhatIf={showWhatIf}
            onToggleWhatIf={onToggleWhatIf}
            onInspectFiling={onInspectFiling}
          />
        </div>

        {/* Right 3-Card Stacked Rail */}
        <div className="xl:col-span-4 grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-4">
          {/* Card 1: Latest Year */}
          <BentoCard interactive onClick={() => onNavigate('financials')} className="p-5 cursor-pointer flex flex-col justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-3">
              <span className="w-7 h-7 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                <Trophy className="w-4 h-4" />
              </span>
              <span>Latest Year ({kpis.latestFy ? `FY ${kpis.latestFy}` : 'N/A'})</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Revenue</div>
                <div className="font-mono text-lg sm:text-xl font-bold text-slate-900 dark:text-white tabular-nums mt-0.5 leading-tight">
                  <AnimatedNumber value={kpis.latestRevenueInr} format={fmtDisplayAmount} />
                </div>
                <div className={`text-[11px] font-mono mt-1 ${!kpis.latestRevGrowthComparable ? 'text-amber-600 dark:text-amber-300' : 'text-teal-600 dark:text-cyan-300'}`}>
                  {kpis.latestRevGrowthComparable
                    ? `${kpis.latestRevGrowthDisplay} YoY`
                    : 'YoY Flagged ⚠'}
                </div>
              </div>

              <div className="border-l border-slate-200/70 dark:border-cyan-400/12 pl-3">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isLatestLoss ? 'Net Loss' : 'Net Profit'}
                </div>
                <div
                  className={`font-mono text-lg sm:text-xl font-bold tabular-nums mt-0.5 leading-tight ${
                    isLatestLoss ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-300'
                  }`}
                >
                  <AnimatedNumber value={kpis.latestProfitInr} format={fmtDisplayAmount} />
                </div>
                <div className={`text-[11px] font-mono mt-1 ${!kpis.latestProfGrowthComparable ? 'text-amber-600 dark:text-amber-300' : 'text-teal-600 dark:text-cyan-300'}`}>
                  {kpis.latestProfGrowthComparable
                    ? `${kpis.latestProfGrowthDisplay} YoY`
                    : kpis.latestProfGrowthDisplay}
                </div>
              </div>
            </div>
          </BentoCard>

          {/* Card 2: Profit Margin Gauge */}
          <BentoCard interactive onClick={() => onNavigate('financials')} className="p-5 cursor-pointer flex flex-col justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              <span className="w-7 h-7 rounded-lg bg-cyan-500/15 text-cyan-600 dark:text-cyan-300 flex items-center justify-center">
                <Gauge className="w-4 h-4" />
              </span>
              <span>Profit Margin</span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <CoverageRing
                percent={kpis.latestMarginPct !== null ? Math.max(0, Math.min(100, Math.abs(kpis.latestMarginPct) * 3.5)) : 0}
                size={84}
                strokeWidth={7}
                label={kpis.latestMarginStatus === 'zero_revenue' ? 'N/A' : formatPercent(kpis.latestMarginPct, { decimals: 1 })}
                sublabel="net"
                colorClass={isLatestLoss ? 'stroke-rose-500' : 'stroke-cyan-400'}
              />
              <div className="text-right min-w-0">
                <div
                  className={`font-mono text-base font-bold tabular-nums ${
                    marginPpDelta !== null && marginPpDelta >= 0
                      ? 'text-teal-600 dark:text-cyan-300'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {marginPpDelta !== null
                    ? `${marginPpDelta >= 0 ? '+' : ''}${marginPpDelta.toFixed(2)} pp`
                    : '—'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                  {prevMarginRow ? `vs FY ${prevMarginRow.financialYear}` : 'Unit-invariant ratio'}
                </div>
                <div className="text-[10px] font-mono text-slate-400 dark:text-cyan-200/50 mt-1">
                  Profit ÷ Revenue
                </div>
              </div>
            </div>
          </BentoCard>

          {/* Card 3: Data Quality Ring */}
          <BentoCard interactive onClick={() => onNavigate('quality', 'all')} className="p-5 cursor-pointer flex flex-col justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              <span className="w-7 h-7 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-300 flex items-center justify-center">
                <Layers className="w-4 h-4" />
              </span>
              <span>Data Quality</span>
            </div>

            <div className="flex items-center gap-4">
              <CoverageRing
                percent={activePct}
                size={84}
                strokeWidth={7}
                label={`${activePct}%`}
                sublabel="active"
                colorClass={qualityCounts.unresolved > 0 ? 'stroke-cyan-400' : 'stroke-teal-400'}
              />
              <div className="space-y-1 text-[11px] flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-amber-600 dark:text-amber-300 font-medium truncate">Unresolved</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{qualityCounts.unresolved}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300 truncate">Missing FY</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{qualityCounts.missingFy}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300 truncate">Unit / Date Flags</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{qualityCounts.unitOrDate}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-600 dark:text-slate-300 truncate">Duplicates</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{qualityCounts.duplicates}</span>
                </div>
              </div>
            </div>
          </BentoCard>
        </div>
      </div>

      {/* MIDDLE ROW: Company at a Glance (5 cols) + Key Takeaways (7 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Company at a Glance */}
        <BentoCard className="lg:col-span-5 p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building2 className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Company at a Glance
            </h2>
            {company.disclaimerNote && (
              <span
                title={company.disclaimerNote}
                className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25"
              >
                <Info className="w-2.5 h-2.5" />
                Sample Data
              </span>
            )}
          </div>

          <div className="flex items-start gap-4">
            {/* Crisp geometric corporate emblem (no fabricated photo) */}
            <div className="w-20 h-20 rounded-xl bg-gradient-to-br from-[#0B223D] via-[#0E3354] to-[#0A5560] border border-cyan-400/25 flex items-center justify-center shrink-0 shadow-inner">
              <svg width="42" height="42" viewBox="0 0 42 42" fill="none" aria-hidden="true">
                <rect x="6" y="18" width="10" height="18" rx="1.5" stroke="#67E8F9" strokeWidth="1.6" fill="rgba(34,211,238,0.14)" />
                <rect x="19" y="8" width="12" height="28" rx="1.5" stroke="#2DD4BF" strokeWidth="1.6" fill="rgba(45,212,191,0.18)" />
                <path d="M23 14h4M23 19h4M23 24h4M23 29h4" stroke="#99F6E4" strokeWidth="1.4" strokeLinecap="round" />
                <path d="M33 22h3v14h-3" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M4 36h34" stroke="#22D3EE" strokeOpacity="0.6" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </div>

            <div className="min-w-0 space-y-1.5">
              <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                {company.name}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {summary.headline}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-3 border-t border-slate-200/70 dark:border-cyan-400/12 text-xs">
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Calendar className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                Incorporated
              </div>
              <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {company.incorporatedDate ? company.incorporatedDate.slice(0, 4) : 'N/A'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Users className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                Directors
              </div>
              <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5">
                {company.currentDirectors.length || 'N/A'}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Landmark className="w-3 h-3 text-cyan-600 dark:text-cyan-400" />
                Equity Raised
              </div>
              <div className="font-mono font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                {company.totalEquityRaisedInr > 0
                  ? formatIndianCurrency(company.totalEquityRaisedInr, displayUnit, { decimals: 1 })
                  : 'None'}
              </div>
            </div>
          </div>
        </BentoCard>

        {/* Key Takeaways */}
        <BentoCard className="lg:col-span-7 p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Target className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Key Takeaways (Verified Data Only)
            </h2>
            <span className="font-mono text-[10px] text-slate-400 dark:text-cyan-200/50">
              {stats.activeCount}/{stats.rawCount} active records
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {takeaways.map((t) => (
              <button
                key={t.title}
                type="button"
                onClick={() => onNavigate(t.target)}
                className="text-left p-3 rounded-xl bg-slate-100/75 dark:bg-slate-900/55 border border-slate-200/70 dark:border-cyan-400/12 hover:border-cyan-400/45 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <t.Icon className={`w-3.5 h-3.5 shrink-0 ${t.tone}`} />
                  <span>{t.title}</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed mt-1">
                  {t.text}
                </p>
              </button>
            ))}
          </div>
        </BentoCard>
      </div>

      {/* BOTTOM ROW: Revenue & Profit Trend (4 cols) + Timeline Preview (4 cols) + Recent Filings (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Mini Revenue & Profit Trend */}
        <BentoCard className="lg:col-span-4 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Revenue &amp; Profit Trend
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('financials')}
              className="text-[11px] font-semibold text-teal-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              Details →
            </button>
          </div>
          <div className="h-44 w-full flex-1" role="img" aria-label="Compact revenue and profit line trend">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 6, right: 6, left: -6, bottom: 0 }}>
                <defs>
                  <linearGradient id="miniRevArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22D3EE" stopOpacity={isDark ? 0.35 : 0.25} />
                    <stop offset="95%" stopColor="#22D3EE" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis dataKey="shortFy" tick={{ fontSize: 10, fill: tickFill }} axisLine={false} tickLine={false} />
                <YAxis tickFormatter={fmtY} tick={{ fontSize: 10, fill: tickFill }} axisLine={false} tickLine={false} width={52} />
                <ReferenceLine y={0} stroke={gridStroke} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload as (typeof trendData)[number];
                    if (d.isMissing) return null;
                    return (
                      <div className="surface-card rounded-lg px-2.5 py-1.5 text-[11px] shadow-xl">
                        <div className="font-mono font-bold text-slate-900 dark:text-white">FY {d.fy}</div>
                        <div className="font-mono text-cyan-600 dark:text-cyan-300">Rev: {formatIndianCurrency(d.revenueInr, displayUnit)}</div>
                        <div className="font-mono text-amber-600 dark:text-amber-300">Profit: {formatIndianCurrency(d.profitInr, displayUnit)}</div>
                      </div>
                    );
                  }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#22D3EE" strokeWidth={2} fill="url(#miniRevArea)" connectNulls={false} dot={{ r: 2.5, fill: '#22D3EE' }} />
                <Area type="monotone" dataKey="profit" stroke="#F59E0B" strokeWidth={2} fill="none" connectNulls={false} dot={{ r: 2.5, fill: '#F59E0B' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="flex items-center justify-center gap-5 text-[11px] text-slate-500 dark:text-slate-400 mt-2">
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-cyan-400" />Revenue</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-amber-400" />Net Profit</span>
          </div>
        </BentoCard>

        {/* Company Story Preview */}
        <BentoCard className="lg:col-span-4 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Clock className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Company Story
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('timeline')}
              className="text-[11px] font-semibold text-teal-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              Full Timeline →
            </button>
          </div>
          <div className="relative pl-5 space-y-2.5 flex-1">
            <div className="absolute left-[5px] top-2 bottom-2 w-px bg-gradient-to-b from-cyan-400/70 via-teal-400/40 to-amber-400/60" aria-hidden="true" />
            {compactTimeline.map((ev) => {
              const target = ev.filingUids[0] ? filingsByUid.get(ev.filingUids[0]) : undefined;
              const dotCls = ev.isGap || ev.isConflict
                ? 'bg-rose-500'
                : ev.isFlaggedUnit
                  ? 'bg-amber-400'
                  : 'bg-cyan-400';
              return (
                <button
                  key={ev.id}
                  type="button"
                  disabled={!target}
                  onClick={() => target && onInspectFiling(target)}
                  className={`relative w-full text-left flex items-baseline gap-2.5 text-xs ${
                    target ? 'hover:text-cyan-600 dark:hover:text-cyan-300 cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span className={`absolute -left-5 top-1.5 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#071324] ${dotCls}`} />
                  <span className="font-mono font-bold text-slate-800 dark:text-cyan-200 shrink-0">
                    {ev.dateIso ? ev.dateIso.slice(0, 4) : ev.financialYear?.slice(0, 4) ?? '—'}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300 truncate">{ev.businessTitle}</span>
                </button>
              );
            })}
          </div>
        </BentoCard>

        {/* Recent Filings */}
        <BentoCard className="lg:col-span-4 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Recent Filings
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('explorer')}
              className="text-[11px] font-semibold text-teal-600 dark:text-cyan-400 hover:underline cursor-pointer"
            >
              View All →
            </button>
          </div>
          <div className="divide-y divide-slate-200/60 dark:divide-cyan-400/10 flex-1">
            {recentFilings.map((f) => {
              const isFlag = f.recordState === 'flagged_unit' || f.recordState === 'flagged_date' || f.hasConflict;
              const isExcl = f.recordState === 'duplicate' || f.recordState === 'superseded';
              return (
                <button
                  key={f.uid}
                  type="button"
                  onClick={() => onInspectFiling(f)}
                  className="w-full py-2.5 flex items-center justify-between gap-2 text-left hover:bg-cyan-500/[0.06] px-1.5 -mx-1.5 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono text-[11px] font-bold text-slate-900 dark:text-cyan-300 shrink-0 w-12">
                      {f.id}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                        {getPlainFormLabel(f.form)}
                        {f.financialYear ? ` (${f.financialYear})` : ''}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {f.filedIso ? formatIsoDateDisplay(f.filedIso) : f.rawFiled}
                      </div>
                    </div>
                  </div>
                  {isFlag ? (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : isExcl ? (
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">excl</span>
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-teal-500 dark:text-teal-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </BentoCard>
      </div>
    </motion.div>
  );
};
