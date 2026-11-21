"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { MotionConfig, motion } from "framer-motion";
import { CASES } from "@/lib/lbo/cases";
import { BASE_CASE } from "@/lib/lbo/defaults";
import { runModel, scenarioIndex } from "@/lib/lbo/engine";
import { entryGrid, leverageGrid } from "@/lib/lbo/sensitivity";
import type { Assumptions } from "@/lib/lbo/types";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AssumptionsRail } from "./assumptions";
import { CaseMenu } from "./case-menu";
import { CaseNotes } from "./case-notes";
import { ScenarioSwitch } from "./scenario-switch";
import { ExportMenu } from "./export-menu";
import { Overview } from "./overview";
import { ReturnsView } from "./returns";
import { SensitivityView } from "./sensitivity-view";
import { Headline, TieOut } from "./status";
import { BalanceSheet, CashFlow, DebtSchedule, IncomeStatement, SourcesUsesView } from "./views";

const VIEWS = [
  { id: "overview", label: "Overview" },
  { id: "su", label: "Sources and uses" },
  { id: "is", label: "Income statement" },
  { id: "cf", label: "Cash flow" },
  { id: "bs", label: "Balance sheet" },
  { id: "debt", label: "Debt schedule" },
  { id: "returns", label: "Returns" },
  { id: "sens", label: "Sensitivity" },
  { id: "case", label: "Case notes" },
] as const;
type ViewId = (typeof VIEWS)[number]["id"];
const isView = (v: string | null): v is ViewId => VIEWS.some((x) => x.id === v);

const STORAGE_KEY = "lbo-engine.assumptions.v1";
const CASE_KEY = "lbo-engine.case.v1";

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
  const [view, setView] = useState<ViewId>("overview");
  const [loaded, setLoaded] = useState(false);
  const [undo, setUndo] = useState<{ a: Assumptions; caseId: string | null } | null>(null);
  const [caseId, setCaseId] = useState<string | null>(null);

  // Saved assumptions and the open tab are read after hydration, so the server and client agree on first paint.
  useEffect(() => {
    const saved = restore(window.localStorage.getItem(STORAGE_KEY));
    const v = new URLSearchParams(window.location.search).get("view");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from browser storage
    if (saved) setA(saved);
    if (isView(v)) setView(v);
    const savedCase = window.localStorage.getItem(CASE_KEY);
    if (savedCase && CASES.some((c) => c.id === savedCase)) setCaseId(savedCase);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const t = window.setTimeout(() => {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(a));
        if (caseId) window.localStorage.setItem(CASE_KEY, caseId);
        else window.localStorage.removeItem(CASE_KEY);
      } catch {
        // Storage can be unavailable (private mode); the model still works without it.
      }
    }, 250);
    return () => window.clearTimeout(t);
  }, [a, caseId, loaded]);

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

  // All three cases are solved on every change so their returns can sit side by side.
  const active = scenarioIndex(a);
  const scenarioIrrs = useMemo(
    () => [0, 1, 2].map((s) => (s === active ? model : runModel({ ...a, scenario: s })).exit.irr),
    [a, active, model],
  );

  const study = useMemo(() => CASES.find((c) => c.id === caseId) ?? null, [caseId]);
  // The scenario toggle is a view of the case, not an edit to it.
  const caseEdited = useMemo(
    () => !!study && JSON.stringify({ ...a, scenario: 0 }) !== JSON.stringify({ ...study.assumptions, scenario: 0 }),
    [a, study],
  );

  const replaceAll = (next: Assumptions, nextCase: string | null) => {
    setUndo({ a, caseId });
    setA(next);
    setCaseId(nextCase);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-dvh flex-col lg:h-dvh">
        <header className="flex min-h-13 flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line px-5 py-2">
          <h1 className="text-sm font-semibold text-ink">LBO engine</h1>
          <span aria-hidden className="h-4 w-px bg-line-strong" />
          <input
            aria-label="Deal name"
            value={a.dealName}
            maxLength={40}
            onChange={(e) => set({ dealName: e.target.value })}
            className="h-7 w-44 rounded-md border border-transparent bg-transparent px-1.5 text-sm text-entry hover:border-line focus:border-entry focus:bg-entry-soft focus:outline-none"
          />
          <span className="hidden text-xs text-ink-faint xl:inline">$ millions, five-year projection</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <ScenarioSwitch active={active} irrs={scenarioIrrs} onChange={(s) => setA((prev) => ({ ...prev, scenario: s }))} />
            {undo ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setA(undo.a);
                  setCaseId(undo.caseId);
                  setUndo(null);
                }}
              >
                Undo
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                disabled={pristine}
                onClick={() => replaceAll(BASE_CASE, null)}
              >
                Reset
              </Button>
            )}
            <CaseMenu cases={CASES} activeId={caseId} onPick={(c) => replaceAll(c.assumptions, c.id)} />
            <ExportMenu a={a} />
          </div>
        </header>

        <Headline m={model} />

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          <aside
            aria-label="Assumptions"
            className="border-b border-line p-2.5 lg:w-[25rem] lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0"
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
              <TabsContent value={view} className="min-h-0 overflow-auto lg:flex-1" tabIndex={-1}>
                <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.12 }}>
                  {view === "overview" && <Overview m={model} />}
                  {view === "su" && <SourcesUsesView m={model} />}
                  {view === "is" && <IncomeStatement m={model} />}
                  {view === "cf" && <CashFlow m={model} />}
                  {view === "bs" && <BalanceSheet m={model} />}
                  {view === "debt" && <DebtSchedule m={model} />}
                  {view === "returns" && <ReturnsView m={model} />}
                  {view === "sens" && grids && (
                    <SensitivityView entry={grids.entry} leverage={grids.leverage} hurdle={deferred.hurdleIrr} years={deferred.exitYear} />
                  )}
                  {view === "case" && <CaseNotes study={study} edited={caseEdited} />}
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
