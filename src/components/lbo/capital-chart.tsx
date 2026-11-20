"use client";

import { memo } from "react";
import type { Model, Period } from "@/lib/lbo/types";
import { fmtMoney, fmtMult } from "@/lib/lbo/format";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Ordered by seniority, senior first. One hue, lightest at the top of the capital structure. */
const TRANCHES: { key: keyof Pick<Period, "revolver" | "tla" | "tlb" | "notes">; label: string; swatch: string }[] = [
  { key: "revolver", label: "Revolver", swatch: "bg-tranche-1" },
  { key: "tla", label: "Term loan A", swatch: "bg-tranche-2" },
  { key: "tlb", label: "Term loan B", swatch: "bg-tranche-3" },
  { key: "notes", label: "Senior sub notes", swatch: "bg-tranche-4" },
];

const LABELS = ["Close", "Yr 1", "Yr 2", "Yr 3", "Yr 4", "Yr 5"];

/** Debt outstanding by tranche at each year end, with the leverage multiple printed over each bar. */
export const CapitalChart = memo(function CapitalChart({ m }: { m: Model }) {
  const peak = Math.max(...m.periods.map((p) => p.totalDebt), 1e-9);
  return (
    <figure className="border-b border-line px-3 pt-3 pb-3">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <span className="text-sm font-medium text-ink">Debt outstanding by tranche</span>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
          {TRANCHES.map((t) => (
            <li key={t.key} className="flex items-center gap-1.5">
              <span aria-hidden className={`size-2.5 rounded-sm ${t.swatch}`} />
              {t.label}
            </li>
          ))}
        </ul>
      </figcaption>
      <div className="grid grid-cols-6 gap-3">
        {m.periods.map((p, i) => (
          <div key={p.year} className="min-w-0">
            <div className="fig mb-1 text-center text-xs text-ink">
              {fmtMult(p.leverage)}
              <span className="ml-1.5 text-ink-faint">{fmtMoney(p.totalDebt, 0)}</span>
            </div>
            <div className="flex h-28 flex-col-reverse gap-0.5">
              {TRANCHES.map((t) => {
                const v = p[t.key];
                if (v <= 1e-9) return null;
                return (
                  <Tooltip key={t.key}>
                    <TooltipTrigger asChild>
                      <div
                        tabIndex={0}
                        role="img"
                        aria-label={`${LABELS[i]}: ${t.label} ${fmtMoney(v)}`}
                        className={`w-full rounded-sm ${t.swatch} hover:brightness-110`}
                        style={{ height: `${(v / peak) * 100}%` }}
                      />
                    </TooltipTrigger>
                    <TooltipContent side="right">
                      <span className="fig">
                        {t.label} {fmtMoney(v)}
                      </span>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
            <div className="mt-1.5 border-t border-line-strong pt-1 text-center text-xs text-ink-muted">{LABELS[i]}</div>
          </div>
        ))}
      </div>
    </figure>
  );
});
