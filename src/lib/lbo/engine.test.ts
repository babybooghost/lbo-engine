import { describe, expect, it } from "vitest";
import { BASE_CASE } from "./defaults";
import { MAX_ITERATIONS, runModel } from "./engine";
import { entryGrid, leverageGrid } from "./sensitivity";
import type { Assumptions, PerYear } from "./types";

const with_ = (o: Partial<Assumptions>): Assumptions => ({ ...BASE_CASE, ...o });

/** Deterministic pseudo-random generator so the fuzz cases are reproducible. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function randomCase(r: () => number): Assumptions {
  const u = (lo: number, hi: number) => lo + (hi - lo) * r();
  const py = (lo: number, hi: number) => [u(lo, hi), u(lo, hi), u(lo, hi), u(lo, hi), u(lo, hi)] as PerYear;
  return with_({
    ltmRevenue: u(100, 2000),
    ltmEbitda: u(10, 400),
    entryMultiple: u(5, 16),
    existingNetDebt: u(0, 300),
    minCash: u(0, 50),
    rolloverEquity: u(0, 100),
    revCommitment: u(0, 200),
    revDrawTurns: u(0, 0.3),
    tlaTurns: u(0, 3),
    tlbTurns: u(0, 4),
    notesTurns: u(0, 3),
    tlaAmortPct: u(0, 0.25),
    tlaMaturity: Math.round(u(3, 8)),
    tlbMaturity: Math.round(u(4, 9)),
    notesMaturity: Math.round(u(4, 10)),
    sweepPct: u(0, 1),
    growth: py(-0.15, 0.2),
    cogsPct: py(0.3, 0.75),
    opexPct: py(0.1, 0.35),
    capexPct: py(0.01, 0.1),
    taxRate: u(0, 0.4),
    dso: u(20, 90),
    dio: u(20, 120),
    dpo: u(20, 90),
    circ: r() > 0.25,
    exitYear: Math.round(u(1, 5)),
    exitEbitdaWeight: [1, 0.5, 0][Math.floor(u(0, 3))],
  });
}

describe("sources and uses", () => {
  it("balances to zero in the base case", () => {
    const m = runModel(BASE_CASE);
    expect(m.su.variance).toBe(0);
    expect(m.su.ev).toBe(1000);
    expect(m.su.totalDebt).toBe(550);
    // 1000 EV + 20 advisory fees + 13.75 financing fees + 15 cash - 550 debt - 40 rollover
    expect(m.su.sponsorEquity).toBeCloseTo(458.75, 10);
    expect(m.su.equityPurchasePrice).toBe(780);
  });

  it("flags a negative equity plug", () => {
    const m = runModel(with_({ tlbTurns: 9 }));
    expect(m.checks.find((c) => c.id === "eq")?.level).toBe("fail");
  });
});

describe("three-statement integrity", () => {
  it("balances the balance sheet at close and in every projection year", () => {
    const m = runModel(BASE_CASE);
    for (const p of m.periods) expect(Math.abs(p.balanceCheck)).toBeLessThan(1e-8);
  });

  it("ties cash flow to the balance sheet and net income to retained earnings", () => {
    const m = runModel(BASE_CASE);
    for (let t = 1; t <= 5; t++) {
      const p = m.periods[t];
      const q = m.periods[t - 1];
      expect(p.cash).toBeCloseTo(q.cash + p.cfo + p.cfi + p.cff, 9);
      expect(p.retainedEarnings).toBeCloseTo(q.retainedEarnings + p.netIncome, 9);
      expect(p.ppe).toBeCloseTo(q.ppe + p.capex - p.depreciation, 9);
      expect(p.totalDebt).toBeCloseTo(q.totalDebt + p.cff, 9);
    }
  });

  it("holds every invariant across 2,000 randomised cases without crashing", () => {
    const r = rng(20261120);
    let unconverged = 0;
    for (let n = 0; n < 2000; n++) {
      const a = randomCase(r);
      const m = runModel(a);
      expect(Math.abs(m.su.variance)).toBeLessThan(1e-6);
      for (const p of m.periods) {
        expect(Number.isFinite(p.cash)).toBe(true);
        expect(Math.abs(p.balanceCheck)).toBeLessThan(1e-6);
        expect(p.iterations).toBeLessThanOrEqual(MAX_ITERATIONS);
        expect(p.revolver).toBeGreaterThanOrEqual(-1e-9);
        expect(p.revolver).toBeLessThanOrEqual(Math.max(a.revCommitment, m.su.revolver) + 1e-9);
        expect(p.tla).toBeGreaterThanOrEqual(-1e-9);
        expect(p.tlb).toBeGreaterThanOrEqual(-1e-9);
      }
      if (!m.converged) unconverged++;
    }
    expect(unconverged).toBe(0);
  });
});

describe("debt schedule", () => {
  it("keeps cash at the minimum while sweepable debt remains", () => {
    const m = runModel(BASE_CASE);
    for (const p of m.periods.slice(1)) {
      if (p.tla + p.tlb > 1e-9) expect(p.cash).toBeCloseTo(BASE_CASE.minCash, 8);
    }
  });

  it("pays term loan A before term loan B", () => {
    const m = runModel(BASE_CASE);
    for (const p of m.periods.slice(1)) {
      if (p.tlbSweep > 1e-9) expect(p.tla).toBeLessThan(1e-9);
    }
  });

  it("pays only scheduled amortisation when the sweep is switched off", () => {
    const m = runModel(with_({ sweepPct: 0 }));
    const p = m.periods[1];
    expect(p.tlaSweep).toBe(0);
    expect(p.tlaMand).toBeCloseTo(15, 10);
    expect(p.tlbMand).toBeCloseTo(2.5, 10);
    expect(p.cash).toBeGreaterThan(BASE_CASE.minCash);
  });

  it("draws the revolver to defend minimum cash, then repays it first", () => {
    const m = runModel(
      with_({ growth: [-0.3, 0.25, 0.1, 0.05, 0.05], cogsPct: [0.62, 0.55, 0.55, 0.55, 0.55] }),
    );
    expect(m.periods[1].revDraw).toBeGreaterThan(0);
    expect(m.periods[1].cash).toBeCloseTo(BASE_CASE.minCash, 8);
    const repay = m.periods.slice(2).find((p) => p.revRepay > 0);
    expect(repay).toBeDefined();
  });

  it("flags a funding shortfall when the revolver is exhausted", () => {
    const m = runModel(with_({ revCommitment: 5, growth: [-0.4, -0.1, 0, 0, 0] }));
    expect(m.periods.some((p) => p.fundingShortfall > 0)).toBe(true);
    expect(m.checks.find((c) => c.id === "liq")?.level).toBe("fail");
    for (const p of m.periods) expect(Math.abs(p.balanceCheck)).toBeLessThan(1e-8);
  });

  it("repays a tranche in full at maturity", () => {
    const m = runModel(with_({ tlaMaturity: 3, sweepPct: 0 }));
    expect(m.periods[3].tla).toBeCloseTo(0, 9);
    expect(m.periods[3].tlaMand).toBeCloseTo(150 - 2 * 15, 9);
  });
});

describe("circularity", () => {
  it("converges well inside the iteration cap", () => {
    const m = runModel(BASE_CASE);
    expect(m.converged).toBe(true);
    expect(m.maxIterations).toBeLessThan(25);
    expect(m.maxResidual).toBeLessThan(1e-9);
  });

  it("charges interest on the average balance when on and the opening balance when off", () => {
    const on = runModel(BASE_CASE).periods;
    const off = runModel(with_({ circ: false })).periods;
    const rate = Math.max(BASE_CASE.sofr[0], BASE_CASE.sofrFloor) + BASE_CASE.tlaSpread;
    expect(on[1].intTla).toBeCloseTo((rate * (on[0].tla + on[1].tla)) / 2, 9);
    expect(off[1].intTla).toBeCloseTo(rate * off[0].tla, 12);
    expect(off[1].iterations).toBeLessThanOrEqual(2);
  });

  it("survives degenerate inputs", () => {
    for (const o of [
      { ltmEbitda: 0 },
      { ltmRevenue: 0 },
      { daysInYear: 365, taxRate: 0.99, sofr: [5, 5, 5, 5, 5] as PerYear },
      { tlaTurns: 0, tlbTurns: 0, notesTurns: 0, revDrawTurns: 0 },
      { existingLife: 0, newLife: 0, intangibleLife: 0, finFeeLife: 0 },
    ]) {
      const m = runModel(with_(o));
      for (const p of m.periods) {
        expect(p.iterations).toBeLessThanOrEqual(MAX_ITERATIONS);
        expect(Number.isFinite(p.totalAssets)).toBe(true);
      }
    }
  });
});

describe("returns", () => {
  it("matches IRR to MoIC over the holding period", () => {
    const m = runModel(BASE_CASE);
    expect(m.exit.year).toBe(5);
    expect(m.exit.moic).toBeCloseTo(m.exit.equity / m.su.totalEquity, 12);
    expect(Math.pow(1 + m.exit.irr, 5)).toBeCloseTo(m.exit.moic, 10);
    expect(m.exit.irr).toBeGreaterThan(0.1);
    expect(m.exit.irr).toBeLessThan(0.4);
  });

  it("reconciles the value bridge to exit equity", () => {
    for (const o of [{}, { exitEbitdaWeight: 0 }, { exitEbitdaWeight: 0.5, exitYear: 3 }]) {
      const b = runModel(with_(o)).bridge;
      expect(b.entryEquity + b.ebitdaGrowth + b.multipleExpansion + b.debtPaydown + b.fees).toBeCloseTo(
        b.exitEquity,
        8,
      );
    }
  });

  it("values the exit on the FCF multiple when the weight is zero", () => {
    const m = runModel(with_({ exitEbitdaWeight: 0 }));
    expect(m.exit.ev).toBeCloseTo(m.exit.fcff * BASE_CASE.fcfMultiple, 10);
  });
});

describe("sensitivity", () => {
  it("centres both grids on the base case and moves in the right direction", () => {
    const base = runModel(BASE_CASE).exit.irr;
    const e = entryGrid(BASE_CASE);
    const l = leverageGrid(BASE_CASE);
    expect(e.irr[e.baseRow][e.baseCol]).toBeCloseTo(base, 12);
    expect(l.irr[l.baseRow][l.baseCol]).toBeCloseTo(base, 12);
    // Paying less and selling for more both raise returns.
    expect(e.irr[0][3]).toBeGreaterThan(e.irr[6][3]);
    expect(e.irr[3][6]).toBeGreaterThan(e.irr[3][0]);
    // More leverage raises returns in a case that already clears its cost of debt.
    expect(l.irr[6][3]).toBeGreaterThan(l.irr[0][3]);
    expect(l.rows[3]).toBeCloseTo(5.5, 10);
  });

  it("runs both grids fast enough to recompute on every keystroke", () => {
    const t0 = performance.now();
    for (let n = 0; n < 20; n++) {
      entryGrid(BASE_CASE);
      leverageGrid(BASE_CASE);
    }
    const perRender = (performance.now() - t0) / 20;
    expect(perRender).toBeLessThan(8);
  });
});
