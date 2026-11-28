# LBO engine

**Live:** https://lbo-engine.vercel.app

An interactive leveraged buyout model: sources and uses, three linked statements over five years, a
multi-tranche debt schedule with circular interest, sponsor returns, two sensitivity grids and an
Excel export built from live formulas.

Next.js (App Router), TypeScript, Tailwind CSS v4, shadcn/ui, Framer Motion, ExcelJS.

## Run it

```bash
npm install
npm run dev            # http://localhost:3000
npm test               # engine invariants and export checks
npm run export:sample  # writes exports/Project_Atlas_LBO_model.xlsx
npm run build
```

## Layout

| Path | What it holds |
| --- | --- |
| `src/lib/lbo/engine.ts` | The model: sources and uses, the yearly projection and the interest solver. Pure functions, no UI. |
| `src/lib/lbo/sensitivity.ts` | The two 7 x 7 grids. Each cell reruns the full model. |
| `src/lib/lbo/cases.ts` | The case library: deals rebuilt from filings, each figure tagged with its basis and source, plus illustrative profiles. |
| `src/lib/export/spec.ts` | The workbook described as data: every cell is an input, a formula string or text. |
| `src/lib/export/xlsx.ts` | Renders the spec with ExcelJS, then patches in iterative calculation and live data tables. |
| `src/lib/export/evaluator.ts` | Test-only spreadsheet evaluator that iterates circular references the way Excel does. |
| `src/components/lbo/` | The interface. |

## How the model works

- **Sources and uses.** Debt tranches are sized in turns of LTM EBITDA. Sponsor new equity is the
  balancing figure, so sources equal uses by construction; the check flags a negative plug.
- **Purchase accounting.** Goodwill is enterprise value less net identifiable assets. Transaction fees
  are expensed at close against equity. Financing fees are capitalised and amortised.
- **Debt schedule.** Each year: scheduled amortisation first (a tranche past its maturity is repaid in
  full), then the revolver is drawn to defend minimum cash or repaid from surplus, then a share of the
  remaining excess cash sweeps term loan A and then term loan B. The notes are a fixed-rate bullet.
- **Circularity.** Interest is charged on average balances, which depend on cash after interest. Each
  year is solved by fixed-point iteration on five ending balances, capped at 100 passes with damping
  after 50. The base case settles in 8. A switch charges interest on opening balances instead.
- **Returns.** Exit value is a weighted blend of an EBITDA multiple and a free-cash-flow multiple, less
  debt, plus cash, less exit costs. IRR and MoIC are on total sponsor equity, rollover included. The
  value bridge splits the gain into EBITDA growth, multiple expansion and net debt paydown, with each
  driver's share of value created before fees.
- **Taxes.** Losses are carried forward and used against later profits before any tax is paid.
- **Paid-in-kind interest.** Any share of the notes coupon can accrue to principal instead of being
  paid in cash. That accrual is part of the same circular solve.
- **Scenarios.** Upside and downside are adjustments to revenue growth, EBITDA margin and SOFR,
  layered on the base assumptions. All three cases are solved on every change; the switch in the top
  bar shows each case's IRR and chooses which one the statements display.

## Case library

`Load case` opens nine deals rebuilt from public filings and three illustrative profiles. The real
deals, most recent first: Electronic Arts (2026), Hologic (2026), Skechers (2025), Walgreens Boots
Alliance (2025), Twitter (2022, as planned and as reported), Coupa (2023), Dell (2013) and Hilton
(2007). The Case notes tab lists every figure with its basis (filed, derived from filings, press, or
modelling assumption) and a link to the document, how the real capital structure was fitted to the
model's four tranches, and what the case does not capture.

Three limits apply to all of them. No deal filed a sources-and-uses table, so cash left in the
business is usually a balancing figure. Interest-rate paths are placeholders, not a published series.
And a five-year, single-exit model cannot show restructurings, break-ups or later sales.

## Simplifications to know about

- Taxes have no cap on interest deductibility and no limit on how fast carried-forward losses are used.
- The revolver stays available for the whole projection; it has no maturity inside the five years.
- Depreciation is straight-line: acquired PP&E over its remaining life plus each year's capex over its
  useful life, with full-year depreciation in the year of spend.
- One exit at a year end, no interim dividends or management option pool.

## Excel export

Eight sheets (`Inputs`, `Transaction`, `IS`, `Sched`, `Debt`, `CF`, `BS`, `Returns`). Hardcoded
inputs are blue, formulas black, formulas that reference another sheet green. Formula cells hold no
numeric constants other than the structural 0 and 1. The file opens with iterative calculation on, and
the two sensitivity grids are Excel data tables (or plain values, if you switch that off at export).
The scenario is a single selector cell on `Inputs` (1, 2 or 3); the adjustments for all three cases
sit beside it and are picked up with `INDEX`.

The tests evaluate every exported formula, circular interest included, and compare each cell with the
engine to within 1e-6; a second pass through HyperFormula checks the same formulas independently.
