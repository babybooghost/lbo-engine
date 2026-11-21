import { memo } from "react";
import { cn } from "@/lib/utils";
import { fmt, type Fmt } from "@/lib/lbo/format";

export type Row =
  | { kind: "section"; label: string }
  | {
      kind?: "row";
      label: string;
      values: (number | null)[];
      fmt?: Fmt;
      style?: "normal" | "total" | "memo";
      /** sign: green when positive, red when negative. check: green at zero, red otherwise. */
      tone?: "sign" | "check";
      indent?: boolean;
    };

function toneClass(v: number, tone: "sign" | "check" | undefined) {
  if (tone === "check") return Math.abs(v) < 1e-6 ? "text-pos" : "text-neg";
  if (tone === "sign") return v > 1e-9 ? "text-pos" : v < -1e-9 ? "text-neg" : "";
  return v < -1e-9 ? "text-ink" : "";
}

/**
 * A compact financial table. The header row sticks to the top of its scroll container and the
 * label column stays pinned while the year columns scroll sideways.
 */
export const StatementTable = memo(function StatementTable({
  caption,
  columns,
  rows,
  highlight,
  labelHeader = "$ millions",
}: {
  caption: string;
  columns: string[];
  rows: Row[];
  /** Index of a column to mark, for example the chosen exit year. */
  highlight?: number;
  labelHeader?: string;
}) {
  return (
    <table className="ledger text-xs">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>
          <th scope="col" className="h-9 min-w-40 px-3.5 text-left font-normal text-ink-muted sm:min-w-60">
            {labelHeader}
          </th>
          {columns.map((c, i) => (
            <th
              key={c}
              scope="col"
              className={cn(
                "h-9 min-w-24 px-3.5 text-right font-medium text-ink-muted",
                highlight === i && "text-entry",
              )}
            >
              {c}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, n) => {
          if (r.kind === "section") {
            return (
              <tr key={`s-${r.label}-${n}`}>
                <th
                  scope="row"
                  colSpan={1}
                  className="h-10 px-3.5 pt-3 text-left align-bottom text-xs font-semibold text-ink"
                >
                  {r.label}
                </th>
                <td colSpan={columns.length} />
              </tr>
            );
          }
          const total = r.style === "total";
          const memo_ = r.style === "memo";
          return (
            <tr key={`${r.label}-${n}`}>
              <th
                scope="row"
                className={cn(
                  "h-8 max-w-44 px-3.5 text-left font-normal sm:max-w-none sm:whitespace-nowrap",
                  r.indent && "pl-6",
                  total ? "border-t border-line-strong font-medium text-ink" : "text-ink/85",
                  memo_ && "text-ink-muted",
                )}
              >
                {r.label}
              </th>
              {r.values.map((v, i) => (
                <td
                  key={i}
                  className={cn(
                    "fig h-8 px-3.5 text-right whitespace-nowrap",
                    total ? "border-t border-line-strong font-medium text-ink" : "text-ink/90",
                    memo_ && "text-ink-muted",
                    highlight === i && "bg-entry-soft",
                    v !== null && toneClass(v, r.tone),
                  )}
                >
                  {v === null ? "" : fmt(v, r.fmt ?? "money")}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
});
