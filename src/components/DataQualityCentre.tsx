import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ShieldAlert,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  ShieldCheck,
  FileSearch,
  Sparkles,
} from 'lucide-react';
import type { AnomalyItem, DisplayUnit, HandlingStatus, NormalizedFiling, Severity } from '../types/filing';
import { formatIndianCurrency } from '../utils/format';

interface DataQualityCentreProps {
  anomalies: AnomalyItem[];
  filingsByUid: Map<string, NormalizedFiling>;
  displayUnit: DisplayUnit;
  initialFilter?: 'all' | HandlingStatus;
  onInspectFiling: (filing: NormalizedFiling) => void;
}

const STATUS_META: Record<
  HandlingStatus,
  { label: string; badge: string; Icon: React.FC<{ className?: string }> }
> = {
  unresolved: {
    label: 'Unresolved',
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30',
    Icon: AlertTriangle,
  },
  excluded: {
    label: 'Excluded',
    badge: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30',
    Icon: XCircle,
  },
  corrected: {
    label: 'Corrected',
    badge: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25',
    Icon: CheckCircle2,
  },
  informational: {
    label: 'Informational',
    badge: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/25',
    Icon: Info,
  },
};

const SEVERITY_BADGE: Record<Severity, string> = {
  critical: 'bg-rose-600 text-white',
  high: 'bg-orange-500/20 text-orange-800 dark:text-orange-300 border border-orange-500/30',
  medium: 'bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-500/30',
  low: 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border border-slate-500/25',
  info: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25',
};

