import type { FinancialYearRow } from '../types/filing';

export interface LandscapeBarItem {
  fy: string;
  shortFy: string;
  revenueInr: number | null;
  profitInr: number | null;
  marginPct: number | null;
  revenueHeight: number;
  profitHeight: number; // positive above baseline, negative below baseline
  isMissing: boolean;
  isLoss: boolean;
  isUnitFlagged: boolean;
  isWhatIfApplied: boolean;
  hasRevised: boolean;
  filingId: string | null;
  revenueGrowthText: string;
  profitGrowthText: string;
  unitLabel: string | null;
  row: FinancialYearRow;
}

export const MAX_POSITIVE_HEIGHT = 4.6;
export const MAX_NEGATIVE_HEIGHT = 1.6;
export const MIN_VISIBLE_BAR = 0.08;

/**
 * Computes strictly proportional 3D bar heights from verified INR values.
 * - Never fabricates values for missing financial years (heights stay 0, isMissing = true).
 * - Negative profits always receive negative heights extending below the y = 0 baseline.
 * - Uses a shared linear scale across all displayed years so heights remain visually honest.
 */
export function buildLandscapeScale(
  rows: FinancialYearRow[],
  showWhatIf: boolean
): {
  items: LandscapeBarItem[];
  maxPositiveInr: number;
  maxNegativeInr: number;
  scaleUnitPerInr: number;
} {
  let maxPositiveInr = 0;
  let maxNegativeInr = 0;

  const resolved = rows.map((row) => {
    const useWhatIf = showWhatIf && row.isUnitFlagged && row.whatIfRevenueInr !== null;
    const revInr = row.isMissingFy ? null : useWhatIf ? row.whatIfRevenueInr : row.revenueInr;
    const profInr = row.isMissingFy ? null : useWhatIf ? row.whatIfProfitInr : row.profitInr;
    const margin = row.isMissingFy ? null : useWhatIf ? row.whatIfMarginPct : row.marginPct;

    if (revInr !== null && revInr > maxPositiveInr) maxPositiveInr = revInr;
    if (profInr !== null && profInr > maxPositiveInr) maxPositiveInr = profInr;
    if (profInr !== null && profInr < 0 && Math.abs(profInr) > maxNegativeInr) {
      maxNegativeInr = Math.abs(profInr);
    }

    return { row, useWhatIf, revInr, profInr, margin };
  });

  // Single linear scale so revenue & profit stay directly comparable in 3D space!
  const scaleFromPos = maxPositiveInr > 0 ? MAX_POSITIVE_HEIGHT / maxPositiveInr : 0;
  const scaleFromNeg = maxNegativeInr > 0 ? MAX_NEGATIVE_HEIGHT / maxNegativeInr : scaleFromPos;
  const scaleUnitPerInr =
    maxPositiveInr > 0 && maxNegativeInr > 0
      ? Math.min(scaleFromPos, scaleFromNeg)
      : scaleFromPos || 0;

  // Ensure negative bars remain clearly readable below the baseline while preserving linearity within profits
  const negScale =
    maxNegativeInr > 0 && scaleUnitPerInr * maxNegativeInr < 0.45
      ? 0.45 / maxNegativeInr
      : scaleUnitPerInr;

  const items: LandscapeBarItem[] = resolved.map(({ row, useWhatIf, revInr, profInr, margin }) => {
    const revenueHeight =
      revInr === null || revInr <= 0 || scaleUnitPerInr === 0
        ? 0
        : Math.max(MIN_VISIBLE_BAR, revInr * scaleUnitPerInr);

    let profitHeight = 0;
    if (profInr !== null && profInr !== 0 && scaleUnitPerInr > 0) {
      if (profInr > 0) {
        profitHeight = Math.max(MIN_VISIBLE_BAR, profInr * scaleUnitPerInr);
      } else {
        // Negative profit extends BELOW the y = 0 baseline
        profitHeight = -Math.max(MIN_VISIBLE_BAR * 1.4, Math.abs(profInr) * negScale);
      }
    }

    return {
      fy: row.financialYear,
      shortFy: `'${row.financialYear.slice(2, 4)}`,
      revenueInr: revInr,
      profitInr: profInr,
      marginPct: margin,
      revenueHeight,
      profitHeight,
      isMissing: row.isMissingFy,
      isLoss: profInr !== null && profInr < 0,
      isUnitFlagged: row.isUnitFlagged,
      isWhatIfApplied: useWhatIf,
      hasRevised: row.hasRevisedFiling,
      filingId: row.activeFiling?.id ?? null,
      revenueGrowthText: row.revenueGrowthComparable
        ? `${row.revenueGrowthPct! >= 0 ? '+' : ''}${row.revenueGrowthPct!.toFixed(1)}% YoY`
        : row.revenueGrowthNote,
      profitGrowthText: row.profitGrowthComparable
        ? `${row.profitGrowthPct! >= 0 ? '+' : ''}${row.profitGrowthPct!.toFixed(1)}% YoY`
        : row.profitGrowthNote,
      unitLabel: row.activeFiling?.unit ?? null,
      row,
    };
  });

  return { items, maxPositiveInr, maxNegativeInr, scaleUnitPerInr };
}

export function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}
