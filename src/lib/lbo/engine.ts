import {
  YEARS,
  type Assumptions,
  type Bridge,
  type Check,
  type ExitCase,
  type Model,
  type Period,
  type SourcesUses,
} from "./types";

/** Hard cap on fixed-point passes per year. The loop can never run longer than this. */
export const MAX_ITERATIONS = 100;
export const TOLERANCE = 1e-9;
const BALANCE_TOLERANCE = 1e-6;

const finite = (n: number) => (Number.isFinite(n) ? n : 0);

export function sourcesAndUses(a: Assumptions): SourcesUses {
  const ev = a.ltmEbitda * a.entryMultiple;
  const baseTurns = a.revDrawTurns + a.tlaTurns + a.tlbTurns + a.notesTurns;
  const leverageFactor = baseTurns > 0 ? Math.max(0, (baseTurns + a.leverageAdj) / baseTurns) : 1;

  const revolver = a.revDrawTurns * leverageFactor * a.ltmEbitda;
  const tla = a.tlaTurns * leverageFactor * a.ltmEbitda;
  const tlb = a.tlbTurns * leverageFactor * a.ltmEbitda;
  const notes = a.notesTurns * leverageFactor * a.ltmEbitda;
  const totalDebt = revolver + tla + tlb + notes;

  const refinancedNetDebt = a.existingNetDebt;
  const equityPurchasePrice = ev - refinancedNetDebt;
  const txnFees = ev * a.txnFeePct;
  const finFees = totalDebt * a.finFeePct;
  const cashToBalanceSheet = a.minCash;
  const totalUses = equityPurchasePrice + refinancedNetDebt + txnFees + finFees + cashToBalanceSheet;

  const rollover = a.rolloverEquity;
  const sponsorEquity = totalUses - totalDebt - rollover;
  const totalEquity = rollover + sponsorEquity;
  const totalSources = totalDebt + totalEquity;

  const netIdentifiable = a.ar0 + a.inv0 + a.ppe0 + a.intangibles0 - a.ap0 - a.accrued0;

  return {
    ev,
    equityPurchasePrice,
    refinancedNetDebt,
    txnFees,
    finFees,
    cashToBalanceSheet,
    totalUses,
    revolver,
    tla,
    tlb,
    notes,
    totalDebt,
    rollover,
    sponsorEquity,
    totalEquity,
    totalSources,
    variance: totalSources - totalUses,
    leverage: a.ltmEbitda !== 0 ? totalDebt / a.ltmEbitda : 0,
    equityPct: totalSources !== 0 ? totalEquity / totalSources : 0,
    goodwill: ev - netIdentifiable,
    leverageFactor,
  };
}

function openingPeriod(a: Assumptions, su: SourcesUses): Period {
  const o: Period = { ...emptyPeriod(), year: 0 };

  o.revenue = a.ltmRevenue;
  o.ebitda = a.ltmEbitda;
  o.cash = su.cashToBalanceSheet;
  o.ar = a.ar0;
  o.inventory = a.inv0;
  o.currentAssets = o.cash + o.ar + o.inventory;
  o.ppe = a.ppe0;
  o.goodwill = su.goodwill;
  o.intangibles = a.intangibles0;
  o.finFeesAsset = su.finFees;
  o.totalAssets = o.currentAssets + o.ppe + o.goodwill + o.intangibles + o.finFeesAsset;
  o.ap = a.ap0;
  o.accrued = a.accrued0;
  o.currentLiabilities = o.ap + o.accrued;
  o.revolver = su.revolver;
  o.tla = su.tla;
  o.tlb = su.tlb;
  o.notes = su.notes;
  o.totalDebt = su.totalDebt;
  o.totalLiabilities = o.currentLiabilities + o.totalDebt;
  o.commonEquity = su.totalEquity;
  o.retainedEarnings = -su.txnFees;
  o.totalEquity = o.commonEquity + o.retainedEarnings;
  o.balanceCheck = o.totalAssets - o.totalLiabilities - o.totalEquity;
  o.nol = a.nol0;
  o.leverage = a.ltmEbitda !== 0 ? o.totalDebt / a.ltmEbitda : 0;
  o.netLeverage = a.ltmEbitda !== 0 ? (o.totalDebt - o.cash) / a.ltmEbitda : 0;
  return o;
}

