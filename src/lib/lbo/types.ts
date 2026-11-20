/** All money figures are in $ millions. Rates and percentages are decimals (0.08 = 8%). */

export const YEARS = 5;
export type PerYear = [number, number, number, number, number];

export interface Assumptions {
  dealName: string;

  // Transaction
  ltmRevenue: number;
  ltmEbitda: number;
  entryMultiple: number;
  existingNetDebt: number;
  txnFeePct: number; // of enterprise value, expensed at close
  finFeePct: number; // of funded debt, capitalised and amortised
  minCash: number;
  rolloverEquity: number;

  // Financing: tranche sizes are turns of LTM EBITDA
  revCommitment: number;
  revDrawTurns: number;
  revSpread: number;
  revUndrawnFee: number;
  tlaTurns: number;
  tlaSpread: number;
  tlaAmortPct: number; // of original principal, per year
  tlaMaturity: number; // years from close
  tlbTurns: number;
  tlbSpread: number;
  tlbAmortPct: number;
  tlbMaturity: number;
  notesTurns: number;
  notesCoupon: number;
  notesMaturity: number;
  leverageAdj: number; // turns added to total leverage, spread pro rata (sensitivity lever)
  sofr: PerYear;
  sofrFloor: number;
  sweepPct: number; // share of excess cash swept to term loans
  cashYield: number; // interest earned on cash
  circ: boolean; // true = interest on average balances (circular), false = on opening balances

  // Operations
  growth: PerYear;
  cogsPct: PerYear;
  opexPct: PerYear;
  capexPct: PerYear;
  taxRate: number;
  dso: number;
  dio: number;
  dpo: number;
  accruedPct: number; // accrued liabilities as a share of operating expenses
  daysInYear: number;

  // Opening balance sheet (at close, after purchase accounting)
  ar0: number;
  inv0: number;
  ap0: number;
  accrued0: number;
  ppe0: number;
  intangibles0: number;
  existingLife: number; // remaining life of acquired PP&E, years
  newLife: number; // useful life of new capex, years
  intangibleLife: number;
  finFeeLife: number;

  // Exit
  exitYear: number; // 1..5
  exitMultiple: number; // EV / EBITDA
  fcfMultiple: number; // EV / FCFF
  exitEbitdaWeight: number; // 1 = EBITDA multiple only, 0 = FCF multiple only
  exitCostPct: number; // of exit EV
  hurdleIrr: number;
}

export interface SourcesUses {
  ev: number;
  equityPurchasePrice: number;
  refinancedNetDebt: number;
  txnFees: number;
  finFees: number;
  cashToBalanceSheet: number;
  totalUses: number;
  revolver: number;
  tla: number;
  tlb: number;
  notes: number;
  totalDebt: number;
  rollover: number;
  sponsorEquity: number; // plug
  totalEquity: number;
  totalSources: number;
  variance: number;
  leverage: number; // total debt / LTM EBITDA
  equityPct: number;
  goodwill: number;
  leverageFactor: number;
}

/** One column of the model. Index 0 is the closing balance sheet; 1..5 are projection years. */
export interface Period {
  year: number;

  // Income statement
  revenue: number;
  cogs: number;
  grossProfit: number;
  opex: number;
  ebitda: number;
  depreciation: number;
  amortization: number;
  ebit: number;
  intRevolver: number;
  intCommitFee: number;
  intTla: number;
  intTlb: number;
  intNotes: number;
  cashInterest: number;
  feeAmort: number;
  intIncome: number;
  netInterest: number;
  ebt: number;
  taxes: number;
  netIncome: number;

  // Cash flow
  dAr: number;
  dInv: number;
  dAp: number;
  dAccrued: number;
  dNwc: number; // increase in NWC (a use of cash when positive)
  cfo: number;
  capex: number;
  cfi: number;
  fcff: number;
  leveredFcf: number;
  revDraw: number;
  revRepay: number;
  tlaMand: number;
  tlaSweep: number;
  tlbMand: number;
  tlbSweep: number;
  notesRepay: number;
  cff: number;
  netCashChange: number;
  begCash: number;

  // Debt schedule helpers
  baseRate: number;
  cashPreRevolver: number;
  excessCash: number;
  sweepPool: number;
  fundingShortfall: number; // amount by which cash ends below the minimum

  // Balance sheet
  cash: number;
  ar: number;
  inventory: number;
  currentAssets: number;
  ppe: number;
  goodwill: number;
  intangibles: number;
  finFeesAsset: number;
  totalAssets: number;
  ap: number;
  accrued: number;
  currentLiabilities: number;
  revolver: number;
  tla: number;
  tlb: number;
  notes: number;
  totalDebt: number;
  totalLiabilities: number;
  commonEquity: number;
  retainedEarnings: number;
  totalEquity: number;
  balanceCheck: number; // assets - liabilities - equity

  // Credit statistics
  leverage: number;
  netLeverage: number;
  interestCover: number;

  // Solver diagnostics
  iterations: number;
  residual: number;
}

export interface ExitCase {
  year: number;
  ebitda: number;
  fcff: number;
  evEbitdaMethod: number;
  evFcfMethod: number;
  ev: number;
  impliedMultiple: number;
  debt: number;
  cash: number;
  exitCosts: number;
  equity: number;
  moic: number;
  irr: number; // NaN when equity is wiped out
}

export interface Bridge {
  entryEquity: number;
  ebitdaGrowth: number;
  multipleExpansion: number;
  debtPaydown: number;
  fees: number;
  exitEquity: number;
}

export interface Check {
  id: string;
  label: string;
  ok: boolean;
  level: "ok" | "warn" | "fail";
  detail: string;
}

export interface Model {
  a: Assumptions;
  su: SourcesUses;
  periods: Period[]; // length 6
  exits: ExitCase[]; // one per projection year
  exit: ExitCase; // the selected exit year
  bridge: Bridge;
  checks: Check[];
  converged: boolean;
  maxIterations: number;
  maxResidual: number;
}
