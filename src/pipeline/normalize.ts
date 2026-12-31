import type { MonetaryUnit, NormalizedFiling, RawFilingRecord } from '../types/filing';
import { UNIT_MULTIPLIERS } from '../utils/format';

export interface ParsedDateResult {
  iso: string | null;
  valid: boolean;
  formatFixed: boolean;
}

function isRealCalendarDate(year: number, month: number, day: number): boolean {
  if (year < 1800 || year > 2200 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Strictly parses ISO (YYYY-MM-DD) and common Indian DMY formats (DD/MM/YYYY, DD-MM-YYYY).
 * Rejects impossible calendar dates like 2021-02-30.
 */
export function parseFilingDate(raw: unknown): ParsedDateResult {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { iso: null, valid: false, formatFixed: false };
  }
  const s = raw.trim();

  // ISO format YYYY-MM-DD
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]);
    const d = Number(isoMatch[3]);
    if (isRealCalendarDate(y, m, d)) {
      return { iso: s, valid: true, formatFixed: false };
    }
    return { iso: null, valid: false, formatFixed: false };
  }

  // Indian format DD/MM/YYYY or DD-MM-YYYY
  const dmyMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (dmyMatch) {
    const d = Number(dmyMatch[1]);
    const m = Number(dmyMatch[2]);
    const y = Number(dmyMatch[3]);
    if (isRealCalendarDate(y, m, d)) {
      const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      return { iso, valid: true, formatFixed: true };
    }
    return { iso: null, valid: false, formatFixed: false };
  }

  return { iso: null, valid: false, formatFixed: false };
}

export function normalizeFinancialYear(raw: unknown): { fy: string | null; startYear: number | null } {
  if (typeof raw !== 'string' || !raw.trim()) {
    return { fy: null, startYear: null };
  }
  const s = raw.trim();
  const match = /^(\d{4})\s*-\s*(\d{2}|\d{4})$/.exec(s);
  if (!match) {
    return { fy: s, startYear: null };
  }
  const startYear = Number(match[1]);
  const endShort = match[2].length === 4 ? match[2].slice(2) : match[2];
  return { fy: `${startYear}-${endShort}`, startYear };
}

/**
 * Derives Indian financial year (Apr 1 – Mar 31) from an ISO filing date.
 * Used only as a helper label for event filings whose original financial_year is null.
 */
export function deriveIndianFyFromDate(iso: string | null): string | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}

export function parseUnit(raw: unknown): MonetaryUnit | null {
  if (typeof raw !== 'string') return null;
  const u = raw.trim().toLowerCase();
  if (u === 'rupee' || u === 'rupees' || u === 'inr') return 'rupees';
  if (u === 'lakh' || u === 'lakhs' || u === 'lac' || u === 'lacs') return 'lakhs';
  if (u === 'crore' || u === 'crores' || u === 'cr') return 'crores';
  return null;
}

export function toFiniteNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return raw;
  }
  return null;
}

export function daysBetweenIso(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split('-').map(Number);
  const [ty, tm, td] = toIso.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export function normalizeRecords(
  rawRecords: Array<{ rawIndex: number; record: RawFilingRecord }>
): NormalizedFiling[] {
  return rawRecords.map(({ rawIndex, record }) => {
    const id =
      typeof record.id === 'string' && record.id.trim()
        ? record.id.trim()
        : `MISSING_ID_${rawIndex + 1}`;
    const form =
      typeof record.form === 'string' && record.form.trim()
        ? record.form.trim()
        : 'Unknown';
    const rawFiled = typeof record.filed === 'string' ? record.filed : String(record.filed ?? '');
    const parsedDate = parseFilingDate(record.filed);
    const { fy, startYear } = normalizeFinancialYear(record.financial_year);
    const unit = parseUnit(record.unit);
    const originalRevenue = toFiniteNumber(record.revenue);
    const originalProfit = toFiniteNumber(record.profit);

    let revenueInr: number | null = null;
    let profitInr: number | null = null;
    if (unit) {
      const mul = UNIT_MULTIPLIERS[unit];
      if (originalRevenue !== null) {
        revenueInr = Math.round(originalRevenue * mul);
      }
      if (originalProfit !== null) {
        profitInr = Math.round(originalProfit * mul);
      }
    }

    let filingLagDays: number | null = null;
    if (form.toLowerCase() === 'accounts' && startYear !== null && parsedDate.iso) {
      const fyEndIso = `${startYear + 1}-03-31`;
      filingLagDays = daysBetweenIso(fyEndIso, parsedDate.iso);
    }

    const directors = Array.isArray(record.directors)
      ? record.directors.filter((d): d is string => typeof d === 'string' && d.trim().length > 0)
      : null;

    // Deep-clone raw snapshot to guarantee traceability cannot mutate original data
    let rawSnapshot: Record<string, unknown>;
    try {
      rawSnapshot = JSON.parse(JSON.stringify(record)) as Record<string, unknown>;
    } catch {
      rawSnapshot = { ...record };
    }

    return {
      uid: `${id}#${rawIndex}`,
      rawIndex,
      id,
      form,
      rawFiled,
      filedIso: parsedDate.iso,
      dateFormatFixed: parsedDate.formatFixed,
      dateValid: parsedDate.valid,
      financialYear: fy,
      fyStartYear: startYear,
      derivedFy: deriveIndianFyFromDate(parsedDate.iso),
      unit,
      originalRevenue,
      originalProfit,
      revenueInr,
      profitInr,
      filingLagDays,
      note: typeof record.note === 'string' && record.note.trim() ? record.note.trim() : null,
      directors,
      capitalInr: toFiniteNumber(record.capital_inr),
      shareholders: toFiniteNumber(record.shareholders),
      shares: toFiniteNumber(record.shares),
      raisedInr: toFiniteNumber(record.raised_inr),
      lender: typeof record.lender === 'string' && record.lender.trim() ? record.lender.trim() : null,
      amountInr: toFiniteNumber(record.amount_inr),
      personName: typeof record.name === 'string' && record.name.trim() ? record.name.trim() : null,
      recordState: parsedDate.valid ? 'active' : 'flagged_date',
      stateReason: parsedDate.valid ? null : `Invalid or unparseable filing date: "${rawFiled}"`,
      supersededById: null,
      suspectedUnitScale: null,
      suspectedUnitLabel: null,
      hasConflict: false,
      raw: rawSnapshot,
    };
  });
}
