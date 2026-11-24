import { BASE_CASE } from "./defaults";
import type { Assumptions } from "./types";

/** Shown once on the landing view and again beside any real deal's figures. */
export const DISCLAIMER =
  "A modelling exercise, not investment advice. Figures for real companies come from public filings and press reports, cited line by line under Case notes, combined with modelling assumptions. Nothing here is a forecast or a recommendation.";

/** How a figure in a case study was arrived at. */
export type Basis = "filed" | "derived" | "press" | "assumed";

export const BASIS_LABEL: Record<Basis, string> = {
  filed: "Filed",
  derived: "Derived from filings",
  press: "Press report",
  assumed: "Modelling assumption",
};

export interface SourceDoc {
  id: string;
  label: string; // form, filer and filing date
  url: string;
}

export interface CaseLine {
  item: string;
  value: string;
  basis: Basis;
  source?: string; // SourceDoc id
  note?: string;
}

export interface CaseStudy {
  id: string;
  name: string;
  kind: "filed" | "illustrative";
  tagline: string;
  summary: string;
  assumptions: Assumptions;
  /** Where each figure comes from. Empty for illustrative profiles. */
  lines: CaseLine[];
  sources: SourceDoc[];
  /** How the real capital structure was fitted to the model's four tranches. */
  mapping: string[];
  caveats: string[];
}

const make = (o: Partial<Assumptions>): Assumptions => ({ ...BASE_CASE, ...o });

const ILLUSTRATIVE_NOTE =
  "An invented profile for demonstration. The figures are typical of the deal type, not taken from any company or transaction.";

const ILLUSTRATIVE_CASES: CaseStudy[] = [
  {
    id: "saas-carve-out",
    name: "Enterprise SaaS carve-out",
    kind: "illustrative",
    tagline: "14.0x entry, 4.5x leverage, high cash conversion",
    summary:
      "A recurring-revenue software business with a 77% gross margin, bought at a high multiple with debt that is modest against enterprise value. Returns lean on growth and margin, not leverage.",
    assumptions: make({
      dealName: "SaaS carve-out",
      ltmRevenue: 400,
      ltmEbitda: 120,
      entryMultiple: 14,
      existingNetDebt: 0,
      minCash: 20,
      rolloverEquity: 0,
      revCommitment: 100,
      tlaTurns: 0,
      tlbTurns: 3.5,
      tlbSpread: 0.0425,
      notesTurns: 1,
      notesCoupon: 0.1,
      growth: [0.14, 0.13, 0.12, 0.11, 0.1],
      cogsPct: [0.23, 0.2275, 0.225, 0.2225, 0.22],
      opexPct: [0.465, 0.46, 0.455, 0.45, 0.445],
      capexPct: [0.02, 0.02, 0.02, 0.02, 0.02],
      dso: 60,
      dio: 0,
      dpo: 40,
      ar0: 65.8,
      inv0: 0,
      ap0: 10.1,
      accrued0: 33.8,
      ppe0: 25,
      intangibles0: 500,
      intangibleLife: 10,
      exitMultiple: 14,
      fcfMultiple: 22,
    }),
    lines: [],
    sources: [],
    mapping: [],
    caveats: [ILLUSTRATIVE_NOTE, "Deferred revenue, usually a large source of cash in software, is not modelled."],
  },
  {
    id: "legacy-industrial",
    name: "Legacy industrial manufacturer",
    kind: "illustrative",
    tagline: "7.5x entry, 4.5x leverage, heavy capex, 15% a year term loan A amortisation",
    summary:
      "A slow-growing manufacturer with a 13% margin and over 5% of revenue going to capex. A cheap entry multiple, but capex and 15% a year of term loan A amortisation leave little cash for an optional sweep.",
    assumptions: make({
      dealName: "Industrial buyout",
      ltmRevenue: 800,
      ltmEbitda: 104,
      entryMultiple: 7.5,
      existingNetDebt: 180,
      minCash: 25,
      rolloverEquity: 20,
      revCommitment: 120,
      tlaTurns: 1.5,
      tlaAmortPct: 0.15,
      tlaMaturity: 6,
      tlbTurns: 2.25,
      notesTurns: 0.75,
      growth: [0.03, 0.03, 0.025, 0.025, 0.02],
      cogsPct: [0.72, 0.72, 0.7175, 0.715, 0.715],
      opexPct: [0.15, 0.15, 0.15, 0.1475, 0.1475],
      capexPct: [0.055, 0.055, 0.055, 0.05, 0.05],
      dso: 55,
      dio: 80,
      dpo: 50,
      ar0: 120.5,
      inv0: 126.2,
      ap0: 78.9,
      accrued0: 21.6,
      ppe0: 320,
      intangibles0: 60,
      newLife: 10,
      exitMultiple: 7.5,
      fcfMultiple: 12,
    }),
    lines: [],
    sources: [],
    mapping: [],
    caveats: [ILLUSTRATIVE_NOTE],
  },
  {
    id: "distressed-turnaround",
    name: "Distressed turnaround",
    kind: "illustrative",
    tagline: "5.0x entry, mezzanine notes paying mostly in kind, cash-negative first year",
    summary:
      "A business earning a 7% margin on falling revenue, bought cheaply. Year one burns cash and draws the revolver; the mezzanine notes accrue 60% of their coupon in kind; tax losses shelter the recovery. The return depends on the margin actually recovering.",
    assumptions: make({
      dealName: "Turnaround",
      ltmRevenue: 600,
      ltmEbitda: 40,
      entryMultiple: 5,
      existingNetDebt: 150,
      minCash: 15,
      rolloverEquity: 0,
      revCommitment: 60,
      revDrawTurns: 0.25,
      tlaTurns: 0,
      tlbTurns: 1.5,
      tlbSpread: 0.055,
      notesTurns: 2,
      notesCoupon: 0.14,
      notesPikPct: 0.6,
      notesMaturity: 7,
      growth: [-0.08, 0.02, 0.08, 0.08, 0.06],
      cogsPct: [0.76, 0.73, 0.705, 0.69, 0.68],
      opexPct: [0.215, 0.205, 0.2, 0.2, 0.195],
      capexPct: [0.03, 0.03, 0.03, 0.03, 0.03],
      nol0: 60,
      dso: 45,
      dio: 60,
      dpo: 60,
      ar0: 74,
      inv0: 72,
      ap0: 72,
      accrued0: 22,
      ppe0: 110,
      intangibles0: 10,
      exitMultiple: 6.5,
      fcfMultiple: 12,
    }),
    lines: [],
    sources: [],
    mapping: [],
    caveats: [ILLUSTRATIVE_NOTE],
  },
];

const usd = (n: number, digits = 0) => `$${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}m`;
const pct = (n: number, digits = 1) => `${(n * 100).toFixed(digits)}%`;
const x = (n: number, digits = 2) => `${n.toFixed(digits)}x`;

