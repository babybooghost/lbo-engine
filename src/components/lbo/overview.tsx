"use client";

import { memo } from "react";
import { DISCLAIMER } from "@/lib/lbo/cases";
import type { Model } from "@/lib/lbo/types";
import { fmtMoney, fmtPct } from "@/lib/lbo/format";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CapitalChart } from "./capital-chart";
import { Bridge } from "./returns";

const LABELS = ["LTM", "Yr 1", "Yr 2", "Yr 3", "Yr 4", "Yr 5"];

/** Revenue and EBITDA by year on one scale, with the margin printed under each pair. */
const OperatingChart = memo(function OperatingChart({ m }: { m: Model }) {
  const peak = Math.max(...m.periods.map((p) => p.revenue), 1e-9);
  const series = [
    { key: "revenue" as const, label: "Revenue", swatch: "bg-tranche-3" },
    { key: "ebitda" as const, label: "EBITDA", swatch: "bg-tranche-1" },
  ];
  return (
    <figure className="rounded-lg bg-panel p-4">
      <figcaption className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="text-sm font-medium text-ink">Revenue and EBITDA</span>
        <ul className="flex gap-x-4 text-xs text-ink-muted">
          {series.map((s) => (
            <li key={s.key} className="flex items-center gap-1.5">
              <span aria-hidden className={`size-2.5 rounded-sm ${s.swatch}`} />
              {s.label}
            </li>
          ))}
        </ul>
      </figcaption>
      <div className="grid grid-cols-6 gap-3">
        {m.periods.map((p, i) => (
          <div key={p.year} className="min-w-0">
            <div className="fig mb-1 truncate text-center text-xs text-ink">{fmtMoney(p.revenue, 0)}</div>
            <div className="flex h-32 items-end justify-center gap-0.5">
              {series.map((s) => {
                const v = p[s.key];
                return (
                  <Tooltip key={s.key}>
                    <TooltipTrigger asChild>
                      <div
                        tabIndex={0}
                        role="img"
                        aria-label={`${LABELS[i]}: ${s.label} ${fmtMoney(v)}`}
                        className={`w-full max-w-7 rounded-t-sm ${s.swatch} hover:brightness-110`}
                        style={{ height: `${Math.max((v / peak) * 100, v > 0 ? 1.5 : 0)}%` }}
                      />
                    </TooltipTrigger>
                    <TooltipContent>
                      <span className="fig">
                        {s.label} {fmtMoney(v)}
                      </span>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
            <div className="mt-1.5 border-t border-line-strong pt-1 text-center text-xs text-ink-muted">{LABELS[i]}</div>
            <div className="fig text-center text-2xs text-ink-muted">{p.revenue ? fmtPct(p.ebitda / p.revenue) : "n.m."}</div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-2xs text-ink-muted">Revenue in $ millions above each pair; EBITDA margin below.</p>
    </figure>
  );
});

interface Slice {
  label: string;
  value: number;
  swatch: string;
}

function StackedBar({ title, slices }: { title: string; slices: Slice[] }) {
  const shown = slices.filter((s) => Math.abs(s.value) > 1e-9);
  const positive = shown.filter((s) => s.value > 0);
  const total = positive.reduce((n, s) => n + s.value, 0) || 1;
  const net = shown.reduce((n, s) => n + s.value, 0);
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-xs font-semibold text-ink-muted">{title}</span>
        <span className="fig text-xs text-ink">{fmtMoney(net)}</span>
      </div>
      <div className="flex h-5 gap-0.5" role="img" aria-label={`${title}: ${shown.map((s) => `${s.label} ${fmtMoney(s.value)}`).join(", ")}`}>
        {positive.map((s) => (
          <div key={s.label} className={`h-full rounded-sm ${s.swatch}`} style={{ width: `${(s.value / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
        {shown.map((s) => (
          <li key={s.label} className="flex items-center gap-2 text-xs">
            <span aria-hidden className={`size-2.5 shrink-0 rounded-sm ${s.value > 0 ? s.swatch : "border border-line-strong"}`} />
            <span className="min-w-0 flex-1 truncate text-ink-muted">{s.label}</span>
            <span className="fig text-ink">{fmtMoney(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** How the deal is paid for and where the money goes, as two bars of equal length. */
const FundingChart = memo(function FundingChart({ m }: { m: Model }) {
  const { su } = m;
  return (
    <figure className="rounded-lg bg-panel p-4">
      <figcaption className="mb-4 text-sm font-medium text-ink">Sources and uses</figcaption>
      <div className="space-y-5">
        <StackedBar
          title="Sources"
          slices={[
            { label: "Revolver", value: su.revolver, swatch: "bg-tranche-1" },
            { label: "Term loan A", value: su.tla, swatch: "bg-tranche-2" },
            { label: "Term loan B", value: su.tlb, swatch: "bg-tranche-3" },
            { label: "Senior sub notes", value: su.notes, swatch: "bg-tranche-4" },
            { label: "Sponsor rollover", value: su.rollover, swatch: "bg-equity-2" },
            { label: "Sponsor new equity", value: su.sponsorEquity, swatch: "bg-equity-1" },
          ]}
        />
        <StackedBar
          title="Uses"
          slices={[
            { label: "Purchase price (equity)", value: su.equityPurchasePrice, swatch: "bg-equity-1" },
            { label: "Refinance net debt", value: su.refinancedNetDebt, swatch: "bg-tranche-3" },
            { label: "Fees", value: su.txnFees + su.finFees, swatch: "bg-tranche-2" },
            { label: "Cash to balance sheet", value: su.cashToBalanceSheet, swatch: "bg-equity-2" },
          ]}
        />
      </div>
    </figure>
  );
});

/** The first screen: four pictures of the deal before any table. */
export const Overview = memo(function Overview({ m }: { m: Model }) {
  return (
    <div className="p-3">
      <div className="grid gap-3 xl:grid-cols-2">
        <OperatingChart m={m} />
        <CapitalChart m={m} card />
        <Bridge m={m} />
        <FundingChart m={m} />
      </div>
      <p className="mt-4 max-w-prose text-xs text-ink-muted">{DISCLAIMER}</p>
    </div>
  );
});
