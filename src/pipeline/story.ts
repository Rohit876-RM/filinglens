import type {
  AnomalyItem,
  CompanyProfile,
  ExecutiveSummary,
  FinancialYearRow,
  KpiSummary,
  NormalizedFiling,
  TimelineEvent,
} from '../types/filing';
import { formatIndianCurrency, formatIsoDateDisplay, formatNumberIndian, formatPercent } from '../utils/format';

export function getPlainFormLabel(form: string): string {
  const key = form.trim().toLowerCase();
  switch (key) {
    case 'incorporation':
      return 'Company Founded';
    case 'accounts':
      return 'Annual Financial Statements';
    case 'annual return':
      return 'Ownership & Governance Return';
    case 'share allotment':
      return 'New Equity Funding';
    case 'loan registered':
      return 'Bank Loan Recorded';
    case 'loan repaid':
      return 'Loan Repayment Recorded';
    case 'director joined':
      return 'Director Appointed';
    case 'director left':
      return 'Director Resigned';
    default:
      return form;
  }
}

export function buildCompanyProfile(
  companyName: string,
  disclaimerNote: string | null,
  filings: NormalizedFiling[],
  financialYears: FinancialYearRow[]
): CompanyProfile {
  const validFilings = filings.filter((f) => f.recordState !== 'duplicate');
  const sorted = [...validFilings].sort((a, b) =>
    (a.filedIso ?? '9999-99-99').localeCompare(b.filedIso ?? '9999-99-99')
  );

  const inc = sorted.find((f) => f.form.toLowerCase() === 'incorporation') ?? null;
  const foundingDirectors = inc?.directors ?? [];
  const currentSet = new Set(foundingDirectors);
  const directorChanges: CompanyProfile['directorChanges'] = [];

  for (const f of sorted) {
    const low = f.form.toLowerCase();
    if (low === 'director left' && f.personName) {
      currentSet.delete(f.personName);
      directorChanges.push({
        date: f.filedIso ?? f.rawFiled,
        action: 'left',
        name: f.personName,
        id: f.id,
      });
    } else if (low === 'director joined' && f.personName) {
      currentSet.add(f.personName);
      directorChanges.push({
        date: f.filedIso ?? f.rawFiled,
        action: 'joined',
        name: f.personName,
        id: f.id,
      });
    }
  }

  const equityAllotments = sorted
    .filter((f) => f.form.toLowerCase() === 'share allotment')
    .map((f) => ({
      date: f.filedIso ?? f.rawFiled,
      shares: f.shares,
      raisedInr: f.raisedInr,
      impliedPrice:
        f.raisedInr !== null && f.shares !== null && f.shares > 0
          ? Math.round((f.raisedInr / f.shares) * 100) / 100
          : null,
      id: f.id,
    }));

  const totalEquityRaisedInr = equityAllotments.reduce((acc, a) => acc + (a.raisedInr ?? 0), 0);

  const shareholderHistory = sorted
    .filter((f) => f.form.toLowerCase() === 'annual return' && f.shareholders !== null && f.financialYear)
    .sort((a, b) => (a.fyStartYear ?? 0) - (b.fyStartYear ?? 0))
    .map((f) => ({ fy: f.financialYear!, count: f.shareholders!, id: f.id }));

  // Pair loan registrations and repayments by lender + amount
  const loanRegs = sorted.filter((f) => f.form.toLowerCase() === 'loan registered');
  const loanReps = sorted.filter((f) => f.form.toLowerCase() === 'loan repaid');
  const matchedReps = new Set<string>();
  const loanSummary: CompanyProfile['loanSummary'] = [];

  for (const reg of loanRegs) {
    const rep = loanReps.find(
      (r) =>
        !matchedReps.has(r.uid) &&
        r.lender?.toLowerCase() === reg.lender?.toLowerCase() &&
        r.amountInr === reg.amountInr
    );
    if (rep) matchedReps.add(rep.uid);
    loanSummary.push({
      lender: reg.lender ?? 'Unspecified lender',
      amountInr: reg.amountInr,
      registeredDate: reg.filedIso ?? reg.rawFiled,
      repaidDate: rep ? (rep.filedIso ?? rep.rawFiled) : null,
      registeredId: reg.id,
      repaidId: rep?.id ?? null,
      hasDateConflict: Boolean(rep?.hasConflict),
    });
  }

  for (const rep of loanReps) {
    if (matchedReps.has(rep.uid)) continue;
    loanSummary.push({
      lender: rep.lender ?? 'Unspecified lender',
      amountInr: rep.amountInr,
      registeredDate: null,
      repaidDate: rep.filedIso ?? rep.rawFiled,
      registeredId: null,
      repaidId: rep.id,
      hasDateConflict: Boolean(rep.hasConflict),
    });
  }

  const reportedFys = financialYears.filter((y) => !y.isMissingFy);

  return {
    name: companyName,
    disclaimerNote,
    incorporatedDate: inc?.filedIso ?? null,
    initialCapitalInr: inc?.capitalInr ?? null,
    foundingDirectors,
    currentDirectors: [...currentSet],
    directorChanges,
    totalEquityRaisedInr,
    equityAllotments,
    shareholderHistory,
    loanSummary,
    earliestFy: reportedFys[0]?.financialYear ?? null,
    latestFy: reportedFys[reportedFys.length - 1]?.financialYear ?? null,
    missingMetadataFields: [
      'CIN (Corporate Identity Number)',
      'Registered Office Address',
      'ROC / State',
      'Industry / NIC Code',
    ],
  };
}