// ───────────────────────── Dell Inc., 2013 management buyout ─────────────────────────
// Figures are USD millions from the filings listed in `sources`. Anything computed here is tagged "derived".
const dell = (() => {
  const revenue = 56623; // FY2013 56,940 + six months to 2 Aug 2013 28,588 - six months to 3 Aug 2012 28,905
  const nonGaapOpIncome = 3032; // 3,973 + 1,192 - 2,133
  const depreciation = 1265 - 745; // D&A less amortisation of intangibles, same twelve months
  const ebitda = nonGaapOpIncome + depreciation; // 3,552
  const purchasePrice = 24121 - 770; // GAAP purchase price less the dissenting-share liability settled later
  const netDebt = 6811 - 13876; // total debt less cash and investments at 2 Aug 2013
  const ev = purchasePrice + netDebt;
  const abl = 750;
  const termC = 1500;
  const termB = 4660 + 954; // dollar term loan B plus the euro term loan at its 31 Jan 2014 dollar value
  const legacy = 3900;
  const structured = 1600 + 757 + 165;
  const notes = 1500 + 2000 + legacy + structured;
  const debt = abl + termC + termB + notes;
  const coupon = (1500 * 0.05625 + 2000 * 0.0725 + legacy * 0.0483 + structured * 0.02) / notes;
  const cogs = 0.79;
  const margins = [3.5 / 55.8, 3.6 / 55.7, 3.6 / 55.6, 3.6 / 55.6, 3.6 / 55.5];
  const revs = [55.8, 55.7, 55.6, 55.6, 55.5];
  const growth = revs.map((r, i) => r / (i === 0 ? revenue / 1000 : revs[i - 1]) - 1);
  const ltmCogs = revenue * cogs;
  const ltmOpex = revenue - ltmCogs - ebitda;
  const ar = 6274 + 3456 + 1610;
  const assumptions = make({
    dealName: "Dell (2013)",
    ltmRevenue: revenue,
    ltmEbitda: ebitda,
    entryMultiple: ev / ebitda,
    existingNetDebt: netDebt,
    txnFeePct: 312 / ev,
    finFeePct: 264 / debt,
    minCash: 11040 - 4300,
    rolloverEquity: 3440,
    revCommitment: 2000,
    revDrawTurns: abl / ebitda,
    revSpread: 0.0175,
    tlaTurns: termC / ebitda,
    tlaSpread: 0.03,
    tlaAmortPct: 0.1,
    tlaMaturity: 5,
    tlbTurns: termB / ebitda,
    tlbSpread: 0.035,
    tlbAmortPct: 0.01,
    tlbMaturity: 7,
    notesTurns: notes / ebitda,
    notesCoupon: coupon,
    notesMaturity: 8,
    sofr: [0.0023, 0.0032, 0.0074, 0.0126, 0.0231],
    sofrFloor: 0.01,
    cashYield: 83 / 13876,
    growth: growth as Assumptions["growth"],
    cogsPct: [cogs, cogs, cogs, cogs, cogs],
    opexPct: margins.map((m) => 1 - cogs - m) as Assumptions["opexPct"],
    capexPct: [0.01, 0.01, 0.01, 0.01, 0.01],
    taxRate: 0.165,
    dso: (ar / revenue) * 365,
    dio: (1760 / ltmCogs) * 365,
    dpo: (11228 / ltmCogs) * 365,
    accruedPct: 3657 / ltmOpex,
    ar0: ar,
    inv0: 1760,
    ap0: 11228,
    accrued0: 3657,
    ppe0: 3002,
    intangibles0: 14641,
    existingLife: 6,
    newLife: 5,
    intangibleLife: 7,
    exitMultiple: ev / ebitda,
    fcfMultiple: 9,
    hurdleIrr: 0.2,
    scenGrowth: [0, 0.04, -0.01],
    scenMargin: [0, 0.015, -0.01],
    scenRate: [0, 0, 0.01],
  });
  const study: CaseStudy = {
    id: "dell-2013",
    name: "Dell Inc. (Michael Dell and Silver Lake, 2013)",
    kind: "filed",
    tagline: `${x(ev / ebitda, 1)} entry, ${x(debt / ebitda, 1)} leverage, founder rollover, target's own cash as a source`,
    summary:
      "A management buyout of a business the market expected to shrink. The price was under five times EBITDA, a large part of the funding was the company's own cash and Michael Dell's rolled-over shares, and the projections are the flat analyst-consensus case the board's adviser used for its own buyout analysis.",
    assumptions,
    sources: [
      { id: "proxy", label: "Dell Inc. definitive proxy (DEFM14A), filed 31 May 2013", url: "https://www.sec.gov/Archives/edgar/data/826083/000119312513242115/d505470ddefm14a.htm" },
      { id: "supp", label: "Dell Inc. proxy supplement (DEFR14A), filed 14 Aug 2013", url: "https://www.sec.gov/Archives/edgar/data/826083/000119312513333740/d580075ddefr14a.htm" },
      { id: "10k", label: "Dell Inc. Form 10-K for fiscal 2013, filed 12 Mar 2013", url: "https://www.sec.gov/Archives/edgar/data/826083/000082608313000005/dellfy1310k.htm" },
      { id: "10q", label: "Dell Inc. Form 10-Q for the quarter ended 2 Aug 2013, filed 28 Aug 2013", url: "https://www.sec.gov/Archives/edgar/data/826083/000082608313000028/dellq2fy1410q.htm" },
      { id: "8k", label: "Dell Inc. Form 8-K on closing, filed 29 Oct 2013", url: "https://www.sec.gov/Archives/edgar/data/826083/000119312513416110/d619138d8k.htm" },
      { id: "s4", label: "Denali Holding Inc. Form S-4, filed 14 Dec 2015", url: "https://www.sec.gov/Archives/edgar/data/1571996/000119312515402063/d73946ds4.htm" },
    ],
    lines: [
      { item: "Price per share", value: "$13.75 plus a $0.13 special dividend", basis: "filed", source: "8k", note: "Item 2.01. Closed 29 October 2013." },
      { item: "Purchase price (equity)", value: usd(purchasePrice), basis: "derived", source: "s4", note: "Note 3 purchase price of $24,121m, less the $770m liability to dissenting holders, which was not paid at closing." },
      { item: "Net debt at signing balance sheet", value: usd(netDebt), basis: "derived", source: "10q", note: "Total debt of $6,811m less cash and investments of $13,876m at 2 August 2013. Negative: the company held net cash." },
      { item: "Enterprise value", value: usd(ev), basis: "derived", note: "Purchase price plus net debt. No filing states an enterprise value in dollars." },
      { item: "Revenue, twelve months to 2 Aug 2013", value: usd(revenue), basis: "derived", source: "10q", note: "Fiscal 2013 ($56,940m, 10-K) plus the latest six months ($28,588m) less the prior-year six months ($28,905m)." },
      { item: "EBITDA, twelve months to 2 Aug 2013", value: usd(ebitda), basis: "derived", source: "10q", note: "Non-GAAP operating income of $3,032m plus depreciation of $520m (depreciation and amortisation of $1,265m less $745m of intangibles amortisation). Stock compensation is not added back." },
      { item: "Entry multiple", value: x(ev / ebitda), basis: "derived" },
      { item: "ABL revolver", value: "$2,000m commitment, $750m drawn", basis: "filed", source: "8k", note: "Item 1.01. Pricing of LIBOR + 1.75% is from the proxy's commitment terms." },
      { item: "Term loan C (modelled as term loan A)", value: usd(termC), basis: "filed", source: "8k", note: "Amortises 10% a year, due five years after closing. LIBOR + 3.0% with a 1.0% floor, per the proxy." },
      { item: "Term loan B, dollar and euro", value: usd(termB), basis: "derived", source: "8k", note: "$4,660m dollar term loan plus the EUR 700m term loan at its 31 January 2014 dollar value of $954m (S-4 Note 6). 1% a year amortisation, due 6.5 years after closing; LIBOR + 3.5% with a 1.0% floor." },
      { item: "First-lien notes", value: "$1,500m at 5.625%", basis: "filed", source: "8k" },
      { item: "Microsoft subordinated note", value: "$2,000m at 7.25%", basis: "filed", source: "8k", note: "Up to 3.5% a year could be paid in kind; modelled as cash-pay." },
      { item: "Existing notes left outstanding", value: usd(legacy), basis: "derived", source: "s4", note: "Sum of nine legacy issues in Note 6 at 31 January 2014. Their average coupon of 4.83% is computed from the eight issues with stated coupons." },
      { item: "Receivables financing facilities", value: usd(structured), basis: "filed", source: "8k", note: "About $1,600m, $757m and $165m drawn at closing. A 2.0% cost is assumed; the filings give a margin over a conduit rate, not an all-in rate." },
      { item: "Notes tranche in the model", value: `${usd(notes)} at ${pct(coupon, 2)}`, basis: "derived", note: "The four items above combined, at their weighted coupon." },
      { item: "Total debt at closing", value: usd(debt), basis: "derived", note: "Compare $17,681m of principal reported at 31 January 2014 (S-4 Note 6), three months after closing." },
      { item: "Rolled-over equity", value: usd(3440), basis: "filed", source: "s4", note: "Note 3. Michael Dell's 273.3 million shares were valued at $12.51, below the public price." },
      { item: "Cash equity", value: "Solved by the model", basis: "derived", note: "The model solves new equity as the balancing figure. Filed commitments were $1,400m (Silver Lake), $500m (Michael Dell) and $250m (MSDC); the cash flow statement shows $2,096m raised." },
      { item: "Cash left in the business", value: usd(11040 - 4300), basis: "derived", source: "s4", note: "Cash acquired of $11,040m less the roughly $4,300m used in the financing (Note 3). Held as the minimum balance because substantially all of Dell's cash sat outside the United States." },
      { item: "Transaction costs", value: usd(312), basis: "filed", source: "s4", note: "Transaction-related expenses through January 2015 (Note 3)." },
      { item: "Debt issuance costs", value: usd(264), basis: "filed", source: "s4", note: "Cash flow statement, 29 October 2013 to 31 January 2014." },
      { item: "Revenue, years 1 to 5", value: "$55.8bn, 55.7, 55.6, 55.6, 55.5", basis: "filed", source: "supp", note: "Updated Street Median Case, fiscal 2014 to 2018, used by Evercore for its buyout analysis: the median of five analysts through fiscal 2015, extended to 2018 at constant growth and margins. Management's own September 2012 case rose to $69.6bn." },
      { item: "EBITDA, years 1 to 5", value: "$3.5bn, 3.6, 3.6, 3.6, 3.6", basis: "filed", source: "supp", note: "Same case. Filed to one decimal place in billions, so margins here are rounded." },
      { item: "Cost of goods sold", value: pct(cogs, 0), basis: "derived", source: "10q", note: "From a non-GAAP gross margin of 21.2% over the twelve months. Operating expenses are then set so EBITDA matches the case." },
      { item: "Capital expenditure", value: "1.0% of revenue", basis: "derived", source: "10q", note: "$573m over the twelve months; the September 2012 case assumed $0.6bn a year." },
      { item: "Tax rate", value: "16.5%", basis: "filed", source: "10k", note: "Effective rate for fiscal 2013." },
      { item: "Working capital at closing", value: `receivables ${usd(ar)}, inventory ${usd(1760)}, payables ${usd(11228)}`, basis: "filed", source: "s4", note: "Fair values in Note 3. Receivables include $5,066m of customer financing receivables. Accrued liabilities of $3,657m are from the 2 August 2013 balance sheet." },
      { item: "Fixed and intangible assets at closing", value: `PP&E ${usd(3002)}, intangibles ${usd(14641)}`, basis: "filed", source: "s4", note: "Fair values in Note 3. Useful lives of six and seven years are assumptions." },
      { item: "LIBOR path", value: "0.23%, 0.32%, 0.74%, 1.26%, 2.31%", basis: "assumed", note: "Approximate calendar-year averages of three-month dollar LIBOR for 2014 to 2018, entered from memory and not checked against a published series. The 1.0% floor binds in the first three years." },
      { item: "Exit multiple", value: x(ev / ebitda), basis: "assumed", note: "Held at the entry multiple. Evercore's buyout analysis in the proxy used 3.0x to 5.0x and a 20% to 30% target return." },
      { item: "Scenario adjustments", value: "Growth +4.0 / -1.0 pts, margin +1.5 / -1.0 pts", basis: "assumed", note: "The upside is sized to resemble management's September 2012 case." },
    ],
    mapping: [
      "Term loan C is the model's term loan A: it is the fast-amortising, shorter-dated loan.",
      "The dollar and euro term loans B are combined as term loan B.",
      "The notes tranche combines four fixed or near-fixed obligations that do not sweep: the first-lien notes, the Microsoft note, the existing Dell notes left outstanding, and the receivables financing facilities.",
      "The existing notes are treated as repaid and reissued on identical terms, which leaves the capital structure the same as leaving them in place.",
      "The model's interest-rate floor applies to every floating tranche; in the real deal the ABL revolver had none.",
    ],
    caveats: [
      "Model year 1 is Dell's fiscal 2014, most of which fell before the October 2013 closing. The filed case has no fiscal 2019.",
      "Deferred revenue of $8.3bn, a large source of cash for Dell, is not modelled.",
      "The existing notes matured in stages from 2014; the model holds the notes tranche flat beyond year five.",
      "The model does not reproduce the actual outcome: Dell bought EMC in 2016 and returned to public markets in December 2018, outside anything a five-year standalone projection can show.",
      "Financing-arm debt and receivables are consolidated here. Many analysts exclude both, which lowers leverage by roughly 0.7x.",
    ],
  };
  return study;
})();