function emptyPeriod(): Period {
  return {
    year: 0,
    revenue: 0, cogs: 0, grossProfit: 0, opex: 0, ebitda: 0, depreciation: 0, amortization: 0, ebit: 0,
    intRevolver: 0, intCommitFee: 0, intTla: 0, intTlb: 0, intNotes: 0, cashInterest: 0, feeAmort: 0,
    pikInterest: 0, intIncome: 0, netInterest: 0, ebt: 0, taxes: 0, netIncome: 0,
    nolAdded: 0, nolUsed: 0, nol: 0,
    dAr: 0, dInv: 0, dAp: 0, dAccrued: 0, dNwc: 0, cfo: 0, capex: 0, cfi: 0, fcff: 0, leveredFcf: 0,
    revDraw: 0, revRepay: 0, tlaMand: 0, tlaSweep: 0, tlbMand: 0, tlbSweep: 0, notesRepay: 0, cff: 0,
    netCashChange: 0, begCash: 0,
    baseRate: 0, cashPreRevolver: 0, excessCash: 0, sweepPool: 0, fundingShortfall: 0,
    cash: 0, ar: 0, inventory: 0, currentAssets: 0, ppe: 0, goodwill: 0, intangibles: 0, finFeesAsset: 0,
    totalAssets: 0, ap: 0, accrued: 0, currentLiabilities: 0, revolver: 0, tla: 0, tlb: 0, notes: 0,
    totalDebt: 0, totalLiabilities: 0, commonEquity: 0, retainedEarnings: 0, totalEquity: 0, balanceCheck: 0,
    leverage: 0, netLeverage: 0, interestCover: 0,
    iterations: 0, residual: 0,
  };
}

/**
 * Projects one year. Interest is charged on average balances, and those balances depend on the
 * cash left after interest, so the year is solved as a bounded fixed-point iteration on the ending
 * balances that feed back into interest: revolver, term loan A, term loan B, cash, and the notes
 * (which grow by their own paid-in-kind interest).
 */
export function scenarioIndex(a: Assumptions) {
  return Math.min(2, Math.max(0, Math.round(a.scenario)));
}

