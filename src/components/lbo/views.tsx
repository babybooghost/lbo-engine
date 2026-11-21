import type { ReactNode } from "react";
import type { Model, Period } from "@/lib/lbo/types";
import { fmtMoney, fmtMult, fmtPct } from "@/lib/lbo/format";
import { cn } from "@/lib/utils";
import { StatementTable, type Row } from "./statement-table";
import { CapitalChart } from "./capital-chart";

const COLS = ["Close", "Yr 1", "Yr 2", "Yr 3", "Yr 4", "Yr 5"];
const LTM_COLS = ["LTM", "Yr 1", "Yr 2", "Yr 3", "Yr 4", "Yr 5"];

/** Statement tables sit on the panel surface so the pinned header and label column have a solid backing. */
function Sheet({ children }: { children: ReactNode }) {
  return <div className="min-h-full bg-panel">{children}</div>;
}

type Pick = (p: Period) => number;
/** Projection years only; the closing column is left blank. */
const flow = (m: Model, f: Pick) => [null, ...m.periods.slice(1).map(f)];
/** Every column including the close. */
const stock = (m: Model, f: Pick) => m.periods.map(f);

export function IncomeStatement({ m }: { m: Model }) {
  const p = m.periods;
  const rows: Row[] = [
    { label: "Revenue", values: stock(m, (x) => x.revenue), style: "total" },
    { label: "Growth", values: [null, ...p.slice(1).map((x, i) => x.revenue / p[i].revenue - 1)], fmt: "pct", style: "memo", indent: true },
    { label: "Cost of goods sold", values: flow(m, (x) => -x.cogs) },
    { label: "Gross profit", values: flow(m, (x) => x.grossProfit), style: "total" },
    { label: "Operating expenses", values: flow(m, (x) => -x.opex) },
    { label: "EBITDA", values: stock(m, (x) => x.ebitda), style: "total" },
    { label: "Margin", values: stock(m, (x) => (x.revenue ? x.ebitda / x.revenue : 0)), fmt: "pct", style: "memo", indent: true },
    { label: "Depreciation", values: flow(m, (x) => -x.depreciation) },
    { label: "Amortisation of intangibles", values: flow(m, (x) => -x.amortization) },
    { label: "EBIT", values: flow(m, (x) => x.ebit), style: "total" },
    { kind: "section", label: "Interest" },
    { label: "Revolver", values: flow(m, (x) => -x.intRevolver), indent: true },
    { label: "Revolver commitment fee", values: flow(m, (x) => -x.intCommitFee), indent: true },
    { label: "Term loan A", values: flow(m, (x) => -x.intTla), indent: true },
    { label: "Term loan B", values: flow(m, (x) => -x.intTlb), indent: true },
    { label: "Senior subordinated notes", values: flow(m, (x) => -x.intNotes), indent: true },
    { label: "Amortisation of financing fees", values: flow(m, (x) => -x.feeAmort), indent: true },
    { label: "Paid-in-kind interest on the notes", values: flow(m, (x) => -x.pikInterest), indent: true },
    { label: "Interest income on cash", values: flow(m, (x) => x.intIncome), indent: true },
    { label: "Net interest expense", values: flow(m, (x) => -x.netInterest), style: "total" },
    { label: "Pre-tax income", values: flow(m, (x) => x.ebt), style: "total" },
    { label: "Taxes", values: flow(m, (x) => -x.taxes) },
    { label: "Net income", values: flow(m, (x) => x.netIncome), style: "total", tone: "sign" },
    { label: "Tax losses carried forward", values: stock(m, (x) => x.nol), style: "memo" },
  ];
  return <Sheet><StatementTable caption="Income statement" columns={LTM_COLS} rows={rows} /></Sheet>;
}