// ───────────────────────── Twitter, Inc., 2022 take-private ─────────────────────────
const twitter = (() => {
  const revenue = 5228.7; // FY2021 5,077.5 + six months 2022 2,377.6 - six months 2021 2,226.4
  const ebitda = 1131.8; // operating loss (1,046.8) + D&A 612.6 + stock compensation 800.3 + litigation charge 765.7
  const netDebt = 5287.5 - 6120.7; // note principal less cash and short-term investments at 30 June 2022
  const equityPrice = 44000;
  const ev = equityPrice + netDebt;
  const termLoan = 6500;
  const bridges = 6000;
  const debt = termLoan + bridges;
  const coupon = (3000 * 0.095 + 3000 * 0.1175) / bridges;
  const advisers = 80 + 53;
  const finFeePct = 0.025;
  // No closing sources and uses was filed. Cash left in the business is set so that total uses equal the
  // funded commitments: $33.5bn of equity plus $12.5bn of funded debt.
  const cashLeft = 33500 + debt - ev - advisers - debt * finFeePct;
  const cogs = 0.3;
  const ltmOpex = revenue * (1 - cogs) - ebitda;
  const sources: SourceDoc[] = [
    { id: "proxy", label: "Twitter, Inc. definitive proxy (DEFM14A), filed 26 Jul 2022", url: "https://www.sec.gov/Archives/edgar/data/1418091/000119312522202163/d283119ddefm14a.htm" },
    { id: "debt", label: "Debt commitment letter of 25 Apr 2022 (Exhibit 99.H to Schedule 13D/A No. 4)", url: "https://www.sec.gov/Archives/edgar/data/1418091/000110465922049844/tm2213189d8_ex99-h.htm" },
    { id: "13d7", label: "Elon Musk Schedule 13D/A No. 7, signed 25 May 2022", url: "https://www.sec.gov/Archives/edgar/data/1418091/000110465922064655/tm2216931d1_sc13da.htm" },
    { id: "13d13", label: "Elon Musk Schedule 13D/A No. 13, filed 31 Oct 2022", url: "https://www.sec.gov/Archives/edgar/data/1418091/000110465922113051/tm2229215d1_sc13da.htm" },
    { id: "10q", label: "Twitter, Inc. Form 10-Q for the quarter ended 30 Jun 2022, filed 26 Jul 2022", url: "https://www.sec.gov/Archives/edgar/data/1418091/000141809122000147/twtr-20220630.htm" },
    { id: "10k", label: "Twitter, Inc. Form 10-K for 2021, filed 16 Feb 2022", url: "https://www.sec.gov/Archives/edgar/data/1418091/000141809122000029/twtr-20211231.htm" },
    { id: "pr", label: "Twitter, Inc. Form 8-K press release, filed 25 Apr 2022", url: "https://www.sec.gov/Archives/edgar/data/1418091/000119312522117720/d319190dex991.htm" },
    { id: "ft", label: "Financial Times via The Irish Times, 17 Jan 2023", url: "https://www.irishtimes.com/business/2023/01/17/looming-twitter-interest-payment-leaves-elon-musk-with-unpalatable-options" },
    { id: "reuters25", label: "Reuters via The Star, 15 Feb 2025", url: "https://thestar.com.my/tech/tech-news/2025/02/15/banks-sell-down-more-x-debt-just-13bln-now-left-on-their-books" },
    { id: "fortune", label: "Fortune, 18 Jan 2023", url: "https://fortune.com/2023/01/18/elon-musk-twitter-sales-revenue-interest-payment-loans-debt/" },
  ];
  const shared = {
    ltmRevenue: revenue,
    ltmEbitda: ebitda,
    entryMultiple: ev / ebitda,
    existingNetDebt: netDebt,
    txnFeePct: advisers / ev,
    finFeePct,
    minCash: cashLeft,
    rolloverEquity: 3962.8 + 1894.2,
    revCommitment: 500,
    revDrawTurns: 0,
    revSpread: 0.045,
    revUndrawnFee: 0.005,
    tlaTurns: 0,
    tlbTurns: termLoan / ebitda,
    tlbSpread: 0.0475,
    tlbAmortPct: 0.01,
    tlbMaturity: 7,
    notesTurns: bridges / ebitda,
    notesCoupon: coupon,
    notesMaturity: 8,
    sofr: [0.05, 0.051, 0.042, 0.037, 0.035] as Assumptions["sofr"],
    sofrFloor: 0.005,
    sweepPct: 0.5,
    taxRate: 0.18,
    dso: (972.6 / revenue) * 365,
    dio: 0,
    dpo: (153.1 / (revenue * cogs)) * 365,
    accruedPct: 676.2 / ltmOpex,
    ar0: 972.6,
    inv0: 0,
    ap0: 153.1,
    accrued0: 676.2,
    ppe0: 2175.3,
    intangibles0: 52.6,
    existingLife: 5,
    newLife: 5,
    intangibleLife: 5,
    exitMultiple: 12.5,
    fcfMultiple: 20,
    hurdleIrr: 0.2,
  };
  const planRevenue = [7200, 8481, 9793, 11264, 12917];
  const planEbitda = [2685, 3243, 3846, 4558, 5399];
  const planCapex = [982, 1018, 1077, 1014, 1033];
  const plan = make({
    ...shared,
    dealName: "Twitter (2022), plan",
    growth: planRevenue.map((r, i) => r / (i === 0 ? revenue : planRevenue[i - 1]) - 1) as Assumptions["growth"],
    cogsPct: [cogs, cogs, cogs, cogs, cogs],
    opexPct: planEbitda.map((e, i) => 1 - cogs - e / planRevenue[i]) as Assumptions["opexPct"],
    capexPct: planCapex.map((c, i) => c / planRevenue[i]) as Assumptions["capexPct"],
  });
  const collapseMargins = [0.1, 0.2, 0.25, 0.25, 0.25];
  const collapse = make({
    ...shared,
    dealName: "Twitter (2022), reported",
    growth: [3000 / revenue - 1, 0, 0.05, 0.05, 0.05],
    cogsPct: [cogs, cogs, cogs, cogs, cogs],
    opexPct: collapseMargins.map((m) => 1 - cogs - m) as Assumptions["opexPct"],
    capexPct: [0.05, 0.05, 0.05, 0.05, 0.05],
  });
  const structure: CaseLine[] = [
    { item: "Price per share", value: "$54.20", basis: "filed", source: "proxy", note: "Agreed 25 April 2022, closed 27 October 2022." },
    { item: "Purchase price (equity)", value: usd(equityPrice), basis: "filed", source: "pr", note: "\"Approximately $44 billion\". No filing read gives a fully diluted equity value; 765.2 million basic shares at $54.20 is $41,476m." },
    { item: "Net debt at 30 Jun 2022", value: usd(netDebt, 1), basis: "derived", source: "10q", note: "Note principal of $5,287.5m less cash and short-term investments of $6,120.7m. Negative: net cash." },
    { item: "Enterprise value", value: usd(ev, 0), basis: "derived", note: "Purchase price plus net debt. Not stated in any filing read." },
    { item: "Revenue, twelve months to 30 Jun 2022", value: usd(revenue, 1), basis: "derived", source: "10q", note: "2021 ($5,077.5m, 10-K) plus the first half of 2022 ($2,377.6m) less the first half of 2021 ($2,226.4m)." },
    { item: "EBITDA, twelve months to 30 Jun 2022", value: usd(ebitda, 1), basis: "derived", source: "10q", note: "Operating loss of $1,046.8m plus depreciation and amortisation ($612.6m), stock compensation ($800.3m) and the $765.7m litigation charge. Excludes the $970.5m MoPub gain, which the company's own adjusted EBITDA leaves in. Treating stock compensation as a cost gives $331.5m." },
    { item: "Entry multiple", value: x(ev / ebitda, 1), basis: "derived", note: "The proxy cites 2021 adjusted EBITDA of $1,448m excluding the litigation charge, which gives about 30x." },
    { item: "Senior secured term loan", value: usd(termLoan), basis: "filed", source: "debt", note: "SOFR + 4.75% with a 0.50% floor, seven years, 1% a year amortisation, 50% excess cash flow sweep." },
    { item: "Revolver", value: "$500m commitment, undrawn", basis: "filed", source: "debt", note: "SOFR + 4.50%, 0.50% undrawn fee. Closing-day drawings were capped at $40m." },
    { item: "Secured and unsecured bridge loans", value: "$3,000m each", basis: "filed", source: "debt", note: "Committed at SOFR + 6.75% and SOFR + 10.00%, stepping up 0.50% a quarter to caps set in an unfiled fee letter." },
    { item: "Rate on the bridge loans", value: `${pct(coupon, 3)} blended, fixed`, basis: "press", source: "ft", note: "11.75% on the unsecured piece (Financial Times, January 2023); 9.5% on the secured loans when banks sold them (Reuters, February 2025). Modelled as one fixed-rate notes tranche." },
    { item: "Total funded debt", value: `${usd(debt)}, ${x(debt / ebitda, 1)} EBITDA`, basis: "derived", note: "The $13bn usually quoted includes the undrawn revolver." },
    { item: "Equity commitment", value: usd(33500), basis: "filed", source: "13d7", note: "Final commitment after the margin loan was dropped. The model's equity is solved as the balancing figure and equals this by construction (see cash left in the business)." },
    { item: "Rolled-over shares", value: usd(3962.8 + 1894.2, 1), basis: "derived", source: "13d13", note: "Elon Musk's 73.1 million shares and Prince Alwaleed's 34.9 million shares at $54.20. Counted inside the $33.5bn." },
    { item: "Adviser fees", value: usd(advisers), basis: "filed", source: "proxy", note: "Goldman Sachs about $80m and J.P. Morgan about $53m. No total fee estimate was found." },
    { item: "Financing fees", value: "2.5% of funded debt", basis: "assumed", note: "The fee letter was not filed." },
    { item: "Cash left in the business", value: usd(cashLeft, 0), basis: "derived", note: "No closing sources and uses was filed. Set so total uses equal the funded commitments of $46.0bn; the proxy put total funds needed at about $46.5bn including the revolver." },
    { item: "Working capital and fixed assets", value: `receivables ${usd(972.6, 1)}, payables ${usd(153.1, 1)}, accrued ${usd(676.2, 1)}, PP&E ${usd(2175.3, 1)}`, basis: "filed", source: "10q", note: "Balance sheet at 30 June 2022, the last one filed. No purchase accounting was published, so everything above book value sits in goodwill." },
    { item: "Cost split", value: "Cost of revenue 30% of revenue", basis: "assumed", note: "Only the EBITDA margin comes from the filings; the split between cost of revenue and operating expenses affects payables only." },
    { item: "SOFR path", value: "5.0%, 5.1%, 4.2%, 3.7%, 3.5%", basis: "assumed", note: "Approximate for 2023 to 2025 and a guess beyond; entered from memory, not from a published series." },
    { item: "Exit multiple", value: "12.5x", basis: "assumed", note: "Midpoint of the 10.0x to 15.0x terminal range Goldman Sachs used in the proxy, far below the entry multiple." },
  ];
  const mapping = [
    "The term loan is the model's term loan B. There is no term loan A.",
    "The two bridge loans are combined as the notes tranche at a fixed blended rate. As committed they floated and stepped up quarterly to a cap.",
    "The existing convertible and senior notes are treated as repaid at closing. In fact holders were offered repurchase, and any notes left outstanding were secured alongside the new debt.",
  ];
  const planStudy: CaseStudy = {
    id: "twitter-2022-plan",
    name: "Twitter (Elon Musk, 2022): management's plan",
    kind: "filed",
    tagline: `${x(ev / ebitda, 0)} entry, ${x(debt / ebitda, 0)} leverage, on the projections in the merger proxy`,
    summary:
      "The deal as it looked on paper. Operating projections are the management plan printed in the merger proxy, which had revenue more than doubling by 2027. Even on that plan, first-year interest takes about half of EBITDA, and exiting at the multiple range the board's own adviser used leaves a thin return.",
    assumptions: plan,
    sources: sources.filter((d) => !["fortune"].includes(d.id)),
    lines: [
      ...structure,
      { item: "Revenue, years 1 to 5", value: "$7,200m, 8,481, 9,793, 11,264, 12,917", basis: "filed", source: "proxy", note: "Management plan for 2023 to 2027, \"Unaudited Prospective Financial Information\"." },
      { item: "Adjusted EBITDA, years 1 to 5", value: "$2,685m, 3,243, 3,846, 4,558, 5,399", basis: "filed", source: "proxy", note: "Before stock compensation of $900m rising to $1,643m a year." },
      { item: "Capital expenditure, years 1 to 5", value: "$982m, 1,018, 1,077, 1,014, 1,033", basis: "filed", source: "proxy" },
      { item: "Tax rate", value: "18%", basis: "filed", source: "proxy", note: "The plan's cash tax assumption, applied there to GAAP operating income." },
    ],
    mapping,
    caveats: [
      "Model year 1 is 2023. The plan's 2022 figures are skipped because the deal closed in late October 2022.",
      "Stock compensation is not modelled. The plan's EBITDA is before it, and the advisers valued the company on cash flow after it.",
      "Twitter stopped filing after the deal closed, so nothing here describes actual results. Load the reported-revenue version for that.",
    ],
  };
  const collapseStudy: CaseStudy = {
    id: "twitter-2022-reported",
    name: "Twitter (Elon Musk, 2022): reported revenue collapse",
    kind: "filed",
    tagline: "Same capital structure, with revenue falling to about $3bn in year one",
    summary:
      "The same purchase and the same debt, with year-one revenue set to the roughly $3bn Elon Musk was reported to expect for 2023. Everything after that revenue figure is an assumption, because the company no longer files. The point the model makes holds across a wide range of those assumptions: interest of well over $1bn a year exceeds anything the business earns, the revolver is exhausted in the first year, and the shortfall has to come from the owner.",
    assumptions: collapse,
    sources,
    lines: [
      ...structure,
      { item: "Revenue, year 1", value: "$3,000m", basis: "press", source: "fortune", note: "Fortune, January 2023, reporting Elon Musk's expectation for 2023 against $5.1bn in 2021." },
      { item: "Revenue growth, years 2 to 5", value: "0%, 5%, 5%, 5%", basis: "assumed" },
      { item: "EBITDA margin, years 1 to 5", value: "10%, 20%, 25%, 25%, 25%", basis: "assumed", note: "Costs were cut hard after the deal, but no figures were filed. Interest still exceeds EBITDA in year one at any margin below about 40%." },
      { item: "Capital expenditure", value: "5% of revenue", basis: "assumed", note: "Against 17% in the twelve months before the deal." },
      { item: "Tax rate", value: "18%", basis: "filed", source: "proxy", note: "The proxy plan's cash tax assumption; losses carry forward in the model." },
    ],
    mapping,
    caveats: [
      "Only the year-one revenue figure and the interest rates come from reporting. Margins, later growth and capex are placeholders to edit.",
      "The model flags a funding shortfall and does not fill it. In reality the gap was met with new equity from the owner.",
      "A return is still calculated, but with a shortfall flagged it is not a meaningful number.",
    ],
  };
  return [planStudy, collapseStudy];
})();