export const DataQualityCentre: React.FC<DataQualityCentreProps> = ({
  anomalies,
  filingsByUid,
  displayUnit,
  initialFilter = 'all',
  onInspectFiling,
}) => {
  const [statusFilter, setStatusFilter] = React.useState<'all' | HandlingStatus>(initialFilter);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);

  React.useEffect(() => {
    setStatusFilter(initialFilter);
  }, [initialFilter]);

  const counts = React.useMemo(() => {
    const c: Record<HandlingStatus, number> = {
      unresolved: 0,
      excluded: 0,
      corrected: 0,
      informational: 0,
    };
    for (const a of anomalies) c[a.handlingStatus] += 1;
    return c;
  }, [anomalies]);

  const filtered = React.useMemo(
    () => (statusFilter === 'all' ? anomalies : anomalies.filter((a) => a.handlingStatus === statusFilter)),
    [anomalies, statusFilter]
  );

  // Keep valid selection in split-pane view
  React.useEffect(() => {
    if (filtered.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !filtered.some((a) => a.id === selectedId)) {
      setSelectedId(filtered[0].id);
    }
  }, [filtered, selectedId]);

  const activeItem = filtered.find((a) => a.id === selectedId) ?? filtered[0] ?? null;

  const activeFlaggedFiling = React.useMemo(() => {
    if (!activeItem) return null;
    for (const uid of activeItem.affectedUids) {
      const f = filingsByUid.get(uid);
      if (f && f.suspectedUnitScale !== null && f.revenueInr !== null) return f;
    }
    return null;
  }, [activeItem, filingsByUid]);

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2.5">
          <ShieldAlert className="w-6 h-6 text-teal-600 dark:text-teal-400" />
          <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Anomaly Investigation Panel
          </h1>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Audit every detected anomaly, revision, unit conversion, and unresolved conflict with full raw JSON traceability.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter('all')}
          className={`text-left rounded-2xl p-4 border transition-all cursor-pointer ${
            statusFilter === 'all'
              ? 'bg-teal-600 text-white border-teal-500 shadow-md shadow-teal-600/20'
              : 'surface-card hover:border-teal-500/40'
          }`}
        >
          <div className="font-mono text-2xl font-bold tabular-nums">{anomalies.length}</div>
          <div className={`text-xs font-medium mt-0.5 ${statusFilter === 'all' ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
            All Findings
          </div>
        </button>

        {(['unresolved', 'excluded', 'corrected', 'informational'] as HandlingStatus[]).map((status) => {
          const meta = STATUS_META[status];
          const Icon = meta.Icon;
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                active
                  ? 'bg-teal-600 text-white border-teal-500 shadow-md shadow-teal-600/20'
                  : 'surface-card hover:border-teal-500/40'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-2xl font-bold tabular-nums">{counts[status]}</span>
                <Icon className={`w-4 h-4 ${active ? 'text-teal-100' : 'text-slate-400'}`} />
              </div>
              <div className={`text-xs font-medium mt-0.5 ${active ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'}`}>
                {meta.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* Master-Detail Investigation Workspace */}
      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center">
          <ShieldCheck className="w-9 h-9 text-teal-500 mx-auto mb-2" />
          <p className="font-display text-base font-bold text-slate-900 dark:text-white">
            No findings in this category
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            All automated checks for this filter passed cleanly.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Queue */}
          <div className="lg:col-span-5 space-y-2 max-h-[680px] overflow-y-auto pr-1">
            {filtered.map((item) => {
              const meta = STATUS_META[item.handlingStatus];
              const isSelected = activeItem?.id === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left rounded-2xl p-4 border transition-all cursor-pointer ${
                    isSelected
                      ? 'surface-card !border-teal-500/60 ring-2 ring-teal-500/20'
                      : 'surface-card hover:border-teal-500/35'
                  }`}
                >
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {item.id}
                    </span>
                    <span className={`text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full ${SEVERITY_BADGE[item.severity]}`}>
                      {item.severity}
                    </span>
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${meta.badge}`}>
                      {meta.label}
                    </span>
                  </div>
                  <div className="font-display text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {item.title}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {item.category}
                    {item.financialYear ? ` · FY ${item.financialYear}` : ''}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Forensic Dossier */}
          <div className="lg:col-span-7 lg:sticky lg:top-20">
            <AnimatePresence mode="wait">
              {activeItem && (
                <motion.div
                  key={activeItem.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="surface-card rounded-2xl p-6 space-y-5"
                >
                  <div className="space-y-2 pb-4 border-b border-slate-200/70 dark:border-slate-700/40">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-xs font-bold text-teal-600 dark:text-teal-400">
                        {activeItem.id}
                      </span>
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${SEVERITY_BADGE[activeItem.severity]}`}>
                        {activeItem.severity}
                      </span>
                      <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${STATUS_META[activeItem.handlingStatus].badge}`}>
                        {STATUS_META[activeItem.handlingStatus].label}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">{activeItem.category}</span>
                    </div>
                    <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white leading-tight">
                      {activeItem.title}
                    </h2>
                  </div>

                  {/* Original vs Normalized */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl p-4 bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-700/50">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                        Original Source Value
                      </div>
                      <div className="font-mono text-slate-800 dark:text-slate-200 break-words leading-relaxed">
                        {activeItem.originalValue}
                      </div>
                    </div>
                    <div className="rounded-xl p-4 bg-teal-500/[0.08] border border-teal-500/25">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-300 mb-1.5">
                        Normalized / Handling State
                      </div>
                      <div className="text-slate-800 dark:text-slate-100 break-words leading-relaxed">
                        {activeItem.processedValue}
                      </div>
                    </div>
                  </div>

                  {/* Reason / Decision / Impact */}
                  <div className="space-y-4 text-sm leading-relaxed">
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Why It Matters
                      </h3>
                      <p className="text-slate-700 dark:text-slate-200">{activeItem.reason}</p>
                    </div>
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Handling Decision
                      </h3>
                      <p className="text-slate-700 dark:text-slate-200">{activeItem.decision}</p>
                    </div>
                    <div>
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1">
                        Financial & Reporting Impact
                      </h3>
                      <p className="text-slate-700 dark:text-slate-200">{activeItem.impact}</p>
                    </div>
                  </div>

                  {/* Separately labelled hypothetical scenario for unit-flagged records */}
                  {activeFlaggedFiling && activeFlaggedFiling.suspectedUnitScale !== null && (
                    <div className="rounded-xl p-4 border border-dashed border-amber-500/50 bg-amber-500/[0.06] space-y-1.5 text-xs">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                        <Sparkles className="w-3.5 h-3.5" />
                        Separately Labelled Hypothetical Scenario — Not Verified Fact
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                        If <span className="font-mono font-semibold">{activeFlaggedFiling.id}</span> had actually been reported in{' '}
                        <span className="font-mono font-semibold">"{activeFlaggedFiling.suspectedUnitLabel}"</span> (×{activeFlaggedFiling.suspectedUnitScale}),
                        revenue would equal{' '}
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {formatIndianCurrency(activeFlaggedFiling.revenueInr! * activeFlaggedFiling.suspectedUnitScale, displayUnit)}
                        </span>{' '}
                        and profit{' '}
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {formatIndianCurrency((activeFlaggedFiling.profitInr ?? 0) * activeFlaggedFiling.suspectedUnitScale, displayUnit)}
                        </span>. Original values remain completely unchanged until verified against statutory filings.
                      </p>
                    </div>
                  )}

                  {/* Clickable Supporting Evidence */}
                  {activeItem.affectedUids.length > 0 && (
                    <div className="pt-4 border-t border-slate-200/70 dark:border-slate-700/40">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        Supporting Filing Evidence
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {activeItem.affectedUids.map((uid) => {
                          const f = filingsByUid.get(uid);
                          if (!f) return null;
                          return (
                            <button
                              key={uid}
                              type="button"
                              onClick={() => onInspectFiling(f)}
                              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold px-3 py-1.5 rounded-xl bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 border border-teal-500/25 transition-colors cursor-pointer"
                            >
                              <FileSearch className="w-3.5 h-3.5" />
                              Inspect {f.id} (Row #{f.rawIndex + 1})
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  );
};
