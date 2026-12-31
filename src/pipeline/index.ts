import type { PipelineResult } from '../types/filing';
import { detectAnomalies } from './anomalies';
import { computeMetrics } from './metrics';
import { normalizeRecords } from './normalize';
import { buildCompanyProfile, buildExecutiveSummary, buildTimeline } from './story';
import { validateRawInput } from './validate';

const LARGE_DATASET_THRESHOLD = 200;

export function analyzeDataset(input: string | unknown): PipelineResult {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const validation = validateRawInput(input);

  if (validation.status !== 'ok') {
    const emptyCompany = buildCompanyProfile(validation.companyName, validation.disclaimerNote, [], []);
    const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      status: validation.status,
      errorMessage: validation.errorMessage,
      company: emptyCompany,
      filings: [],
      rawCount: 0,
      financialYears: [],
      kpis: {
        latestFy: null,
        latestRevenueInr: null,
        latestProfitInr: null,
        latestMarginPct: null,
        latestMarginStatus: 'missing',
        latestRevGrowthDisplay: 'N/A',
        latestRevGrowthPct: null,
        latestRevGrowthComparable: false,
        latestRevGrowthSubtext: 'No data',
        latestProfGrowthDisplay: 'N/A',
        latestProfGrowthPct: null,
        latestProfGrowthComparable: false,
        latestProfGrowthSubtext: 'No data',
        cagrPct: null,
        cagrSpanLabel: null,
        revenueMultiple: null,
        totalYearsCovered: 0,
        reportedAccountsYears: 0,
        missingYears: [],
        lossYears: [],
        flaggedYears: [],
        lastCleanPriorFy: null,
        impliedSpanGrowthPct: null,
        impliedSpanLabel: null,
      },
      anomalies: [],
      validationIssues: validation.issues,
      timeline: [],
      executiveSummary: {
        headline: validation.errorMessage ?? 'Unable to load filings dataset.',
        narrative: ['Fix the JSON structure or upload a valid filings dataset to generate insights.'],
        highlights: [],
        dataTrustNote: 'No figures were fabricated or defaulted to zero.',
      },
      stats: {
        rawCount: 0,
        activeCount: 0,
        excludedDuplicateCount: 0,
        supersededCount: 0,
        invalidCount: validation.issues.length,
        flaggedUnresolvedCount: 0,
        correctedCount: 0,
        unresolvedAnomalyCount: validation.issues.length,
        informationalCount: 0,
        isLargeDataset: false,
        processingTimeMs: Math.round((endMs - startMs) * 100) / 100,
      },
      modalUnit: 'lakhs',
      formTypes: [],
    };
  }

  const normalized = normalizeRecords(validation.rawRecords);
  const { anomalies, modalUnit, missingYears, lateFilingUids } = detectAnomalies(
    normalized,
    validation.issues
  );
  const { financialYears, kpis } = computeMetrics(normalized, modalUnit, missingYears, lateFilingUids);
  const company = buildCompanyProfile(
    validation.companyName,
    validation.disclaimerNote,
    normalized,
    financialYears
  );
  const timeline = buildTimeline(normalized, financialYears);
  const executiveSummary = buildExecutiveSummary(company, kpis, anomalies, financialYears);

  const formTypes = [...new Set(normalized.map((f) => f.form))].sort();
  const hasAccounts = financialYears.some((r) => !r.isMissingFy);
  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    status: hasAccounts ? 'ok' : 'no_financials',
    errorMessage: hasAccounts
      ? null
      : 'Filings loaded successfully, but no Accounts records with financial figures were found.',
    company,
    filings: normalized,
    rawCount: normalized.length,
    financialYears,
    kpis,
    anomalies,
    validationIssues: validation.issues,
    timeline,
    executiveSummary,
    stats: {
      rawCount: normalized.length,
      activeCount: normalized.filter(
        (f) => f.recordState !== 'duplicate' && f.recordState !== 'superseded'
      ).length,
      excludedDuplicateCount: normalized.filter((f) => f.recordState === 'duplicate').length,
      supersededCount: normalized.filter((f) => f.recordState === 'superseded').length,
      invalidCount: validation.issues.length,
      flaggedUnresolvedCount: normalized.filter(
        (f) => f.recordState === 'flagged_unit' || f.recordState === 'flagged_date' || f.hasConflict
      ).length,
      correctedCount: anomalies.filter((a) => a.handlingStatus === 'corrected').length,
      unresolvedAnomalyCount: anomalies.filter((a) => a.handlingStatus === 'unresolved').length,
      informationalCount: anomalies.filter((a) => a.handlingStatus === 'informational').length,
      isLargeDataset: normalized.length >= LARGE_DATASET_THRESHOLD,
      processingTimeMs: Math.round((endMs - startMs) * 100) / 100,
    },
    modalUnit,
    formTypes,
  };
}
