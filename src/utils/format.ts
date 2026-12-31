import type { DisplayUnit, MonetaryUnit } from '../types/filing';

export const UNIT_MULTIPLIERS: Record<MonetaryUnit, number> = {
  rupees: 1,
  lakhs: 100_000,
  crores: 10_000_000,
};

const inrIntegerFormatter = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

const inrDecimalFormatter = (decimals: number) =>
  new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

export function formatIndianCurrency(
  amountInr: number | null | undefined,
  unit: DisplayUnit = 'lakhs',
  options?: { signed?: boolean; compactSymbol?: boolean; decimals?: number }
): string {
  if (amountInr === null || amountInr === undefined || Number.isNaN(amountInr)) {
    return 'N/A';
  }

  const isNegative = amountInr < 0;
  const abs = Math.abs(amountInr);
  const sign = isNegative ? '-' : options?.signed && amountInr > 0 ? '+' : '';

  if (unit === 'rupees') {
    return `${sign}₹${inrIntegerFormatter.format(Math.round(abs))}`;
  }

  if (unit === 'crores') {
    const val = abs / UNIT_MULTIPLIERS.crores;
    const dec = options?.decimals ?? (val < 0.1 && val > 0 ? 3 : 2);
    const suffix = options?.compactSymbol ? 'Cr' : 'Cr';
    return `${sign}₹${inrDecimalFormatter(dec).format(val)} ${suffix}`;
  }

  const val = abs / UNIT_MULTIPLIERS.lakhs;
  const dec = options?.decimals ?? 2;
  const suffix = options?.compactSymbol ? 'L' : 'L';
  return `${sign}₹${inrDecimalFormatter(dec).format(val)} ${suffix}`;
}

export function formatInrExact(amountInr: number | null | undefined): string {
  if (amountInr === null || amountInr === undefined || Number.isNaN(amountInr)) {
    return 'N/A';
  }
  const sign = amountInr < 0 ? '-' : '';
  return `${sign}₹${inrIntegerFormatter.format(Math.round(Math.abs(amountInr)))}`;
}

export function formatPercent(
  value: number | null | undefined,
  options?: { signed?: boolean; decimals?: number }
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return 'N/A';
  }
  const dec = options?.decimals ?? 2;
  const sign = options?.signed && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(dec)}%`;
}

export function formatChartValue(amountInr: number | null | undefined, unit: DisplayUnit): number | null {
  if (amountInr === null || amountInr === undefined || Number.isNaN(amountInr)) {
    return null;
  }
  if (unit === 'rupees') return Math.round(amountInr);
  if (unit === 'crores') return Number((amountInr / UNIT_MULTIPLIERS.crores).toFixed(4));
  return Number((amountInr / UNIT_MULTIPLIERS.lakhs).toFixed(2));
}

export function getUnitLabel(unit: DisplayUnit): string {
  if (unit === 'crores') return 'Crores (₹ Cr)';
  if (unit === 'rupees') return 'Rupees (₹)';
  return 'Lakhs (₹ L)';
}

export function getUnitShortSuffix(unit: DisplayUnit): string {
  if (unit === 'crores') return 'Cr';
  if (unit === 'rupees') return '';
  return 'L';
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function formatIsoDateDisplay(iso: string | null | undefined): string {
  if (!iso) return 'Date unavailable';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11) return iso;
  return `${day} ${MONTH_NAMES[monthIdx]} ${year}`;
}

export function formatOriginalValue(
  revenue: number | null,
  profit: number | null,
  unit: MonetaryUnit | null
): string {
  const u = unit ?? 'unknown unit';
  const revStr = revenue === null ? 'missing' : String(revenue);
  const profStr = profit === null ? 'missing' : String(profit);
  return `Rev: ${revStr}, Profit: ${profStr} (${u})`;
}

export function formatNumberIndian(num: number | null | undefined): string {
  if (num === null || num === undefined || Number.isNaN(num)) return 'N/A';
  return inrIntegerFormatter.format(num);
}
