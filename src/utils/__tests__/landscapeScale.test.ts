import { describe, expect, it } from 'vitest';
import defaultFilings from '../../data/raw/filings.json';
import { analyzeDataset } from '../../pipeline';
import { buildLandscapeScale } from '../landscapeScale';

describe('3D Financial Growth Landscape Scale Math', () => {
  const result = analyzeDataset(defaultFilings);

  it('produces proportional positive heights, negative heights below baseline, and null gaps', () => {
    const { items } = buildLandscapeScale(result.financialYears, false);
    const byFy = new Map(items.map((it) => [it.fy, it]));

    // Missing FY 2020-21 must NEVER get fabricated bars
    const missing = byFy.get('2020-21');
    expect(missing?.isMissing).toBe(true);
    expect(missing?.revenueHeight).toBe(0);
    expect(missing?.profitHeight).toBe(0);

    // Loss years must extend BELOW baseline (negative height)
    expect(byFy.get('2016-17')?.isLoss).toBe(true);
    expect(byFy.get('2016-17')!.profitHeight).toBeLessThan(0);
    expect(byFy.get('2019-20')?.isLoss).toBe(true);
    expect(byFy.get('2019-20')!.profitHeight).toBeLessThan(0);

    // Highest revenue (FY 2024-25 = 1124.6 L) must be taller than FY 2022-23 (638 L)
    expect(byFy.get('2024-25')!.revenueHeight).toBeGreaterThan(byFy.get('2022-23')!.revenueHeight);
    expect(byFy.get('2022-23')!.revenueHeight).toBeGreaterThan(byFy.get('2018-19')!.revenueHeight);

    // FY 2023-24 unit anomaly preserved as reported when What-If is off
    const flaggedOff = byFy.get('2023-24')!;
    expect(flaggedOff.isUnitFlagged).toBe(true);
    expect(flaggedOff.revenueInr).toBe(891_000);
    expect(flaggedOff.isWhatIfApplied).toBe(false);
  });

  it('scales flagged FY 2023-24 accurately when What-If hypothetical toggle is enabled', () => {
    const { items } = buildLandscapeScale(result.financialYears, true);
    const fy2324 = items.find((it) => it.fy === '2023-24')!;
    const fy2223 = items.find((it) => it.fy === '2022-23')!;
    const fy2425 = items.find((it) => it.fy === '2024-25')!;

    expect(fy2324.isWhatIfApplied).toBe(true);
    expect(fy2324.revenueInr).toBe(89_100_000);
    expect(fy2324.revenueHeight).toBeGreaterThan(fy2223.revenueHeight);
    expect(fy2425.revenueHeight).toBeGreaterThan(fy2324.revenueHeight);
  });

  it('handles empty or all-zero financial arrays safely without NaN', () => {
    const empty = buildLandscapeScale([], false);
    expect(empty.items).toEqual([]);
    expect(empty.scaleUnitPerInr).toBe(0);
  });
});