// ───────────────────────── Coupa Software, 2023 take-private ─────────────────────────
const coupa = (() => {
  const revenue = 818.1; // filed trailing twelve months to 31 Oct 2022
  const dep = 143.891 - 129.292; // D&A other than acquired-intangible amortisation, same period
  const ebitda = 82.143 + dep; // non-GAAP operating income plus that depreciation
  const netDebt = 1380 + 805 - (521.598 + 338.53);
  const equityPrice = 76.150794 * 81;
  const ev = equityPrice + netDebt;
  const termLoan = 2450;
  const advisers = 90;
  const finFeePct = 0.025;
  const cashLeft = 8300 - ev - advisers - termLoan * finFeePct;
  const cogs = 0.28;
  const ltmOpex = revenue * (1 - cogs) - ebitda;
  const deferred = 482.145 + 34.362;
  const revs = [951, 1093, 1253, 1435, 1669];
  const opInc = [93, 132, 201, 278, 364];
  const depPct = dep / revenue;
  const assumptions = make({
    dealName: "Coupa (2023)",
    ltmRevenue: revenue,
    ltmEbitda: ebitda,
    entryMultiple: ev / ebitda,
    existingNetDebt: netDebt,
    txnFeePct: advisers / ev,
    finFeePct,
    minCash: cashLeft,
    rolloverEquity: 0,
    revCommitment: 150,
    revDrawTurns: 0,
    revSpread: 0.075,
    revUndrawnFee: 0.005,
    tlaTurns: 0,
    tlbTurns: termLoan / ebitda,
    tlbSpread: 0.075,
    tlbAmortPct: 0,
    tlbMaturity: 7,
    notesTurns: 0,
    sofr: [0.05, 0.051, 0.042, 0.037, 0.035],
    sofrFloor: 0.0075,
    growth: revs.map((r, i) => r / (i === 0 ? revenue : revs[i - 1]) - 1) as Assumptions["growth"],
    cogsPct: [cogs, cogs, cogs, cogs, cogs],
    opexPct: revs.map((r, i) => 1 - cogs - (opInc[i] / r + depPct)) as Assumptions["opexPct"],
    capexPct: [0.0215, 0.0215, 0.0215, 0.0215, 0.0215],
    taxRate: 0.21,
    dso: (200.841 / revenue) * 365,
    dio: 0,
    dpo: (4.752 / (revenue * cogs)) * 365,
    accruedPct: (125.958 + deferred) / ltmOpex,
    ar0: 200.841,
    inv0: 0,
    ap0: 4.752,
    accrued0: 125.958 + deferred,
    ppe0: 34.998,
    intangibles0: 414.338,
    existingLife: 5,
    newLife: 5,
    intangibleLife: 8,
    exitMultiple: 30,
    fcfMultiple: 30,
    hurdleIrr: 0.2,
  });
  const study: CaseStudy = {
    id: "coupa-2023",
    name: "Coupa Software (Thoma Bravo, 2023)",
    kind: "filed",
    tagline: `${x(ev / ebitda, 0)} trailing EBITDA, a recurring-revenue loan an EBITDA model cannot justify`,
    summary:
      "A software take-private financed by private lenders against recurring revenue, not earnings. Coupa reported no EBITDA; the nearest filed measure puts trailing EBITDA under $100m against roughly $2.5bn of debt at SOFR + 7.5%. The model shows what that structure implies: interest far above earnings for years, serviced from cash on hand and from customers paying in advance. It is here to show where an EBITDA-based buyout model stops being the right tool.",
    assumptions,
    sources: [
      { id: "proxy", label: "Coupa Software definitive proxy (DEFM14A), filed 23 Jan 2023", url: "https://www.sec.gov/Archives/edgar/data/1385867/000119312523012656/d434243ddefm14a.htm" },
      { id: "pr", label: "Coupa Software Form 8-K merger press release, filed 12 Dec 2022", url: "https://www.sec.gov/Archives/edgar/data/1385867/000119312522302253/d400208dex991.htm" },
      { id: "q3", label: "Coupa Software Q3 fiscal 2023 earnings release (Form 8-K), filed 12 Dec 2022", url: "https://www.sec.gov/Archives/edgar/data/1385867/000119312522302272/d401161dex991.htm" },
      { id: "10q", label: "Coupa Software Form 10-Q for the quarter ended 31 Oct 2022, filed 12 Dec 2022", url: "https://www.sec.gov/Archives/edgar/data/1385867/000138586722000047/coup-20221031.htm" },
      { id: "lender", label: "Sixth Street Lending Partners Form 10-K for 2023 (a lender to the deal)", url: "https://www.sec.gov/Archives/edgar/data/1925309/000095017024016336/ck0001925309-20231231.htm" },
      { id: "reuters", label: "Reuters via Yahoo Finance, 12 Dec 2022", url: "https://sg.finance.yahoo.com/news/thoma-bravo-buy-coupa-software-123332205.html" },
    ],
    lines: [
      { item: "Price per share", value: "$81.00", basis: "filed", source: "proxy", note: "Agreed 11 December 2022, closed 28 February 2023." },
      { item: "Enterprise value as announced", value: usd(8000), basis: "filed", source: "pr", note: "The filings do not show how this was built, so the model uses the derived figure below." },
      { item: "Purchase price (equity)", value: usd(equityPrice, 0), basis: "derived", source: "10q", note: "76,150,794 shares on the 10-Q cover at $81. Basic shares only; no fully diluted figure was found. Reuters reported $6.15bn." },
      { item: "Net debt at 31 Oct 2022", value: usd(netDebt, 0), basis: "derived", source: "10q", note: "Convertible note principal of $2,185m less cash and marketable securities of $860.1m." },
      { item: "Enterprise value in the model", value: usd(ev, 0), basis: "derived", note: "Purchase price plus net debt." },
      { item: "Revenue, twelve months to 31 Oct 2022", value: usd(revenue, 1), basis: "filed", source: "q3" },
      { item: "EBITDA, twelve months to 31 Oct 2022", value: usd(ebitda, 1), basis: "derived", source: "q3", note: "Non-GAAP operating income of $82.1m plus $14.6m of depreciation. Coupa did not report EBITDA. Stock compensation of $226.9m is excluded; counting it as a cost makes the figure negative." },
      { item: "Term loan", value: usd(termLoan), basis: "press", source: "reuters", note: "A $2.6bn package from direct lenders led by Sixth Street was reported. The split between term loan and revolver used here is unverified." },
      { item: "Term loan pricing and maturity", value: "SOFR + 7.5%, due February 2030", basis: "filed", source: "lender", note: "From a lender's own schedule of investments, not from a Coupa filing." },
      { item: "Total funds needed", value: usd(8300), basis: "filed", source: "proxy", note: "Cash left in the business is set so the model's total uses equal this." },
      { item: "Adviser fee", value: usd(advisers), basis: "filed", source: "proxy", note: "Qatalyst Partners. No total fee estimate was found; financing fees of 2.5% are assumed." },
      { item: "Equity", value: "Solved by the model", basis: "derived", note: "Thoma Bravo's commitment and the Abu Dhabi Investment Authority's minority stake were not given in dollars." },
      { item: "Revenue, years 1 to 5", value: "$951m, 1,093, 1,253, 1,435, 1,669", basis: "filed", source: "proxy", note: "Management forecasts for fiscal 2024 to 2028." },
      { item: "EBITDA, years 1 to 5", value: "Non-GAAP operating income of $93m, 132, 201, 278, 364 plus depreciation", basis: "derived", source: "proxy", note: "Operating income is filed; depreciation is added at its trailing 1.8% of revenue." },
      { item: "Customer prepayments", value: usd(deferred, 1), basis: "filed", source: "10q", note: "Deferred revenue. Carried in the model's accrued liabilities line so that it grows with the business and brings in cash, as it does in practice." },
      { item: "Cost split, tax rate, asset lives", value: "28% cost of revenue, 21% tax", basis: "assumed" },
      { item: "SOFR path", value: "5.0%, 5.1%, 4.2%, 3.7%, 3.5%", basis: "assumed", note: "Approximate; entered from memory, not from a published series." },
      { item: "Exit multiple", value: "30.0x EBITDA", basis: "assumed", note: "About 7x year-five revenue, against 9x trailing revenue at entry." },
    ],
    mapping: [
      "The private-credit term loan is the model's term loan B, with no scheduled amortisation.",
      "The convertible notes are treated as repaid at closing; holders had the right to put them back.",
      "Deferred revenue sits in accrued liabilities, which the model scales with operating expenses.",
    ],
    caveats: [
      "This deal was underwritten on recurring revenue. Sizing it in turns of EBITDA produces multiples that look absurd because EBITDA is the wrong yardstick, not because the inputs are wrong.",
      "Management's filed unlevered free cash flow for fiscal 2024 was $203m, before stock compensation. Compare that with the model's cash flow before financing plus interest.",
      "Anaplan, bought by the same sponsor in 2022, had negative trailing EBITDA on the same measure and cannot be represented here at all.",
    ],
  };
  return study;
})();