export function CashFlow({ m }: { m: Model }) {
  const rows: Row[] = [
    { kind: "section", label: "Operating activities" },
    { label: "Net income", values: flow(m, (x) => x.netIncome) },
    { label: "Depreciation", values: flow(m, (x) => x.depreciation) },
    { label: "Amortisation of intangibles", values: flow(m, (x) => x.amortization) },
    { label: "Amortisation of financing fees", values: flow(m, (x) => x.feeAmort) },
    { label: "Paid-in-kind interest", values: flow(m, (x) => x.pikInterest) },
    { label: "Change in receivables", values: flow(m, (x) => -x.dAr), indent: true },
    { label: "Change in inventory", values: flow(m, (x) => -x.dInv), indent: true },
    { label: "Change in payables", values: flow(m, (x) => x.dAp), indent: true },
    { label: "Change in accrued liabilities", values: flow(m, (x) => x.dAccrued), indent: true },
    { label: "Cash flow from operations", values: flow(m, (x) => x.cfo), style: "total", tone: "sign" },
    { kind: "section", label: "Investing activities" },
    { label: "Capital expenditure", values: flow(m, (x) => -x.capex) },
    { label: "Cash flow from investing", values: flow(m, (x) => x.cfi), style: "total" },
    { kind: "section", label: "Financing activities" },
    { label: "Revolver drawdown / (repayment)", values: flow(m, (x) => x.revDraw - x.revRepay) },
    { label: "Term loan A scheduled amortisation", values: flow(m, (x) => -x.tlaMand) },
    { label: "Term loan A cash sweep", values: flow(m, (x) => -x.tlaSweep) },
    { label: "Term loan B scheduled amortisation", values: flow(m, (x) => -x.tlbMand) },
    { label: "Term loan B cash sweep", values: flow(m, (x) => -x.tlbSweep) },
    { label: "Senior subordinated notes repayment", values: flow(m, (x) => -x.notesRepay) },
    { label: "Cash flow from financing", values: flow(m, (x) => x.cff), style: "total" },
    { kind: "section", label: "Cash" },
    { label: "Net change in cash", values: flow(m, (x) => x.netCashChange) },
    { label: "Opening cash", values: flow(m, (x) => x.begCash) },
    { label: "Closing cash", values: stock(m, (x) => x.cash), style: "total" },
    { kind: "section", label: "Free cash flow" },
    { label: "Free cash flow to firm", values: flow(m, (x) => x.fcff), tone: "sign" },
    { label: "Cash flow before financing", values: flow(m, (x) => x.leveredFcf), tone: "sign" },
  ];
  return <Sheet><StatementTable caption="Cash flow statement" columns={COLS} rows={rows} /></Sheet>;
}

export function BalanceSheet({ m }: { m: Model }) {
  const rows: Row[] = [
    { kind: "section", label: "Assets" },
    { label: "Cash", values: stock(m, (x) => x.cash) },
    { label: "Accounts receivable", values: stock(m, (x) => x.ar) },
    { label: "Inventory", values: stock(m, (x) => x.inventory) },
    { label: "Total current assets", values: stock(m, (x) => x.currentAssets), style: "total" },
    { label: "Net PP&E", values: stock(m, (x) => x.ppe) },
    { label: "Goodwill", values: stock(m, (x) => x.goodwill) },
    { label: "Identified intangibles", values: stock(m, (x) => x.intangibles) },
    { label: "Capitalised financing fees", values: stock(m, (x) => x.finFeesAsset) },
    { label: "Total assets", values: stock(m, (x) => x.totalAssets), style: "total" },
    { kind: "section", label: "Liabilities" },
    { label: "Accounts payable", values: stock(m, (x) => x.ap) },
    { label: "Accrued liabilities", values: stock(m, (x) => x.accrued) },
    { label: "Total current liabilities", values: stock(m, (x) => x.currentLiabilities), style: "total" },
    { label: "Revolving credit facility", values: stock(m, (x) => x.revolver) },
    { label: "Term loan A", values: stock(m, (x) => x.tla) },
    { label: "Term loan B", values: stock(m, (x) => x.tlb) },
    { label: "Senior subordinated notes", values: stock(m, (x) => x.notes) },
    { label: "Total liabilities", values: stock(m, (x) => x.totalLiabilities), style: "total" },
    { kind: "section", label: "Shareholders' equity" },
    { label: "Sponsor common equity", values: stock(m, (x) => x.commonEquity) },
    { label: "Retained earnings", values: stock(m, (x) => x.retainedEarnings) },
    { label: "Total shareholders' equity", values: stock(m, (x) => x.totalEquity), style: "total" },
    { label: "Total liabilities and equity", values: stock(m, (x) => x.totalLiabilities + x.totalEquity), style: "total" },
    { label: "Check: assets less liabilities and equity", values: stock(m, (x) => x.balanceCheck), fmt: "check", tone: "check", style: "memo" },
  ];
  return <Sheet><StatementTable caption="Balance sheet" columns={COLS} rows={rows} /></Sheet>;
}

