# Data Quality Audit — `filings.json`

Source file: `src/data/raw/filings.json` (unchanged copy of original dataset; **SHA-256**: `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`).

Company: **Tarangini Packaging Private Limited**  
Source disclaimer: `"This company and every figure are made up."`  
Total raw records: **19** (10 `Accounts`, 3 `Annual return`, 1 `Incorporation`, 1 `Share allotment`, 1 `Loan registered`, 1 `Loan repaid`, 1 `Director left`, 1 `Director joined`).

## Verified Issues & Handling Decisions

| Severity | Category | Affected Record(s) | Original Value | Handling Status | Handling Decision |
| --- | --- | --- | --- | --- | --- |
| **Critical** | Suspected Unit Mislabeling | `S1239` (FY `2023-24`) | `unit: "lakhs"`, Rev `8.91`, Profit `0.77` | **Unresolved** | Kept original figure unchanged (`₹8.91 L`). Suppressed distorted headline YoY growth (`+12,521.77%`). Added clearly labeled optional *What-If (if crores)* view toggle. Note: profit margin (`8.64%`) is unit-invariant and aligns with `2022-23` (`8.46%`) and `2024-25` (`9.10%`). |
| **High** | Chronological Conflict | `S1190` vs `S1102` | Repaid `2019-06-30` vs Registered `2020-01-20` (-204 days) | **Unresolved** | Preserved original dates without guessing a corrected year. Flagged in Timeline and Data Quality Centre. |
| **High** | Missing Financial Year | FY `2020-21` | No filing present | **Unresolved** | Inserted explicit gap row (`revenue: null, profit: null`) — never converted to `0`. Disabled 1-year YoY comparison for FY `2021-22`. |
| **Medium** | Duplicate Record | `S1081` (rows #7 & #8, FY `2018-19`) | Both report Rev `214.7`, Profit `18.2` lakhs | **Excluded** | Retained clean ISO copy (row #8); excluded duplicate (row #7) from aggregations while preserving raw history. |
| **Medium** | Date Format Inconsistency | `S1081` (row #7) | `"29/10/2019"` (`DD/MM/YYYY`) | **Corrected** | Strictly parsed to ISO `"2019-10-29"`; original string retained in raw snapshot. |
| **Medium** | Revised / Superseded Filing | `S1166` vs `S1171` (FY `2021-22`) | `S1166`: `402.9 / 31.5` L; `S1171` (`Revised`): `412.9 / 29.8` L | **Excluded (superseded)** | Used revised filing `S1171` (+₹10.00 L rev, -₹1.70 L profit, 49 days later) as active; linked `S1166` for audit traceability. |
| **Medium** | Unit Inconsistency | `S1014` (`rupees`), `S1204` (`crores`) | Mixed with 8 `lakhs` filings | **Corrected** | Converted all `Accounts` amounts internally to canonical INR (integer rupees). |
| **Low** | Out-of-Order Records | `S1130`, `S1131`, `S1190` | Array sorted by ID instead of `filed` date | **Corrected** | Timeline sorts chronologically by parsed ISO date while keeping `rawIndex`. |
| **Low** | Incomplete Annual Returns | 6 of 9 FYs | Present only for `2016-17`, `2017-18`, `2022-23` | **Informational** | Noted as completeness gap; shareholder jump (2 → 5) is not guessed for intermediate years. |
| **Low** | Late Filing Pattern | `S1129` (FY `2019-20`) | Filed `2021-01-12` (287 days after FY end) | **Informational** | Typical lag across other years is 210–213 days. Noted factually without inventing external causes. |
| **Info** | Negative Profit (Loss) | `S1014` (`-₹3.10 L`), `S1129` (`-₹22.60 L`) | Valid net losses | **Informational** | Displayed in red; YoY profit switches to descriptive labels (`Loss → Profit`, `Profit → Loss`). |

## Verified Clean Checks

- Valid JSON syntax; all numeric fields are genuine JSON numbers.
- No missing `revenue`, `profit`, or `unit` inside any of the 10 `Accounts` records.
- No zero denominators (`revenue === 0`) in this dataset (still guarded in code and tests).
- No invalid calendar dates (e.g., `2021-02-30`).
- `financial_year: null` occurs only on the 6 event-based filings, which is expected schema behavior.