function projectYear(a: Assumptions, su: SourcesUses, prev: Period, t: number, cumCapexPrev: number) {
  const i = t - 1;
  const s = scenarioIndex(a);
  const p: Period = { ...emptyPeriod(), year: t };

  // Operations: nothing here depends on financing. The active scenario shifts growth and margin.
  p.revenue = prev.revenue * (1 + a.growth[i] + a.scenGrowth[s]);
  p.cogs = p.revenue * (a.cogsPct[i] - a.scenMargin[s]);
  p.grossProfit = p.revenue - p.cogs;
  p.opex = p.revenue * a.opexPct[i];
  p.ebitda = p.grossProfit - p.opex;
  p.capex = p.revenue * a.capexPct[i];
  const cumCapex = cumCapexPrev + p.capex;
  p.depreciation = Math.min(
    prev.ppe + p.capex,
    (a.existingLife > 0 ? a.ppe0 / a.existingLife : 0) + (a.newLife > 0 ? cumCapex / a.newLife : 0),
  );
  p.amortization = Math.min(prev.intangibles, a.intangibleLife > 0 ? a.intangibles0 / a.intangibleLife : 0);
  p.feeAmort = Math.min(prev.finFeesAsset, a.finFeeLife > 0 ? su.finFees / a.finFeeLife : 0);
  p.ebit = p.ebitda - p.depreciation - p.amortization;

  p.ar = (p.revenue * a.dso) / a.daysInYear;
  p.inventory = (p.cogs * a.dio) / a.daysInYear;
  p.ap = (p.cogs * a.dpo) / a.daysInYear;
  p.accrued = p.opex * a.accruedPct;
  p.dAr = p.ar - prev.ar;
  p.dInv = p.inventory - prev.inventory;
  p.dAp = p.ap - prev.ap;
  p.dAccrued = p.accrued - prev.accrued;
  p.dNwc = p.dAr + p.dInv - p.dAp - p.dAccrued;
  p.cfi = -p.capex;
  p.fcff = p.ebit * (1 - a.taxRate) + p.depreciation + p.amortization - p.dNwc - p.capex;

  // Scheduled repayments depend only on opening balances and the maturity calendar.
  p.baseRate = Math.max(a.sofr[i] + a.scenRate[s], a.sofrFloor);
  p.tlaMand = Math.min(prev.tla, t >= a.tlaMaturity ? prev.tla : su.tla * a.tlaAmortPct);
  p.tlbMand = Math.min(prev.tlb, t >= a.tlbMaturity ? prev.tlb : su.tlb * a.tlbAmortPct);
  p.begCash = prev.cash;
  const notesDue = t >= a.notesMaturity;
  const availability = Math.max(a.revCommitment - prev.revolver, 0);

  const basis = (beg: number, end: number) => (a.circ ? (beg + end) / 2 : beg);

  // Fixed-point iteration. x holds the guess for the ending balances.
  let x = { rev: prev.revolver, tla: prev.tla, tlb: prev.tlb, cash: prev.cash, notes: prev.notes };
  let mandatory = 0;
  let residual = Infinity;
  let iterations = 0;
  let ok = true;

  while (iterations < MAX_ITERATIONS) {
    iterations++;

    const revBal = basis(prev.revolver, x.rev);
    p.intRevolver = (p.baseRate + a.revSpread) * revBal;
    p.intCommitFee = a.revUndrawnFee * Math.max(a.revCommitment - revBal, 0);
    p.intTla = (p.baseRate + a.tlaSpread) * basis(prev.tla, x.tla);
    p.intTlb = (p.baseRate + a.tlbSpread) * basis(prev.tlb, x.tlb);
    const notesBal = basis(prev.notes, x.notes);
    p.intNotes = a.notesCoupon * (1 - a.notesPikPct) * notesBal;
    p.pikInterest = a.notesCoupon * a.notesPikPct * notesBal;
    p.notesRepay = notesDue ? prev.notes + p.pikInterest : 0;
    mandatory = p.tlaMand + p.tlbMand + p.notesRepay;
    p.cashInterest = p.intRevolver + p.intCommitFee + p.intTla + p.intTlb + p.intNotes;
    p.intIncome = a.cashYield * basis(prev.cash, x.cash);
    p.netInterest = p.cashInterest + p.pikInterest + p.feeAmort - p.intIncome;
    p.ebt = p.ebit - p.netInterest;
    // Losses are banked and shelter later profits before any tax is paid.
    p.nolAdded = Math.max(-p.ebt, 0);
    p.nolUsed = Math.min(prev.nol, Math.max(p.ebt, 0));
    p.taxes = (Math.max(p.ebt, 0) - p.nolUsed) * a.taxRate;
    p.netIncome = p.ebt - p.taxes;

    p.cfo = p.netIncome + p.depreciation + p.amortization + p.feeAmort + p.pikInterest - p.dNwc;
    p.leveredFcf = p.cfo + p.cfi;

    p.cashPreRevolver = prev.cash + p.leveredFcf - mandatory - a.minCash;
    p.revDraw = Math.min(Math.max(-p.cashPreRevolver, 0), availability);
    p.revRepay = Math.min(Math.max(p.cashPreRevolver, 0), prev.revolver);
    p.excessCash = Math.max(p.cashPreRevolver, 0) - p.revRepay;
    p.sweepPool = p.excessCash * a.sweepPct;
    p.tlaSweep = Math.min(p.sweepPool, prev.tla - p.tlaMand);
    p.tlbSweep = Math.min(p.sweepPool - p.tlaSweep, prev.tlb - p.tlbMand);

    const next = {
      rev: prev.revolver + p.revDraw - p.revRepay,
      tla: prev.tla - p.tlaMand - p.tlaSweep,
      tlb: prev.tlb - p.tlbMand - p.tlbSweep,
      cash: prev.cash + p.leveredFcf - mandatory + p.revDraw - p.revRepay - p.tlaSweep - p.tlbSweep,
      notes: prev.notes + p.pikInterest - p.notesRepay,
    };

    if (![next.rev, next.tla, next.tlb, next.cash, next.notes].every(Number.isFinite)) {
      ok = false;
      break;
    }

    residual = Math.max(
      Math.abs(next.rev - x.rev),
      Math.abs(next.tla - x.tla),
      Math.abs(next.tlb - x.tlb),
      Math.abs(next.cash - x.cash),
      Math.abs(next.notes - x.notes),
    );

    // Past the halfway mark, damp the update so an oscillating case still settles.
    const w = iterations > MAX_ITERATIONS / 2 ? 0.5 : 1;
    x = {
      rev: x.rev + w * (next.rev - x.rev),
      tla: x.tla + w * (next.tla - x.tla),
      tlb: x.tlb + w * (next.tlb - x.tlb),
      cash: x.cash + w * (next.cash - x.cash),
      notes: x.notes + w * (next.notes - x.notes),
    };

    if (residual < TOLERANCE) break;
  }

  if (!ok) residual = Infinity;

  p.revolver = finite(x.rev);
  p.tla = finite(x.tla);
  p.tlb = finite(x.tlb);
  p.notes = finite(prev.notes + p.pikInterest - p.notesRepay);
  p.nol = prev.nol + p.nolAdded - p.nolUsed;
  p.cff = p.revDraw - p.revRepay - p.tlaMand - p.tlaSweep - p.tlbMand - p.tlbSweep - p.notesRepay;
  p.netCashChange = p.cfo + p.cfi + p.cff;
  p.cash = prev.cash + p.netCashChange;
  p.fundingShortfall = Math.max(a.minCash - p.cash, 0);

  // Balance sheet, built from each account's own roll-forward.
  p.currentAssets = p.cash + p.ar + p.inventory;
  p.ppe = prev.ppe + p.capex - p.depreciation;
  p.goodwill = prev.goodwill;
  p.intangibles = prev.intangibles - p.amortization;
  p.finFeesAsset = prev.finFeesAsset - p.feeAmort;
  p.totalAssets = p.currentAssets + p.ppe + p.goodwill + p.intangibles + p.finFeesAsset;
  p.currentLiabilities = p.ap + p.accrued;
  p.totalDebt = p.revolver + p.tla + p.tlb + p.notes;
  p.totalLiabilities = p.currentLiabilities + p.totalDebt;
  p.commonEquity = prev.commonEquity;
  p.retainedEarnings = prev.retainedEarnings + p.netIncome;
  p.totalEquity = p.commonEquity + p.retainedEarnings;
  p.balanceCheck = p.totalAssets - p.totalLiabilities - p.totalEquity;

  p.leverage = p.ebitda !== 0 ? p.totalDebt / p.ebitda : 0;
  p.netLeverage = p.ebitda !== 0 ? (p.totalDebt - p.cash) / p.ebitda : 0;
  p.interestCover = p.cashInterest !== 0 ? p.ebitda / p.cashInterest : Infinity;

  p.iterations = iterations;
  p.residual = residual;
  return { period: p, cumCapex, converged: ok && residual < 1e-6 };
}

