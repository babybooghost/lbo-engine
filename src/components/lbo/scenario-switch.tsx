"use client";

import { memo } from "react";
import { SCENARIOS } from "@/lib/lbo/types";
import { fmtPct } from "@/lib/lbo/format";
import { cn } from "@/lib/utils";

/**
 * Picks the case the statements show. Each option carries its own IRR, so the three cases can be
 * compared without switching between them.
 */
export const ScenarioSwitch = memo(function ScenarioSwitch({
  active,
  irrs,
  onChange,
}: {
  active: number;
  irrs: number[];
  onChange: (s: number) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Scenario" className="flex rounded-md border border-line bg-ground/60 p-0.5">
      {SCENARIOS.map((name, s) => {
        const on = s === active;
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={`${name} case, IRR ${fmtPct(irrs[s])}`}
            onClick={() => onChange(s)}
            className={cn(
              "flex h-6 items-center gap-1.5 rounded-sm px-2 text-xs transition-[background-color,color] duration-(--dur-micro)",
              on ? "bg-raised text-ink" : "text-ink-muted hover:bg-raised/60 hover:text-ink",
            )}
          >
            <span className={on ? "font-medium" : undefined}>{name}</span>
            <span className="fig">{fmtPct(irrs[s])}</span>
          </button>
        );
      })}
    </div>
  );
});
