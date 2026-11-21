"use client";

import { memo } from "react";
import type { Model } from "@/lib/lbo/types";
import { fmtMoney, fmtMult, fmtPct } from "@/lib/lbo/format";
import { cn } from "@/lib/utils";
import { StatementTable, type Row } from "./statement-table";

interface Step {
  label: string;
  value: number;
  kind: "total" | "delta";
  from: number;
  to: number;
}

/** Entry equity to exit equity, split into the three sources of return and the fees paid. */
export function Bridge({ m }: { m: Model }) {
  const b = m.bridge;
  const steps: Step[] = [];
  let run = b.entryEquity;
  steps.push({ label: "Sponsor equity invested", value: b.entryEquity, kind: "total", from: 0, to: b.entryEquity });
  for (const [label, value] of [
    ["EBITDA growth", b.ebitdaGrowth],
    ["Multiple expansion", b.multipleExpansion],
    ["Net debt paydown", b.debtPaydown],
    ["Fees and exit costs", b.fees],
  ] as const) {
    steps.push({ label, value, kind: "delta", from: run, to: run + value });
    run += value;
  }
  steps.push({ label: "Sponsor equity at exit", value: b.exitEquity, kind: "total", from: 0, to: b.exitEquity });

  // Each driver's share of the value created before fees, the figure an investment memo quotes.
  const gross = b.ebitdaGrowth + b.multipleExpansion + b.debtPaydown;
  const share = (s: Step) =>
    s.kind === "delta" && s.label !== "Fees and exit costs" && gross > 1e-9 ? fmtPct(s.value / gross, 0) : "";

  const lo = Math.min(0, ...steps.flatMap((s) => [s.from, s.to]));
  const hi = Math.max(1e-9, ...steps.flatMap((s) => [s.from, s.to]));
  const pos = (v: number) => ((v - lo) / (hi - lo)) * 100;

  return (
    <figure className="rounded-lg bg-panel p-4">
      <figcaption className="mb-4 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-sm font-medium text-ink">Where the return comes from</span>
        <span className="text-xs text-ink-muted">$ millions, and share of value created before fees</span>
      </figcaption>
      <ul className="space-y-2">
        {steps.map((s) => {
          const left = pos(Math.min(s.from, s.to));
          const width = Math.max(pos(Math.max(s.from, s.to)) - left, 0.4);
          return (
            <li key={s.label} className="grid grid-cols-[10.5rem_minmax(0,1fr)_5rem_2.75rem] items-center gap-3 text-xs">
              <span className={cn("truncate", s.kind === "total" ? "font-medium text-ink" : "text-ink-muted")}>{s.label}</span>
              <span className="relative block h-5">
                <span aria-hidden className="absolute inset-y-0 w-px bg-line-strong" style={{ left: `${pos(0)}%` }} />
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-y-0.5 rounded-sm",
                    s.kind === "total" ? "bg-ink-muted" : s.value >= 0 ? "bg-pos" : "bg-neg",
                  )}
                  style={{ left: `${left}%`, width: `${width}%` }}
                />
              </span>
              <span className={cn("fig text-right", s.kind === "total" ? "font-medium text-ink" : "text-ink")}>
                {s.kind === "delta" && s.value > 0 ? "+" : ""}
                {fmtMoney(s.value)}
              </span>
              <span className="fig text-right text-ink-muted">{share(s)}</span>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

export const ReturnsView = memo(function ReturnsView({ m }: { m: Model }) {
  const { exit, exits, su, a } = m;
  const wiped = !Number.isFinite(exit.irr);
  const facts: [string, string][] = [
    ["Sponsor equity invested", fmtMoney(su.totalEquity)],
    ["Sponsor proceeds at exit", fmtMoney(exit.equity)],
    ["Holding period", `${exit.year} years`],
    ["Exit enterprise value", fmtMoney(exit.ev)],
    ["Implied exit EV / EBITDA", fmtMult(exit.impliedMultiple)],
    ["Net debt at exit", fmtMoney(exit.debt - exit.cash)],
  ];
  const rows: Row[] = [
    { label: "EBITDA", values: exits.map((e) => e.ebitda) },
    { label: "Free cash flow to firm", values: exits.map((e) => e.fcff), tone: "sign" },
    { label: "Enterprise value on the EBITDA multiple", values: exits.map((e) => e.evEbitdaMethod), style: "memo", indent: true },
    { label: "Enterprise value on the FCF multiple", values: exits.map((e) => e.evFcfMethod), style: "memo", indent: true },
    { label: "Exit enterprise value", values: exits.map((e) => e.ev), style: "total" },
    { label: "Less: debt", values: exits.map((e) => -e.debt) },
    { label: "Plus: cash", values: exits.map((e) => e.cash) },
    { label: "Less: exit costs", values: exits.map((e) => -e.exitCosts) },
    { label: "Sponsor equity value", values: exits.map((e) => e.equity), style: "total", tone: "sign" },
    { label: "Multiple on invested capital", values: exits.map((e) => e.moic), fmt: "turns" },
    { label: "Internal rate of return", values: exits.map((e) => e.irr), fmt: "pct", tone: "sign" },
  ];
  return (
    <div className="space-y-3 p-3">
      {wiped ? (
        <p role="alert" className="rounded-lg border border-neg px-3 py-2 text-xs text-neg">
          Sponsor equity is wiped out at exit, so the return is not meaningful. Lower leverage, raise the exit
          multiple or move the exit year.
        </p>
      ) : null}
      <div className="grid gap-3 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="rounded-lg bg-panel p-4">
          <div className="grid grid-cols-2 gap-3 border-b border-line pb-3">
            <div>
              <div className="text-xs text-ink-muted">Internal rate of return</div>
              <div
                className={cn(
                  "fig text-2xl",
                  wiped ? "text-neg" : exit.irr >= a.hurdleIrr ? "text-pos" : exit.irr >= 0 ? "text-warn" : "text-neg",
                )}
              >
                {fmtPct(exit.irr)}
              </div>
              <div className="text-2xs text-ink-faint">
                {wiped ? "Not meaningful against" : exit.irr >= a.hurdleIrr ? "At or above" : "Below"} the {fmtPct(a.hurdleIrr, 0)} hurdle
              </div>
            </div>
            <div>
              <div className="text-xs text-ink-muted">Multiple on invested capital</div>
              <div className="fig text-2xl text-ink">{fmtMult(exit.moic, 2)}</div>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 pt-3">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-ink-muted">{k}</dt>
                <dd className="fig text-sm text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <Bridge m={m} />
      </div>
      <div className="overflow-x-auto rounded-lg bg-panel">
        <StatementTable
          caption="Exit value and returns by exit year"
          columns={exits.map((e) => `Yr ${e.year}`)}
          rows={rows}
          highlight={exit.year - 1}
          labelHeader="Exit at the end of"
        />
      </div>
    </div>
  );
});