export function DebtSchedule({ m }: { m: Model }) {
  const a = m.a;
  const rows: Row[] = [
    { kind: "section", label: "Cash available for debt repayment" },
    { label: "Opening cash", values: flow(m, (x) => x.begCash) },
    { label: "Cash flow before financing", values: flow(m, (x) => x.leveredFcf), tone: "sign" },
    { label: "Scheduled repayments", values: flow(m, (x) => -(x.tlaMand + x.tlbMand + x.notesRepay)) },
    { label: "Minimum cash balance", values: flow(m, () => -a.minCash) },
    { label: "Cash available before revolver", values: flow(m, (x) => x.cashPreRevolver), style: "total", tone: "sign" },
    { label: "Available for optional sweep", values: flow(m, (x) => x.sweepPool), style: "memo", indent: true },
    { kind: "section", label: "Revolving credit facility" },
    { label: "Opening balance", values: flow(m, (x) => x.revolver - x.revDraw + x.revRepay) },
    { label: "Drawdown", values: flow(m, (x) => x.revDraw) },
    { label: "Repayment", values: flow(m, (x) => -x.revRepay) },
    { label: "Closing balance", values: stock(m, (x) => x.revolver), style: "total" },
    { label: "Interest rate", values: flow(m, (x) => x.baseRate + a.revSpread), fmt: "rate", style: "memo", indent: true },
    { label: "Interest and commitment fee", values: flow(m, (x) => x.intRevolver + x.intCommitFee), style: "memo", indent: true },
    { kind: "section", label: "Term loan A" },
    { label: "Opening balance", values: flow(m, (x) => x.tla + x.tlaMand + x.tlaSweep) },
    { label: "Scheduled amortisation", values: flow(m, (x) => -x.tlaMand) },
    { label: "Optional cash sweep", values: flow(m, (x) => -x.tlaSweep) },
    { label: "Closing balance", values: stock(m, (x) => x.tla), style: "total" },
    { label: "Interest rate", values: flow(m, (x) => x.baseRate + a.tlaSpread), fmt: "rate", style: "memo", indent: true },
    { label: "Interest expense", values: flow(m, (x) => x.intTla), style: "memo", indent: true },
    { kind: "section", label: "Term loan B" },
    { label: "Opening balance", values: flow(m, (x) => x.tlb + x.tlbMand + x.tlbSweep) },
    { label: "Scheduled amortisation", values: flow(m, (x) => -x.tlbMand) },
    { label: "Optional cash sweep", values: flow(m, (x) => -x.tlbSweep) },
    { label: "Closing balance", values: stock(m, (x) => x.tlb), style: "total" },
    { label: "Interest rate", values: flow(m, (x) => x.baseRate + a.tlbSpread), fmt: "rate", style: "memo", indent: true },
    { label: "Interest expense", values: flow(m, (x) => x.intTlb), style: "memo", indent: true },
    { kind: "section", label: "Senior subordinated notes" },
    { label: "Opening balance", values: flow(m, (x) => x.notes + x.notesRepay - x.pikInterest) },
    { label: "Paid-in-kind interest added", values: flow(m, (x) => x.pikInterest) },
    { label: "Repayment at maturity", values: flow(m, (x) => -x.notesRepay) },
    { label: "Closing balance", values: stock(m, (x) => x.notes), style: "total" },
    { label: "Coupon", values: flow(m, () => a.notesCoupon), fmt: "rate", style: "memo", indent: true },
    { label: "Cash interest expense", values: flow(m, (x) => x.intNotes), style: "memo", indent: true },
    { kind: "section", label: "Credit statistics" },
    { label: "Total debt", values: stock(m, (x) => x.totalDebt), style: "total" },
    { label: "Total debt / EBITDA", values: stock(m, (x) => x.leverage), fmt: "turns" },
    { label: "Net debt / EBITDA", values: stock(m, (x) => x.netLeverage), fmt: "turns" },
    { label: "EBITDA / cash interest", values: flow(m, (x) => x.interestCover), fmt: "turns" },
    { label: "Solver passes to converge", values: flow(m, (x) => x.iterations), fmt: "int", style: "memo" },
  ];
  return (
    <Sheet>
      <CapitalChart m={m} />
      <StatementTable caption="Debt schedule" columns={COLS} rows={rows} />
    </Sheet>
  );
}

