import { runModel, sourcesAndUses } from "./engine";
import type { Assumptions } from "./types";

export interface Grid {
  id: "entry" | "leverage";
  title: string;
  rowLabel: string;
  colLabel: string;
  rows: number[]; // axis values
  cols: number[];
  irr: number[][]; // [row][col], NaN when equity is wiped out
  moic: number[][];
  baseRow: number;
  baseCol: number;
  /** Which assumption the column axis flexes: the exit EBITDA multiple, or the FCF multiple when the exit is valued on FCF alone. */
  colKey: "exitMultiple" | "fcfMultiple";
}

export const STEPS = [-3, -2, -1, 0, 1, 2, 3];
export const ENTRY_STEP = 0.5;
export const EXIT_STEP = 0.5;
export const FCF_STEP = 1;
export const LEVERAGE_STEP = 0.5;

const round = (n: number) => Math.round(n * 1000) / 1000;

export function exitAxis(a: Assumptions) {
  const colKey: Grid["colKey"] = a.exitEbitdaWeight > 0 ? "exitMultiple" : "fcfMultiple";
  const step = colKey === "exitMultiple" ? EXIT_STEP : FCF_STEP;
  const cols = STEPS.map((s) => round(a[colKey] + s * step));
  return { colKey, cols, colLabel: colKey === "exitMultiple" ? "Exit EV / EBITDA" : "Exit EV / FCF" };
}

export function entryGrid(a: Assumptions): Grid {
  const { colKey, cols, colLabel } = exitAxis(a);
  const rows = STEPS.map((s) => round(a.entryMultiple + s * ENTRY_STEP));
  const irr: number[][] = [];
  const moic: number[][] = [];
  for (const r of rows) {
    const ir: number[] = [];
    const mr: number[] = [];
    for (const c of cols) {
      const m = runModel({ ...a, entryMultiple: r, [colKey]: c });
      ir.push(m.exit.irr);
      mr.push(m.exit.moic);
    }
    irr.push(ir);
    moic.push(mr);
  }
  return {
    id: "entry",
    title: "Entry multiple against exit multiple",
    rowLabel: "Entry EV / EBITDA",
    colLabel,
    rows,
    cols,
    irr,
    moic,
    baseRow: 3,
    baseCol: 3,
    colKey,
  };
}

export function leverageGrid(a: Assumptions): Grid {
  const { colKey, cols, colLabel } = exitAxis(a);
  const base = sourcesAndUses(a).leverage;
  // Row axis is total leverage at close; each row shifts the pro-rata leverage adjustment.
  const adjs = STEPS.map((s) => round(a.leverageAdj + s * LEVERAGE_STEP));
  const rows = STEPS.map((s) => round(base + s * LEVERAGE_STEP));
  const irr: number[][] = [];
  const moic: number[][] = [];
  for (const adj of adjs) {
    const ir: number[] = [];
    const mr: number[] = [];
    for (const c of cols) {
      const m = runModel({ ...a, leverageAdj: adj, [colKey]: c });
      const dead = m.su.sponsorEquity <= 0 || m.su.totalDebt < 0;
      ir.push(dead ? NaN : m.exit.irr);
      mr.push(dead ? NaN : m.exit.moic);
    }
    irr.push(ir);
    moic.push(mr);
  }
  return {
    id: "leverage",
    title: "Leverage against exit multiple",
    rowLabel: "Total debt / EBITDA at close",
    colLabel,
    rows,
    cols,
    irr,
    moic,
    baseRow: 3,
    baseCol: 3,
    colKey,
  };
}

/** The leverage adjustments behind each row of the leverage grid (what the Excel data table substitutes). */
export function leverageAdjAxis(a: Assumptions) {
  return STEPS.map((s) => round(a.leverageAdj + s * LEVERAGE_STEP));
}