function exitCase(a: Assumptions, su: SourcesUses, p: Period): ExitCase {
  const evEbitdaMethod = p.ebitda * a.exitMultiple;
  const evFcfMethod = p.fcff * a.fcfMultiple;
  const ev = a.exitEbitdaWeight * evEbitdaMethod + (1 - a.exitEbitdaWeight) * evFcfMethod;
  const exitCosts = ev * a.exitCostPct;
  const equity = ev - p.totalDebt + p.cash - exitCosts;
  const moic = su.totalEquity > 0 ? equity / su.totalEquity : NaN;
  const irr = moic > 0 ? Math.pow(moic, 1 / p.year) - 1 : NaN;
  return {
    year: p.year,
    ebitda: p.ebitda,
    fcff: p.fcff,
    evEbitdaMethod,
    evFcfMethod,
    ev,
    impliedMultiple: p.ebitda !== 0 ? ev / p.ebitda : 0,
    debt: p.totalDebt,
    cash: p.cash,
    exitCosts,
    equity,
    moic,
    irr,
  };
}

function valueBridge(a: Assumptions, su: SourcesUses, open: Period, exit: ExitCase): Bridge {
  const ebitdaGrowth = (exit.ebitda - a.ltmEbitda) * a.entryMultiple;
  const multipleExpansion = (exit.impliedMultiple - a.entryMultiple) * exit.ebitda;
  const debtPaydown = open.totalDebt - open.cash - (exit.debt - exit.cash);
  const fees = -(su.txnFees + su.finFees + exit.exitCosts);
  return {
    entryEquity: su.totalEquity,
    ebitdaGrowth,
    multipleExpansion,
    debtPaydown,
    fees,
    exitEquity: exit.equity,
  };
}