function SuTable({
  title,
  rows,
  total,
}: {
  title: string;
  rows: { label: string; value: number; plug?: boolean; sub?: boolean }[];
  total: { label: string; value: number };
  }) {
  return (
    <table className="ledger text-xs">
      <caption className="sr-only">{title}</caption>
      <thead>
        <tr>
          <th scope="col" className="h-8 px-3 text-left font-semibold text-ink">{title}</th>
          <th scope="col" className="h-8 w-24 px-3 text-right font-medium text-ink-muted">$ millions</th>
          <th scope="col" className="h-8 w-20 px-3 text-right font-medium text-ink-muted">% of total</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label}>
            <th scope="row" className={cn("h-7 px-3 text-left font-normal text-ink-muted", r.sub && "border-t border-line font-medium text-ink")}>
              {r.label}
              {r.plug ? <span className="ml-2 text-2xs text-ink-faint">balancing figure</span> : null}
            </th>
            <td className={cn("fig h-7 px-3 text-right", r.sub && "border-t border-line font-medium", r.value < 0 && "text-neg")}>{fmtMoney(r.value)}</td>
            <td className={cn("fig h-7 px-3 text-right text-ink-muted", r.sub && "border-t border-line")}>{total.value ? fmtPct(r.value / total.value) : "n.m."}</td>
          </tr>
        ))}
        <tr>
          <th scope="row" className="h-8 border-t border-line-strong px-3 text-left font-medium text-ink">{total.label}</th>
          <td className="fig h-8 border-t border-line-strong px-3 text-right font-medium">{fmtMoney(total.value)}</td>
          <td className="fig h-8 border-t border-line-strong px-3 text-right text-ink-muted">100.0%</td>
        </tr>
      </tbody>
    </table>
  );
}

export function SourcesUsesView({ m }: { m: Model }) {
  const { su, a } = m;
  const balanced = Math.abs(su.variance) < 1e-6;
  const facts: [string, string][] = [
    ["Enterprise value", fmtMoney(su.ev)],
    ["Entry EV / EBITDA", fmtMult(a.entryMultiple)],
    ["Sponsor purchase price (equity value)", fmtMoney(su.equityPurchasePrice)],
    ["Total debt / EBITDA", fmtMult(su.leverage, 2)],
    ["Equity share of sources", fmtPct(su.equityPct)],
    ["Goodwill created", fmtMoney(su.goodwill)],
  ];
  return (
    <div className="space-y-4 p-3">
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-lg bg-panel">
          <SuTable
            title="Sources"
            rows={[
              { label: "Revolving credit facility", value: su.revolver },
              { label: "Term loan A", value: su.tla },
              { label: "Term loan B", value: su.tlb },
              { label: "Senior subordinated debt", value: su.notes },
              { label: "Total debt", value: su.totalDebt, sub: true },
              { label: "Sponsor rollover", value: su.rollover },
              { label: "Sponsor new equity", value: su.sponsorEquity, plug: true },
            ]}
            total={{ label: "Total sources", value: su.totalSources }}
          />
        </div>
        <div className="overflow-x-auto rounded-lg bg-panel">
          <SuTable
            title="Uses"
            rows={[
              { label: "Sponsor purchase price (equity value)", value: su.equityPurchasePrice },
              { label: "Refinancing of existing net debt", value: su.refinancedNetDebt },
              { label: "Transaction fees", value: su.txnFees },
              { label: "Financing fees", value: su.finFees },
              { label: "Cash to balance sheet", value: su.cashToBalanceSheet },
            ]}
            total={{ label: "Total uses", value: su.totalUses }}
          />
        </div>
      </div>
      <p className={cn("fig rounded-lg border px-3 py-2 text-xs", balanced ? "border-line text-pos" : "border-neg text-neg")} role="status">
        Sources less uses: {su.variance.toFixed(3)}
        <span className="ml-2 font-sans text-ink-muted">
          {balanced
            ? "Sponsor new equity is solved as the balancing figure, so the table ties by construction."
            : "The table does not tie."}
        </span>
      </p>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-lg bg-panel p-3 md:grid-cols-3">
        {facts.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-ink-muted">{k}</dt>
            <dd className="fig text-base text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
