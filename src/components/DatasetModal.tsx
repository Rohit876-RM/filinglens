import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Upload, FlaskConical, RotateCcw, AlertCircle } from 'lucide-react';

interface DatasetModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoadJson: (jsonText: string, label: string) => void;
  onResetDefault: () => void;
  activeLabel: string;
}

function generateLargeDatasetJson(yearsCount = 250): string {
  const filings: Array<Record<string, unknown>> = [
    {
      id: 'L1000',
      form: 'Incorporation',
      filed: '1980-04-01',
      financial_year: null,
      directors: ['Asha Rao', 'Vikram Nair'],
      capital_inr: 500000,
    },
  ];
  let rev = 100;
  for (let i = 0; i < yearsCount; i++) {
    const startYr = 1980 + (i % 45);
    const fy = `${startYr}-${String((startYr + 1) % 100).padStart(2, '0')}`;
    rev = Math.max(25, Math.round(rev * (i % 7 === 0 ? 0.92 : 1.09) * 10) / 10);
    const prof = Math.round((i % 9 === 0 ? -rev * 0.08 : rev * 0.09) * 10) / 10;
    filings.push({
      id: `L${1001 + i}`,
      form: 'Accounts',
      filed: `${startYr + 1}-10-20`,
      financial_year: fy,
      unit: i % 5 === 0 ? 'crores' : 'lakhs',
      revenue: i % 5 === 0 ? Number((rev / 100).toFixed(2)) : rev,
      profit: i % 5 === 0 ? Number((prof / 100).toFixed(2)) : prof,
    });
  }
  return JSON.stringify(
    {
      company: 'Stress Test Enterprises Pvt Ltd (Synthetic)',
      note: 'Generated in-browser to verify pagination and large-dataset stability.',
      filings,
    },
    null,
    2
  );
}

const EDGE_CASES = [
  {
    id: 'empty',
    label: 'Empty Dataset',
    desc: '0 filings array',
    payload: () => JSON.stringify({ company: 'Empty Corp Pvt Ltd', filings: [] }, null, 2),
  },
  {
    id: 'invalid-json',
    label: 'Invalid JSON Syntax',
    desc: 'Broken JSON string',
    payload: () => '{ "company": "Broken Ltd", "filings": [ { "id": "X1", ',
  },
  {
    id: 'bad-structure',
    label: 'Unexpected Structure',
    desc: 'Missing filings key',
    payload: () => JSON.stringify({ company: 'Wrong Shape Ltd', records: 'not-an-array' }, null, 2),
  },
  {
    id: 'missing-zero',
    label: 'Missing Values & Zero Rev',
    desc: 'null profit & zero denominator',
    payload: () =>
      JSON.stringify(
        {
          company: 'Zero & Null Demo Pvt Ltd',
          note: 'Synthetic edge-case verification dataset.',
          filings: [
            { id: 'Z1', form: 'Accounts', filed: '2022-10-15', financial_year: '2021-22', unit: 'lakhs', revenue: 0, profit: -12.5 },
            { id: 'Z2', form: 'Accounts', filed: '2023-10-15', financial_year: '2022-23', unit: 'lakhs', revenue: 45, profit: null },
            { id: 'Z3', form: 'Accounts', filed: '2024-10-15', financial_year: '2023-24', unit: 'lakhs', revenue: 60, profit: 6.0 },
          ],
        },
        null,
        2
      ),
  },
  {
    id: 'large',
    label: 'Large Dataset (251 rows)',
    desc: 'Pagination & perf test',
    payload: () => generateLargeDatasetJson(250),
  },
];

export const DatasetModal: React.FC<DatasetModalProps> = ({
  isOpen,
  onClose,
  onLoadJson,
  onResetDefault,
  activeLabel,
}) => {
  const [text, setText] = React.useState('');
  const [uploadError, setUploadError] = React.useState<string | null>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      setUploadError('File exceeds 15 MB browser safety limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onLoadJson(String(reader.result ?? ''), file.name);
      onClose();
    };
    reader.onerror = () => setUploadError('Could not read the selected file.');
    reader.readAsText(file);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[3px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dataset-modal-title"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-2xl bg-white dark:bg-[#0B1628] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700/60 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-4 bg-slate-50 dark:bg-[#060E1B] border-b border-slate-200 dark:border-slate-700/50">
              <div>
                <h2 id="dataset-modal-title" className="font-display text-base font-bold text-slate-900 dark:text-white">
                  Load Dataset or Test Edge Cases
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Active source: <span className="font-mono">{activeLabel}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dataset loader"
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
              <div>
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                  <FlaskConical className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  Built-In Error & Scale Scenarios
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {EDGE_CASES.map((tc) => (
                    <button
                      key={tc.id}
                      type="button"
                      onClick={() => {
                        onLoadJson(tc.payload(), tc.label);
                        onClose();
                      }}
                      className="text-left p-3 rounded-xl border border-slate-200 dark:border-slate-700/60 bg-slate-50/70 dark:bg-slate-800/40 hover:border-teal-500/50 transition-colors cursor-pointer"
                    >
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">{tc.label}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{tc.desc}</div>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      onResetDefault();
                      onClose();
                    }}
                    className="text-left p-3 rounded-xl border border-teal-500/35 bg-teal-500/10 hover:bg-teal-500/18 transition-colors cursor-pointer flex items-center gap-2.5"
                  >
                    <RotateCcw className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold text-teal-900 dark:text-teal-200">Restore filings.json</div>
                      <div className="text-xs text-teal-700 dark:text-teal-300/80">Tarangini Packaging Pvt Ltd</div>
                    </div>
                  </button>
                </div>
              </div>

              <hr className="border-slate-200 dark:border-slate-700/50" />

              <div>
                <label className="flex items-center justify-center gap-2.5 px-4 py-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-teal-500 bg-slate-50 dark:bg-slate-900/50 transition-colors cursor-pointer text-sm font-medium text-slate-700 dark:text-slate-200">
                  <Upload className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  <span>Upload a custom .json filings file</span>
                  <input type="file" accept=".json,application/json" onChange={handleFile} className="hidden" />
                </label>
                {uploadError && (
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400">
                    <AlertCircle className="w-4 h-4" />
                    {uploadError}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="paste-json" className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Or paste raw JSON directly
                </label>
                <textarea
                  id="paste-json"
                  rows={5}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder='{ "company": "Acme Pvt Ltd", "filings": [ ... ] }'
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#050C17] p-3 font-mono text-xs text-slate-900 dark:text-teal-200 focus:outline-none focus:ring-2 focus:ring-teal-500/40"
                />
                <div className="mt-3 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!text.trim()}
                    onClick={() => {
                      onLoadJson(text, 'Pasted JSON');
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-teal-600 hover:bg-teal-500 text-white disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    Analyze JSON
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
