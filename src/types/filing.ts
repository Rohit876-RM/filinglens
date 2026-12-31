export type MonetaryUnit = 'rupees' | 'lakhs' | 'crores';

export type DisplayUnit = 'lakhs' | 'crores' | 'rupees';

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export type HandlingStatus = 'corrected' | 'excluded' | 'unresolved' | 'informational';

export type RecordState =
  | 'active'
  | 'duplicate'
  | 'superseded'
  | 'invalid'
  | 'flagged_unit'
  | 'flagged_date';

export type AnomalyCategory =
  | 'Suspected Unit Mislabeling'
  | 'Chronological Conflict'
  | 'Missing Financial Year'
  | 'Duplicate Record'
  | 'Date Format Inconsistency'
  | 'Revised / Superseded Filing'
  | 'Unit Inconsistency'
  | 'Conflicting Values'
  | 'Out-of-Order Records'
  | 'Incomplete Annual Returns'
  | 'Late Filing Pattern'
  | 'Missing Financial Value'
  | 'Zero Denominator'
  | 'Negative Profit (Loss)'
  | 'Schema / Validation Issue';

export interface RawFilingRecord {
  id?: unknown;
  form?: unknown;
  filed?: unknown;
  financial_year?: unknown;
  unit?: unknown;
  revenue?: unknown;
  profit?: unknown;
  note?: unknown;
  directors?: unknown;
  capital_inr?: unknown;
  shareholders?: unknown;
  shares?: unknown;
  raised_inr?: unknown;
  lender?: unknown;
  amount_inr?: unknown;
  name?: unknown;
  [key: string]: unknown;
}

export interface RawDataset {
  company?: unknown;
  note?: unknown;
  filings?: unknown;
  [key: string]: unknown;
}

export interface NormalizedFiling {
  uid: string;
  rawIndex: number;
  id: string;
  form: string;
  rawFiled: string;
  filedIso: string | null;
  dateFormatFixed: boolean;
  dateValid: boolean;
  financialYear: string | null;
  fyStartYear: number | null;
  derivedFy: string | null;
  unit: MonetaryUnit | null;
  originalRevenue: number | null;
  originalProfit: number | null;
  revenueInr: number | null;
  profitInr: number | null;
  filingLagDays: number | null;
  note: string | null;
  directors: string[] | null;
  capitalInr: number | null;
  shareholders: number | null;
  shares: number | null;
  raisedInr: number | null;
  lender: string | null;
  amountInr: number | null;
  personName: string | null;
  recordState: RecordState;
  stateReason: string | null;
  supersededById: string | null;
  suspectedUnitScale: number | null;
  suspectedUnitLabel: MonetaryUnit | null;
  hasConflict: boolean;
  raw: Record<string, unknown>;
}

export interface AnomalyItem {
  id: string;
  category: AnomalyCategory;
  severity: Severity;
  handlingStatus: HandlingStatus;
  title: string;
  affectedRecordIds: string[];
  affectedUids: string[];
  financialYear: string | null;
  originalValue: string;
  processedValue: string;
  reason: string;
  decision: string;
  impact: string;
  evidence: string;
  requiresUserReview: boolean;
}

export interface ValidationIssue {
  rawIndex: number | null;
  field: string;
  message: string;
  rawValue: string;
}

export type TransitionType =
  | 'normal'
  | 'loss_to_profit'
  | 'profit_to_loss'
  | 'loss_to_loss'
  | 'zero_base'
  | 'missing_base'
  | 'flagged_unit'
  | 'not_available';

export interface FinancialYearRow {
  financialYear: string;
  fyStartYear: number;
  isMissingFy: boolean;
  activeFiling: NormalizedFiling | null;
  supersededFilings: NormalizedFiling[];
  duplicateFilings: NormalizedFiling[];
  annualReturn: NormalizedFiling | null;
  revenueInr: number | null;
  profitInr: number | null;
  marginPct: number | null;
  marginStatus: 'normal' | 'loss' | 'zero_revenue' | 'missing';
  revenueGrowthPct: number | null;
  rawRevenueGrowthPct: number | null;
  revenueGrowthComparable: boolean;
  revenueGrowthNote: string;
  profitGrowthPct: number | null;
  rawProfitGrowthPct: number | null;
  profitGrowthComparable: boolean;
  profitGrowthNote: string;
  profitTransition: TransitionType;
  isUnitFlagged: boolean;
  suspectedUnitScale: number | null;
  suspectedUnitLabel: MonetaryUnit | null;
  whatIfRevenueInr: number | null;
  whatIfProfitInr: number | null;
  whatIfMarginPct: number | null;
  hasRevisedFiling: boolean;
  isLateFiling: boolean;
  filingLagDays: number | null;
  unitNormalizedFrom: MonetaryUnit | null;
}

