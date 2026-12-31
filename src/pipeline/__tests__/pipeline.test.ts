import { describe, expect, it } from 'vitest';
import defaultFilings from '../../data/raw/filings.json';
import { analyzeDataset } from '../index';
import { parseFilingDate, normalizeFinancialYear } from '../normalize';
import { safeMarginPct, safePctChange } from '../metrics';
import { formatIndianCurrency } from '../../utils/format';

describe('FilingLens Pipeline — Real filings.json Cross-Checks', () => {
  const result = analyzeDataset(defaultFilings);

  it('loads Tarangini Packaging Private Limited without errors', () => {
    expect(result.status).toBe('ok');
    expect(result.company.name).toBe('Tarangini Packaging Private Limited');
    expect(result.rawCount).toBe(19);
    expect(result.stats.excludedDuplicateCount).toBe(1);
    expect(result.stats.supersededCount).toBe(1);
    expect(result.stats.activeCount).toBe(17);
  });

  it('normalizes rupees, lakhs and crores accurately to canonical INR', () => {
    const byFy = new Map(result.financialYears.map((r) => [r.financialYear, r]));
    // S1014: 1,840,000 rupees / -310,000 rupees
    expect(byFy.get('2016-17')?.revenueInr).toBe(1_840_000);
    expect(byFy.get('2016-17')?.profitInr).toBe(-310_000);
    // S1042: 96.4 lakhs / 4.1 lakhs
    expect(byFy.get('2017-18')?.revenueInr).toBe(9_640_000);
    expect(byFy.get('2017-18')?.profitInr).toBe(410_000);
    // S1204: 6.38 crores / 0.54 crores
    expect(byFy.get('2022-23')?.revenueInr).toBe(63_800_000);
    expect(byFy.get('2022-23')?.profitInr).toBe(5_400_000);
    // S1266: 1124.6 lakhs / 102.3 lakhs
    expect(byFy.get('2024-25')?.revenueInr).toBe(112_460_000);
    expect(byFy.get('2024-25')?.profitInr).toBe(10_230_000);
  });

  it('deduplicates S1081 and keeps clean ISO copy active', () => {
    const s1081Rows = result.filings.filter((f) => f.id === 'S1081');
    expect(s1081Rows).toHaveLength(2);
    const active = s1081Rows.find((f) => f.recordState === 'active');
    const dup = s1081Rows.find((f) => f.recordState === 'duplicate');
    expect(active?.rawFiled).toBe('2019-10-29');
    expect(dup?.rawFiled).toBe('29/10/2019');
    expect(dup?.filedIso).toBe('2019-10-29');
    expect(dup?.dateFormatFixed).toBe(true);
  });

  it('supersedes FY 2021-22 original S1166 with revised S1171', () => {
    const fy2122 = result.financialYears.find((r) => r.financialYear === '2021-22');
    expect(fy2122?.activeFiling?.id).toBe('S1171');
    expect(fy2122?.revenueInr).toBe(41_290_000);
    expect(fy2122?.profitInr).toBe(2_980_000);
    expect(fy2122?.supersededFilings.map((s) => s.id)).toEqual(['S1166']);
    expect(fy2122?.hasRevisedFiling).toBe(true);
  });

  it('inserts explicit missing FY 2020-21 gap with nulls instead of zero', () => {
    const fy2021 = result.financialYears.find((r) => r.financialYear === '2020-21');
    expect(fy2021).toBeDefined();
    expect(fy2021?.isMissingFy).toBe(true);
    expect(fy2021?.revenueInr).toBeNull();
    expect(fy2021?.profitInr).toBeNull();
    // Next year FY 2021-22 must NOT treat 2019-20 -> 2021-22 as 1-year YoY growth
    const fy2122 = result.financialYears.find((r) => r.financialYear === '2021-22');
    expect(fy2122?.revenueGrowthComparable).toBe(false);
    expect(fy2122?.revenueGrowthPct).toBeNull();
  });

  it('flags FY 2023-24 suspected 100x unit mislabeling without mutating original value', () => {
    const fy2324 = result.financialYears.find((r) => r.financialYear === '2023-24');
    expect(fy2324?.isUnitFlagged).toBe(true);
    expect(fy2324?.revenueInr).toBe(891_000); // preserved as reported!
    expect(fy2324?.profitInr).toBe(77_000);
    expect(fy2324?.whatIfRevenueInr).toBe(89_100_000);
    expect(fy2324?.whatIfProfitInr).toBe(7_700_000);
    expect(fy2324?.marginPct).toBeCloseTo(8.6419, 2);
    // Latest FY 2024-25 must NOT be falsely poisoned as a unit outlier by FY 2023-24!
    const fy2425 = result.financialYears.find((r) => r.financialYear === '2024-25');
    expect(fy2425?.isUnitFlagged).toBe(false);
    expect(fy2425?.suspectedUnitScale).toBeNull();
    // And must still suppress misleading +12,521.77% headline growth because prior FY is flagged
    expect(result.kpis.latestRevGrowthComparable).toBe(false);
    expect(result.kpis.latestRevGrowthDisplay).toBe('Flagged');
    expect(result.kpis.flaggedYears).toEqual(['2023-24']);
  });

  it('flags loan repayment S1190 occurring before registration S1102', () => {
    const conflict = result.anomalies.find(
      (a) => a.category === 'Chronological Conflict'
    );
    expect(conflict).toBeDefined();
    expect(conflict?.handlingStatus).toBe('unresolved');
    expect(conflict?.affectedRecordIds).toContain('S1190');
    expect(conflict?.affectedRecordIds).toContain('S1102');
  });

  it('orders timeline chronologically despite out-of-order source rows', () => {
    const sortKeys = result.timeline.map((e) => e.sortKey);
    const sorted = [...sortKeys].sort();
    expect(sortKeys).toEqual(sorted);
  });

  it('tracks board director transitions accurately', () => {
    expect(result.company.foundingDirectors).toEqual(['Meera Joshi', 'Arvind Rao']);
    expect(result.company.currentDirectors).toEqual(['Meera Joshi', 'Farah Khan']);
  });
});

