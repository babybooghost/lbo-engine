"use client";

import { memo, useState } from "react";
import type { Grid } from "@/lib/lbo/sensitivity";
import { fmtMult, fmtPct } from "@/lib/lbo/format";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Segmented } from "./fields";

type Metric = "irr" | "moic";

/** Maps a value to -1..1 around the pivot: 0 is the hurdle, the poles are one span away. */
const heat = (v: number, pivot: number, span: number) =>
  Number.isFinite(v) ? Math.max(-1, Math.min(1, (v - pivot) / span)) : -1;

function heatStyle(t: number) {
  const pole = t >= 0 ? "var(--color-heat-pos)" : "var(--color-heat-neg)";
  const pct = Math.round(Math.abs(t) * 52);
  return { backgroundColor: `color-mix(in oklab, ${pole} ${pct}%, var(--color-heat-mid))` };
}

function Heatmap({ g, metric, pivot, span }: { g: Grid; metric: Metric; pivot: number; span: number }) {
  const show = (v: number) => (metric === "irr" ? fmtPct(v) : fmtMult(v, 2));
  return (
    <figure className="min-w-0 rounded-lg border border-line bg-panel">
      <figcaption className="border-b border-line px-3 py-2">
        <div className="text-sm font-medium text-ink">{g.title}</div>
        <div className="text-xs text-ink-muted">
          {g.rowLabel} down, {g.colLabel} across
        </div>
      </figcaption>
      <div className="overflow-x-auto p-2">
        <table className="w-full border-separate border-spacing-0.5 text-xs">
          <caption className="sr-only">
            {metric === "irr" ? "Sponsor IRR" : "Multiple on invested capital"}: {g.title}
          </caption>
          <thead>
            <tr>
              <td />
              {g.cols.map((c, j) => (
                <th
                  key={j}
                  scope="col"
                  className={cn("fig h-7 px-2 text-right font-normal", j === g.baseCol ? "text-ink" : "text-ink-muted")}
                >
                  {fmtMult(c)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {g.rows.map((r, i) => (
              <tr key={i}>
                <th
                  scope="row"
                  className={cn("fig h-8 px-2 text-right font-normal whitespace-nowrap", i === g.baseRow ? "text-ink" : "text-ink-muted")}
                >
                  {fmtMult(r, g.id === "leverage" ? 2 : 1)}
                </th>
                {g.cols.map((c, j) => {
                  const v = g[metric][i][j];
                  const base = i === g.baseRow && j === g.baseCol;
                  return (
                    <td key={j} className="p-0">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div
                            tabIndex={0}
                            style={heatStyle(heat(v, pivot, span))}
                            className={cn(
                              "fig flex h-8 min-w-16 items-center justify-end rounded-sm px-2 text-ink transition-[background-color] duration-(--dur-short)",
                              base && "outline-2 -outline-offset-2 outline-ink font-medium",
                            )}
                          >
                            {show(v)}
                          </div>
                        </TooltipTrigger>
                        <TooltipContent>
                          <span className="fig">
                            {g.rowLabel} {fmtMult(r, g.id === "leverage" ? 2 : 1)}, exit {fmtMult(c)}: IRR {fmtPct(g.irr[i][j])}, MoIC{" "}
                            {fmtMult(g.moic[i][j], 2)}
                            {base ? " (base case)" : ""}
                          </span>
                        </TooltipContent>
                      </Tooltip>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export const SensitivityView = memo(function SensitivityView({
  entry,
  leverage,
  hurdle,
  years,
}: {
  entry: Grid;
  leverage: Grid;
  hurdle: number;
  years: number;
}) {
  const [metric, setMetric] = useState<Metric>("irr");
  const pivot = metric === "irr" ? hurdle : Math.pow(1 + hurdle, years);
  const span = metric === "irr" ? 0.15 : Math.max(pivot - 1, 0.5);
  return (
    <div className="space-y-3 p-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="w-56">
          <Segmented
            label="Show"
            value={metric}
            onChange={setMetric}
            options={[
              { value: "irr", label: "IRR" },
              { value: "moic", label: "MoIC" },
            ]}
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-ink-muted" aria-hidden>
          <span>Below hurdle</span>
          <span className="flex h-2.5 overflow-hidden rounded-sm">
            {[-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((t) => (
              <span key={t} className="w-5" style={heatStyle(t)} />
            ))}
          </span>
          <span>
            Above. Midpoint is the hurdle, <span className="fig text-ink">{metric === "irr" ? fmtPct(pivot, 0) : fmtMult(pivot, 2)}</span>
          </span>
        </div>
      </div>
      <div className="grid gap-3 2xl:grid-cols-2">
        <Heatmap g={entry} metric={metric} pivot={pivot} span={span} />
        <Heatmap g={leverage} metric={metric} pivot={pivot} span={span} />
      </div>
      <p className="text-xs text-ink-muted">
        The outlined cell is the base case. Each cell reruns the full model, debt schedule and circular interest
        included. Leverage rows scale every tranche pro rata and let sponsor equity absorb the difference.
      </p>
    </div>
  );
});