// ───────────────────────── Hilton Hotels Corporation, 2007 buyout ─────────────────────────
const hilton = (() => {
  const revenue = 8666; // FY2006 8,162 + six months 2007 (3,949 + 278 Scandic) - six months 2006 (3,446 + 277)
  const ebitda = 1764; // company Adjusted EBITDA: FY2006 1,742 + six months 2007 839 - six months 2006 817
  const equityPrice = 19400;
  const netDebt = 5678 - 170;
  const ev = equityPrice + netDebt;
  const debt = 20600;
  const adviser = 33.6;
  const finFeePct = 0.015;
  // No sources and uses was filed. The closing release gives $20.6bn of debt and about $5.7bn of equity;
  // the balance of that $26.3bn after the items above is carried as cash to the balance sheet.
  const cashLeft = debt + 5700 - ev - adviser - debt * finFeePct;
  const revs = [8875, 7576, 8068, 8783, 9276];
  const ebitdas = [-4506 + 598 + 5611, 149 + 587 + 475, 1564, 1753, 1956];
  const cogs = 0.6;
  const ltmCogs = revenue * cogs;
  const tangible = 724 + 509 + 4736 - 1804;
  const intangibles = ev - 10500 - tangible; // stepped up so goodwill equals the $10.5bn recorded
  const assumptions = make({
    dealName: "Hilton (2007)",
    ltmRevenue: revenue,
    ltmEbitda: ebitda,
    entryMultiple: ev / ebitda,
    existingNetDebt: netDebt,
    txnFeePct: adviser / ev,
    finFeePct,
    minCash: cashLeft,
    rolloverEquity: 0,
    revCommitment: 0,
    revDrawTurns: 0,
    tlaTurns: 0,
    tlbTurns: debt / ebitda,
    tlbSpread: 0.035,
    tlbAmortPct: 0,
    tlbMaturity: 8,
    notesTurns: 0,
    sofr: [0.027, 0.0033, 0.0027, 0.0023, 0.0024],
    sofrFloor: 0,
    sweepPct: 0,
    cashYield: 0.01,
    growth: revs.map((r, i) => r / (i === 0 ? revenue : revs[i - 1]) - 1) as Assumptions["growth"],
    cogsPct: [cogs, cogs, cogs, cogs, cogs],
    opexPct: revs.map((r, i) => 1 - cogs - ebitdas[i] / r) as Assumptions["opexPct"],
    capexPct: [0.06, 0.03, 148 / 8068, 389 / 8783, 433 / 9276],
    taxRate: 0.35,
    dso: (724 / revenue) * 365,
    dio: (509 / ltmCogs) * 365,
    dpo: (1804 / ltmCogs) * 365,
    accruedPct: 0,
    ar0: 724,
    inv0: 509,
    ap0: 1804,
    accrued0: 0,
    ppe0: 4736,
    intangibles0: intangibles,
    existingLife: 15,
    newLife: 15,
    intangibleLife: 40,
    exitMultiple: ev / ebitda,
    fcfMultiple: 20,
    hurdleIrr: 0.2,
  });
  const study: CaseStudy = {
    id: "hilton-2007",
    name: "Hilton Hotels (Blackstone, 2007)",
    kind: "filed",
    tagline: `${x(ev / ebitda, 1)} entry, ${x(debt / ebitda, 1)} leverage, run on what actually happened in 2008 to 2012`,
    summary:
      "The largest hotel buyout, closed in October 2007 with $20.6bn of floating-rate mortgage and mezzanine debt. This case does not use a forecast: the five projection years are Hilton's actual results for 2008 to 2012, published when it went public again in 2013. Revenue fell 15% in 2009 and leverage passed 17 times EBITDA, yet near-zero LIBOR kept the interest bill payable. What the model cannot show is the April 2010 restructuring that cut the debt by $4.0bn.",
    assumptions,
    sources: [
      { id: "proxy", label: "Hilton Hotels Corp definitive proxy (DEFM14A), filed 8 Aug 2007", url: "https://www.sec.gov/Archives/edgar/data/47580/000110465907059886/a07-20270_1defm14a.htm" },
      { id: "close", label: "Hilton Hotels Corp Form 8-K closing press release, filed 24 Oct 2007", url: "https://www.sec.gov/Archives/edgar/data/47580/000110465907076613/a07-27433_1ex99d1.htm" },
      { id: "10q", label: "Hilton Hotels Corp Form 10-Q for the quarter ended 30 Jun 2007, filed 7 Aug 2007", url: "https://www.sec.gov/Archives/edgar/data/47580/000110465907059749/a07-18750_110q.htm" },
      { id: "fy06", label: "Hilton Hotels Corp 2006 earnings release (Form 8-K), filed 31 Jan 2007", url: "https://www.sec.gov/Archives/edgar/data/47580/000110465907006006/a07-2952_1ex99d1.htm" },
      { id: "q207", label: "Hilton Hotels Corp Q2 2007 earnings release (Form 8-K), filed 1 Aug 2007", url: "https://www.sec.gov/Archives/edgar/data/47580/000110465907057621/a07-20701_1ex99d1.htm" },
      { id: "ipo", label: "Hilton Worldwide Holdings IPO prospectus (424B4), filed 13 Dec 2013", url: "https://www.sec.gov/Archives/edgar/data/1585689/000119312513473211/d593452d424b4.htm" },
      { id: "10k13", label: "Hilton Worldwide Holdings Form 10-K for 2013, filed 27 Feb 2014", url: "https://www.sec.gov/Archives/edgar/data/1585689/000158568914000006/a2013hwh10-k.htm" },
      { id: "trd", label: "The Real Deal, citing Bloomberg, 18 May 2018", url: "https://therealdeal.com/2018/05/18/blackstones-overall-profit-from-hilton-deal-14b/" },
    ],
    lines: [
      { item: "Price per share", value: "$47.50", basis: "filed", source: "proxy", note: "Agreed 3 July 2007, closed 24 October 2007." },
      { item: "Purchase price (equity)", value: usd(equityPrice), basis: "filed", source: "proxy", note: "Cash to stockholders and holders of equity awards, \"Financing of the Merger\"." },
      { item: "Net debt at 30 Jun 2007", value: usd(netDebt), basis: "derived", source: "10q", note: "Long-term debt including current maturities of $5,678m less cash of $170m." },
      { item: "Enterprise value", value: usd(ev), basis: "derived", note: "Purchase price plus net debt. The announcement said \"approximately $26 billion\". The proxy's fairness analysis put the price at 15.5x forecast 2007 EBITDA of $1,603m, which is $24.8bn." },
      { item: "Revenue, twelve months to 30 Jun 2007", value: usd(revenue), basis: "derived", source: "10q", note: "2006 revenue of $8,162m rolled forward with the two half-years, with Scandic (sold April 2007) added back for a like-for-like base." },
      { item: "EBITDA, twelve months to 30 Jun 2007", value: usd(ebitda), basis: "derived", source: "q207", note: "The company's Adjusted EBITDA: $1,742m for 2006 plus $839m less $817m for the half-years." },
      { item: "Debt raised", value: usd(debt), basis: "filed", source: "close", note: "Mortgage and mezzanine loans secured on substantially all assets. The split between the two at closing was not filed, so they are modelled as one loan." },
      { item: "Equity invested", value: usd(5700), basis: "filed", source: "close", note: "\"Approximately $5.7 billion\". The model's equity is the balancing figure and equals this by construction. Press later cited $6.5bn including co-investors." },
      { item: "Interest margin", value: "LIBOR + 3.50%", basis: "assumed", note: "Filed only as a range: LIBOR + 0.80% to 5.25% before 2010. This blended figure is set against filed interest expense of $643m in 2011 on about $16.7bn of debt." },
      { item: "Maturity", value: "Beyond the projection", basis: "derived", source: "ipo", note: "Initial maturity was November 2010 with one-year extensions; after the 2010 restructuring they ran to November 2015." },
      { item: "Fees", value: `${usd(adviser, 1)} adviser fee; financing fees 1.5% of debt`, basis: "assumed", source: "proxy", note: "Only the UBS fee was filed. No total was found." },
      { item: "Cash left in the business", value: usd(cashLeft, 0), basis: "derived", note: "The balance of the $26.3bn raised after the items above. It absorbs costs that were not itemised in any filing, including the premium paid on the convertible notes." },
      { item: "Revenue, 2008 to 2012", value: "$8,875m, 7,576, 8,068, 8,783, 9,276", basis: "filed", source: "ipo", note: "Selected Financial Data. Actual results, not a forecast." },
      { item: "EBITDA, 2010 to 2012", value: "$1,564m, 1,753, 1,956", basis: "filed", source: "ipo", note: "Adjusted EBITDA as defined in 2013, which differs from the 2007 definition." },
      { item: "EBITDA, 2008 and 2009", value: "$1,703m, 1,211", basis: "derived", source: "ipo", note: "Adjusted EBITDA was not published for these years. Operating income plus depreciation, amortisation and impairment losses is used; on that basis 2010 would be $1,151m, so these two years are understated against the later ones." },
      { item: "Capital expenditure, 2010 to 2012", value: "$148m, 389, 433", basis: "filed", source: "ipo", note: "2008 and 2009 were not published; 6% and 3% of revenue are assumed." },
      { item: "Working capital at 30 Jun 2007", value: "receivables $724m, inventories $509m, payables and accruals $1,804m", basis: "filed", source: "10q" },
      { item: "Goodwill", value: usd(10500), basis: "filed", source: "ipo", note: "Recorded in purchase accounting. Intangible assets in the model are set to the amount that leaves exactly this much goodwill." },
      { item: "Asset lives", value: "15 years for property, 40 for intangibles", basis: "assumed", note: "Chosen so year-one depreciation and amortisation is close to the $598m reported for 2008." },
      { item: "Tax rate", value: "35%", basis: "filed", source: "10q", note: "Effective rate for the first half of 2007." },
      { item: "LIBOR", value: "2.70%, 0.33%, 0.27%, 0.23%, 0.24%", basis: "assumed", note: "Approximate calendar-year averages of one-month dollar LIBOR for 2008 to 2012, entered from memory and not checked against a published series." },
      { item: "Cost split", value: "Cost of sales 60% of revenue", basis: "assumed", note: "Only the EBITDA margin comes from the filings." },
      { item: "Exit multiple", value: x(ev / ebitda, 1), basis: "assumed", note: "Held at the entry multiple. The December 2013 IPO at $20 a share valued Hilton at roughly 14 to 15 times 2013 Adjusted EBITDA of $2,210m." },
      { item: "Actual outcome", value: "About $14bn profit", basis: "press", source: "trd", note: "Blackstone sold its last shares in May 2018. No filing states its total profit." },
    ],
    mapping: [
      "All $20.6bn is the model's term loan B, floating, with no amortisation and no cash sweep. Surplus cash builds up on the balance sheet instead.",
      "There is no revolver: none appears in the closing disclosure.",
      "Existing Hilton debt is treated as repaid at closing. About $1.4bn of notes were tendered and some debt stayed in place; year-end 2008 debt was $21.2bn.",
    ],
    caveats: [
      "In April 2010 lenders agreed to cut the debt by $4.0bn: $1.8bn of mezzanine was bought back for $819m of new equity and $2.0bn of junior mezzanine was exchanged for equity. The model keeps the original debt, so years three to five overstate debt and interest.",
      "The model exits at the end of 2012. Blackstone listed Hilton in December 2013, kept 76% at the IPO and sold down until 2018, which is where most of the profit was made.",
      "The $5.6bn of impairment charges in 2008 are not modelled; they were non-cash.",
      "EBITDA for the five years mixes two definitions, as flagged above.",
    ],
  };
  return study;
})();

// ───────────────────────── Hologic, Inc., 2026 take-private ─────────────────────────
const hologic = (() => {
  const revenue = 4126.5; // FY2025 4,100.5 + Q1 FY2026 1,047.8 - Q1 FY2025 1,021.8
  const ebitda = 1344.1; // company adjusted EBITDA: 1,339.7 + 330.4 - 326.0
  const equityPrice = 17300;
  const netDebt = 2519 - (2168 + 196.7);
  const ev = equityPrice + netDebt;
  const firstLien = 9500;
  const secondLien = 2000;
  const debt = firstLien + secondLien;
  const cogs = 0.39;
  const ltmOpex = revenue * (1 - cogs) - ebitda;
  const accrued = 570 + 170.9;
  const revs = [4274, 4611, 4920, 5240, 5534];
  const ebitdas = [1430, 1575, 1699, 1851, 1973];
  const capex = (56.7 + 83.8) / revenue;
  const finFeePct = 0.025;
  // The proxy puts total funds needed at about $17.9bn, from equity and debt. Cash left is the balance.
  const cashLeft = 17900 - ev - 109 - debt * finFeePct;
  const assumptions = make({
    dealName: "Hologic (2026)",
    ltmRevenue: revenue,
    ltmEbitda: ebitda,
    entryMultiple: ev / ebitda,
    existingNetDebt: netDebt,
    txnFeePct: 109 / ev,
    finFeePct,
    minCash: cashLeft,
    rolloverEquity: 0,
    revCommitment: 750,
    revDrawTurns: 0,
    revSpread: 0.025,
    tlaTurns: 0,
    tlbTurns: firstLien / ebitda,
    tlbSpread: 0.025,
    tlbAmortPct: 0.01,
    tlbMaturity: 7,
    notesTurns: secondLien / ebitda,
    notesCoupon: 0.087,
    notesMaturity: 8,
    sofr: [0.037, 0.035, 0.034, 0.034, 0.034],
    sofrFloor: 0,
    growth: revs.map((r, i) => r / (i === 0 ? revenue : revs[i - 1]) - 1) as Assumptions["growth"],
    cogsPct: [cogs, cogs, cogs, cogs, cogs],
    opexPct: revs.map((r, i) => 1 - cogs - ebitdas[i] / r) as Assumptions["opexPct"],
    capexPct: [capex, capex, capex, capex, capex],
    taxRate: 0.19,
    dso: (584.2 / revenue) * 365,
    dio: (688.5 / (revenue * cogs)) * 365,
    dpo: (201.1 / (revenue * cogs)) * 365,
    accruedPct: accrued / ltmOpex,
    ar0: 584.2,
    inv0: 688.5,
    ap0: 201.1,
    accrued0: accrued,
    ppe0: 568.3,
    intangibles0: 547.3,
    existingLife: 6,
    newLife: 6,
    intangibleLife: 8,
    exitMultiple: ev / ebitda,
    fcfMultiple: 18,
    hurdleIrr: 0.2,
  });
  const study: CaseStudy = {
    id: "hologic-2026",
    name: "Hologic (Blackstone and TPG, 2026)",
    kind: "filed",
    tagline: `${x(ev / ebitda, 1)} entry, ${x(debt / ebitda, 1)} leverage, closed April 2026`,
    summary:
      "A large-cap medical technology buyout financed in the syndicated loan market: $9.5bn of first-lien and $2.0bn of second-lien term loans against about $1.3bn of trailing EBITDA. Projections are the management forecasts in the merger proxy. Shareholders also received a contingent right worth up to $3.00 a share, which is left out here.",
    assumptions,
    sources: [
      { id: "proxy", label: "Hologic definitive proxy (DEFM14A), filed 23 Dec 2025", url: "https://www.sec.gov/Archives/edgar/data/859737/000114036125046571/ny20058411x2_defm14a.htm" },
      { id: "8k", label: "Hologic Form 8-K on signing, filed 21 Oct 2025", url: "https://www.sec.gov/Archives/edgar/data/859737/000119312525244423/d72397d8k.htm" },
      { id: "pr", label: "Hologic announcement press release (Form 8-K exhibit), filed 21 Oct 2025", url: "https://www.sec.gov/Archives/edgar/data/859737/000119312525244423/d72397dex991.htm" },
      { id: "q1", label: "Hologic Q1 fiscal 2026 earnings release (Form 8-K), filed 29 Jan 2026", url: "https://www.sec.gov/Archives/edgar/data/859737/000114036126002796/ef20064189_ex99-1.htm" },
      { id: "10q", label: "Hologic Form 10-Q for the quarter ended 27 Dec 2025, filed 29 Jan 2026", url: "https://www.sec.gov/Archives/edgar/data/859737/000085973726000008/holx-20251227.htm" },
      { id: "close", label: "Hologic Form 8-K on closing, filed 7 Apr 2026", url: "https://www.sec.gov/Archives/edgar/data/859737/000119312526144632/d135035d8k.htm" },
      { id: "dp", label: "Davis Polk announcement on the acquisition financing, 7 Apr 2026", url: "https://www.davispolk.com/experience/blackstone-and-tpg-12-25-billion-hologic-acquisition-financing-april-2026" },
    ],
    lines: [
      { item: "Price per share", value: "$76.00 plus a contingent right of up to $3.00", basis: "filed", source: "8k", note: "Signed 21 October 2025, closed 7 April 2026. The contingent right pays on breast health revenue in fiscal 2026 and 2027 and is not modelled." },
      { item: "Purchase price (equity)", value: usd(equityPrice), basis: "filed", source: "close", note: "\"Approximately $17.3 billion\" paid to equityholders at closing." },
      { item: "Net debt at 27 Dec 2025", value: usd(netDebt, 1), basis: "derived", source: "10q", note: "Debt principal of $2,519.0m less cash and short-term investments of $2,364.7m." },
      { item: "Enterprise value", value: usd(ev, 0), basis: "derived", note: "Purchase price plus net debt. The announcement said \"up to $18.3 billion\", which counts the full $3.00 contingent right and uses the September 2025 balance sheet." },
      { item: "Revenue, twelve months to 27 Dec 2025", value: usd(revenue, 1), basis: "derived", source: "q1", note: "Fiscal 2025 revenue of $4,100.5m rolled forward one quarter." },
      { item: "EBITDA, twelve months to 27 Dec 2025", value: usd(ebitda, 1), basis: "derived", source: "q1", note: "The company's adjusted EBITDA: $1,339.7m for fiscal 2025 plus $330.4m less $326.0m. It is after stock compensation of about $81m." },
      { item: "First-lien term loans", value: usd(firstLien), basis: "filed", source: "8k", note: "Commitment at signing; a law-firm announcement confirms the same amount at closing. Modelled as term loan B." },
      { item: "Second-lien term loans", value: usd(secondLien), basis: "filed", source: "8k", note: "Modelled as the notes tranche." },
      { item: "Revolver", value: "$750m commitment", basis: "filed", source: "8k", note: "Assumed undrawn at closing." },
      { item: "Interest margins and terms", value: "First lien SOFR + 2.50%, second lien 8.7% fixed", basis: "assumed", note: "Final pricing, maturities and amortisation were not in any filing read. Press reported that pricing tightened in syndication in January 2026." },
      { item: "Leverage", value: x(debt / ebitda, 1), basis: "derived", note: "On the company's own adjusted EBITDA. Press quoted about seven times, which implies a marketing EBITDA with add-backs that is not in any filing." },
      { item: "Total funds needed", value: usd(17900), basis: "filed", source: "proxy", note: "\"Approximately $17.9 billion\", funded by equity and debt. Equity commitments were not given in dollars; $17.9bn less $11.5bn of term loans implies about $6.4bn, which is what the model's balancing equity comes to." },
      { item: "Fees", value: "$109m adviser fee; financing fees 2.5% of debt", basis: "assumed", source: "proxy", note: "Only the Goldman Sachs fee was found." },
      { item: "Cash left in the business", value: usd(cashLeft, 0), basis: "derived", note: "Set so the model's total uses equal the $17.9bn in the proxy." },
      { item: "Revenue, years 1 to 5", value: "$4,274m, 4,611, 4,920, 5,240, 5,534", basis: "filed", source: "proxy", note: "\"September 2025 Forecasts\" for fiscal 2026 to 2030, the case the board and its adviser used." },
      { item: "Adjusted EBITDA, years 1 to 5", value: "$1,430m, 1,575, 1,699, 1,851, 1,973", basis: "filed", source: "proxy" },
      { item: "Capital expenditure", value: pct(capex), basis: "derived", source: "10q", note: "Purchases of property plus equipment placed with customers, over the twelve months, as a share of revenue. The proxy does not give projected capex." },
      { item: "Working capital and fixed assets", value: "receivables $584.2m, inventories $688.5m, payables $201.1m, PP&E $568.3m", basis: "filed", source: "10q", note: "Balance sheet at 27 December 2025. Accrued liabilities in the model include $170.9m of deferred revenue. No purchase accounting has been published." },
      { item: "Tax rate", value: "19%", basis: "filed", source: "q1", note: "The company's non-GAAP effective rate for fiscal 2025." },
      { item: "SOFR path and cost split", value: "3.7% falling to 3.4%; cost of revenue 39%", basis: "assumed", note: "The cost split follows the 61% non-GAAP gross margin. The rate path is a placeholder." },
      { item: "Exit multiple", value: x(ev / ebitda, 1), basis: "assumed", note: "Held at entry. The adviser's valuation in the proxy implied exit multiples of 8.5x to 13.2x." },
    ],
    mapping: [
      "The first-lien term loans are the model's term loan B; the proxy also names a term loan A but gives no amount.",
      "The second-lien loan floats in reality. It is modelled as fixed-rate notes because it does not amortise or sweep.",
      "Existing debt of $2.5bn was repaid or redeemed at closing, as the model assumes.",
    ],
    caveats: [
      "Model year 1 is fiscal 2026, which ends in September 2026 and overlaps the trailing twelve months by one quarter.",
      "The contingent value right, up to about $0.7bn in total, is excluded from price and returns.",
      "Final loan pricing and the equity split between Blackstone, TPG, ADIA and GIC were not disclosed in any filing read.",
    ],
  };
  return study;
})();

