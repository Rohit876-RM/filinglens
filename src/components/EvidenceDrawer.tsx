import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  FileCode2,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  GitCompare,
} from 'lucide-react';
import type { AnomalyItem, DisplayUnit, NormalizedFiling } from '../types/filing';
import { formatIndianCurrency, formatInrExact, formatIsoDateDisplay } from '../utils/format';

interface EvidenceDrawerProps {
  filing: NormalizedFiling | null;
  allFilings: NormalizedFiling[];
  anomalies: AnomalyItem[];
  displayUnit: DisplayUnit;
  onClose: () => void;
  onSelectFiling: (filing: NormalizedFiling) => void;
}

type TabKey = 'normalized' | 'raw' | 'audit';

export const EvidenceDrawer: React.FC<EvidenceDrawerProps> = ({
  filing,
  allFilings,
  anomalies,
  displayUnit,
  onClose,
  onSelectFiling,
}) => {
  const [tab, setTab] = React.useState<TabKey>('normalized');
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    setTab('normalized');
  }, [filing?.uid]);

  React.useEffect(() => {
    if (!filing) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filing, onClose]);

  const relatedFilings = React.useMemo(() => {
    if (!filing) return [];
    return allFilings.filter(
      (f) =>
        f.uid !== filing.uid &&
        (f.id === filing.id ||
          (filing.financialYear && f.financialYear === filing.financialYear && f.form === filing.form) ||
          (filing.lender && f.lender === filing.lender && f.amountInr === filing.amountInr))
    );
  }, [filing, allFilings]);

  const relatedAnomalies = React.useMemo(() => {
    if (!filing) return [];
    return anomalies.filter(
      (a) =>
        a.affectedUids.includes(filing.uid) ||
        a.affectedRecordIds.includes(filing.id)
    );
  }, [filing, anomalies]);

  const rawJson = filing ? JSON.stringify(filing.raw, null, 2) : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const stateBadge = (f: NormalizedFiling) => {
    switch (f.recordState) {
      case 'duplicate':
        return { label: 'Excluded · Duplicate', cls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/25' };
      case 'superseded':
        return { label: `Superseded by ${f.supersededById ?? 'rev'}`, cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30' };
      case 'flagged_unit':
        return { label: 'Unresolved · Unit Flagged', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' };
      case 'flagged_date':
        return { label: 'Unresolved · Date Conflict', cls: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' };
      default:
        return { label: 'Active Record', cls: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/25' };
    }
  };

  return (
    <AnimatePresence>
      {filing && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-[2px]"
            aria-hidden="true"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="evidence-drawer-title"
            className="fixed inset-y-0 right-0 z-50 w-full max-w-xl bg-white dark:bg-[#091426] border-l border-slate-200 dark:border-slate-700/60 shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-700/50 bg-slate-50/80 dark:bg-[#060E1B]/90">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold px-2 py-0.5 rounded-md bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/25">
                      {filing.id}
                    </span>
                    <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${stateBadge(filing).cls}`}>
                      {stateBadge(filing).label}
                    </span>
                  </div>
                  <h2
                    id="evidence-drawer-title"
                    className="font-display text-lg font-bold text-slate-900 dark:text-white"
                  >
                    {filing.form} Evidence Inspector
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                    Source row #{filing.rawIndex + 1} · Original snapshot immutable
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close evidence inspector"
                  className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Tabs */}
              <div className="mt-4 flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 w-fit">
                {(
                  [
                    { key: 'normalized', label: 'Normalized', Icon: CheckCircle2 },
                    { key: 'raw', label: 'Raw JSON', Icon: FileCode2 },
                    { key: 'audit', label: `Audit (${relatedAnomalies.length + relatedFilings.length})`, Icon: GitCompare },
                  ] as Array<{ key: TabKey; label: string; Icon: React.FC<{ className?: string }> }>
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                      tab === t.key
                        ? 'text-slate-900 dark:text-white'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {tab === t.key && (
                      <motion.span
                        layoutId="drawer-tab-pill"
                        transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                        className="absolute inset-0 rounded-lg bg-white dark:bg-slate-700 shadow-xs"
                      />
                    )}
                    <t.Icon className="relative z-10 w-3.5 h-3.5" />
                    <span className="relative z-10">{t.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-6">
              <AnimatePresence mode="wait">
                {tab === 'normalized' && (
                  <motion.div
                    key="normalized"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-4"
                  >
                    <dl className="divide-y divide-slate-200/70 dark:divide-slate-700/40 rounded-2xl border border-slate-200 dark:border-slate-700/50 overflow-hidden text-sm">
                      {[
                        ['Filing ID', <span className="font-mono font-semibold">{filing.id}</span>],
                        ['Form Type', filing.form],
                        [
                          'Filing Date',
                          <span className="text-right">
                            <span className="font-mono">{filing.filedIso ? formatIsoDateDisplay(filing.filedIso) : 'Invalid'}</span>
                            {filing.dateFormatFixed && (
                              <span className="block text-[11px] text-amber-600 dark:text-amber-400 font-mono">
                                parsed from "{filing.rawFiled}"
                              </span>
                            )}
                          </span>,
                        ],
                        [
                          'Financial Year',
                          filing.financialYear ? (
                            <span className="font-mono">FY {filing.financialYear}</span>
                          ) : (
                            <span className="text-slate-400 font-mono text-xs">
                              null{filing.derivedFy ? ` (event in FY ${filing.derivedFy})` : ''}
                            </span>
                          ),
                        ],
                      ].map(([label, val], i) => (
                        <div
                          key={String(label)}
                          className={`px-4 py-3 flex items-center justify-between gap-3 ${
                            i % 2 === 0 ? 'bg-slate-50/70 dark:bg-slate-800/30' : ''
                          }`}
                        >
                          <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
                          <dd className="text-slate-900 dark:text-slate-100 font-medium">{val}</dd>
                        </div>
                      ))}

                      {filing.unit && (
                        <>
                          <div className="px-4 py-3 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/30">
                            <dt className="text-xs text-slate-500 dark:text-slate-400">Declared Source Unit</dt>
                            <dd className="font-mono text-xs font-semibold text-slate-900 dark:text-white">{filing.unit}</dd>
                          </div>
                          <div className="px-4 py-3 flex items-center justify-between gap-3">
                            <dt className="text-xs text-slate-500 dark:text-slate-400">Normalized Revenue</dt>
                            <dd className="text-right font-mono tabular-nums">
                              <span className="font-bold text-slate-900 dark:text-white">
                                {formatIndianCurrency(filing.revenueInr, displayUnit)}
                              </span>
                              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                                {formatInrExact(filing.revenueInr)}
                              </span>
                            </dd>
                          </div>
                          <div className="px-4 py-3 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-800/30">
                            <dt className="text-xs text-slate-500 dark:text-slate-400">Normalized Profit</dt>
                            <dd className="text-right font-mono tabular-nums">
                              <span
                                className={`font-bold ${
                                  (filing.profitInr ?? 0) < 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : 'text-teal-700 dark:text-teal-400'
                                }`}
                              >
                                {formatIndianCurrency(filing.profitInr, displayUnit)}
                              </span>
                              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                                {formatInrExact(filing.profitInr)}
                              </span>
                            </dd>
                          </div>
                        </>
                      )}

                      {filing.capitalInr !== null && (
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <dt className="text-xs text-slate-500 dark:text-slate-400">Initial Capital</dt>
                          <dd className="font-mono font-semibold text-slate-900 dark:text-white">{formatInrExact(filing.capitalInr)}</dd>
                        </div>
                      )}
                      {filing.raisedInr !== null && (
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <dt className="text-xs text-slate-500 dark:text-slate-400">Equity Raised</dt>
                          <dd className="font-mono font-semibold text-slate-900 dark:text-white">{formatInrExact(filing.raisedInr)}</dd>
                        </div>
                      )}
                      {filing.amountInr !== null && (
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <dt className="text-xs text-slate-500 dark:text-slate-400">Loan Amount</dt>
                          <dd className="font-mono font-semibold text-slate-900 dark:text-white">{formatInrExact(filing.amountInr)}</dd>
                        </div>
                      )}
                      {filing.shareholders !== null && (
                        <div className="px-4 py-3 flex items-center justify-between gap-3">
                          <dt className="text-xs text-slate-500 dark:text-slate-400">Shareholders</dt>
                          <dd className="font-mono font-semibold text-slate-900 dark:text-white">{filing.shareholders}</dd>
                        </div>
                      )}
                      {filing.note && (
                        <div className="px-4 py-3 flex items-center justify-between gap-3 bg-amber-500/10">
                          <dt className="text-xs text-amber-800 dark:text-amber-300">Source Note</dt>
                          <dd className="font-semibold text-amber-900 dark:text-amber-200">{filing.note}</dd>
                        </div>
                      )}
                    </dl>

                    {filing.stateReason && (
                      <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5 leading-relaxed">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                        <div>
                          <strong className="font-semibold block mb-0.5">Handling Decision</strong>
                          {filing.stateReason}
                        </div>
                      </div>
                    )}

                    {filing.suspectedUnitScale !== null && filing.revenueInr !== null && (
                      <div className="p-4 rounded-xl border border-dashed border-amber-500/50 bg-amber-500/5 text-xs space-y-1.5">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                          Hypothetical Scenario (Not Verified Fact)
                        </div>
                        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
                          If declared unit were <strong className="font-mono">"{filing.suspectedUnitLabel}"</strong> (×{filing.suspectedUnitScale}),
                          revenue would be{' '}
                          <span className="font-mono font-semibold text-slate-900 dark:text-white">
                            {formatIndianCurrency(filing.revenueInr * filing.suspectedUnitScale, displayUnit)}
                          </span>{' '}
                          and profit{' '}
                          <span className="font-mono font-semibold text-slate-900 dark:text-white">
                            {formatIndianCurrency((filing.profitInr ?? 0) * filing.suspectedUnitScale, displayUnit)}
                          </span>.
                        </p>
                      </div>
                    )}
                  </motion.div>
                )}

                {tab === 'raw' && (
                  <motion.div
                    key="raw"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Untouched snapshot from <code className="font-mono">filings.json</code>
                      </span>
                      <button
                        type="button"
                        onClick={handleCopy}
                        className="inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-teal-500" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copied' : 'Copy JSON'}
                      </button>
                    </div>
                    <pre className="p-4 rounded-2xl bg-[#050C17] border border-slate-800 text-teal-200 font-mono text-xs overflow-x-auto leading-relaxed">
                      {rawJson}
                    </pre>
                  </motion.div>
                )}

                {tab === 'audit' && (
                  <motion.div
                    key="audit"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.18 }}
                    className="space-y-5"
                  >
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                        Related / Revision Filings ({relatedFilings.length})
                      </h3>
                      {relatedFilings.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No duplicate, revised, or linked filings detected for this record.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {relatedFilings.map((rf) => (
                            <button
                              key={rf.uid}
                              type="button"
                              onClick={() => onSelectFiling(rf)}
                              className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700/60 hover:border-teal-500/50 bg-slate-50/70 dark:bg-slate-800/40 text-left flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div>
                                <div className="font-mono text-xs font-bold text-slate-900 dark:text-white">
                                  {rf.id} · Row #{rf.rawIndex + 1}
                                </div>
                                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                  {rf.form} · {rf.rawFiled}
                                  {rf.revenueInr !== null ? ` · ${formatIndianCurrency(rf.revenueInr, displayUnit)}` : ''}
                                </div>
                              </div>
                              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${stateBadge(rf).cls}`}>
                                {stateBadge(rf).label}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                        Linked Data Quality Findings ({relatedAnomalies.length})
                      </h3>
                      {relatedAnomalies.length === 0 ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          No anomalies linked directly to this filing.
                        </p>
                      ) : (
                        <div className="space-y-2.5">
                          {relatedAnomalies.map((a) => (
                            <div
                              key={a.id}
                              className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5 text-xs"
                            >
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[10px] text-slate-500">{a.id}</span>
                                <span className="font-semibold text-slate-900 dark:text-white">{a.title}</span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{a.decision}</p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
};
