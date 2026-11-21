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
    notesPikPct: r() > 0.6 ? u(0, 1) : 0,
    nol0: r() > 0.7 ? u(0, 80) : 0,
    scenario: Math.floor(u(0, 3)),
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
      expect(p.totalDebt).toBeCloseTo(q.totalDebt + p.cff + p.pikInterest, 9);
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
    expect(m.periods.some((p) => p.cash < 0)).toBe(true);
    expect(m.checks.find((c) => c.id === "liq")?.level).toBe("fail");
    // Dipping below the minimum while cash stays positive is a warning, not a failure.
    const dip = runModel(with_({ revCommitment: 0, minCash: 200, sweepPct: 0, growth: [-0.3, 0.2, 0.1, 0.05, 0.05], cogsPct: [0.66, 0.55, 0.55, 0.55, 0.55] }));
    expect(dip.periods.some((p) => p.fundingShortfall > 0)).toBe(true);
    expect(dip.periods.every((p) => p.cash >= 0)).toBe(true);
    expect(dip.checks.find((c) => c.id === "liq")?.level).toBe("warn");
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

describe("tax losses", () => {
  it("banks a loss and uses it before paying tax", () => {
    const m = runModel(with_({ growth: [-0.25, 0.05, 0.3, 0.2, 0.1], cogsPct: [0.66, 0.6, 0.54, 0.52, 0.52] }));
    const p = m.periods;
    expect(p[1].ebt).toBeLessThan(0);
    expect(p[1].taxes).toBe(0);
    expect(p[1].nol).toBeCloseTo(-p[1].ebt, 10);
    const firstProfit = p.slice(2).find((x) => x.ebt > 0)!;
    expect(firstProfit.nolUsed).toBeGreaterThan(0);
    expect(firstProfit.taxes).toBeCloseTo((firstProfit.ebt - firstProfit.nolUsed) * BASE_CASE.taxRate, 10);
    for (let t = 1; t <= 5; t++) expect(p[t].nol).toBeCloseTo(p[t - 1].nol + p[t].nolAdded - p[t].nolUsed, 10);
    for (const x of p) expect(x.nol).toBeGreaterThanOrEqual(0);
  });

  it("shelters profits with losses brought forward at close", () => {
    const withNol = runModel(with_({ nol0: 50 })).periods[1];
    const without = runModel(BASE_CASE).periods[1];
    expect(withNol.taxes).toBeLessThan(without.taxes);
    expect(withNol.nolUsed).toBeCloseTo(Math.min(50, withNol.ebt), 10);
  });
});

describe("paid-in-kind notes", () => {
  it("adds unpaid interest to principal and keeps it out of cash interest", () => {
    const m = runModel(with_({ notesPikPct: 1, notesCoupon: 0.12 }));
    const p = m.periods;
    expect(p[1].intNotes).toBe(0);
    expect(p[1].pikInterest).toBeGreaterThan(0);
    for (let t = 1; t <= 5; t++) expect(p[t].notes).toBeCloseTo(p[t - 1].notes + p[t].pikInterest, 9);
    // Average-balance accrual: balance grows by r*(beg+end)/2, so end = beg*(1+r/2)/(1-r/2).
    expect(p[1].notes).toBeCloseTo((150 * (1 + 0.06)) / (1 - 0.06), 8);
    for (const x of p) expect(Math.abs(x.balanceCheck)).toBeLessThan(1e-8);
  });

  it("repays principal and the final year's accrual at maturity", () => {
    const p = runModel(with_({ notesPikPct: 0.5, notesMaturity: 3 })).periods;
    expect(p[3].notes).toBeCloseTo(0, 9);
    expect(p[3].notesRepay).toBeCloseTo(p[2].notes + p[3].pikInterest, 9);
  });
});

describe("scenarios", () => {
  it("leaves the base case untouched and orders the three cases", () => {
    const base = runModel(with_({ scenario: 0 }));
    const up = runModel(with_({ scenario: 1 }));
    const down = runModel(with_({ scenario: 2 }));
    expect(base.exit.irr).toBeCloseTo(runModel(BASE_CASE).exit.irr, 12);
    expect(up.exit.irr).toBeGreaterThan(base.exit.irr);
    expect(down.exit.irr).toBeLessThan(base.exit.irr);
    expect(down.periods[1].revenue).toBeCloseTo(500 * (1 + 0.08 - 0.05), 10);
    expect(down.periods[1].ebitda / down.periods[1].revenue).toBeCloseTo(1 - 0.55 - 0.25 - 0.02, 10);
    expect(down.periods[1].baseRate).toBeCloseTo(0.043 + 0.01, 12);
    for (const m of [up, down]) for (const p of m.periods) expect(Math.abs(p.balanceCheck)).toBeLessThan(1e-8);
  });
});

