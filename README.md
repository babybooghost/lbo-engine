# LBO engine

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
  year is solved by fixed-point iteration on four ending balances, capped at 100 passes with damping
  after 50. The base case settles in 8. A switch charges interest on opening balances instead.
- **Returns.** Exit value is a weighted blend of an EBITDA multiple and a free-cash-flow multiple, less
  debt, plus cash, less exit costs. IRR and MoIC are on total sponsor equity, rollover included.

## Simplifications to know about

- Taxes are `max(pre-tax income, 0) x rate`: no loss carry-forwards and no cap on interest deductibility.
- The revolver stays available for the whole projection; it has no maturity inside the five years.
- Depreciation is straight-line: acquired PP&E over its remaining life plus each year's capex over its
  useful life, with full-year depreciation in the year of spend.
- One exit at a year end, no interim dividends or management option pool.

## Excel export

Eight sheets (`Inputs`, `Transaction`, `IS`, `Sched`, `Debt`, `CF`, `BS`, `Returns`). Hardcoded
inputs are blue, formulas black, formulas that reference another sheet green. Formula cells hold no
numeric constants other than the structural 0 and 1. The file opens with iterative calculation on, and
the two sensitivity grids are Excel data tables (or plain values, if you switch that off at export).

The tests evaluate every exported formula, circular interest included, and compare each cell with the
engine to within 1e-6; a second pass through HyperFormula checks the same formulas independently.
