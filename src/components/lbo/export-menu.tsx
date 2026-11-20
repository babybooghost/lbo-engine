"use client";

import { useState } from "react";
import { Download, LoaderCircle } from "lucide-react";
import type { Assumptions } from "@/lib/lbo/types";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";

type State =
  | { s: "idle" }
  | { s: "working" }
  | { s: "done"; file: string }
  | { s: "error"; message: string };

export function ExportMenu({ a }: { a: Assumptions }) {
  const [live, setLive] = useState(true);
  const [state, setState] = useState<State>({ s: "idle" });

  const run = async () => {
    setState({ s: "working" });
    try {
      const { downloadXlsx } = await import("@/lib/export/xlsx");
      const file = await downloadXlsx(a, { liveDataTables: live });
      setState({ s: "done", file });
    } catch (e) {
      setState({ s: "error", message: e instanceof Error ? e.message : "Unknown error" });
    }
  };

  return (
    <Popover onOpenChange={(open) => open && setState({ s: "idle" })}>
      <PopoverTrigger asChild>
        <Button size="sm" className="bg-ink text-ground hover:bg-ink/85">
          <Download data-icon="inline-start" />
          Export to Excel
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 gap-3 border border-line p-3">
        <div>
          <h2 className="text-sm font-medium text-ink">Excel model</h2>
          <p className="mt-1 text-xs text-ink-muted">
            Eight linked sheets built from live formulas. Inputs are blue, formulas black, links to other sheets
            green. Change an input in Excel and the whole model recalculates.
          </p>
        </div>
        <label className="flex items-start justify-between gap-3 text-xs text-ink-muted">
          <span>
            Live sensitivity tables
            <span className="block text-2xs text-ink-faint">
              Excel data tables that recalculate. Turn off to write the grids as plain values.
            </span>
          </span>
          <Switch checked={live} onCheckedChange={setLive} aria-label="Live sensitivity tables" />
        </label>
        <Button size="sm" onClick={run} disabled={state.s === "working"} className="bg-ink text-ground hover:bg-ink/85">
          {state.s === "working" ? <LoaderCircle data-icon="inline-start" className="animate-spin" /> : <Download data-icon="inline-start" />}
          {state.s === "working" ? "Building workbook" : "Download .xlsx"}
        </Button>
        <p role="status" aria-live="polite" className="min-h-4 text-xs">
          {state.s === "done" ? <span className="text-pos">Saved {state.file}</span> : null}
          {state.s === "error" ? (
            <span className="text-neg">The export failed: {state.message}. Nothing was downloaded; try again.</span>
          ) : null}
          {state.s === "idle" ? (
            <span className="text-ink-faint">Interest is circular, so the file opens with iterative calculation on.</span>
          ) : null}
        </p>
      </PopoverContent>
    </Popover>
  );
}
