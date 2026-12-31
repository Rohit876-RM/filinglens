import type {
  AnomalyItem,
  MonetaryUnit,
  NormalizedFiling,
  ValidationIssue,
} from '../types/filing';
import { formatIndianCurrency, formatOriginalValue } from '../utils/format';
import { daysBetweenIso } from './normalize';

export interface AnomalyDetectionResult {
  anomalies: AnomalyItem[];
  modalUnit: MonetaryUnit;
  missingYears: string[];
  lateFilingUids: Set<string>;
}

function getMedian(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

function financialPayloadSignature(f: NormalizedFiling): string {
  return JSON.stringify([
    f.form,
    f.filedIso,
    f.financialYear,
    f.revenueInr,
    f.profitInr,
    f.amountInr,
    f.capitalInr,
    f.raisedInr,
    f.shareholders,
    f.personName,
    f.lender,
    f.note,
  ]);
}

function isRevisedNote(note: string | null): boolean {
  if (!note) return false;
  return /revis|amend|restat|supersed|correct/i.test(note);
}

export function detectAnomalies(
  filings: NormalizedFiling[],
  validationIssues: ValidationIssue[]
): AnomalyDetectionResult {
  const anomalies: AnomalyItem[] = [];
  const lateFilingUids = new Set<string>();
  let anomalySeq = 1;
  const nextId = () => `DQ-${String(anomalySeq++).padStart(3, '0')}`;

  // 0. Schema / validation anomalies
  for (const issue of validationIssues) {
    anomalies.push({
      id: nextId(),
      category: 'Schema / Validation Issue',
      severity: issue.rawIndex === null ? 'medium' : 'high',
      handlingStatus: issue.message.includes('skipped') ? 'excluded' : 'informational',
      title: `Validation issue on ${issue.field}`,
      affectedRecordIds: issue.rawIndex !== null ? [`row #${issue.rawIndex + 1}`] : ['dataset'],
      affectedUids: [],
      financialYear: null,
      originalValue: issue.rawValue || '(empty)',
      processedValue: issue.message.includes('skipped') ? 'Skipped safely' : 'Retained with warning',
      reason: issue.message,
      decision: 'Logged during schema validation so malformed input cannot crash the dashboard.',
      impact: 'Prevents runtime errors and flags structural non-conformance.',
      evidence: `Field "${issue.field}" reported: ${issue.message}`,
      requiresUserReview: true,
    });
  }

  // 1. Invalid calendar dates & non-ISO date format fixes
  for (const f of filings) {
    if (!f.dateValid) {
      f.recordState = 'flagged_date';
      f.stateReason = `Invalid date "${f.rawFiled}"`;
      anomalies.push({
        id: nextId(),
        category: 'Date Format Inconsistency',
        severity: 'high',
        handlingStatus: 'unresolved',
        title: `Invalid or missing filing date on ${f.id}`,
        affectedRecordIds: [f.id],
        affectedUids: [f.uid],
        financialYear: f.financialYear,
        originalValue: f.rawFiled || '(missing)',
        processedValue: 'Date unavailable',
        reason: `The date "${f.rawFiled}" is not a valid calendar date.`,
        decision: 'Preserved original text and excluded from date-based ordering until verified.',
        impact: 'Record cannot be accurately placed on the chronological timeline.',
        evidence: `Row #${f.rawIndex + 1} (${f.form}) failed strict YYYY-MM-DD / DD/MM/YYYY calendar validation.`,
        requiresUserReview: true,
      });
    } else if (f.dateFormatFixed) {
      anomalies.push({
        id: nextId(),
        category: 'Date Format Inconsistency',
        severity: 'medium',
        handlingStatus: 'corrected',
        title: `Non-ISO date format normalized on ${f.id}`,
        affectedRecordIds: [f.id],
        affectedUids: [f.uid],
        financialYear: f.financialYear,
        originalValue: f.rawFiled,
        processedValue: f.filedIso ?? f.rawFiled,
        reason: `Uses DD/MM/YYYY ("${f.rawFiled}") instead of ISO 8601 (YYYY-MM-DD). JavaScript's built-in Date parser treats DD/MM/YYYY as invalid.`,
        decision: 'Safely parsed as DD/MM/YYYY and normalized to ISO 8601 internally; original string kept in raw snapshot.',
        impact: 'Prevents Invalid Date errors and enables reliable sorting and duplicate detection.',
        evidence: `Row #${f.rawIndex + 1} (${f.id}, FY ${f.financialYear ?? 'N/A'}) matched DD/MM/YYYY pattern.`,
        requiresUserReview: false,
      });
    }
  }

  // 2. Duplicate filing IDs (exact duplicates vs conflicting duplicates)
  const byId = new Map<string, NormalizedFiling[]>();
  for (const f of filings) {
    const arr = byId.get(f.id) ?? [];
    arr.push(f);
    byId.set(f.id, arr);
  }

  for (const [id, group] of byId.entries()) {
    if (group.length <= 1) continue;

    // Group by canonical payload signature
    const sigMap = new Map<string, NormalizedFiling[]>();
    for (const item of group) {
      const sig = financialPayloadSignature(item);
      const bucket = sigMap.get(sig) ?? [];
      bucket.push(item);
      sigMap.set(sig, bucket);
    }

    if (sigMap.size === 1) {
      // Exact duplicate (even if one had a non-ISO date format!)
      // Prefer canonical copy with clean ISO date format (!dateFormatFixed)
      const sorted = [...group].sort((a, b) => Number(a.dateFormatFixed) - Number(b.dateFormatFixed) || a.rawIndex - b.rawIndex);
      const canonical = sorted[0];
      const dupes = sorted.slice(1);
      for (const dup of dupes) {
        dup.recordState = 'duplicate';
        dup.stateReason = `Exact duplicate of ${canonical.id} (row #${canonical.rawIndex + 1})`;
        dup.supersededById = canonical.id;
      }

      anomalies.push({
        id: nextId(),
        category: 'Duplicate Record',
        severity: 'medium',
        handlingStatus: 'excluded',
        title: `Duplicate filing ID ${id} (${group.length} copies)`,
        affectedRecordIds: [id],
        affectedUids: group.map((g) => g.uid),
        financialYear: canonical.financialYear,
        originalValue: `${group.length} rows — dates: ${group.map((g) => g.rawFiled).join(', ')}`,
        processedValue: `1 canonical row kept (row #${canonical.rawIndex + 1}, filed ${canonical.filedIso ?? canonical.rawFiled}); ${dupes.length} duplicate(s) excluded`,
        reason: `Filing ID ${id} appears ${group.length} times with identical financial values (${formatOriginalValue(canonical.originalRevenue, canonical.originalProfit, canonical.unit)}).`,
        decision: 'Retained the copy with clean ISO date format and excluded duplicate copy from aggregations while preserving full raw history.',
        impact: canonical.revenueInr !== null
          ? `Prevented double-counting ${formatIndianCurrency(canonical.revenueInr * dupes.length, 'lakhs')} in revenue and ${formatIndianCurrency((canonical.profitInr ?? 0) * dupes.length, 'lakhs')} in profit for FY ${canonical.financialYear ?? 'N/A'}.`
          : 'Prevented duplicate event entry in timeline and record counts.',
        evidence: `Rows ${group.map((g) => `#${g.rawIndex + 1}`).join(' & ')} match on form, normalized date, FY, revenue, and profit.`,
        requiresUserReview: false,
      });
    } else {
      // Same filing ID, DIFFERENT values -> true conflict!
      for (const item of group) {
        item.hasConflict = true;
      }
      const first = group[0];
      anomalies.push({
        id: nextId(),
        category: 'Conflicting Values',
        severity: 'high',
        handlingStatus: 'unresolved',
        title: `Conflicting records sharing filing ID ${id}`,
        affectedRecordIds: [id],
        affectedUids: group.map((g) => g.uid),
        financialYear: first.financialYear,
        originalValue: group
          .map((g) => `Row #${g.rawIndex + 1}: ${formatOriginalValue(g.originalRevenue, g.originalProfit, g.unit)} (${g.rawFiled})`)
          .join(' | '),
        processedValue: 'Flagged as unresolved conflict',
        reason: `Multiple records share ID "${id}" but report different values or dates.`,
        decision: 'Kept all conflicting records visible without arbitrarily discarding one. Requires human review against source filings.',
        impact: 'Financial metrics for affected period may be unreliable until resolved.',
        evidence: `Detected ${sigMap.size} distinct payload signatures under identical ID ${id}.`,
        requiresUserReview: true,
      });
    }
  }

  // 3. Monetary unit consistency check across non-duplicate Accounts records
  const accountsNonDup = filings.filter(
    (f) => f.form.toLowerCase() === 'accounts' && f.recordState !== 'duplicate'
  );
  const unitCounts = new Map<MonetaryUnit, number>();
  for (const f of accountsNonDup) {
    if (f.unit) unitCounts.set(f.unit, (unitCounts.get(f.unit) ?? 0) + 1);
  }
  let modalUnit: MonetaryUnit = 'lakhs';
  let maxCount = -1;
  for (const [u, count] of unitCounts.entries()) {
    if (count > maxCount) {
      maxCount = count;
      modalUnit = u;
    }
  }

  if (unitCounts.size > 1) {
    for (const f of accountsNonDup) {
      if (f.unit && f.unit !== modalUnit) {
        anomalies.push({
          id: nextId(),
          category: 'Unit Inconsistency',
          severity: 'medium',
          handlingStatus: 'corrected',
          title: `Unit mismatch on ${f.id} (${f.unit} vs modal ${modalUnit})`,
          affectedRecordIds: [f.id],
          affectedUids: [f.uid],
          financialYear: f.financialYear,
          originalValue: formatOriginalValue(f.originalRevenue, f.originalProfit, f.unit),
          processedValue: `Rev: ${formatIndianCurrency(f.revenueInr, 'lakhs')}, Profit: ${formatIndianCurrency(f.profitInr, 'lakhs')} (INR canonical)`,
          reason: `Most Accounts filings (${maxCount} of ${accountsNonDup.length}) report in "${modalUnit}", whereas ${f.id} reports in "${f.unit}".`,
          decision: 'Converted all Accounts figures internally to canonical INR (rupees) before comparing or charting.',
          impact: 'Ensures apples-to-apples scale comparison across all financial years without modifying the original JSON values.',
          evidence: `Source record ${f.id} explicitly declares "unit": "${f.unit}".`,
          requiresUserReview: false,
        });
      }
    }
  }

  // 4. Revised / multiple filings for the same financial year
  const accountsByFy = new Map<string, NormalizedFiling[]>();
  for (const f of accountsNonDup) {
    if (!f.financialYear) continue;
    const arr = accountsByFy.get(f.financialYear) ?? [];
    arr.push(f);
    accountsByFy.set(f.financialYear, arr);
  }

  for (const [fy, group] of accountsByFy.entries()) {
    if (group.length <= 1) continue;
    // Sort: revised notes last (highest priority), then latest filedIso, then highest rawIndex
    const sorted = [...group].sort((a, b) => {
      const revDiff = Number(isRevisedNote(a.note)) - Number(isRevisedNote(b.note));
      if (revDiff !== 0) return revDiff;
      if (a.filedIso && b.filedIso && a.filedIso !== b.filedIso) {
        return a.filedIso.localeCompare(b.filedIso);
      }
      return a.rawIndex - b.rawIndex;
    });

    const latest = sorted[sorted.length - 1];
    const earlier = sorted.slice(0, -1);
    const hasExplicitRevision = isRevisedNote(latest.note);
    const sameDateConflict =
      !hasExplicitRevision &&
      earlier.some((e) => e.filedIso && latest.filedIso && e.filedIso === latest.filedIso);

    if (sameDateConflict) {
      for (const item of group) item.hasConflict = true;
      anomalies.push({
        id: nextId(),
        category: 'Conflicting Values',
        severity: 'high',
        handlingStatus: 'unresolved',
        title: `Conflicting Accounts filings on same date for FY ${fy}`,
        affectedRecordIds: group.map((g) => g.id),
        affectedUids: group.map((g) => g.uid),
        financialYear: fy,
        originalValue: group
          .map((g) => `${g.id}: ${formatIndianCurrency(g.revenueInr, 'lakhs')} rev / ${formatIndianCurrency(g.profitInr, 'lakhs')} profit`)
          .join(' vs '),
        processedValue: `Temporarily displaying ${latest.id}; flagged for verification`,
        reason: `Multiple Accounts records exist for FY ${fy} filed on the same date with no "Revised" note.`,
        decision: 'Flagged as an unresolved conflict rather than assuming which filing is authoritative.',
        impact: 'Verify against official MCA filing acknowledgements.',
        evidence: `IDs ${group.map((g) => g.id).join(', ')} share FY ${fy} and filing date ${latest.filedIso}.`,
        requiresUserReview: true,
      });
    } else {
      for (const old of earlier) {
        old.recordState = 'superseded';
        old.supersededById = latest.id;
        old.stateReason = hasExplicitRevision
          ? `Superseded by revised filing ${latest.id} (${latest.filedIso ?? 'later date'})`
          : `Superseded by later filing ${latest.id} (${latest.filedIso ?? 'later date'})`;

        const revDelta =
          latest.revenueInr !== null && old.revenueInr !== null ? latest.revenueInr - old.revenueInr : null;
        const profDelta =
          latest.profitInr !== null && old.profitInr !== null ? latest.profitInr - old.profitInr : null;
        const dayGap =
          old.filedIso && latest.filedIso ? daysBetweenIso(old.filedIso, latest.filedIso) : null;

        anomalies.push({
          id: nextId(),
          category: 'Revised / Superseded Filing',
          severity: 'medium',
          handlingStatus: 'excluded',
          title: `FY ${fy} filing ${old.id} superseded by ${latest.id}${latest.note ? ` (${latest.note})` : ''}`,
          affectedRecordIds: [old.id, latest.id],
          affectedUids: [old.uid, latest.uid],
          financialYear: fy,
          originalValue: `${old.id} (${old.filedIso ?? old.rawFiled}): Rev ${formatIndianCurrency(old.revenueInr, 'lakhs')}, Profit ${formatIndianCurrency(old.profitInr, 'lakhs')}`,
          processedValue: `Active: ${latest.id} (${latest.filedIso ?? latest.rawFiled}): Rev ${formatIndianCurrency(latest.revenueInr, 'lakhs')}, Profit ${formatIndianCurrency(latest.profitInr, 'lakhs')}`,
          reason: `FY ${fy} has an earlier Accounts filing (${old.id}) and a subsequent ${latest.note ? `"${latest.note}"` : 'later'} filing (${latest.id})${dayGap !== null ? ` filed ${dayGap} days later` : ''}.`,
          decision: `Selected ${latest.id} as the authoritative figure for FY ${fy}. Preserved ${old.id} as superseded for audit traceability.`,
          impact:
            revDelta !== null && profDelta !== null
              ? `Revision adjusted revenue by ${formatIndianCurrency(revDelta, 'lakhs', { signed: true })} and profit by ${formatIndianCurrency(profDelta, 'lakhs', { signed: true })}. Prevented double-counting FY ${fy}.`
              : `Prevented double-counting FY ${fy}.`,
          evidence: `${latest.id} has filing date ${latest.filedIso ?? latest.rawFiled}${latest.note ? ` and note "${latest.note}"` : ''}.`,
          requiresUserReview: false,
        });
      }
    }
  }

  // Active canonical Accounts sorted by fyStartYear
  const activeAccounts = filings
    .filter(
      (f) =>
        f.form.toLowerCase() === 'accounts' &&
        f.recordState !== 'duplicate' &&
        f.recordState !== 'superseded' &&
        f.fyStartYear !== null
    )
    .sort((a, b) => (a.fyStartYear ?? 0) - (b.fyStartYear ?? 0));

  // Deduplicate activeAccounts map by fyStartYear (if conflict exists, pick latest for outlier math)
  const fyUniqueMap = new Map<number, NormalizedFiling>();
  for (const f of activeAccounts) {
    if (f.fyStartYear !== null) fyUniqueMap.set(f.fyStartYear, f);
  }
  const orderedActiveFys = [...fyUniqueMap.values()].sort(
    (a, b) => (a.fyStartYear ?? 0) - (b.fyStartYear ?? 0)
  );

  // 5. Missing Financial Years in sequence
  const missingYears: string[] = [];
  if (orderedActiveFys.length >= 2) {
    const minYr = orderedActiveFys[0].fyStartYear!;
    const maxYr = orderedActiveFys[orderedActiveFys.length - 1].fyStartYear!;
    // Cap gap scanning defensively for extreme synthetic inputs (e.g. year 1900 vs 2025)
    const span = maxYr - minYr;
    if (span <= 100) {
      for (let yr = minYr + 1; yr < maxYr; yr++) {
        if (!fyUniqueMap.has(yr)) {
          const fyLabel = `${yr}-${String((yr + 1) % 100).padStart(2, '0')}`;
          missingYears.push(fyLabel);
          anomalies.push({
            id: nextId(),
            category: 'Missing Financial Year',
            severity: 'high',
            handlingStatus: 'unresolved',
            title: `Missing Accounts filing for FY ${fyLabel}`,
            affectedRecordIds: ['(none)'],
            affectedUids: [],
            financialYear: fyLabel,
            originalValue: 'No filing present in dataset',
            processedValue: `Explicit gap row inserted (revenue: null, profit: null)`,
            reason: `No Accounts record exists for FY ${fyLabel} between surrounding years FY ${minYr}-${String((minYr + 1) % 100).padStart(2, '0')} and FY ${maxYr}-${String((maxYr + 1) % 100).padStart(2, '0')}.`,
            decision: 'Never filled missing year with zero. Inserted an explicit gap slot so charts break cleanly and YoY growth is not misrepresented as a 1-year change.',
            impact: 'Prevents misreading the next year’s cumulative multi-year change as single-year YoY growth.',
            evidence: `Sequence gap between reported financial years around FY ${fyLabel}.`,
            requiresUserReview: true,
          });
        }
      }
    }
  }

  // 6. Missing financial values & zero denominators inside active Accounts
  for (const f of orderedActiveFys) {
    if (f.revenueInr === null || f.profitInr === null) {
      anomalies.push({
        id: nextId(),
        category: 'Missing Financial Value',
        severity: 'high',
        handlingStatus: 'unresolved',
        title: `Missing revenue or profit value on ${f.id} (FY ${f.financialYear})`,
        affectedRecordIds: [f.id],
        affectedUids: [f.uid],
        financialYear: f.financialYear,
        originalValue: formatOriginalValue(f.originalRevenue, f.originalProfit, f.unit),
        processedValue: 'Stored as null (never converted to 0)',
        reason: 'One or more required financial figures are absent or non-numeric.',
        decision: 'Preserved missing values as null so margins and averages are never silently distorted by zeros.',
        impact: 'Affected profit margin and growth metrics display as "N/A".',
        evidence: `Row #${f.rawIndex + 1} (${f.id}) has missing numeric revenue or profit.`,
        requiresUserReview: true,
      });
    } else if (f.revenueInr === 0) {
      anomalies.push({
        id: nextId(),
        category: 'Zero Denominator',
        severity: 'medium',
        handlingStatus: 'informational',
        title: `Zero revenue reported in ${f.id} (FY ${f.financialYear})`,
        affectedRecordIds: [f.id],
        affectedUids: [f.uid],
        financialYear: f.financialYear,
        originalValue: formatOriginalValue(f.originalRevenue, f.originalProfit, f.unit),
        processedValue: 'Profit margin set to N/A (avoided division by zero)',
        reason: 'Profit margin equals profit ÷ revenue; dividing by zero is undefined.',
        decision: 'Guarded all ratio and growth calculations against zero denominators.',
        impact: 'Profit margin and next-year percentage growth show "N/A" safely instead of Infinity or NaN.',
        evidence: `Record ${f.id} reports revenue = 0.`,
        requiresUserReview: false,
      });
    }
  }

  // 7. Suspected unit mislabeling (100x scale outlier detection — completely data-driven!)
  // Two-pass design prevents a bad interior year (e.g. FY 2023-24) from falsely poisoning
  // an adjacent endpoint year (e.g. FY 2024-25) that only has one immediate neighbor.
  if (orderedActiveFys.length >= 3) {
    const checkIndices = [
      // Pass 1: Interior years (two immediate neighbors)
      ...orderedActiveFys.map((_, i) => i).filter((i) => i > 0 && i < orderedActiveFys.length - 1),
      // Pass 2: Endpoint years (only after interior outliers are flagged)
      0,
      orderedActiveFys.length - 1,
    ];

    for (const i of checkIndices) {
      const curr = orderedActiveFys[i];
      if (curr.revenueInr === null || curr.revenueInr <= 0) continue;

      const isInterior = i > 0 && i < orderedActiveFys.length - 1;
      const prev = i > 0 ? orderedActiveFys[i - 1] : null;
      const next = i < orderedActiveFys.length - 1 ? orderedActiveFys[i + 1] : null;

      // For endpoint years, skip if the sole immediate neighbor is already flagged as a unit outlier
      if (!isInterior) {
        const soleNeighbor = prev ?? next;
        if (!soleNeighbor || soleNeighbor.suspectedUnitScale !== null) continue;
      }

      const prevRev =
        prev && prev.suspectedUnitScale === null && prev.revenueInr && prev.revenueInr > 0
          ? prev.revenueInr
          : null;
      const nextRev =
        next && next.suspectedUnitScale === null && next.revenueInr && next.revenueInr > 0
          ? next.revenueInr
          : null;

      if (prevRev === null && nextRev === null) continue;

      // Secondary anchor for endpoint checks so two consecutive years aren't misread
      const secondaryNeighbor =
        !isInterior
          ? i === 0
            ? orderedActiveFys[2]
            : orderedActiveFys[orderedActiveFys.length - 3]
          : null;
      const secondaryRev =
        secondaryNeighbor &&
        secondaryNeighbor.suspectedUnitScale === null &&
        secondaryNeighbor.revenueInr &&
        secondaryNeighbor.revenueInr > 0
          ? secondaryNeighbor.revenueInr
          : null;

      const isNeighborScaleAnomaly = (scale: 100 | 0.01): boolean => {
        const scaled = curr.revenueInr! * scale;
        const checks: boolean[] = [];

        if (prevRev !== null) {
          const rawRatio = curr.revenueInr! / prevRev;
          const scaledRatio = scaled / prevRev;
          checks.push((rawRatio < 0.08 || rawRatio > 15) && scaledRatio >= 0.4 && scaledRatio <= 3.0);
        }
        if (nextRev !== null) {
          const rawRatio = nextRev / curr.revenueInr!;
          const scaledRatio = nextRev / scaled;
          checks.push((rawRatio < 0.08 || rawRatio > 15) && scaledRatio >= 0.4 && scaledRatio <= 3.0);
        }
        if (!isInterior && secondaryRev !== null) {
          const rawRatio = curr.revenueInr! / secondaryRev;
          const scaledRatio = scaled / secondaryRev;
          checks.push((rawRatio < 0.08 || rawRatio > 15) && scaledRatio >= 0.25 && scaledRatio <= 5.0);
        }

        const minRequired = isInterior ? 2 : secondaryRev !== null ? 2 : 1;
        return checks.length >= minRequired && checks.every(Boolean);
      };

      let detectedScale: 100 | 0.01 | null = null;
      if (isNeighborScaleAnomaly(100)) detectedScale = 100;
      else if (isNeighborScaleAnomaly(0.01)) detectedScale = 0.01;

      if (detectedScale !== null) {
        const inferredUnit: MonetaryUnit =
          detectedScale === 100
            ? curr.unit === 'rupees'
              ? 'lakhs'
              : curr.unit === 'lakhs'
                ? 'crores'
                : 'crores'
            : curr.unit === 'crores'
              ? 'lakhs'
              : 'rupees';

        curr.recordState = 'flagged_unit';
        curr.suspectedUnitScale = detectedScale;
        curr.suspectedUnitLabel = inferredUnit;
        curr.stateReason = `Suspected ${detectedScale === 100 ? '100× under-scaled' : '100× over-scaled'} unit ("${curr.unit}" may actually be "${inferredUnit}")`;

        const currMargin =
          curr.profitInr !== null && curr.revenueInr > 0
            ? (curr.profitInr / curr.revenueInr) * 100
            : null;
        const prevMargin =
          prev && prev.profitInr !== null && prev.revenueInr && prev.revenueInr > 0
            ? (prev.profitInr / prev.revenueInr) * 100
            : null;
        const nextMargin =
          next && next.profitInr !== null && next.revenueInr && next.revenueInr > 0
            ? (next.profitInr / next.revenueInr) * 100
            : null;

        const marginNote =
          currMargin !== null
            ? ` Margin clue: ${currMargin.toFixed(2)}% is unit-independent and aligns closely with neighbors (${[
                prev && prevMargin !== null ? `${prev.financialYear}: ${prevMargin.toFixed(2)}%` : null,
                next && nextMargin !== null ? `${next.financialYear}: ${nextMargin.toFixed(2)}%` : null,
              ]
                .filter(Boolean)
                .join(', ')}).`
            : '';

        const prevChange =
          prevRev !== null ? (((curr.revenueInr - prevRev) / prevRev) * 100).toFixed(2) : null;
        const nextChange =
          nextRev !== null ? (((nextRev - curr.revenueInr) / curr.revenueInr) * 100).toFixed(2) : null;

        anomalies.push({
          id: nextId(),
          category: 'Suspected Unit Mislabeling',
          severity: 'critical',
          handlingStatus: 'unresolved',
          title: `Suspected 100× unit mislabeling on ${curr.id} (FY ${curr.financialYear})`,
          affectedRecordIds: [curr.id],
          affectedUids: [curr.uid],
          financialYear: curr.financialYear,
          originalValue: formatOriginalValue(curr.originalRevenue, curr.originalProfit, curr.unit),
          processedValue: `Kept as reported (${formatIndianCurrency(curr.revenueInr, 'lakhs')}); flagged — What-if (${inferredUnit}): ${formatIndianCurrency(curr.revenueInr * detectedScale, 'lakhs')}`,
          reason: `As reported, revenue shifts ${prevChange !== null ? `${prevChange}% from ${prev?.financialYear}` : ''}${prevChange !== null && nextChange !== null ? ' and then ' : ''}${nextChange !== null ? `+${nextChange}% to ${next?.financialYear}` : ''}. Scaling by ${detectedScale}× (${inferredUnit}) restores smooth continuity.${marginNote}`,
          decision: 'Did NOT silently multiply by 100. Preserved source figure unchanged, suppressed misleading YoY headline growth percentages, and added an optional labeled "What-if (if crores)" comparison toggle.',
          impact: `Without this safeguard, latest YoY revenue growth would appear distorted as ${nextChange !== null ? `+${nextChange}%` : 'an extreme spike'}.`,
          evidence: `Source unit is "${curr.unit}", yet profit margin stays consistent while absolute magnitude drops/jumps ~100× relative to adjacent years.${marginNote}`,
          requiresUserReview: true,
        });
      }
    }
  }

  // 8. Chronological loan lifecycle conflict (repaid BEFORE registered)
  const loanReg = filings.filter(
    (f) => f.form.toLowerCase() === 'loan registered' && f.recordState !== 'duplicate'
  );
  const loanRep = filings.filter(
    (f) => f.form.toLowerCase() === 'loan repaid' && f.recordState !== 'duplicate'
  );
  for (const rep of loanRep) {
    if (!rep.filedIso) continue;
    const matchReg = loanReg.find(
      (reg) =>
        reg.lender?.toLowerCase() === rep.lender?.toLowerCase() &&
        reg.amountInr === rep.amountInr &&
        reg.filedIso !== null
    );
    if (matchReg && matchReg.filedIso && rep.filedIso < matchReg.filedIso) {
      const daysEarlier = Math.abs(daysBetweenIso(matchReg.filedIso, rep.filedIso));
      rep.hasConflict = true;
      rep.recordState = 'flagged_date';
      rep.stateReason = `Loan repayment date (${rep.filedIso}) precedes registration date (${matchReg.filedIso}) by ${daysEarlier} days`;
      anomalies.push({
        id: nextId(),
        category: 'Chronological Conflict',
        severity: 'high',
        handlingStatus: 'unresolved',
        title: `Loan repaid (${rep.id}) before loan registered (${matchReg.id})`,
        affectedRecordIds: [matchReg.id, rep.id],
        affectedUids: [matchReg.uid, rep.uid],
        financialYear: null,
        originalValue: `${rep.id} repaid: ${rep.rawFiled} | ${matchReg.id} registered: ${matchReg.rawFiled}`,
        processedValue: 'Original dates preserved; flagged as chronological impossibility',
        reason: `A ${formatIndianCurrency(rep.amountInr, 'crores')} loan from "${rep.lender ?? 'Unknown lender'}" cannot logically be repaid ${daysEarlier} days before it was registered. Note that filing ID ${rep.id} is higher than ${matchReg.id}.`,
        decision: 'Refused to guess a replacement year (such as 2023). Flagged both records as unresolved pending verification of original MCA charge satisfaction documents.',
        impact: 'Timeline visually marks this repayment event as a date conflict so readers are not misled.',
        evidence: `${rep.id} filed ${rep.filedIso} < ${matchReg.id} filed ${matchReg.filedIso} (diff: -${daysEarlier} days).`,
        requiresUserReview: true,
      });
    }
  }

  // 9. Out-of-order rows in source array
  let lastValidRow: NormalizedFiling | null = null;
  const outOfOrderPairs: Array<{ curr: NormalizedFiling; prev: NormalizedFiling }> = [];
  for (const f of filings) {
    if (!f.filedIso) continue;
    if (lastValidRow && lastValidRow.filedIso && f.filedIso < lastValidRow.filedIso) {
      outOfOrderPairs.push({ curr: f, prev: lastValidRow });
    }
    lastValidRow = f;
  }
  if (outOfOrderPairs.length > 0) {
    const affected = [...new Set(outOfOrderPairs.flatMap((p) => [p.curr.id, p.prev.id]))];
    anomalies.push({
      id: nextId(),
      category: 'Out-of-Order Records',
      severity: 'low',
      handlingStatus: 'corrected',
      title: `${outOfOrderPairs.length} out-of-order record(s) in raw JSON sequence`,
      affectedRecordIds: affected,
      affectedUids: outOfOrderPairs.map((p) => p.curr.uid),
      financialYear: null,
      originalValue: outOfOrderPairs
        .map((p) => `${p.curr.id} (${p.curr.filedIso}) after ${p.prev.id} (${p.prev.filedIso})`)
        .join('; '),
      processedValue: 'Sorted chronologically by parsed ISO filing date for timeline views',
      reason: 'The source JSON array appears sorted by filing ID rather than strictly by filing date.',
      decision: 'Timeline and trend views sort by normalized filing date / financial year while retaining rawIndex traceability.',
      impact: 'Restores accurate chronological order in the company story.',
      evidence: `Checked sequential pairs across ${filings.length} raw entries.`,
      requiresUserReview: false,
    });
  }

  // 10. Incomplete Annual Return coverage (only if dataset contains at least 1 Annual return)
  const annualReturns = filings.filter((f) => f.form.toLowerCase() === 'annual return');
  if (annualReturns.length > 0 && orderedActiveFys.length > 0) {
    const arFys = new Set(annualReturns.map((a) => a.financialYear).filter(Boolean));
    const missingArFys = orderedActiveFys
      .map((f) => f.financialYear!)
      .filter((fy) => !arFys.has(fy));
    if (missingArFys.length > 0) {
      anomalies.push({
        id: nextId(),
        category: 'Incomplete Annual Returns',
        severity: 'low',
        handlingStatus: 'informational',
        title: `Annual return absent for ${missingArFys.length} reported FY(s)`,
        affectedRecordIds: annualReturns.map((a) => a.id),
        affectedUids: [],
        financialYear: null,
        originalValue: `Present only for: ${[...arFys].sort().join(', ')}`,
        processedValue: `Missing for: ${missingArFys.join(', ')}${missingYears.length ? ` (plus missing Accounts FY: ${missingYears.join(', ')})` : ''}`,
        reason: 'Annual returns provide shareholder counts and ownership updates that are not present in Accounts filings.',
        decision: 'Documented as a data completeness note without interpolating missing shareholder counts.',
        impact: 'Exact year of shareholder count transitions between present annual returns cannot be confirmed.',
        evidence: `${annualReturns.length} Annual return records vs ${orderedActiveFys.length} reported Accounts years.`,
        requiresUserReview: false,
      });
    }
  }

  // 11. Late filing pattern detector (relative to dataset median filing lag)
  const lags = orderedActiveFys
    .map((f) => f.filingLagDays)
    .filter((d): d is number => d !== null);
  if (lags.length >= 4) {
    const medianLag = getMedian(lags);
    for (const f of orderedActiveFys) {
      if (f.filingLagDays !== null && f.filingLagDays - medianLag > 45) {
        lateFilingUids.add(f.uid);
        anomalies.push({
          id: nextId(),
          category: 'Late Filing Pattern',
          severity: 'low',
          handlingStatus: 'informational',
          title: `Delayed filing for FY ${f.financialYear} (${f.id})`,
          affectedRecordIds: [f.id],
          affectedUids: [f.uid],
          financialYear: f.financialYear,
          originalValue: `Filed ${f.filedIso} (${f.filingLagDays} days after FY end)`,
          processedValue: `Median lag is ~${Math.round(medianLag)} days (+${Math.round(f.filingLagDays - medianLag)} days later)`,
          reason: `Submitted significantly later than this company's typical filing window (~${Math.round(medianLag)} days after March 31).`,
          decision: 'Noted for governance context without altering financial figures or inventing external causes.',
          impact: 'No mathematical impact on revenue or profit.',
          evidence: `Computed lag from ${f.fyStartYear! + 1}-03-31 to ${f.filedIso}: ${f.filingLagDays} days.`,
          requiresUserReview: false,
        });
      }
    }
  }

  // 12. Negative profits (losses) — NOT errors, documented transparently for calculation context
  for (const f of orderedActiveFys) {
    if (f.profitInr !== null && f.profitInr < 0) {
      anomalies.push({
        id: nextId(),
        category: 'Negative Profit (Loss)',
        severity: 'info',
        handlingStatus: 'informational',
        title: `Net loss reported in FY ${f.financialYear} (${f.id})`,
        affectedRecordIds: [f.id],
        affectedUids: [f.uid],
        financialYear: f.financialYear,
        originalValue: formatOriginalValue(f.originalRevenue, f.originalProfit, f.unit),
        processedValue: `Loss of ${formatIndianCurrency(f.profitInr, 'lakhs')}; YoY % switches to descriptive label`,
        reason: 'Valid negative profit figure (net loss). Standard percentage profit growth formulas produce misleading signs when transitioning into or out of a loss.',
        decision: 'Rendered accurately as a negative bar/loss badge. Suppressed misleading percentage swings across zero in favor of clear labels ("Loss → Profit", "Profit → Loss").',
        impact: 'Ensures financially accurate interpretation for accountants and owners.',
        evidence: `Verified negative profit value in ${f.id}.`,
        requiresUserReview: false,
      });
    }
  }

  // Sort anomalies by severity order
  const severityOrder: Record<AnomalyItem['severity'], number> = {
    critical: 0,
    high: 1,
    medium: 2,
    low: 3,
    info: 4,
  };
  anomalies.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return { anomalies, modalUnit, missingYears, lateFilingUids };
}
