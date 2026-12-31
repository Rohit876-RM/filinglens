import type { DatasetStatus, RawDataset, RawFilingRecord, ValidationIssue } from '../types/filing';

export interface ValidationResult {
  status: DatasetStatus;
  errorMessage: string | null;
  companyName: string;
  disclaimerNote: string | null;
  rawRecords: Array<{ rawIndex: number; record: RawFilingRecord }>;
  issues: ValidationIssue[];
}

export function validateRawInput(input: string | unknown): ValidationResult {
  const issues: ValidationIssue[] = [];
  let parsed: unknown = input;

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      return {
        status: 'empty',
        errorMessage: 'The uploaded JSON input is empty. Provide a valid filings JSON object to analyze.',
        companyName: 'Unknown Company',
        disclaimerNote: null,
        rawRecords: [],
        issues: [{ rawIndex: null, field: 'root', message: 'Input string is empty.', rawValue: '' }],
      };
    }
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Syntax error in JSON.';
      return {
        status: 'invalid_json',
        errorMessage: `Unable to parse JSON: ${msg}`,
        companyName: 'Unknown Company',
        disclaimerNote: null,
        rawRecords: [],
        issues: [{ rawIndex: null, field: 'root', message: `Invalid JSON syntax: ${msg}`, rawValue: trimmed.slice(0, 120) }],
      };
    }
  }

  if (parsed === null || parsed === undefined) {
    return {
      status: 'empty',
      errorMessage: 'No dataset provided.',
      companyName: 'Unknown Company',
      disclaimerNote: null,
      rawRecords: [],
      issues: [],
    };
  }

  // Allow either { company, filings: [...] } or a bare array of filings [...]
  let filingsRaw: unknown;
  let companyName = 'Unnamed Company';
  let disclaimerNote: string | null = null;

  if (Array.isArray(parsed)) {
    filingsRaw = parsed;
    issues.push({
      rawIndex: null,
      field: 'root',
      message: 'Input is a bare array instead of an object with "company" and "filings" metadata.',
      rawValue: `Array(${parsed.length})`,
    });
  } else if (typeof parsed === 'object') {
    const obj = parsed as RawDataset;
    if (typeof obj.company === 'string' && obj.company.trim()) {
      companyName = obj.company.trim();
    } else {
      issues.push({
        rawIndex: null,
        field: 'company',
        message: 'Company name is missing or not a non-empty string.',
        rawValue: String(obj.company ?? 'undefined'),
      });
    }
    if (typeof obj.note === 'string' && obj.note.trim()) {
      disclaimerNote = obj.note.trim();
    }
    filingsRaw = obj.filings;
  } else {
    return {
      status: 'invalid_structure',
      errorMessage: 'Expected a JSON object containing a "filings" array.',
      companyName: 'Unknown Company',
      disclaimerNote: null,
      rawRecords: [],
      issues: [{ rawIndex: null, field: 'root', message: `Unexpected root type: ${typeof parsed}`, rawValue: String(parsed).slice(0, 120) }],
    };
  }

  if (!Array.isArray(filingsRaw)) {
    return {
      status: 'invalid_structure',
      errorMessage: 'Missing or invalid "filings" array in the dataset.',
      companyName,
      disclaimerNote,
      rawRecords: [],
      issues: [
        ...issues,
        {
          rawIndex: null,
          field: 'filings',
          message: 'Expected "filings" to be an array of filing objects.',
          rawValue: String(filingsRaw ?? 'undefined').slice(0, 120),
        },
      ],
    };
  }

  if (filingsRaw.length === 0) {
    return {
      status: 'empty',
      errorMessage: 'The dataset contains zero filing records.',
      companyName,
      disclaimerNote,
      rawRecords: [],
      issues,
    };
  }

  const rawRecords: Array<{ rawIndex: number; record: RawFilingRecord }> = [];

  for (let i = 0; i < filingsRaw.length; i++) {
    const entry = filingsRaw[i];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      issues.push({
        rawIndex: i,
        field: `filings[${i}]`,
        message: 'Record is not a valid JSON object and was skipped.',
        rawValue: JSON.stringify(entry)?.slice(0, 100) ?? String(entry),
      });
      continue;
    }

    const rec = entry as RawFilingRecord;
    if (typeof rec.id !== 'string' || !rec.id.trim()) {
      issues.push({
        rawIndex: i,
        field: `filings[${i}].id`,
        message: 'Filing ID is missing or invalid; a synthetic tracking ID will be assigned.',
        rawValue: String(rec.id ?? 'undefined'),
      });
    }
    if (typeof rec.form !== 'string' || !rec.form.trim()) {
      issues.push({
        rawIndex: i,
        field: `filings[${i}].form`,
        message: 'Filing form type is missing or invalid.',
        rawValue: String(rec.form ?? 'undefined'),
      });
    }
    if (typeof rec.filed !== 'string' || !rec.filed.trim()) {
      issues.push({
        rawIndex: i,
        field: `filings[${i}].filed`,
        message: 'Filing date ("filed") is missing or not a string.',
        rawValue: String(rec.filed ?? 'undefined'),
      });
    }
    if (typeof rec.form === 'string' && rec.form.trim().toLowerCase() === 'accounts') {
      if (rec.revenue !== undefined && rec.revenue !== null && (typeof rec.revenue !== 'number' || !Number.isFinite(rec.revenue))) {
        issues.push({
          rawIndex: i,
          field: `filings[${i}].revenue`,
          message: 'Revenue value is not a valid finite number; treated as missing (not zero).',
          rawValue: String(rec.revenue),
        });
      }
      if (rec.profit !== undefined && rec.profit !== null && (typeof rec.profit !== 'number' || !Number.isFinite(rec.profit))) {
        issues.push({
          rawIndex: i,
          field: `filings[${i}].profit`,
          message: 'Profit value is not a valid finite number; treated as missing (not zero).',
          rawValue: String(rec.profit),
        });
      }
    }

    rawRecords.push({ rawIndex: i, record: rec });
  }

  return {
    status: rawRecords.length === 0 ? 'invalid_structure' : 'ok',
    errorMessage:
      rawRecords.length === 0 ? 'All entries in the "filings" array had invalid structures.' : null,
    companyName,
    disclaimerNote,
    rawRecords,
    issues,
  };
}