describe("case library", () => {
  it("loads every case into a model that ties out and converges", async () => {
    const { CASES } = await import("./cases");
    expect(CASES.length).toBeGreaterThanOrEqual(3);
    for (const c of CASES) {
      const m = runModel(c.assumptions);
      expect(Math.abs(m.su.variance), c.id).toBeLessThan(1e-6);
      expect(m.converged, c.id).toBe(true);
      expect(m.su.goodwill, `${c.id} goodwill`).toBeGreaterThan(0);
      for (const p of m.periods) expect(Math.abs(p.balanceCheck), c.id).toBeLessThan(1e-6);
      // Opening receivables should agree with the day-count driver, so year one has no artificial jump.
      const a = c.assumptions;
      expect(Math.abs((a.ltmRevenue * a.dso) / a.daysInYear / a.ar0 - 1), `${c.id} receivable days`).toBeLessThan(0.01);
    }
  });

  it("keeps the illustrative profiles true to their descriptions", async () => {
    const { CASES } = await import("./cases");
    const get = (id: string) => runModel(CASES.find((c) => c.id === id)!.assumptions);
    for (const id of ["saas-carve-out", "legacy-industrial"]) {
      expect(get(id).checks.filter((c) => c.level === "fail"), id).toEqual([]);
    }
    const turn = get("distressed-turnaround");
    expect(turn.periods[1].leveredFcf).toBeLessThan(0);
    expect(turn.periods[1].revDraw).toBeGreaterThan(0);
    expect(turn.periods[1].pikInterest).toBeGreaterThan(0);
    expect(turn.periods.slice(1).some((p) => p.nolUsed > 0)).toBe(true);
    expect(turn.checks.find((c) => c.id === "liq")?.level).not.toBe("fail");
  });
});

