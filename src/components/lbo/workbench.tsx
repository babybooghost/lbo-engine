"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { BASE_CASE } from "@/lib/lbo/defaults";
import { runModel } from "@/lib/lbo/engine";
import { entryGrid, leverageGrid } from "@/lib/lbo/sensitivity";
import type { Assumptions } from "@/lib/lbo/types";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AssumptionsRail } from "./assumptions";
import { ExportMenu } from "./export-menu";
import { ReturnsView } from "./returns";
import { SensitivityView } from "./sensitivity-view";
import { Headline, TieOut } from "./status";
import { BalanceSheet, CashFlow, DebtSchedule, IncomeStatement, SourcesUsesView } from "./views";

const VIEWS = [
  { id: "su", label: "Sources and uses" },
  { id: "is", label: "Income statement" },
  { id: "cf", label: "Cash flow" },
  { id: "bs", label: "Balance sheet" },
  { id: "debt", label: "Debt schedule" },
  { id: "returns", label: "Returns" },
  { id: "sens", label: "Sensitivity" },
] as const;
type ViewId = (typeof VIEWS)[number]["id"];
const isView = (v: string | null): v is ViewId => VIEWS.some((x) => x.id === v);

const STORAGE_KEY = "lbo-engine.assumptions.v1";

/** Accepts only saved values whose shape still matches the current assumption set. */
function restore(raw: string | null): Assumptions | null {
  if (!raw) return null;
  try {
    const saved = JSON.parse(raw) as Record<string, unknown>;
    const out = { ...BASE_CASE } as Record<string, unknown>;
    for (const [k, base] of Object.entries(BASE_CASE)) {
      const v = saved[k];
      if (Array.isArray(base)) {
        if (Array.isArray(v) && v.length === base.length && v.every((n) => typeof n === "number" && Number.isFinite(n))) out[k] = v;
      } else if (typeof v === typeof base && (typeof v !== "number" || Number.isFinite(v))) {
        out[k] = v;
      }
    }
    return out as unknown as Assumptions;
  } catch {
    return null;
  }
}

export function Workbench() {
  const [a, setA] = useState<Assumptions>(BASE_CASE);
  const [view, setView] = useState<ViewId>("su");
  const [loaded, setLoaded] = useState(false);
  const [undo, setUndo] = useState<Assumptions | null>(null);

  // Saved assumptions and the open tab are read after hydration, so the server and client agree on first paint.
  useEffect(() => {
    const saved = restore(window.localStorage.getItem(STORAGE_KEY));
    const v = new URLSearchParams(window.location.search).get("view");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from browser storage
    if (saved) setA(saved);
    if (isView(v)) setView(v);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const t = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(a));
      } catch {
        // Storage can be unavailable (private mode); the model still works without it.
      }
    }, 250);
    return () => window.clearTimeout(t);
  }, [a, loaded]);

  const set = useCallback((patch: Partial<Assumptions>) => {
    setUndo(null);
    setA((prev) => ({ ...prev, ...patch }));
  }, []);

  const changeView = (v: string) => {
    if (!isView(v)) return;
    setView(v);
    const url = new URL(window.location.href);
    url.searchParams.set("view", v);
    window.history.replaceState(null, "", url);
  };

  const model = useMemo(() => runModel(a), [a]);

  // The grids rerun the model 98 times; they are computed only while visible and never block typing.
  const deferred = useDeferredValue(a);
  const grids = useMemo(
    () => (view === "sens" ? { entry: entryGrid(deferred), leverage: leverageGrid(deferred) } : null),
    [deferred, view],
  );

  const pristine = useMemo(() => JSON.stringify(a) === JSON.stringify(BASE_CASE), [a]);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col lg:h-dvh">
        <header className="flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-b border-line px-4 py-1.5">
          <h1 className="text-sm font-semibold text-ink">LBO engine</h1>
          <span aria-hidden className="h-4 w-px bg-line-strong" />
          <input
            aria-label="Deal name"
            value={a.dealName}
            maxLength={40}
            onChange={(e) => set({ dealName: e.target.value })}
            className="h-7 w-44 rounded-md border border-transparent bg-transparent px-1.5 text-sm text-entry hover:border-line focus:border-entry focus:bg-entry-soft focus:outline-none"
          />
          <span className="hidden text-xs text-ink-faint md:inline">$ millions, five-year projection</span>
          <div className="ml-auto flex items-center gap-2">
            {undo ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setA(undo);
                  setUndo(null);
                }}
              >
                Undo reset
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                disabled={pristine}
                onClick={() => {
                  setUndo(a);
                  setA(BASE_CASE);
                }}
              >
                Reset to base case
              </Button>
            )}
            <ExportMenu a={a} />
          </div>
        </header>

        <Headline m={model} />

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <aside
            aria-label="Assumptions"
            className="border-b border-line p-2 lg:w-[23rem] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0"
          >
            <AssumptionsRail a={a} m={model} set={set} />
          </aside>

          <main className="flex min-h-0 min-w-0 flex-1 flex-col">
            <Tabs value={view} onValueChange={changeView} className="min-h-0 flex-1 gap-0">
              <div className="overflow-x-auto border-b border-line px-2">
                <TabsList variant="line" className="h-10 gap-0">
                  {VIEWS.map((v) => (
                    <TabsTrigger key={v.id} value={v.id} className="h-10 flex-none px-3 text-sm font-normal data-active:font-medium">
                      {v.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </div>
              <TabsContent value={view} className="min-h-0 overflow-auto bg-panel lg:flex-1" tabIndex={-1}>
                <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.12 }}>
                  {view === "su" && <SourcesUsesView m={model} />}
                  {view === "is" && <IncomeStatement m={model} />}
                  {view === "cf" && <CashFlow m={model} />}
                  {view === "bs" && <BalanceSheet m={model} />}
                  {view === "debt" && <DebtSchedule m={model} />}
                  {view === "returns" && <ReturnsView m={model} />}
                  {view === "sens" && grids && (
                    <SensitivityView entry={grids.entry} leverage={grids.leverage} hurdle={deferred.hurdleIrr} years={deferred.exitYear} />
                  )}
                </motion.div>
              </TabsContent>
            </Tabs>
          </main>
        </div>

        <div className="sticky bottom-0 z-10">
          <TieOut checks={model.checks} />
        </div>
      </div>
    </MotionConfig>
  );
}