export function buildTimeline(
  filings: NormalizedFiling[],
  financialYears: FinancialYearRow[]
): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  const fyRowByUid = new Map<string, FinancialYearRow>();
  for (const row of financialYears) {
    if (row.activeFiling) fyRowByUid.set(row.activeFiling.uid, row);
  }

  const displayable = filings.filter(
    (f) => f.recordState !== 'duplicate' && f.recordState !== 'superseded'
  );

  for (const f of displayable) {
    const low = f.form.toLowerCase();
    const dateIso = f.filedIso;
    const dateDisplay = f.filedIso ? formatIsoDateDisplay(f.filedIso) : f.rawFiled || 'Unknown date';
    const baseSort = dateIso ?? `9999-${String(f.rawIndex).padStart(4, '0')}`;

    if (low === 'incorporation') {
      const dirs = f.directors?.length ? f.directors.join(' and ') : 'unspecified directors';
      events.push({
        id: `tl-${f.uid}`,
        dateIso,
        dateDisplay,
        financialYear: f.derivedFy,
        sortKey: baseSort,
        category: 'incorporation',
        formLabel: getPlainFormLabel(f.form),
        businessTitle: 'Company incorporated with founding board',
        factText: `Incorporated with initial capital of ${formatIndianCurrency(f.capitalInr, 'lakhs')} and founding directors ${dirs}.`,
        interpretationText: null,
        severity: 'info',
        filingIds: [f.id],
        filingUids: [f.uid],
        isConflict: false,
        isGap: false,
        isFlaggedUnit: false,
        isRevised: false,
      });
    } else if (low === 'accounts') {
      const fyRow = fyRowByUid.get(f.uid);
      const revStr = formatIndianCurrency(f.revenueInr, 'lakhs');
      const profStr = formatIndianCurrency(f.profitInr, 'lakhs');
      const marginStr = fyRow?.marginPct !== null && fyRow?.marginPct !== undefined
        ? ` (${formatPercent(fyRow.marginPct)} margin)`
        : '';
      const hasRev = Boolean(fyRow?.hasRevisedFiling);
      const isLoss = f.profitInr !== null && f.profitInr < 0;
      const isUnitFlag = Boolean(fyRow?.isUnitFlagged);

      let interp: string | null = null;
      if (isUnitFlag && fyRow?.whatIfRevenueInr && fyRow.suspectedUnitLabel) {
        interp = `Data review note: As-reported figure is ~100× below adjacent years while profit margin (${formatPercent(fyRow.marginPct)}) stays aligned. If the intended unit were "${fyRow.suspectedUnitLabel}", revenue would be ${formatIndianCurrency(fyRow.whatIfRevenueInr, 'lakhs')} and profit ${formatIndianCurrency(fyRow.whatIfProfitInr, 'lakhs')}. Verify against original statutory filing before treating as a collapse.`;
      } else if (fyRow?.isLateFiling && fyRow.filingLagDays) {
        interp = `Filed ${fyRow.filingLagDays} days after FY end — later than the company’s typical ~7-month filing window. No reason is stated in the dataset.`;
      } else if (fyRow?.profitTransition === 'loss_to_profit') {
        interp = 'Company moved from net loss in the prior year to positive net profit.';
      } else if (fyRow?.profitTransition === 'profit_to_loss') {
        interp = 'Company swung from profit in the prior year into a net loss despite maintaining revenue scale.';
      } else if (hasRev && fyRow?.supersededFilings[0]) {
        const old = fyRow.supersededFilings[0];
        interp = `Replaces earlier filing ${old.id} (${formatIndianCurrency(old.revenueInr, 'lakhs')} rev / ${formatIndianCurrency(old.profitInr, 'lakhs')} profit). Both records are linked for audit verification.`;
      }

      const ids = [f.id, ...(fyRow?.supersededFilings.map((s) => s.id) ?? []), ...(fyRow?.duplicateFilings.map((d) => d.id) ?? [])];
      const uids = [f.uid, ...(fyRow?.supersededFilings.map((s) => s.uid) ?? []), ...(fyRow?.duplicateFilings.map((d) => d.uid) ?? [])];

      events.push({
        id: `tl-${f.uid}`,
        dateIso,
        dateDisplay,
        financialYear: f.financialYear,
        sortKey: baseSort,
        category: 'financials',
        formLabel: getPlainFormLabel(f.form),
        businessTitle: `FY ${f.financialYear} results${hasRev ? ' (Revised)' : isLoss ? ' (Net Loss)' : isUnitFlag ? ' (Unit Flagged)' : ''}`,
        factText: `Reported revenue of ${revStr} and ${isLoss ? 'net loss' : 'net profit'} of ${profStr}${marginStr}. Original filing declared unit "${f.unit ?? 'unknown'}".`,
        interpretationText: interp,
        severity: isUnitFlag ? 'critical' : isLoss ? 'medium' : 'info',
        filingIds: [...new Set(ids)],
        filingUids: [...new Set(uids)],
        isConflict: false,
        isGap: false,
        isFlaggedUnit: isUnitFlag,
        isRevised: hasRev,
      });
    } else if (low === 'annual return') {
      events.push({
        id: `tl-${f.uid}`,
        dateIso,
        dateDisplay,
        financialYear: f.financialYear,
        sortKey: baseSort,
        category: 'governance',
        formLabel: getPlainFormLabel(f.form),
        businessTitle: `FY ${f.financialYear} ownership snapshot`,
        factText: `Annual return documented ${f.shareholders ?? 'an unspecified number of'} shareholder(s).`,
        interpretationText: null,
        severity: 'info',
        filingIds: [f.id],
        filingUids: [f.uid],
        isConflict: false,
        isGap: false,
        isFlaggedUnit: false,
        isRevised: false,
      });
    } else if (low === 'share allotment') {
      const priceNote =
        f.raisedInr !== null && f.shares !== null && f.shares > 0
          ? ` (implied issue price ₹${formatNumberIndian(Math.round((f.raisedInr / f.shares) * 100) / 100)}/share)`
          : '';
      events.push({
        id: `tl-${f.uid}`,
        dateIso,
        dateDisplay,
        financialYear: f.derivedFy,
        sortKey: baseSort,
        category: 'funding',
        formLabel: getPlainFormLabel(f.form),
        businessTitle: `Raised ${formatIndianCurrency(f.raisedInr, 'lakhs')} via share allotment`,
        factText: `Allotted ${formatNumberIndian(f.shares)} new shares to raise ${formatIndianCurrency(f.raisedInr, 'lakhs')}${priceNote}.`,
        interpretationText: 'Equity injection strengthened capital base without adding debt repayment obligations.',
        severity: 'info',
        filingIds: [f.id],
        filingUids: [f.uid],
        isConflict: false,
        isGap: false,
        isFlaggedUnit: false,
        isRevised: false,
      });
    } else if (low === 'loan registered') {
      events.push({
        id: `tl-${f.uid}`,
        dateIso,
        dateDisplay,
        financialYear: f.derivedFy,
        sortKey: baseSort,
        category: 'debt',
        formLabel: getPlainFormLabel(f.form),
        businessTitle: `Debt facility registered with ${f.lender ?? 'lender'}`,
        factText: `Registered a loan of ${formatIndianCurrency(f.amountInr, 'crores')} from ${f.lender ?? 'an unspecified lender'}.`,
        interpretationText: 'Indicates external debt financing secured by the company.',
        severity: 'info',
        filingIds: [f.id],
        filingUids: [f.uid],
        isConflict: false,
        isGap: false,
        isFlaggedUnit: false,
        isRevised: false,
      });
    } else if (low === 'loan repaid') {
      events.push({
        id: `tl-${f.uid}`,
        dateIso,
        dateDisplay,
        financialYear: f.derivedFy,
        sortKey: baseSort,
        category: f.hasConflict ? 'conflict' : 'debt',
        formLabel: getPlainFormLabel(f.form),
        businessTitle: f.hasConflict
          ? `Loan repayment recorded (date conflict flagged)`
          : `Loan repaid to ${f.lender ?? 'lender'}`,
        factText: `Repayment of ${formatIndianCurrency(f.amountInr, 'crores')} to ${f.lender ?? 'unspecified lender'} carries filing date ${dateDisplay}.`,
        interpretationText: f.hasConflict
          ? f.stateReason ?? 'Repayment date precedes loan registration date; kept unresolved pending source verification.'
          : null,
        severity: f.hasConflict ? 'high' : 'info',
        filingIds: [f.id],
        filingUids: [f.uid],
        isConflict: f.hasConflict,
        isGap: false,
        isFlaggedUnit: false,
        isRevised: false,
      });
    } else if (low === 'director left' || low === 'director joined') {
      const isJoin = low === 'director joined';
      events.push({
        id: `tl-${f.uid}`,
        dateIso,
        dateDisplay,
        financialYear: f.derivedFy,
        sortKey: baseSort,
        category: 'leadership',
        formLabel: getPlainFormLabel(f.form),
        businessTitle: isJoin
          ? `${f.personName ?? 'Director'} joined the board`
          : `${f.personName ?? 'Director'} stepped down from the board`,
        factText: `Statutory filing recorded ${f.personName ?? 'an individual'} ${isJoin ? 'joining' : 'leaving'} the board of directors on ${dateDisplay}.`,
        interpretationText: null,
        severity: 'info',
        filingIds: [f.id],
        filingUids: [f.uid],
        isConflict: false,
        isGap: false,
        isFlaggedUnit: false,
        isRevised: false,
      });
    } else {
      events.push({
        id: `tl-${f.uid}`,
        dateIso,
        dateDisplay,
        financialYear: f.financialYear ?? f.derivedFy,
        sortKey: baseSort,
        category: 'governance',
        formLabel: getPlainFormLabel(f.form),
        businessTitle: `${f.form} filing (${f.id})`,
        factText: `Recorded filing ${f.id} of type "${f.form}" on ${dateDisplay}.`,
        interpretationText: null,
        severity: 'info',
        filingIds: [f.id],
        filingUids: [f.uid],
        isConflict: f.hasConflict,
        isGap: false,
        isFlaggedUnit: false,
        isRevised: false,
      });
    }
  }

  // Insert explicit missing financial year gap events
  for (const row of financialYears) {
    if (!row.isMissingFy) continue;
    events.push({
      id: `tl-gap-${row.financialYear}`,
      dateIso: `${row.fyStartYear + 1}-03-31`,
      dateDisplay: `FY ${row.financialYear}`,
      financialYear: row.financialYear,
      sortKey: `${row.fyStartYear + 1}-03-31`,
      category: 'gap',
      formLabel: 'Filing Gap',
      businessTitle: `Missing financial filings for FY ${row.financialYear}`,
      factText: `No Accounts or Annual Return filing exists in the dataset for FY ${row.financialYear}.`,
      interpretationText: 'Missing records are never imputed or treated as zero. Multi-year growth skips are disclosed transparently.',
      severity: 'high',
      filingIds: [],
      filingUids: [],
      isConflict: false,
      isGap: true,
      isFlaggedUnit: false,
      isRevised: false,
    });
  }

  events.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  return events;
}

