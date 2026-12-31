# FilingLens — Every Filing Tells a Story

> **From complex corporate filings to clear, auditable business intelligence.**

Built for the **FileSure AI Builder Internship** take-home assessment. FilingLens transforms raw, messy corporate filing JSON into a trustworthy executive dashboard, interactive financial charts, a plain-English company story timeline, a forensic **Data Quality Centre**, and a searchable, paginated **Filing Explorer** — with full source-to-UI traceability.

## Key Features

- **Immutable Raw Data Preservation**: The original `filings.json` dataset is stored byte-for-byte untouched in `src/data/raw/filings.json`. Every chart point, KPI, timeline event, and anomaly links back to its original JSON snapshot via the **Record Inspector Modal**.
- **6-Stage Pure TypeScript Data Pipeline**: Schema validation → normalization (ISO dates + canonical INR) → anomaly detection → financial calculations → plain-language story generation → UI rendering.
- **Honest Financial Math**:
  - Indian numbering format (`₹11,24,60,000` / `₹1,124.60 L` / `₹11.25 Cr`) with instant unit toggle.
  - Zero denominators guarded (`N/A`, never `Infinity`/`NaN`).
  - Missing financial years remain explicit gaps (`null`, never silently converted to `0`).
  - Net losses trigger descriptive transitions (`Loss → Profit`, `Profit → Loss`) rather than misleading negative-base percentages.
- **Forensic Data Quality Centre**: Automatically detects and distinguishes **Corrected**, **Excluded**, **Unresolved**, and **Informational** findings:
  - Suspected 100× unit mislabeling (`S1239`, FY `2023-24`) with optional labeled **What-If** comparison toggle.
  - Chronological loan lifecycle impossibility (`S1190` repaid 204 days before `S1102` registered).
  - Missing financial year (`2020-21`).
  - Duplicate record + non-ISO `DD/MM/YYYY` date (`S1081`).
  - Revised / superseded filing (`S1166` → `S1171` for FY `2021-22`).
  - Mixed monetary units (`rupees`, `lakhs`, `crores`).
  - Out-of-order array entries, sparse annual returns, and late filing timing outliers.
- **Resilient Edge-Case & Scale Testing**: Built-in **Load / Test JSON** modal lets reviewers test empty datasets, invalid JSON, malformed shapes, missing/zero values, and a 251-row synthetic dataset live in the browser.

## Tech Stack

- **React 19 + TypeScript + Vite 6**
- **Tailwind CSS v4** (navy `#0B1F3A`, white, slate, teal `#0D9488`)
- **Recharts** (zero-baseline, gap-aware SVG charts with accessible tooltips)
- **Lucide React**
- **Vitest** (automated unit & pipeline tests)
- **Vercel** (zero-config static deployment)

## Local Setup

```bash
npm install
npm run dev
```

## Verification Commands

```bash
npm run test       # Run Vitest unit & integration test suite
npm run typecheck  # Strict TypeScript checking
npm run build      # Production build (dist/)
npm run preview    # Preview production bundle locally
```

## Project Structure

```text
├── src/
│   ├── data/raw/filings.json          # Original untouched source dataset
│   ├── types/filing.ts                # Shared strict TypeScript types
│   ├── utils/format.ts                # Indian currency, date & % formatters
│   ├── pipeline/
│   │   ├── validate.ts                # JSON parsing & schema validation
│   │   ├── normalize.ts               # Date parsing & INR unit normalization
│   │   ├── anomalies.ts               # Data-driven anomaly detection engine
│   │   ├── metrics.ts                 # Financial KPIs, YoY, margins & gaps
│   │   ├── story.ts                   # Company profile, summary & timeline
│   │   ├── index.ts                   # Orchestrator: analyzeDataset()
│   │   └── __tests__/pipeline.test.ts # Automated Vitest suite
│   ├── components/                    # Modular React presentation components
│   ├── App.tsx                        # App shell, unit toggle & modal wiring
│   └── main.tsx                       # Entry point with ErrorBoundary
├── docs/
│   ├── architecture.md                # Pipeline design & tech decisions
│   └── data-quality.md                # Full verified audit of filings.json
├── ai-chats/                          # Folder for genuine exported AI transcripts
└── vercel.json                        # Vercel deployment configuration
```

## Deployment (Vercel)

1. Push this repository to a **public GitHub repository**.
2. Sign in to [Vercel](https://vercel.com), click **Add New → Project**, and import the GitHub repo.
3. Vercel auto-detects **Vite** (`npm run build`, output `dist`). Click **Deploy**.
4. Open the generated `https://*.vercel.app` URL in an incognito window to verify public access without signing in.

## Documentation

- [Architecture Guide](docs/architecture.md)
- [Data Quality Audit](docs/data-quality.md)
- [AI Chats Folder](ai-chats/README.md)
