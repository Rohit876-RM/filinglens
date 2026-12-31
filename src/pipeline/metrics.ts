import type {
  FinancialYearRow,
  KpiSummary,
  MonetaryUnit,
  NormalizedFiling,
  TransitionType,
} from '../types/filing';
import { formatPercent } from '../utils/format';

export interface MetricsResult {
  financialYears: FinancialYearRow[];
  kpis: KpiSummary;
}

export function safePctChange(current: number | null, previous: number | null): number | null {
  if (current === null || previous === null || previous === 0) return null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

export function safeMarginPct(
  profitInr: number | null,
  revenueInr: number | null
): { pct: number | null; status: FinancialYearRow['marginStatus'] } {
  if (profitInr === null || revenueInr === null) {
    return { pct: null, status: 'missing' };
  }
  if (revenueInr === 0) {
    return { pct: null, status: 'zero_revenue' };
  }
  const pct = (profitInr / revenueInr) * 100;
  return { pct, status: profitInr < 0 ? 'loss' : 'normal' };
}

export function computeMetrics(
  filings: NormalizedFiling[],
  modalUnit: MonetaryUnit,
  missingYears: string[],
  lateFilingUids: Set<string>
): MetricsResult {
  const accounts = filings.filter(
    (f) => f.form.toLowerCase() === 'accounts' && f.fyStartYear !== null
  );
  const annualReturns = filings.filter(
    (f) => f.form.toLowerCase() === 'annual return' && f.financialYear !== null
  );
  const arByFy = new Map<string, NormalizedFiling>();
  for (const ar of annualReturns) {
    if (ar.financialYear) arByFy.set(ar.financialYear, ar);
  }

  // Group accounts by fyStartYear
  const byFy = new Map<
    number,
    {
      fyLabel: string;
      active: NormalizedFiling | null;
      superseded: NormalizedFiling[];
      duplicates: NormalizedFiling[];
    }
  >();

  for (const f of accounts) {
    const yr = f.fyStartYear!;
    const bucket = byFy.get(yr) ?? {
      fyLabel: f.financialYear!,
      active: null,
      superseded: [],
      duplicates: [],
    };
    if (f.recordState === 'duplicate') {
      bucket.duplicates.push(f);
    } else if (f.recordState === 'superseded') {
      bucket.superseded.push(f);
    } else {
      bucket.active = f;
    }
    byFy.set(yr, bucket);
  }

  // Insert explicit missing FY gap rows
  for (const fy of missingYears) {
    const startYr = Number(fy.slice(0, 4));
    if (!Number.isNaN(startYr) && !byFy.has(startYr)) {
      byFy.set(startYr, {
        fyLabel: fy,
        active: null,
        superseded: [],
        duplicates: [],
      });
    }
  }

  const orderedYears = [...byFy.keys()].sort((a, b) => a - b);

  const rows: FinancialYearRow[] = orderedYears.map((yr, idx) => {
    const bucket = byFy.get(yr)!;
    const active = bucket.active;
    const isMissingFy = active === null;
    const revenueInr = active?.revenueInr ?? null;
    const profitInr = active?.profitInr ?? null;
    const { pct: marginPct, status: marginStatus } = safeMarginPct(profitInr, revenueInr);
    const isUnitFlagged = active?.suspectedUnitScale !== null && active?.suspectedUnitScale !== undefined;

    const whatIfRevenueInr =
      isUnitFlagged && revenueInr !== null && active?.suspectedUnitScale
        ? Math.round(revenueInr * active.suspectedUnitScale)
        : null;
    const whatIfProfitInr =
      isUnitFlagged && profitInr !== null && active?.suspectedUnitScale
        ? Math.round(profitInr * active.suspectedUnitScale)
        : null;
    const whatIfMarginPct = safeMarginPct(whatIfProfitInr, whatIfRevenueInr).pct;

    // Compare to immediate previous chronological year
    const prevYr = idx > 0 ? orderedYears[idx - 1] : null;
    const prevBucket = prevYr !== null ? byFy.get(prevYr) : null;
    const prevActive = prevBucket?.active ?? null;
    const prevIsUnitFlagged =
      prevActive?.suspectedUnitScale !== null && prevActive?.suspectedUnitScale !== undefined;

    const rawRevGrowth =
      !isMissingFy && prevActive !== null && yr === prevYr! + 1
        ? safePctChange(revenueInr, prevActive.revenueInr)
        : null;
    const rawProfGrowth =
      !isMissingFy && prevActive !== null && yr === prevYr! + 1
        ? safePctChange(profitInr, prevActive.profitInr)
        : null;

    let revComparable = false;
    let revGrowthPct: number | null = null;
    let revGrowthNote = 'First reported year';

    let profComparable = false;
    let profGrowthPct: number | null = null;
    let profGrowthNote = 'First reported year';
    let profitTransition: TransitionType = 'not_available';

    if (isMissingFy) {
      revGrowthNote = 'No filing';
      profGrowthNote = 'No filing';
    } else if (idx === 0 || !prevBucket) {
      revGrowthNote = 'Baseline year';
      profGrowthNote = 'Baseline year';
    } else if (prevActive === null || yr !== prevYr! + 1) {
      revGrowthNote = `Prior FY (${prevBucket.fyLabel}) missing`;
      profGrowthNote = `Prior FY (${prevBucket.fyLabel}) missing`;
      profitTransition = 'missing_base';
    } else if (isUnitFlagged || prevIsUnitFlagged) {
      revGrowthNote = isUnitFlagged
        ? `Unit flagged on ${bucket.fyLabel}`
        : `Prior FY (${prevBucket.fyLabel}) unit flagged`;
      profGrowthNote = revGrowthNote;
      profitTransition = 'flagged_unit';
    } else if (revenueInr === null || prevActive.revenueInr === null) {
      revGrowthNote = 'Missing revenue figure';
    } else if (prevActive.revenueInr === 0) {
      revGrowthNote = 'Zero revenue base';
    } else {
      revComparable = true;
      revGrowthPct = rawRevGrowth;
      revGrowthNote = `vs FY ${prevBucket.fyLabel}`;
    }

    if (
      !isMissingFy &&
      prevActive !== null &&
      yr === prevYr! + 1 &&
      !isUnitFlagged &&
      !prevIsUnitFlagged
    ) {
      const currP = profitInr;
      const prevP = prevActive.profitInr;
      if (currP === null || prevP === null) {
        profGrowthNote = 'Missing profit figure';
        profitTransition = 'missing_base';
      } else if (prevP === 0) {
        profGrowthNote = 'Zero profit base';
        profitTransition = 'zero_base';
      } else if (prevP < 0 && currP >= 0) {
        profitTransition = 'loss_to_profit';
        profGrowthNote = `Turned profitable vs FY ${prevBucket!.fyLabel}`;
      } else if (prevP >= 0 && currP < 0) {
        profitTransition = 'profit_to_loss';
        profGrowthNote = `Swung to loss vs FY ${prevBucket!.fyLabel}`;
      } else if (prevP < 0 && currP < 0) {
        profitTransition = 'loss_to_loss';
        profGrowthNote = currP > prevP ? 'Loss narrowed' : 'Loss widened';
      } else {
        profitTransition = 'normal';
        profComparable = true;
        profGrowthPct = rawProfGrowth;
        profGrowthNote = `vs FY ${prevBucket!.fyLabel}`;
      }
    }

    return {
      financialYear: bucket.fyLabel,
      fyStartYear: yr,
      isMissingFy,
      activeFiling: active,
      supersededFilings: bucket.superseded,
      duplicateFilings: bucket.duplicates,
      annualReturn: arByFy.get(bucket.fyLabel) ?? null,
      revenueInr,
      profitInr,
      marginPct,
      marginStatus,
      revenueGrowthPct: revGrowthPct,
      rawRevenueGrowthPct: rawRevGrowth,
      revenueGrowthComparable: revComparable,
      revenueGrowthNote: revGrowthNote,
      profitGrowthPct: profGrowthPct,
      rawProfitGrowthPct: rawProfGrowth,
      profitGrowthComparable: profComparable,
      profitGrowthNote: profGrowthNote,
      profitTransition,
      isUnitFlagged,
      suspectedUnitScale: active?.suspectedUnitScale ?? null,
      suspectedUnitLabel: active?.suspectedUnitLabel ?? null,
      whatIfRevenueInr,
      whatIfProfitInr,
      whatIfMarginPct,
      hasRevisedFiling: bucket.superseded.length > 0,
      isLateFiling: active ? lateFilingUids.has(active.uid) : false,
      filingLagDays: active?.filingLagDays ?? null,
      unitNormalizedFrom: active?.unit && active.unit !== modalUnit ? active.unit : null,
    };
  });

  // Build KPI Summary
  const reportedRows = rows.filter((r) => !r.isMissingFy);
  const latest = reportedRows.length > 0 ? reportedRows[reportedRows.length - 1] : null;
  const earliest = reportedRows.length > 0 ? reportedRows[0] : null;

  let lastCleanPrior: FinancialYearRow | null = null;
  if (latest) {
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      if (r.fyStartYear < latest.fyStartYear && !r.isMissingFy && !r.isUnitFlagged && r.revenueInr !== null) {
        lastCleanPrior = r;
        break;
      }
    }
  }

  let impliedSpanGrowthPct: number | null = null;
  let impliedSpanLabel: string | null = null;
  if (latest && lastCleanPrior && latest.revenueInr !== null && lastCleanPrior.revenueInr && lastCleanPrior.revenueInr > 0) {
    const gap = latest.fyStartYear - lastCleanPrior.fyStartYear;
    if (gap > 1) {
      impliedSpanGrowthPct = ((latest.revenueInr - lastCleanPrior.revenueInr) / lastCleanPrior.revenueInr) * 100;
      impliedSpanLabel = `${gap}-yr change vs ${lastCleanPrior.financialYear}`;
    }
  }

  let cagrPct: number | null = null;
  let cagrSpanLabel: string | null = null;
  let revenueMultiple: number | null = null;
  if (
    earliest &&
    latest &&
    earliest !== latest &&
    !earliest.isUnitFlagged &&
    !latest.isUnitFlagged &&
    earliest.revenueInr !== null &&
    earliest.revenueInr > 0 &&
    latest.revenueInr !== null &&
    latest.revenueInr > 0
  ) {
    const nYears = latest.fyStartYear - earliest.fyStartYear;
    if (nYears > 0) {
      cagrPct = (Math.pow(latest.revenueInr / earliest.revenueInr, 1 / nYears) - 1) * 100;
      cagrSpanLabel = `${earliest.financialYear} → ${latest.financialYear} (${nYears} yrs)`;
      revenueMultiple = latest.revenueInr / earliest.revenueInr;
    }
  }

  const latestRevGrowthDisplay = latest
    ? latest.revenueGrowthComparable
      ? formatPercent(latest.revenueGrowthPct, { signed: true })
      : latest.profitTransition === 'flagged_unit'
        ? 'Flagged'
        : 'N/A'
    : 'N/A';

  const latestRevGrowthSubtext = latest
    ? latest.revenueGrowthComparable
      ? latest.revenueGrowthNote
      : impliedSpanGrowthPct !== null && impliedSpanLabel
        ? `Suppressed due to flagged unit (${formatPercent(impliedSpanGrowthPct, { signed: true })} ${impliedSpanLabel})`
        : latest.revenueGrowthNote
    : 'No data';

  const latestProfGrowthDisplay = latest
    ? latest.profitGrowthComparable
      ? formatPercent(latest.profitGrowthPct, { signed: true })
      : latest.profitTransition === 'loss_to_profit'
        ? 'Loss → Profit'
        : latest.profitTransition === 'profit_to_loss'
          ? 'Profit → Loss'
          : latest.profitTransition === 'loss_to_loss'
            ? 'Loss → Loss'
            : latest.profitTransition === 'flagged_unit'
              ? 'Flagged'
              : 'N/A'
    : 'N/A';

  const latestProfGrowthSubtext = latest
    ? latest.profitGrowthComparable
      ? latest.profitGrowthNote
      : latest.profitTransition === 'flagged_unit'
        ? lastCleanPrior && latest.profitInr !== null && lastCleanPrior.profitInr !== null && lastCleanPrior.profitInr > 0
          ? `Prior FY flagged (${formatPercent(((latest.profitInr - lastCleanPrior.profitInr) / lastCleanPrior.profitInr) * 100, { signed: true })} vs ${lastCleanPrior.financialYear})`
          : latest.profitGrowthNote
        : latest.profitGrowthNote
    : 'No data';

  return {
    financialYears: rows,
    kpis: {
      latestFy: latest?.financialYear ?? null,
      latestRevenueInr: latest?.revenueInr ?? null,
      latestProfitInr: latest?.profitInr ?? null,
      latestMarginPct: latest?.marginPct ?? null,
      latestMarginStatus: latest?.marginStatus ?? 'missing',
      latestRevGrowthDisplay,
      latestRevGrowthPct: latest?.revenueGrowthPct ?? null,
      latestRevGrowthComparable: latest?.revenueGrowthComparable ?? false,
      latestRevGrowthSubtext,
      latestProfGrowthDisplay,
      latestProfGrowthPct: latest?.profitGrowthPct ?? null,
      latestProfGrowthComparable: latest?.profitGrowthComparable ?? false,
      latestProfGrowthSubtext,
      cagrPct,
      cagrSpanLabel,
      revenueMultiple,
      totalYearsCovered: rows.length,
      reportedAccountsYears: reportedRows.length,
      missingYears,
      lossYears: reportedRows.filter((r) => (r.profitInr ?? 0) < 0).map((r) => r.financialYear),
      flaggedYears: reportedRows.filter((r) => r.isUnitFlagged).map((r) => r.financialYear),
      lastCleanPriorFy: lastCleanPrior?.financialYear ?? null,
      impliedSpanGrowthPct,
      impliedSpanLabel,
    },
  };
}