describe('Edge Cases & Defensive Calculations', () => {
  it('handles duplicate records with exact matching payloads', () => {
    const res = analyzeDataset({
      company: 'Dup Co',
      filings: [
        { id: 'D1', form: 'Accounts', filed: '2024-10-01', financial_year: '2023-24', unit: 'lakhs', revenue: 50, profit: 5 },
        { id: 'D1', form: 'Accounts', filed: '01/10/2024', financial_year: '2023-24', unit: 'lakhs', revenue: 50, profit: 5 },
      ],
    });
    expect(res.stats.excludedDuplicateCount).toBe(1);
    expect(res.kpis.latestRevenueInr).toBe(5_000_000);
  });

  it('flags conflicting records sharing the same ID or same FY & date', () => {
    const res = analyzeDataset({
      company: 'Conflict Co',
      filings: [
        { id: 'C1', form: 'Accounts', filed: '2024-10-01', financial_year: '2023-24', unit: 'lakhs', revenue: 50, profit: 5 },
        { id: 'C1', form: 'Accounts', filed: '2024-10-01', financial_year: '2023-24', unit: 'lakhs', revenue: 75, profit: 9 },
      ],
    });
    expect(res.anomalies.some((a) => a.category === 'Conflicting Values')).toBe(true);
  });

  it('never converts missing financial values to zero', () => {
    const res = analyzeDataset({
      company: 'Null Co',
      filings: [
        { id: 'N1', form: 'Accounts', filed: '2024-10-01', financial_year: '2023-24', unit: 'lakhs', revenue: 100, profit: null },
      ],
    });
    const row = res.financialYears[0];
    expect(row.revenueInr).toBe(10_000_000);
    expect(row.profitInr).toBeNull();
    expect(row.marginPct).toBeNull();
    expect(row.marginStatus).toBe('missing');
  });

  it('handles zero denominators safely without Infinity or NaN', () => {
    expect(safeMarginPct(100, 0)).toEqual({ pct: null, status: 'zero_revenue' });
    expect(safePctChange(100, 0)).toBeNull();
    const res = analyzeDataset({
      company: 'Zero Co',
      filings: [
        { id: 'Z1', form: 'Accounts', filed: '2023-10-01', financial_year: '2022-23', unit: 'lakhs', revenue: 0, profit: -10 },
        { id: 'Z2', form: 'Accounts', filed: '2024-10-01', financial_year: '2023-24', unit: 'lakhs', revenue: 50, profit: 5 },
      ],
    });
    expect(res.financialYears[0].marginStatus).toBe('zero_revenue');
    expect(res.financialYears[1].revenueGrowthComparable).toBe(false);
    expect(res.financialYears[1].profitTransition).toBe('loss_to_profit');
  });

  it('handles negative profits and loss-to-profit transitions properly', () => {
    expect(safeMarginPct(-310_000, 1_840_000).pct).toBeCloseTo(-16.8478, 2);
    expect(safeMarginPct(-310_000, 1_840_000).status).toBe('loss');
    const res = analyzeDataset({
      company: 'Loss Co',
      filings: [
        { id: 'L1', form: 'Accounts', filed: '2023-10-01', financial_year: '2022-23', unit: 'lakhs', revenue: 100, profit: -10 },
        { id: 'L2', form: 'Accounts', filed: '2024-10-01', financial_year: '2023-24', unit: 'lakhs', revenue: 120, profit: 12 },
      ],
    });
    expect(res.financialYears[1].profitTransition).toBe('loss_to_profit');
    expect(res.financialYears[1].profitGrowthComparable).toBe(false);
    expect(res.kpis.latestProfGrowthDisplay).toBe('Loss → Profit');
  });

  it('calculates positive YoY revenue and profit growth accurately', () => {
    expect(safePctChange(214.7, 96.4)).toBeCloseTo(122.7178, 2);
    expect(safePctChange(18.2, 4.1)).toBeCloseTo(343.9024, 2);
    expect(safePctChange(198.3, 214.7)).toBeCloseTo(-7.6386, 2);
  });

  it('handles empty datasets, invalid JSON, and unexpected shapes gracefully', () => {
    expect(analyzeDataset('').status).toBe('empty');
    expect(analyzeDataset('{broken json').status).toBe('invalid_json');
    expect(analyzeDataset({ company: 'Bad', filings: 'nope' }).status).toBe('invalid_structure');
    expect(analyzeDataset({ company: 'Empty', filings: [] }).status).toBe('empty');
    expect(analyzeDataset({ company: 'NoFin', filings: [{ id: 'E1', form: 'Incorporation', filed: '2020-01-01', financial_year: null }] }).status).toBe('no_financials');
  });

  it('rejects impossible calendar dates and normalizes Indian DMY format', () => {
    expect(parseFilingDate('29/10/2019')).toEqual({ iso: '2019-10-29', valid: true, formatFixed: true });
    expect(parseFilingDate('2021-02-30').valid).toBe(false);
    expect(parseFilingDate('31/04/2022').valid).toBe(false);
    expect(normalizeFinancialYear('2023-2024')).toEqual({ fy: '2023-24', startYear: 2023 });
  });

  it('formats Indian currency cleanly', () => {
    expect(formatIndianCurrency(112_460_000, 'rupees')).toBe('₹11,24,60,000');
    expect(formatIndianCurrency(112_460_000, 'lakhs')).toBe('₹1,124.60 L');
    expect(formatIndianCurrency(112_460_000, 'crores')).toBe('₹11.25 Cr');
    expect(formatIndianCurrency(-310_000, 'lakhs')).toBe('-₹3.10 L');
    expect(formatIndianCurrency(null, 'lakhs')).toBe('N/A');
  });

  it('handles large datasets (500 records) swiftly without crashing', () => {
    const filings = Array.from({ length: 500 }, (_, i) => ({
      id: `B${1000 + i}`,
      form: 'Accounts',
      filed: `${1900 + (i % 100)}-10-20`,
      financial_year: `${1900 + (i % 100)}-${String((1901 + (i % 100)) % 100).padStart(2, '0')}`,
      unit: i % 2 === 0 ? 'lakhs' : 'crores',
      revenue: i % 2 === 0 ? 100 + i : (100 + i) / 100,
      profit: i % 2 === 0 ? 10 + i * 0.1 : (10 + i * 0.1) / 100,
    }));
    const res = analyzeDataset({ company: 'Scale Test Co', filings });
    expect(res.stats.isLargeDataset).toBe(true);
    expect(res.rawCount).toBe(500);
    expect(res.stats.processingTimeMs).toBeLessThan(2000);
  });
});