export interface KpiSummary {
  latestFy: string | null;
  latestRevenueInr: number | null;
  latestProfitInr: number | null;
  latestMarginPct: number | null;
  latestMarginStatus: FinancialYearRow['marginStatus'];
  latestRevGrowthDisplay: string;
  latestRevGrowthPct: number | null;
  latestRevGrowthComparable: boolean;
  latestRevGrowthSubtext: string;
  latestProfGrowthDisplay: string;
  latestProfGrowthPct: number | null;
  latestProfGrowthComparable: boolean;
  latestProfGrowthSubtext: string;
  cagrPct: number | null;
  cagrSpanLabel: string | null;
  revenueMultiple: number | null;
  totalYearsCovered: number;
  reportedAccountsYears: number;
  missingYears: string[];
  lossYears: string[];
  flaggedYears: string[];
  lastCleanPriorFy: string | null;
  impliedSpanGrowthPct: number | null;
  impliedSpanLabel: string | null;
}

export interface TimelineEvent {
  id: string;
  dateIso: string | null;
  dateDisplay: string;
  financialYear: string | null;
  sortKey: string;
  category:
    | 'incorporation'
    | 'financials'
    | 'governance'
    | 'funding'
    | 'debt'
    | 'leadership'
    | 'gap'
    | 'conflict';
  formLabel: string;
  businessTitle: string;
  factText: string;
  interpretationText: string | null;
  severity: Severity;
  filingIds: string[];
  filingUids: string[];
  isConflict: boolean;
  isGap: boolean;
  isFlaggedUnit: boolean;
  isRevised: boolean;
}

export interface CompanyProfile {
  name: string;
  disclaimerNote: string | null;
  incorporatedDate: string | null;
  initialCapitalInr: number | null;
  foundingDirectors: string[];
  currentDirectors: string[];
  directorChanges: Array<{ date: string; action: 'joined' | 'left'; name: string; id: string }>;
  totalEquityRaisedInr: number;
  equityAllotments: Array<{ date: string; shares: number | null; raisedInr: number | null; impliedPrice: number | null; id: string }>;
  shareholderHistory: Array<{ fy: string; count: number; id: string }>;
  loanSummary: Array<{
    lender: string;
    amountInr: number | null;
    registeredDate: string | null;
    repaidDate: string | null;
    registeredId: string | null;
    repaidId: string | null;
    hasDateConflict: boolean;
  }>;
  latestFy: string | null;
  earliestFy: string | null;
  missingMetadataFields: string[];
}

export interface ExecutiveSummary {
  headline: string;
  narrative: string[];
  highlights: Array<{ label: string; value: string; tone: 'neutral' | 'positive' | 'warning' | 'negative' }>;
  dataTrustNote: string;
}

export type DatasetStatus = 'ok' | 'empty' | 'invalid_json' | 'invalid_structure' | 'no_financials';

export interface PipelineStats {
  rawCount: number;
  activeCount: number;
  excludedDuplicateCount: number;
  supersededCount: number;
  invalidCount: number;
  flaggedUnresolvedCount: number;
  correctedCount: number;
  unresolvedAnomalyCount: number;
  informationalCount: number;
  isLargeDataset: boolean;
  processingTimeMs: number;
}

export interface PipelineResult {
  status: DatasetStatus;
  errorMessage: string | null;
  company: CompanyProfile;
  filings: NormalizedFiling[];
  rawCount: number;
  financialYears: FinancialYearRow[];
  kpis: KpiSummary;
  anomalies: AnomalyItem[];
  validationIssues: ValidationIssue[];
  timeline: TimelineEvent[];
  executiveSummary: ExecutiveSummary;
  stats: PipelineStats;
  modalUnit: MonetaryUnit;
  formTypes: string[];
}