export function buildExecutiveSummary(
  company: CompanyProfile,
  kpis: KpiSummary,
  anomalies: AnomalyItem[],
  financialYears: FinancialYearRow[]
): ExecutiveSummary {
  const reported = financialYears.filter((r) => !r.isMissingFy);
  const earliest = reported[0] ?? null;
  const latest = reported[reported.length - 1] ?? null;
  const unresolvedCount = anomalies.filter((a) => a.handlingStatus === 'unresolved').length;
  const criticalCount = anomalies.filter((a) => a.severity === 'critical').length;

  const headline =
    earliest && latest && kpis.revenueMultiple !== null
      ? `${company.name} grew reported revenue ${kpis.revenueMultiple.toFixed(1)}× from FY ${earliest.financialYear} to FY ${latest.financialYear}${kpis.flaggedYears.length ? ' — with critical data checks pending' : ''}.`
      : latest
        ? `${company.name} reported ${formatIndianCurrency(latest.revenueInr, 'lakhs')} revenue in FY ${latest.financialYear}.`
        : `${company.name}: No financial statement filings available to summarize.`;

  const narrative: string[] = [];

  if (earliest && latest && latest.revenueInr !== null && latest.profitInr !== null) {
    narrative.push(
      `Across ${kpis.reportedAccountsYears} reported financial years (${earliest.financialYear}–${latest.financialYear}), revenue moved from ${formatIndianCurrency(earliest.revenueInr, 'lakhs')} to ${formatIndianCurrency(latest.revenueInr, 'lakhs')}${kpis.cagrPct !== null ? ` (~${kpis.cagrPct.toFixed(1)}% implied CAGR)` : ''}, while FY ${latest.financialYear} net profit stood at ${formatIndianCurrency(latest.profitInr, 'lakhs')}${kpis.latestMarginPct !== null ? ` (${formatPercent(kpis.latestMarginPct)} net margin)` : ''}.`
    );
  }

  if (kpis.lossYears.length > 0) {
    narrative.push(
      `Net losses were recorded in ${kpis.lossYears.map((fy) => `FY ${fy}`).join(' and ')}; the latest reported year (${kpis.latestFy}) is ${latest && (latest.profitInr ?? 0) >= 0 ? 'profitable' : 'loss-making'}.`
    );
  }

  if (company.totalEquityRaisedInr > 0 || company.loanSummary.length > 0) {
    const parts: string[] = [];
    if (company.totalEquityRaisedInr > 0) {
      parts.push(`${formatIndianCurrency(company.totalEquityRaisedInr, 'lakhs')} in equity share allotment`);
    }
    if (company.loanSummary.length > 0) {
      const loanTotal = company.loanSummary.reduce((acc, l) => acc + (l.amountInr ?? 0), 0);
      parts.push(`${formatIndianCurrency(loanTotal, 'crores')} in registered bank debt`);
    }
    narrative.push(`Capital milestones documented in filings include ${parts.join(' and ')}.`);
  }

  const highlights: ExecutiveSummary['highlights'] = [
    {
      label: 'Reported Span',
      value: earliest && latest ? `FY ${earliest.financialYear}–${latest.financialYear}` : 'N/A',
      tone: 'neutral',
    },
    {
      label: 'Latest Revenue',
      value: formatIndianCurrency(kpis.latestRevenueInr, 'crores'),
      tone: 'positive',
    },
    {
      label: 'Net Margin Trend',
      value:
        latest && kpis.latestMarginPct !== null
          ? formatPercent(kpis.latestMarginPct)
          : 'N/A',
      tone: (kpis.latestProfitInr ?? 0) < 0 ? 'negative' : 'positive',
    },
    {
      label: 'Open Data Flags',
      value: unresolvedCount > 0 ? `${unresolvedCount} unresolved` : 'None',
      tone: criticalCount > 0 ? 'warning' : unresolvedCount > 0 ? 'warning' : 'positive',
    },
  ];

  const unresolvedParts: string[] = [];
  if (kpis.flaggedYears.length > 0) {
    unresolvedParts.push(`suspected unit error on FY ${kpis.flaggedYears.join(', ')}`);
  }
  if (kpis.missingYears.length > 0) {
    unresolvedParts.push(`missing FY ${kpis.missingYears.join(', ')}`);
  }
  const hasChronConflict = anomalies.some(
    (a) => a.category === 'Chronological Conflict' && a.handlingStatus === 'unresolved'
  );
  if (hasChronConflict) {
    unresolvedParts.push('chronological loan date conflict');
  }

  const dataTrustNote =
    unresolvedCount > 0
      ? `Audit caution: ${unresolvedCount} unresolved data issue(s) remain flagged${unresolvedParts.length > 0 ? ` (including ${unresolvedParts.join(', ')})` : ''}. Original values are preserved unchanged — review the Data Quality Centre before relying on YoY growth headlines.`
      : 'All detected formatting and duplicate issues were cleanly handled with full source traceability.';

  return { headline, narrative, highlights, dataTrustNote };
}
