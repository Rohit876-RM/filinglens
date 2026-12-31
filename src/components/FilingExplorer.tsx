import React from 'react';
import { Search, ChevronLeft, ChevronRight, ArrowUpDown, Eye } from 'lucide-react';
import type { DisplayUnit, NormalizedFiling } from '../types/filing';
import { formatIndianCurrency, formatIsoDateDisplay, formatNumberIndian } from '../utils/format';

interface FilingExplorerProps {
  filings: NormalizedFiling[];
  formTypes: string[];
  displayUnit: DisplayUnit;
  onInspectFiling: (filing: NormalizedFiling) => void;
}

const PAGE_SIZE = 25;

export const FilingExplorer: React.FC<FilingExplorerProps> = ({
  filings,
  formTypes,
  displayUnit,
  onInspectFiling,
}) => {
  const [query, setQuery] = React.useState('');
  const [formFilter, setFormFilter] = React.useState('all');
  const [stateFilter, setStateFilter] = React.useState('all');
  const [sortBy, setSortBy] = React.useState<'raw' | 'date_asc' | 'date_desc'>('date_desc');
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    setPage(1);
  }, [query, formFilter, stateFilter, sortBy, filings.length]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = filings.filter((f) => {
      if (formFilter !== 'all' && f.form !== formFilter) return false;
      if (stateFilter === 'active' && (f.recordState === 'duplicate' || f.recordState === 'superseded')) return false;
      if (stateFilter === 'excluded' && f.recordState !== 'duplicate' && f.recordState !== 'superseded') return false;
      if (stateFilter === 'flagged' && f.recordState !== 'flagged_unit' && f.recordState !== 'flagged_date' && !f.hasConflict) return false;
      if (!q) return true;
      return (
        f.id.toLowerCase().includes(q) ||
        f.form.toLowerCase().includes(q) ||
        (f.financialYear?.toLowerCase().includes(q) ?? false) ||
        f.rawFiled.toLowerCase().includes(q) ||
        (f.lender?.toLowerCase().includes(q) ?? false) ||
        (f.personName?.toLowerCase().includes(q) ?? false) ||
        (f.note?.toLowerCase().includes(q) ?? false)
      );
    });

    const sorted = [...list];
    if (sortBy === 'raw') sorted.sort((a, b) => a.rawIndex - b.rawIndex);
    else if (sortBy === 'date_asc') sorted.sort((a, b) => (a.filedIso ?? '9999').localeCompare(b.filedIso ?? '9999'));
    else sorted.sort((a, b) => (b.filedIso ?? '0000').localeCompare(a.filedIso ?? '0000'));
    return sorted;
  }, [filings, query, formFilter, stateFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const summarizeDetails = (f: NormalizedFiling): string => {
    const low = f.form.toLowerCase();
    if (low === 'accounts') {
      return `Rev ${formatIndianCurrency(f.revenueInr, displayUnit)} · Profit ${formatIndianCurrency(f.profitInr, displayUnit)}${f.unit ? ` (src: ${f.unit})` : ''}`;
    }
    if (low === 'annual return') return `${f.shareholders ?? 'N/A'} shareholder(s)`;
    if (low === 'incorporation') return `Capital ${formatIndianCurrency(f.capitalInr, displayUnit)} · ${f.directors?.join(', ') ?? ''}`;
    if (low === 'share allotment') return `${formatNumberIndian(f.shares)} shares · Raised ${formatIndianCurrency(f.raisedInr, displayUnit)}`;
    if (low === 'loan registered' || low === 'loan repaid') return `${formatIndianCurrency(f.amountInr, displayUnit)} · ${f.lender ?? 'Unknown lender'}`;
    if (low === 'director joined') return `${f.personName ?? 'N/A'} joined board`;
    if (low === 'director left') return `${f.personName ?? 'N/A'} left board`;
    return f.note ?? '—';
  };

  const statePill = (f: NormalizedFiling) => {
    if (f.recordState === 'duplicate') {
      return <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-600 dark:text-slate-300 border border-slate-500/25">Duplicate</span>;
    }
    if (f.recordState === 'superseded') {
      return <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30">Superseded</span>;
    }
    if (f.recordState === 'flagged_unit') {
      return <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">Unit flagged</span>;
    }
    if (f.recordState === 'flagged_date' || f.hasConflict) {
      return <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30">Date conflict</span>;
    }
    return <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-500/25">Active</span>;
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
          Filing Explorer
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
          Search, filter, sort, and inspect all {filings.length} raw filing records (paginated at {PAGE_SIZE} rows/page).
        </p>
      </div>

      <div className="surface-card rounded-2xl overflow-hidden">
        {/* Controls */}
        <div className="p-4 border-b border-slate-200/70 dark:border-slate-700/40 bg-slate-100/60 dark:bg-slate-900/40 flex flex-col lg:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by ID, form, FY, lender, director, note..."
              aria-label="Search filing records"
              className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <select
              value={formFilter}
              onChange={(e) => setFormFilter(e.target.value)}
              aria-label="Filter by form type"
              className="h-10 px-3 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40 cursor-pointer"
            >
              <option value="all">All Form Types</option>
              {formTypes.map((ft) => (
                <option key={ft} value={ft}>
                  {ft}
                </option>
              ))}
            </select>

            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              aria-label="Filter by record status"
              className="h-10 px-3 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 text-xs font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40 cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="flagged">Flagged / Conflict</option>
              <option value="excluded">Duplicate / Superseded</option>
            </select>

            <button
              type="button"
              onClick={() =>
                setSortBy((s) => (s === 'date_desc' ? 'date_asc' : s === 'date_asc' ? 'raw' : 'date_desc'))
              }
              className="h-10 inline-flex items-center gap-1.5 px-3 rounded-xl border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-teal-500/50 cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
              {sortBy === 'date_desc' ? 'Newest' : sortBy === 'date_asc' ? 'Oldest' : 'Source Order'}
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200/70 dark:border-slate-700/40 bg-slate-100/80 dark:bg-slate-900/60 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Row</th>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Form</th>
                <th className="px-4 py-3">Filed Date</th>
                <th className="px-4 py-3">FY</th>
                <th className="px-4 py-3">Key Details</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-slate-700/35">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                    No filing records match your search or filter.
                  </td>
                </tr>
              ) : (
                pageRows.map((f) => (
                  <tr
                    key={f.uid}
                    onClick={() => onInspectFiling(f)}
                    className={`hover:bg-teal-500/[0.06] transition-colors cursor-pointer ${
                      f.recordState === 'duplicate' ? 'opacity-65' : ''
                    }`}
                  >
                    <td className="px-4 py-3 text-xs font-mono text-slate-400">#{f.rawIndex + 1}</td>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {f.id}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {f.form}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono text-xs">
                      <span className="text-slate-700 dark:text-slate-300">
                        {f.filedIso ? formatIsoDateDisplay(f.filedIso) : f.rawFiled || 'Invalid'}
                      </span>
                      {f.dateFormatFixed && (
                        <span className="block text-[10px] text-amber-600 dark:text-amber-400">
                          raw: {f.rawFiled}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {f.financialYear ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums min-w-[220px]">
                      {summarizeDetails(f)}
                      {f.note && (
                        <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-800 dark:text-amber-300 font-sans text-[10px] font-semibold">
                          {f.note}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{statePill(f)}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onInspectFiling(f);
                        }}
                        aria-label={`Inspect filing ${f.id}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-600 dark:text-teal-400 hover:underline px-2 py-1 rounded-lg cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Open
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-4 py-3 border-t border-slate-200/70 dark:border-slate-700/40 bg-slate-100/50 dark:bg-slate-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
          <div>
            Showing{' '}
            <strong className="font-mono text-slate-900 dark:text-white">
              {filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)}
            </strong>{' '}
            of <strong className="font-mono text-slate-900 dark:text-white">{filtered.length}</strong> record(s)
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:border-teal-500/50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white/80 dark:bg-slate-800 hover:border-teal-500/50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