// ───────────────────────── Electronic Arts Inc., 2026 take-private ─────────────────────────
const ea = (() => {
  const bookings = 8026; // net bookings, year ended 31 Mar 2026
  const ebitda = 1162 + 656 + 495 + 323; // operating income + stock compensation + change in deferred revenue + D&A
  const equityPrice = (249.3 + 0.003 + 8.0 + 1.4) * 210; // diluted shares in the proxy supplement at $210
  const netDebt = 1500 - (2288 + 116);
  const ev = equityPrice + netDebt;
  const termA = 3250;
  const termB = 6125 + 2000; // dollar loan plus the EUR 1,725m loan at the press-reported dollar equivalent
  const notes = 2875 + 1250 + 2500;
  const coupon = (2875 * 0.0725 + 1250 * 0.0625 + 2500 * 0.0875) / notes;
  const debt = termA + termB + notes;
  const adviser = 110;
  const finFeePct = 0.02;
  const cashLeft = debt + 36400 - ev - adviser - debt * finFeePct; // so equity equals the $36.4bn committed
  const cogs = 0.21;
  const ltmOpex = bookings * (1 - cogs) - ebitda;
  const revs = [8250, 10000, 10400, 10820, 11250];
  const ebitdas = [3003, 4200, 4060, 4328, 4500];
  const assumptions = make({
    dealName: "Electronic Arts (2026)",
    ltmRevenue: bookings,
    ltmEbitda: ebitda,
    entryMultiple: ev / ebitda,
    existingNetDebt: netDebt,
    txnFeePct: adviser / ev,
    finFeePct,
    minCash: cashLeft,
    rolloverEquity: 5210,
    revCommitment: 500,
    revDrawTurns: 0,
    revSpread: 0.0275,
    tlaTurns: termA / ebitda,
    tlaSpread: 0.0275,
    tlaAmortPct: 0.05,
    tlaMaturity: 5,
    tlbTurns: termB / ebitda,
    tlbSpread: 0.035,
    tlbAmortPct: 0.01,
    tlbMaturity: 7,
    notesTurns: notes / ebitda,
    notesCoupon: coupon,
    notesMaturity: 8,
    sofr: [0.036, 0.034, 0.033, 0.033, 0.033],
    sofrFloor: 0,
    growth: revs.map((r, i) => r / (i === 0 ? bookings : revs[i - 1]) - 1) as Assumptions["growth"],
    cogsPct: [cogs, cogs, cogs, cogs, cogs],
    opexPct: revs.map((r, i) => 1 - cogs - ebitdas[i] / r) as Assumptions["opexPct"],
    capexPct: revs.map((r) => 225 / r) as Assumptions["capexPct"],
    taxRate: 0.19,
    dso: (524 / bookings) * 365,
    dio: 0,
    dpo: (88 / (bookings * cogs)) * 365,
    accruedPct: 1129 / ltmOpex,
    ar0: 524,
    inv0: 0,
    ap0: 88,
    accrued0: 1129,
    ppe0: 618,
    intangibles0: 173,
    existingLife: 5,
    newLife: 5,
    intangibleLife: 5,
    exitMultiple: ev / ebitda,
    fcfMultiple: 25,
    hurdleIrr: 0.2,
  });
  const study: CaseStudy = {
    id: "ea-2026",
    name: "Electronic Arts (PIF, Silver Lake and Affinity, 2026)",
    kind: "filed",
    tagline: `${x(ev / ebitda, 1)} entry, ${x(debt / ebitda, 1)} leverage, about $18bn of debt and $36bn of equity`,
    summary:
      "The largest leveraged buyout on record, agreed in September 2025 and closed in August 2026. Two-thirds of the price was equity, including the Saudi Public Investment Fund rolling its existing stake. The debt is spread across term loans and secured and unsecured notes. Projections are the management forecasts in the merger proxy, which count stock compensation as an add-back.",
    assumptions,
    sources: [
      { id: "proxy", label: "Electronic Arts definitive proxy (DEFM14A), filed 20 Nov 2025", url: "https://www.sec.gov/Archives/edgar/data/712515/000114036125042872/ny20056157x2_defm14a.htm" },
      { id: "supp", label: "Electronic Arts Form 8-K proxy supplement, filed 15 Dec 2025", url: "https://www.sec.gov/Archives/edgar/data/712515/000114036125045522/ef20061213_8k.htm" },
      { id: "pr", label: "Electronic Arts announcement press release (Form 8-K exhibit), filed 29 Sep 2025", url: "https://www.sec.gov/Archives/edgar/data/712515/000114036125036415/ef20056167_ex99-1.htm" },
      { id: "close", label: "Electronic Arts Form 8-K on closing, filed 4 Aug 2026", url: "https://www.sec.gov/Archives/edgar/data/712515/000114036126031157/ef20079099_8k.htm" },
      { id: "13d", label: "Public Investment Fund Schedule 13D/A, filed 5 Aug 2026", url: "https://www.sec.gov/Archives/edgar/data/712515/000114036126031415/primary_doc.xml" },
      { id: "fy26", label: "Electronic Arts fiscal 2026 earnings release (Form 8-K), filed 5 May 2026", url: "https://www.sec.gov/Archives/edgar/data/712515/000071251526000053/earningspressrelease2026_0.htm" },
      { id: "10q", label: "Electronic Arts Form 10-Q for the quarter ended 30 Jun 2026, filed 3 Aug 2026", url: "https://www.sec.gov/Archives/edgar/data/712515/000162828026051829/ea-20260630.htm" },
      { id: "octus", label: "Octus, 24 Mar 2026", url: "https://octus.com/resources/articles/electronic-arts-bonds-land-tight-of-price-talk-in-highly-anticipated-jpmorgan-led-syndication-lbo-debt-financing-gathers-45b-in-demand-from-investors/" },
    ],
    lines: [
      { item: "Price per share", value: "$210.00", basis: "filed", source: "proxy", note: "Signed 28 September 2025, closed 4 August 2026." },
      { item: "Purchase price (equity)", value: usd(equityPrice, 0), basis: "derived", source: "supp", note: "258.7 million diluted shares used in the adviser's analysis at $210. No filing states an equity value." },
      { item: "Net debt at 30 Jun 2026", value: usd(netDebt), basis: "derived", source: "10q", note: "Note principal of $1,500m less cash and short-term investments of $2,404m. Negative: net cash." },
      { item: "Enterprise value", value: usd(ev, 0), basis: "derived", note: "The announcement said about $55bn, on the September 2025 balance sheet when the company had net debt." },
      { item: "Net bookings, year to 31 Mar 2026", value: usd(bookings), basis: "filed", source: "fy26", note: "Used as revenue because the proxy forecasts are in net bookings. GAAP net revenue was $7,531m." },
      { item: "EBITDA, year to 31 Mar 2026", value: usd(ebitda), basis: "derived", source: "fy26", note: "Operating income $1,162m plus stock compensation $656m, change in deferred revenue $495m and depreciation and amortisation $323m, following the proxy's definition. The company reports no EBITDA. Counting stock compensation as a cost gives $1,980m." },
      { item: "Term loan A", value: usd(termA), basis: "filed", source: "close", note: "Pricing was not disclosed; SOFR + 2.75% and 5% a year amortisation are assumed." },
      { item: "Term loan B", value: usd(termB), basis: "derived", source: "close", note: "$6,125m plus a EUR 1,725m loan, taken at the roughly $2bn equivalent reported by Octus. Priced at SOFR + 3.50% per press." },
      { item: "Secured and unsecured notes", value: `${usd(notes)} at ${pct(coupon, 2)}`, basis: "derived", source: "close", note: "$2,875m at 7.25%, EUR 1,080m at 6.25% (about $1,250m) and $2,500m at 8.75%, combined at their weighted coupon." },
      { item: "Total funded debt", value: `${usd(debt)}, ${x(debt / ebitda, 1)} EBITDA`, basis: "derived", note: "The commitment was $20bn. Lenders were shown about 5.3x on a marketing EBITDA of $3.4bn that includes cost savings (Octus)." },
      { item: "Equity commitment", value: usd(36400), basis: "filed", source: "proxy", note: "The model's equity equals this by construction (see cash left in the business). The split between the three investors was not filed." },
      { item: "Rolled-over stake", value: usd(5210), basis: "filed", source: "13d", note: "The Public Investment Fund's 24.8 million existing shares at $210, counted inside the $36.4bn." },
      { item: "Fees", value: "$110m adviser fee; financing fees 2% of debt", basis: "assumed", source: "proxy", note: "Only the Goldman Sachs fee was found." },
      { item: "Cash left in the business", value: usd(cashLeft, 0), basis: "derived", note: "No sources and uses was filed. Set so the equity needed equals the $36.4bn committed." },
      { item: "Net bookings, years 1 to 5", value: "$8,250m, 10,000, 10,400, 10,820, 11,250", basis: "filed", source: "proxy", note: "Management forecasts for fiscal 2027 to 2031." },
      { item: "Adjusted EBITDA, years 1 to 5", value: "$3,003m, 4,200, 4,060, 4,328, 4,500", basis: "filed", source: "proxy", note: "Before stock compensation, which the forecasts put at $680m a year." },
      { item: "Capital expenditure", value: "About $225m a year", basis: "derived", source: "supp", note: "Backed out of the forecast free cash flow; the proxy has no capex row." },
      { item: "Working capital and fixed assets", value: "receivables $524m, payables $88m, accrued $1,129m, PP&E $618m", basis: "filed", source: "10q", note: "At 30 June 2026. Deferred revenue is left out because the forecasts already include its movement in EBITDA." },
      { item: "Tax rate", value: "19%", basis: "filed", source: "fy26", note: "The company's management tax rate. The GAAP rate for fiscal 2026 was 24.8%." },
      { item: "SOFR path and cost split", value: "3.6% falling to 3.3%; cost of revenue 21%", basis: "assumed" },
      { item: "Exit multiple", value: x(ev / ebitda, 1), basis: "assumed", note: "Held at entry. The proxy's valuation used a perpetuity growth method, so it gives no exit multiple to borrow." },
    ],
    mapping: [
      "Term loans A and B map directly. The euro term loan is added to term loan B.",
      "The three note issues are one fixed-rate tranche.",
      "Existing notes were redeemed or defeased, which the model treats as repaid at closing.",
    ],
    caveats: [
      "Stock compensation of about $650m a year is not a cash cost in this model. After a buyout it usually becomes one, which would lower cash flow and returns.",
      "Model year 1 is fiscal 2027, which began four months before closing.",
      "Euro amounts use press-reported dollar equivalents, and term loan pricing is from syndication reports, not filings.",
    ],
  };
  return study;
})();

