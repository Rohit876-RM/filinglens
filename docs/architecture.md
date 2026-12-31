# FilingLens Architecture

## Why a Client-Side Frontend Architecture?

FilingLens runs **100% in the browser** with no backend server or database required:
- Corporate filing JSON payloads of tens to thousands of records parse and analyze in milliseconds (`< 5 ms` for the provided 19-record dataset).
- Zero server hosting costs, zero cold starts, zero authentication friction, and instant free deployment on Vercel.
- Business logic is strictly decoupled from React UI components inside `src/pipeline/`, making every calculation pure, deterministic, and independently unit-testable with Vitest.

## End-to-End Data Flow

```text
raw filings.json (immutable)
      │
      ▼
1. validate.ts      → Parses JSON safely; rejects syntax errors, empty arrays & malformed shapes
      │
      ▼
2. normalize.ts     → Strict date parsing (ISO + DD/MM/YYYY); converts rupees/lakhs/crores → canonical INR; clones raw snapshot
      │
      ▼
3. anomalies.ts     → Detects duplicates, revisions, missing FYs, 100× unit outliers, loan conflicts, out-of-order rows, late filings
      │
      ▼
4. metrics.ts       → Builds FY comparison table with explicit null gaps, margins, loss transitions, safe growth & CAGR
      │
      ▼
5. story.ts         → Generates company profile, plain-English timeline (Fact vs Context), and 60-second Executive Summary
      │
      ▼
6. React UI         → Overview, KPIs, Recharts trends, Timeline, Data Quality Centre, paginated Filing Explorer, Inspector Modal
```

## Key Design Decisions

| Decision | Chosen Option | Alternative Rejected | Reason |
| --- | --- | --- | --- |
| Framework | React + Vite + TypeScript | Next.js | No SSR or API routes needed; simpler build & fast dev server |
| Styling | Tailwind CSS v4 | CSS Modules | Consistent design tokens & rapid responsive layouts |
| Charts | Recharts (SVG) | Chart.js (Canvas) | Composable React tooltips, `connectNulls={false}` gap rendering |
| Testing | Vitest | Jest | Zero-config TypeScript/ESM compatibility inside Vite |
| Internal Money Unit | Canonical INR (`integer rupees`) | Keeping mixed units / floating-point lakhs | Prevents rounding drift & scale bugs across mixed units |
| Suspected 100× Error | Preserve source + flag + optional What-If toggle | Silently multiplying by 100 | Never alter statutory figures without documentary proof |

## Traceability Guarantee

Every `NormalizedFiling` stores:
- `uid` (`${id}#${rawIndex}`) — unique even when duplicate filing IDs exist.
- `rawIndex` — original position in `filings[]`.
- `raw` — deep-cloned untouched JSON object displayed in the `RecordInspectorModal`.

## Scalability & Edge Cases

- **Large datasets (`200+` rows):** Filing Explorer paginates at **25 rows/page**; charts cap view to the latest **40 FYs** with explicit notice and FY range filters; timeline renders 30 events initially with "Show all" expansion.
- **Empty / invalid JSON:** Handled gracefully in `validate.ts` with actionable recovery states.
- **Unexpected runtime errors:** Caught by React `ErrorBoundary`.