describe("filed case studies", () => {
  it("tie to the figures quoted from the filings", async () => {
    const { CASES } = await import("./cases");
    const get = (id: string) => runModel(CASES.find((c) => c.id === id)!.assumptions);

    // Twitter: $44bn of equity bought with $12.5bn of funded debt and the $33.5bn equity commitment.
    const tw = get("twitter-2022-plan");
    expect(tw.su.equityPurchasePrice).toBeCloseTo(44000, 6);
    expect(tw.su.totalDebt).toBeCloseTo(12500, 6);
    expect(tw.su.totalEquity).toBeCloseTo(33500, 6);
    expect(tw.periods[1].revenue).toBeCloseTo(7200, 6);
    expect(tw.periods[1].ebitda).toBeCloseTo(2685, 6);
    expect(tw.periods[5].ebitda).toBeCloseTo(5399, 6);
    expect(tw.periods[1].capex).toBeCloseTo(982, 6);

    // The collapse case runs out of cash, which is the point of it.
    const twr = get("twitter-2022-reported");
    expect(twr.periods[1].revenue).toBeCloseTo(3000, 6);
    expect(twr.periods[1].cashInterest).toBeGreaterThan(twr.periods[1].ebitda);
    expect(twr.checks.find((c) => c.id === "liq")?.level).toBe("fail");

    // Hilton: $20.6bn of debt, about $5.7bn of equity, $10.5bn of goodwill, actual 2008-2012 results.
    const h = get("hilton-2007");
    expect(h.su.totalDebt).toBeCloseTo(20600, 6);
    expect(h.su.totalEquity).toBeCloseTo(5700, 6);
    expect(h.su.goodwill).toBeCloseTo(10500, 6);
    expect(h.periods.slice(1).map((p) => Math.round(p.revenue))).toEqual([8875, 7576, 8068, 8783, 9276]);
    expect(h.periods.slice(3).map((p) => Math.round(p.ebitda))).toEqual([1564, 1753, 1956]);
    expect(h.periods[1].depreciation + h.periods[1].amortization).toBeGreaterThan(560);
    expect(h.periods[1].depreciation + h.periods[1].amortization).toBeLessThan(640);

    // Dell: debt within 1% of the principal reported three months after closing; filed rollover.
    const d = get("dell-2013");
    expect(Math.abs(d.su.totalDebt / 17681 - 1)).toBeLessThan(0.01);
    expect(d.su.rollover).toBe(3440);
    expect(d.periods.slice(1).map((p) => Math.round(p.revenue / 100) / 10)).toEqual([55.8, 55.7, 55.6, 55.6, 55.5]);
    expect(d.periods.slice(1).map((p) => Math.round(p.ebitda / 100) / 10)).toEqual([3.5, 3.6, 3.6, 3.6, 3.6]);
    // The model's balancing equity lands near the $2.1bn to $2.15bn of cash equity in the filings.
    expect(d.su.sponsorEquity).toBeGreaterThan(1900);
    expect(d.su.sponsorEquity).toBeLessThan(2700);

    // Coupa: total uses equal the $8.3bn the proxy says was needed; revenue follows the filed forecast.
    const c = get("coupa-2023");
    expect(c.su.totalUses).toBeCloseTo(8300, 6);
    expect(c.periods.slice(1).map((p) => Math.round(p.revenue))).toEqual([951, 1093, 1253, 1435, 1669]);
  });

  it("gives every filed line a basis, and every cited source a document", async () => {
    const { CASES } = await import("./cases");
    for (const c of CASES.filter((x) => x.kind === "filed")) {
      expect(c.lines.length, c.id).toBeGreaterThan(12);
      const ids = new Set(c.sources.map((s) => s.id));
      for (const l of c.lines) {
        if (l.source) expect(ids.has(l.source), `${c.id}: ${l.item} cites ${l.source}`).toBe(true);
        if (l.basis === "filed" || l.basis === "press") expect(l.source, `${c.id}: ${l.item} needs a source`).toBeTruthy();
      }
      for (const s of c.sources) expect(s.url).toMatch(/^https:\/\//);
    }
  });
});

describe("recent filed case studies", () => {
  it("tie to the figures quoted from the filings", async () => {
    const { CASES } = await import("./cases");
    const get = (id: string) => runModel(CASES.find((c) => c.id === id)!.assumptions);
    const rounded = (m: ReturnType<typeof runModel>, k: "revenue" | "ebitda") => m.periods.slice(1).map((p) => Math.round(p[k]));

    const ea = get("ea-2026");
    expect(ea.su.totalDebt).toBeCloseTo(18000, 6);
    expect(ea.su.totalEquity).toBeCloseTo(36400, 6);
    expect(ea.su.rollover).toBe(5210);
    expect(rounded(ea, "revenue")).toEqual([8250, 10000, 10400, 10820, 11250]);
    expect(rounded(ea, "ebitda")).toEqual([3003, 4200, 4060, 4328, 4500]);

    const h = get("hologic-2026");
    expect(h.su.totalDebt).toBeCloseTo(11500, 6);
    expect(h.su.equityPurchasePrice).toBeCloseTo(17300, 6);
    expect(h.su.totalUses).toBeCloseTo(17900, 6);
    expect(h.su.totalEquity).toBeCloseTo(6400, 6);
    expect(rounded(h, "revenue")).toEqual([4274, 4611, 4920, 5240, 5534]);
    expect(rounded(h, "ebitda")).toEqual([1430, 1575, 1699, 1851, 1973]);

    const s = get("skechers-2025");
    expect(s.su.totalDebt).toBeCloseTo(6394.8, 6);
    expect(s.su.sponsorEquity).toBeCloseTo(3796.4, 6);
    expect(s.su.rollover).toBe(673.3);
    expect(rounded(s, "revenue")).toEqual([9434, 10074, 11022, 12205, 13266]);
    expect(rounded(s, "ebitda")).toEqual([947, 1119, 1292, 1560, 1767]);
    // The PIK notes accrue at 10.75% on $2,200m, so debt rises in year one despite term loan repayments.
    expect(s.periods[1].pikInterest).toBeGreaterThan(230);
    expect(s.periods[1].pikInterest).toBeLessThan(260);

    const w = get("walgreens-2025");
    expect(w.su.totalUses).toBeCloseTo(18825, 0);
    expect(w.su.sponsorEquity).toBeCloseTo(2577.6, 6);
    expect(rounded(w, "ebitda")).toEqual([3710, 3747, 4136, 4442, 4696]);
    // Cash flow before interest follows the filed unlevered free cash flow, less the model's own working-capital swing.
    const ufcf = [1989, 992, 1025, 1296, 1607];
    w.periods.slice(1).forEach((p, i) => expect(p.ebitda - p.capex).toBeCloseTo(ufcf[i], 6));
  });
});