// ───────────────────────── Skechers U.S.A., Inc., 2025 take-private ─────────────────────────
const skechers = (() => {
  const revenue = 9411.7; // FY2024 8,969.4 + H1 2025 4,851.6 - H1 2024 4,409.2
  const ebitda = 837.1 + 229.0; // operating income plus D&A, same twelve months
  const equityPrice = 10222.1;
  const netDebt = 584.3 - (1377.2 + 106.3 + 157.5);
  const ev = equityPrice + netDebt;
  const termLoans = 3024.8;
  const secured = 1170;
  const pik = 2200;
  const notes = secured + pik;
  const notesInterest = secured * 0.0525 + pik * 0.1075;
  const debt = termLoans + notes;
  const fees = 28 + 24.7;
  const cashLeft = debt + 673.3 + 3796.4 - ev - fees - 207.2; // so new equity equals 3G's $3,796.4m
  const cogs = 4454.7 / revenue;
  const ltmOpex = revenue * (1 - cogs) - ebitda;
  const revs = [9434, 10074, 11022, 12205, 13266];
  const ebitdas = [947, 1119, 1292, 1560, 1767];
  const capex = [746, 375, 400, 414, 463];
  const intangibles = 4900 + 40;
  const assumptions = make({
    dealName: "Skechers (2025)",
    ltmRevenue: revenue,
    ltmEbitda: ebitda,
    entryMultiple: ev / ebitda,
    existingNetDebt: netDebt,
    txnFeePct: fees / ev,
    finFeePct: 207.2 / debt,
    minCash: cashLeft,
    rolloverEquity: 673.3,
    revCommitment: 1600,
    revDrawTurns: 0,
    revSpread: 0.03,
    revUndrawnFee: 0.00375,
    tlaTurns: 0,
    tlbTurns: termLoans / ebitda,
    tlbSpread: 0.024,
    tlbAmortPct: 15.6 / termLoans,
    tlbMaturity: 7,
    notesTurns: notes / ebitda,
    notesCoupon: notesInterest / notes,
    notesPikPct: (pik * 0.1075) / notesInterest,
    notesMaturity: 8,
    sofr: [0.042, 0.037, 0.035, 0.034, 0.034],
    sofrFloor: 0,
    growth: revs.map((r, i) => r / (i === 0 ? revenue : revs[i - 1]) - 1) as Assumptions["growth"],
    cogsPct: [cogs, cogs, cogs, cogs, cogs],
    opexPct: revs.map((r, i) => 1 - cogs - ebitdas[i] / r) as Assumptions["opexPct"],
    capexPct: revs.map((r, i) => capex[i] / r) as Assumptions["capexPct"],
    taxRate: 0.17,
    dso: (1149.3 / revenue) * 365,
    dio: (1871.8 / (revenue * cogs)) * 365,
    dpo: (1159.9 / (revenue * cogs)) * 365,
    accruedPct: 356.3 / ltmOpex,
    ar0: 1149.3,
    inv0: 1871.8,
    ap0: 1159.9,
    accrued0: 356.3,
    ppe0: 2075.3,
    intangibles0: intangibles,
    existingLife: 12,
    newLife: 10,
    intangibleLife: 50,
    exitMultiple: ev / ebitda,
    fcfMultiple: 20,
    hurdleIrr: 0.2,
  });
  const study: CaseStudy = {
    id: "skechers-2025",
    name: "Skechers (3G Capital, 2025)",
    kind: "filed",
    tagline: `${x(ev / ebitda, 1)} entry, ${x(debt / ebitda, 1)} leverage, $2.2bn of notes paying interest in kind`,
    summary:
      "The largest footwear buyout, closed in September 2025. A third of the debt is a pay-in-kind toggle note at 10.75%, which the filings show accruing to principal instead of being paid in cash, so debt grows even as the term loans are repaid. Shareholders could take part of their price in units of the new owner. Because the buyer kept filing, the actual financing and purchase accounting are public.",
    assumptions,
    sources: [
      { id: "s4", label: "Beach Acquisition Co Parent Form S-4, filed 10 Jun 2025", url: "https://www.sec.gov/Archives/edgar/data/2066659/000110465925057993/tm2516935-1_s4.htm" },
      { id: "lender", label: "Skechers Form 8-K with lender presentation figures, filed 17 Jun 2025", url: "https://www.sec.gov/Archives/edgar/data/1065837/000119312525141701/d933544dex991.htm" },
      { id: "10q", label: "Skechers Form 10-Q for the quarter ended 30 Jun 2025, filed 8 Aug 2025", url: "https://www.sec.gov/Archives/edgar/data/1065837/000095017025105871/R2.htm" },
      { id: "close", label: "Skechers Form 8-K on closing, filed 12 Sep 2025", url: "https://www.sec.gov/Archives/edgar/data/1065837/000119312525201846/d41926d8k.htm" },
      { id: "pf", label: "Beach Acquisition Co Parent Form 8-K/A pro forma financials, filed 6 Oct 2025", url: "https://www.sec.gov/Archives/edgar/data/2066659/000110465925097112/tm2527035d1_ex99-3.htm" },
      { id: "10k", label: "Beach Acquisition Co Parent Form 10-K for 2025, filed 26 Mar 2026", url: "https://www.sec.gov/Archives/edgar/data/2066659/000119312526126281/R2.htm" },
    ],
    lines: [
      { item: "Price per share", value: "$63.00 cash, or $57.00 plus one unit", basis: "filed", source: "close", note: "Announced 5 May 2025, closed 12 September 2025. The unit election was capped at 20% of shares." },
      { item: "Purchase price (equity)", value: usd(equityPrice, 1), basis: "filed", source: "10k", note: "Total merger consideration in Note 2, including $673.3m of rolled-over units." },
      { item: "Net debt at 30 Jun 2025", value: usd(netDebt, 1), basis: "derived", source: "10q", note: "Borrowings of $584.3m less cash and investments of $1,641.0m. Negative: net cash." },
      { item: "Enterprise value", value: usd(ev, 0), basis: "derived", note: "Purchase price plus net debt. Not stated in any filing read; press cited about $9.4bn." },
      { item: "Revenue, twelve months to 30 Jun 2025", value: usd(revenue, 1), basis: "derived", source: "10q", note: "2024 sales of $8,969.4m rolled forward with the two half-years." },
      { item: "EBITDA, twelve months to 30 Jun 2025", value: usd(ebitda, 1), basis: "derived", source: "10q", note: "Operating income of $837.1m plus depreciation and amortisation of $229.0m, the same basis as the management projections. Lenders were shown adjusted EBITDA of $1,218m for the year to March 2025, which adds back stock compensation and other items." },
      { item: "First-lien term loans", value: usd(termLoans, 1), basis: "filed", source: "pf", note: "$1,555m and EUR 1,250m, due 2032. The dollar loan amortises $15.6m a year." },
      { item: "Term loan margin", value: "SOFR + 2.40%", basis: "derived", source: "10k", note: "Set so the blended rate matches the 7.31% and 5.55% reported on the dollar and euro loans at 31 December 2025. The contractual margins are SOFR + 3.00% to 3.25% and Euribor + 3.25% to 3.50%." },
      { item: "Senior secured notes", value: "EUR 1,000m ($1,170m) at 5.25%", basis: "filed", source: "10k" },
      { item: "PIK toggle notes", value: "$2,200m at 10.00% cash or 10.75% in kind", basis: "filed", source: "10k", note: "$105.4m of interest had been accrued in kind by 31 December 2025, so the model pays this tranche in kind." },
      { item: "Notes tranche in the model", value: `${usd(notes)} at ${pct(notesInterest / notes, 2)}, ${pct((pik * 0.1075) / notesInterest, 0)} in kind`, basis: "derived", note: "The two note issues combined." },
      { item: "Revolver", value: "$1,600m commitment, undrawn", basis: "filed", source: "10k" },
      { item: "3G Capital cash equity", value: usd(3796.4, 1), basis: "filed", source: "pf", note: "The model's new equity equals this by construction (see cash left in the business)." },
      { item: "Rolled-over units", value: usd(673.3, 1), basis: "filed", source: "10k", note: "Shareholders who chose the mixed election, at the $29.00 contribution price per unit." },
      { item: "Fees", value: `${usd(fees, 1)} transaction costs, $207.2m financing costs and discount`, basis: "filed", source: "pf" },
      { item: "Cash left in the business", value: usd(cashLeft, 0), basis: "derived", note: "Set so the equity needed equals 3G's contribution. Reported cash was $2,303m at 30 September 2025, before dissenting shareholders were paid." },
      { item: "Sales, years 1 to 5", value: "$9,434m, 10,074, 11,022, 12,205, 13,266", basis: "filed", source: "s4", note: "\"Skechers Management Projections\" for 2025 to 2029." },
      { item: "EBITDA, years 1 to 5", value: "$947m, 1,119, 1,292, 1,560, 1,767", basis: "filed", source: "s4", note: "Operating income plus depreciation and amortisation, after stock compensation." },
      { item: "Capital expenditure, years 1 to 5", value: "$746m, 375, 400, 414, 463", basis: "derived", source: "s4", note: "2025 is filed. Later years are backed out of the projected free cash flow because the table was cut off in the copy read." },
      { item: "Working capital at 30 Jun 2025", value: "receivables $1,149.3m, inventory $1,871.8m, payables $1,159.9m, accrued $356.3m", basis: "filed", source: "10q" },
      { item: "Intangible assets", value: usd(intangibles), basis: "filed", source: "10k", note: "Purchase accounting: a $4,900m brand with an indefinite life and $40m of customer relationships. A 50-year life is used so amortisation is small." },
      { item: "Tax rate", value: "17%", basis: "derived", source: "10q", note: "Tax of $151.9m on pre-tax income of $884.4m over the twelve months." },
      { item: "SOFR path and exit multiple", value: `4.2% falling to 3.4%; exit at ${x(ev / ebitda, 1)}`, basis: "assumed", note: "The exit multiple is held at entry. The adviser's valuation section was not readable in the copy fetched." },
    ],
    mapping: [
      "The dollar and euro first-lien loans are the model's term loan B. There is no term loan A.",
      "The secured notes and the PIK toggle notes are one notes tranche, with the in-kind share set to the PIK notes' share of its interest.",
      "About $510m of joint-venture and overseas borrowings stayed in place; the model treats all existing debt as repaid.",
    ],
    caveats: [
      "Model year 1 is calendar 2025, two-thirds of which preceded closing.",
      "Minority partners in Skechers' joint ventures take $70m to $90m of net income a year. The model gives all of it to the sponsor.",
      "The euro loan carries a lower rate than the dollar loan; the model uses one blended margin and ignores currency moves.",
    ],
  };
  return study;
})();