function buildChecks(a: Assumptions, su: SourcesUses, periods: Period[], converged: boolean): Check[] {
  const proj = periods.slice(1);
  const checks: Check[] = [];
  const add = (id: string, label: string, level: Check["level"], detail: string) =>
    checks.push({ id, label, level, ok: level === "ok", detail });

  add(
    "su",
    "Sources = uses",
    Math.abs(su.variance) < BALANCE_TOLERANCE ? "ok" : "fail",
    `Variance ${su.variance.toFixed(3)}`,
  );

  const worstBs = periods.reduce((m, p) => Math.max(m, Math.abs(p.balanceCheck)), 0);
  add(
    "bs",
    "Balance sheet balances",
    worstBs < BALANCE_TOLERANCE ? "ok" : "fail",
    `Largest gap ${worstBs.toFixed(3)} across close and ${YEARS} years`,
  );

  const iters = Math.max(...proj.map((p) => p.iterations));
  add(
    "circ",
    a.circ ? "Interest circularity converged" : "Circularity off",
    converged ? "ok" : "fail",
    a.circ
      ? converged
        ? `Settled in ${iters} passes at most per year`
        : `Did not settle within ${MAX_ITERATIONS} passes`
      : "Interest charged on opening balances",
  );

  if (su.sponsorEquity <= 0) {
    add("eq", "Sponsor equity", "fail", "Debt and rollover exceed total uses; the equity plug is negative");
  } else if (su.equityPct < 0.2) {
    add("eq", "Sponsor equity", "warn", `Equity is ${(su.equityPct * 100).toFixed(1)}% of sources, below 20%`);
  } else {
    add("eq", "Sponsor equity", "ok", `Equity is ${(su.equityPct * 100).toFixed(1)}% of sources`);
  }

  const short = proj.find((p) => p.fundingShortfall > BALANCE_TOLERANCE);
  if (su.revolver > a.revCommitment + BALANCE_TOLERANCE) {
    add("liq", "Liquidity", "fail", "Revolver draw at close exceeds the commitment");
  } else if (short) {
    const lowest = Math.min(...proj.map((p) => p.cash));
    const dry = proj.find((p) => p.cash < 0);
    const facility = a.revCommitment > 0 ? "Revolver exhausted" : "No revolver";
    add(
      "liq",
      "Liquidity",
      dry ? "fail" : "warn",
      dry
        ? `${facility}; cash runs out in year ${dry.year} and reaches ${lowest.toFixed(0)}`
        : `${facility}; cash dips below the minimum in year ${short.year}, to ${lowest.toFixed(0)} at its lowest`,
    );
  } else {
    const peak = Math.max(...periods.map((p) => p.revolver));
    add(
      "liq",
      "Liquidity",
      peak > 0.75 * a.revCommitment && a.revCommitment > 0 ? "warn" : "ok",
      peak > 0 ? `Peak revolver draw ${peak.toFixed(1)} of ${a.revCommitment.toFixed(0)}` : "Minimum cash held, revolver undrawn",
    );
  }

  const minCover = Math.min(...proj.map((p) => p.interestCover));
  const maxLev = Math.max(...periods.map((p) => p.leverage));
  if (minCover < 1.5 || maxLev > 7.5) {
    add("cov", "Credit profile", "fail", `Peak leverage ${maxLev.toFixed(1)}x, minimum interest cover ${minCover.toFixed(1)}x`);
  } else if (minCover < 2 || maxLev > 6.5) {
    add("cov", "Credit profile", "warn", `Peak leverage ${maxLev.toFixed(1)}x, minimum interest cover ${minCover.toFixed(1)}x`);
  } else {
    add("cov", "Credit profile", "ok", `Peak leverage ${maxLev.toFixed(1)}x, minimum interest cover ${minCover.toFixed(1)}x`);
  }

  const walls = [
    { name: "Term loan A", m: a.tlaMaturity, k: "tlaMand" as const },
    { name: "Term loan B", m: a.tlbMaturity, k: "tlbMand" as const },
    { name: "Senior subordinated notes", m: a.notesMaturity, k: "notesRepay" as const },
  ].filter((w) => w.m <= YEARS && proj[w.m - 1] && proj[w.m - 1][w.k] > BALANCE_TOLERANCE);
  if (walls.length) {
    add(
      "mat",
      "Maturities",
      "warn",
      walls.map((w) => `${w.name} falls due in year ${w.m} (${proj[w.m - 1][w.k].toFixed(1)})`).join("; "),
    );
  } else {
    add("mat", "Maturities", "ok", "No bullet repayment inside the projection period");
  }

  return checks;
}

export function runModel(a: Assumptions): Model {
  const su = sourcesAndUses(a);
  const periods: Period[] = [openingPeriod(a, su)];
  let cumCapex = 0;
  let converged = true;

  for (let t = 1; t <= YEARS; t++) {
    const r = projectYear(a, su, periods[t - 1], t, cumCapex);
    periods.push(r.period);
    cumCapex = r.cumCapex;
    converged = converged && r.converged;
  }

  const exits = periods.slice(1).map((p) => exitCase(a, su, p));
  const exitIndex = Math.min(Math.max(Math.round(a.exitYear), 1), YEARS) - 1;
  const exit = exits[exitIndex];

  return {
    a,
    su,
    periods,
    exits,
    exit,
    bridge: valueBridge(a, su, periods[0], exit),
    checks: buildChecks(a, su, periods, converged),
    converged,
    maxIterations: Math.max(...periods.slice(1).map((p) => p.iterations)),
    maxResidual: Math.max(...periods.slice(1).map((p) => p.residual)),
  };
}