// ───────────────────────── Walgreens Boots Alliance, 2025 take-private ─────────────────────────
const walgreens = (() => {
  const revenue = 154581; // FY2024 147,658 + nine months FY2025 117,034 - nine months FY2024 110,111
  const depreciation = 2431 - 1010; // D&A less acquisition-related amortisation, same twelve months
  const ebitda = 2360 + depreciation + 139; // adjusted operating income + depreciation + stock compensation
  const equityPrice = 865.560675 * 11.45;
  const netDebt = 7366 - (766 + 64);
  const ev = equityPrice + netDebt;
  const termLoans = 2500 + 2250 + 2500; // US retail FILO, international and Shields term loans as committed
  const termSpread = (2500 * 0.07 + 2250 * 0.045 + 2500 * 0.06) / termLoans;
  const bonds = 2000;
  const preferred = 1250;
  const notes = bonds + preferred;
  const notesInterest = bonds * 0.085 + preferred * 0.14;
  const funded = 13330;
  const abl = funded - termLoans - bonds; // the balance of funded debt, taken as asset-based borrowings
  const debt = funded + preferred;
  const fees = 150.1 + 120;
  const finFees = 0.025 * funded;
  const rollover = 1667.4;
  const newEquity = 2500 + 77.6;
  const cashLeft = debt + rollover + newEquity - ev - fees - finFees;
  const cogs = 128108 / revenue;
  const ltmOpex = revenue * (1 - cogs) - ebitda;
  const revs = [154584, 149874, 155917, 161197, 166548];
  const ebitdas = [3710, 3747, 4136, 4442, 4696];
  // Filed unlevered free cash flow. It is far below EBITDA less capex because of cash taxes, legal
  // settlements and restructuring, so the model's capex line is set to the whole gap.
  const ufcf = [1989, 992, 1025, 1296, 1607];
  const assumptions = make({
    dealName: "Walgreens (2025)",
    ltmRevenue: revenue,
    ltmEbitda: ebitda,
    entryMultiple: ev / ebitda,
    existingNetDebt: netDebt,
    txnFeePct: fees / ev,
    finFeePct: finFees / debt,
    minCash: cashLeft,
    rolloverEquity: rollover,
    revCommitment: 4500 + 850 + 100,
    revDrawTurns: abl / ebitda,
    revSpread: 0.0225,
    revUndrawnFee: 0.00375,
    tlaTurns: 0,
    tlbTurns: termLoans / ebitda,
    tlbSpread: termSpread,
    tlbAmortPct: 0,
    tlbMaturity: 6,
    notesTurns: notes / ebitda,
    notesCoupon: notesInterest / notes,
    notesPikPct: (preferred * 0.14) / notesInterest,
    notesMaturity: 8,
    sofr: [0.045, 0.039, 0.035, 0.034, 0.034],
    sofrFloor: 0,
    growth: revs.map((r, i) => r / (i === 0 ? revenue : revs[i - 1]) - 1) as Assumptions["growth"],
    cogsPct: [cogs, cogs, cogs, cogs, cogs],
    opexPct: revs.map((r, i) => 1 - cogs - ebitdas[i] / r) as Assumptions["opexPct"],
    capexPct: revs.map((r, i) => (ebitdas[i] - ufcf[i]) / r) as Assumptions["capexPct"],
    taxRate: 0,
    dso: (6554 / revenue) * 365,
    dio: (7320 / (revenue * cogs)) * 365,
    dpo: (13617 / (revenue * cogs)) * 365,
    accruedPct: 9249 / ltmOpex,
    ar0: 6554,
    inv0: 7320,
    ap0: 13617,
    accrued0: 9249,
    ppe0: 8965,
    intangibles0: 10845,
    existingLife: 7,
    newLife: 8,
    intangibleLife: 12,
    exitMultiple: ev / ebitda,
    fcfMultiple: 12,
    hurdleIrr: 0.2,
  });
  const study: CaseStudy = {
    id: "walgreens-2025",
    name: "Walgreens Boots Alliance (Sycamore Partners, 2025)",
    kind: "filed",
    tagline: `${x(ev / ebitda, 1)} entry before leases and legal liabilities, ${x(debt / ebitda, 1)} leverage`,
    summary:
      "A pharmacy chain with $155bn of sales and a 2.4% EBITDA margin, bought for $11.45 a share after years of decline. The headline multiple is low because most of the obligations are not debt: $21.7bn of store leases and $5.5bn of accrued litigation sit outside it. Sycamore financed each business separately and split the group into five companies at closing. The model flattens that into one capital structure, so read it as an approximation. On management's own projections, cash flow barely covers the new interest bill, so the return has to come from selling the pieces, not from paying down debt.",
    assumptions,
    sources: [
      { id: "proxy", label: "Walgreens Boots Alliance definitive proxy (DEFM14A), filed 6 Jun 2025", url: "https://www.sec.gov/Archives/edgar/data/1618921/000119312525137049/d942554ddefm14a.htm" },
      { id: "pr", label: "Walgreens Boots Alliance announcement press release (Form 8-K exhibit), filed 6 Mar 2025", url: "https://www.sec.gov/Archives/edgar/data/1618921/000119312525048544/d907486dex991.htm" },
      { id: "10q", label: "Walgreens Boots Alliance Form 10-Q for the quarter ended 31 May 2025, filed 26 Jun 2025", url: "https://www.sec.gov/Archives/edgar/data/1618921/000161892125000056/wba-20250531.htm" },
      { id: "q3", label: "Walgreens Boots Alliance Q3 fiscal 2025 earnings release (Form 8-K), filed 26 Jun 2025", url: "https://www.sec.gov/Archives/edgar/data/1618921/000119312525147528/d919053dex991.htm" },
      { id: "close", label: "Walgreens Boots Alliance Form 8-K on closing, filed 28 Aug 2025", url: "https://www.sec.gov/Archives/edgar/data/1618921/000119312525190603/d87240d8k.htm" },
    ],
    lines: [
      { item: "Price per share", value: "$11.45 plus a right to up to $3.00", basis: "filed", source: "pr", note: "Announced 6 March 2025, closed 28 August 2025. The extra right depends on proceeds from selling the VillageMD interests and is not modelled." },
      { item: "Purchase price (equity)", value: usd(equityPrice, 0), basis: "derived", source: "proxy", note: "865.6 million shares at the record date at $11.45." },
      { item: "Net debt at 31 May 2025", value: usd(netDebt), basis: "derived", source: "10q", note: "Debt of $7,366m less cash and marketable securities of $830m." },
      { item: "Enterprise value", value: usd(ev, 0), basis: "derived", note: "The announcement's \"up to $23.7 billion\" adds leases, opioid liabilities and the full $3.00 right, and nets off equity investments. It is not comparable." },
      { item: "Sales, twelve months to 31 May 2025", value: usd(revenue), basis: "derived", source: "10q", note: "Fiscal 2024 sales of $147,658m rolled forward nine months." },
      { item: "EBITDA, twelve months to 31 May 2025", value: usd(ebitda), basis: "derived", source: "q3", note: "The proxy's definition: adjusted operating income ($2,360m) plus depreciation ($1,421m) and stock compensation ($139m). The proxy itself cites $3,662m for the year to November 2024." },
      { item: "Debt funded at closing", value: usd(funded), basis: "filed", source: "proxy", note: "Stated as a total. The split by facility was not disclosed, so the three lines below are a reconstruction from the commitments." },
      { item: "Term loans", value: `${usd(termLoans)} at SOFR + ${pct(termSpread, 2)}`, basis: "derived", source: "proxy", note: "Three committed loans: $2,500m at SOFR + 7.00% on the US pharmacy business, $2,250m at SOFR + 4.50% on Boots, and $2,500m at SOFR + 6.00% on Shields. Combined at their weighted margin." },
      { item: "Boots secured notes", value: usd(bonds), basis: "filed", source: "proxy", note: "Committed as a bridge or notes of up to $2,000m. The 8.5% coupon is an assumption; the rate was set at pricing and not filed." },
      { item: "Asset-based borrowings", value: usd(abl), basis: "derived", note: "The rest of the $13,330m, taken as drawings on the asset-based facilities, which totalled $5,450m of commitments." },
      { item: "Preferred equity", value: "$1,250m at 14%, compounding", basis: "filed", source: "proxy", note: "Issued at the Boots level. Treated here as debt paying in kind, which is the conservative reading for the common equity." },
      { item: "Sycamore equity", value: usd(2500), basis: "filed", source: "proxy" },
      { item: "Stefano Pessina reinvestment", value: "$1,667.4m rolled plus $77.6m of new cash", basis: "filed", source: "proxy", note: "His 145.6 million shares, 16.8% of the company." },
      { item: "Total funds needed", value: usd(18800), basis: "filed", source: "proxy", note: "The sources above add to $18,825m. Cash left in the business is the balance after the purchase, refinancing and fees." },
      { item: "Fees", value: "$150.1m company costs, about $120m buyer advisory fees", basis: "filed", source: "proxy", note: "Financing fees of 2.5% of funded debt are assumed." },
      { item: "Sales, years 1 to 5", value: "$154,584m, 149,874, 155,917, 161,197, 166,548", basis: "filed", source: "proxy", note: "\"February Projections\" for fiscal 2025 to 2029; the last two years are extrapolations by management." },
      { item: "Adjusted EBITDA, years 1 to 5", value: "$3,710m, 3,747, 4,136, 4,442, 4,696", basis: "filed", source: "proxy" },
      { item: "Unlevered free cash flow, years 1 to 5", value: "$1,989m, 992, 1,025, 1,296, 1,607", basis: "filed", source: "proxy", note: "Same projections. Far below EBITDA: capex is about 30% of EBITDA, and the rest of the gap is cash taxes, legal settlements and restructuring." },
      { item: "Capex and other cash costs", value: "EBITDA less the free cash flow above", basis: "derived", source: "proxy", note: "The model's capex line carries the whole gap so that cash flow before interest matches the filed figures. Taxes are inside it, so the tax rate is set to zero. Fixed assets in the model are overstated as a result." },
      { item: "Working capital and fixed assets", value: "receivables $6,554m, inventories $7,320m, payables $13,617m, accrued $9,249m, PP&E $8,965m", basis: "filed", source: "10q", note: "At 31 May 2025." },
      { item: "SOFR path and exit multiple", value: `4.5% falling to 3.4%; exit at ${x(ev / ebitda, 1)}`, basis: "assumed" },
    ],
    mapping: [
      "The real financing sat in four separate silos (US pharmacy, Boots, Shields and a property company). They are combined into one borrower here.",
      "The asset-based facilities are the model's revolver, the three term loans are term loan B, and the Boots notes plus the preferred equity are the notes tranche.",
      "Most existing notes were tendered or redeemed at closing; about $92m stayed outstanding.",
    ],
    caveats: [
      "Operating leases of $21.7bn and accrued litigation of $5.5bn are not in debt. Rent is inside EBITDA, and settlement payments are inside the filed free cash flow the model is matched to.",
      "Model year 1 is fiscal 2025, which ended three days after closing.",
      "The five businesses were separated at closing and will be sold or refinanced on their own timetables. A single five-year exit is a simplification.",
      "The right to VillageMD sale proceeds, worth up to about $2.7bn to former shareholders, is excluded.",
    ],
  };
  return study;
})();

/** Deals rebuilt from public filings, most recent first. Every figure is tagged with its basis and source document. */
const FILED_CASES: CaseStudy[] = [ea, hologic, skechers, walgreens, ...twitter, coupa, dell, hilton];

export const CASES: CaseStudy[] = [...FILED_CASES, ...ILLUSTRATIVE_CASES];
