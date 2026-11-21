/**
 * Workbook specification for the Excel export.
 *
 * The model is described once, as plain data: every cell is an input, a formula string, static text
 * or a static value. The xlsx writer renders this spec, and the tests evaluate the same formula
 * strings and compare them with the TypeScript engine, so the export cannot drift from the app.
 *
 * Conventions: column A holds labels, B holds scalars and the closing balance, C to G hold years 1-5.
 * Formula cells contain no numeric constants other than the structural 0 and 1.
 */
import { runModel, scenarioIndex } from "@/lib/lbo/engine";
import { entryGrid, leverageAdjAxis, leverageGrid } from "@/lib/lbo/sensitivity";
import type { Assumptions, Model, Period } from "@/lib/lbo/types";

export type CellKind = "input" | "formula" | "text" | "static";
export type RowStyle = "title" | "note" | "section" | "header" | "normal" | "total" | "check" | "memo";

export interface CellSpec {
  kind: CellKind;
  value?: number | string;
  formula?: string;
  /** Engine value for this cell: the cached result in the file and the figure the tests assert. */
  expected?: number;
  fmt?: string;
}

export interface RowSpec {
  style: RowStyle;
  cells: Record<string, CellSpec>;
}

export interface DataTableSpec {
  ref: string; // body range, e.g. C60:I66
  rowInput: string; // cell the top-row values are substituted into
  colInput: string; // cell the left-column values are substituted into
}

export interface SheetSpec {
  name: string;
  rows: RowSpec[]; // rows[0] is Excel row 1
  widths: Record<string, number>;
  freeze: { col: number; row: number };
  dataTables: DataTableSpec[];
}

export interface WorkbookSpec {
  sheets: SheetSpec[];
  model: Model;
}

export const FMT = {
  money: '#,##0.0_);(#,##0.0);"-"_)',
  pct: '0.0%_);(0.0%);"-"_)',
  rate: "0.000%",
  mult: '0.0"x"',
  turns: '0.00"x"',
  int: "0",
  year: '"Year "0',
  check: "0.000;-0.000;0.000",
  flag: "0",
};

const YEAR_COLS = ["C", "D", "E", "F", "G"] as const;
const prevCol = (c: string) => String.fromCharCode(c.charCodeAt(0) - 1);

type Lazy = () => string;
interface LazyCell extends Omit<CellSpec, "formula"> {
  f?: Lazy;
}
interface LazyRow {
  style: RowStyle;
  cells: Record<string, LazyCell>;
}

class SheetBuilder {
  rows: LazyRow[] = [];
  index = new Map<string, number>();
  dataTables: DataTableSpec[] = [];

  constructor(
    private book: BookBuilder,
    public name: string,
    public widths: Record<string, number>,
    public freeze: { col: number; row: number },
  ) {}

  private push(row: LazyRow, key?: string) {
    this.rows.push(row);
    if (key) {
      if (this.index.has(key)) throw new Error(`Duplicate row key ${this.name}.${key}`);
      this.index.set(key, this.rows.length);
    }
    return this.rows.length;
  }

  get nextRow() {
    return this.rows.length + 1;
  }

  row(key: string) {
    const n = this.index.get(key);
    if (!n) throw new Error(`Unknown row ${this.name}.${key}`);
    return n;
  }

  /** Reference to a row of this or another sheet, as seen from this sheet. */
  ref(key: string, col: string, opts: { sheet?: string; abs?: boolean } = {}) {
    const target = opts.sheet ?? this.name;
    const n = this.book.sheet(target).row(key);
    const cell = opts.abs ? `$${col}$${n}` : `${col}${n}`;
    return target === this.name ? cell : `${target}!${cell}`;
  }

  /** Absolute reference to a scalar on the Inputs sheet. */
  inp(key: string) {
    return this.ref(key, "B", { sheet: "Inputs", abs: true });
  }

  /** Reference to a per-year input, same column. */
  inpY(key: string, col: string) {
    return this.ref(key, col, { sheet: "Inputs" });
  }

  blank() {
    this.push({ style: "normal", cells: {} });
  }

  title(text: string, note?: string) {
    this.push({ style: "title", cells: { A: { kind: "text", value: text } } });
    if (note) this.push({ style: "note", cells: { A: { kind: "text", value: note } } });
  }

  note(text: string) {
    this.push({ style: "note", cells: { A: { kind: "text", value: text } } });
  }

  section(text: string) {
    this.blank();
    this.push({ style: "section", cells: { A: { kind: "text", value: text } } });
  }

  /** Column header row with year numbers linked to the Inputs sheet. */
  yearHeader(label: string, bLabel: string) {
    const cells: Record<string, LazyCell> = {
      A: { kind: "text", value: label },
      B: { kind: "text", value: bLabel },
    };
    YEAR_COLS.forEach((c, i) => {
      cells[c] = { kind: "formula", f: () => this.inpY("year", c), expected: i + 1, fmt: FMT.year };
    });
    this.push({ style: "header", cells }, "year");
  }

  textHeader(labels: Record<string, string>) {
    const cells: Record<string, LazyCell> = {};
    for (const [c, v] of Object.entries(labels)) cells[c] = { kind: "text", value: v };
    this.push({ style: "header", cells });
  }

  input(key: string, label: string, value: number, fmt: string) {
    this.push(
      { style: "normal", cells: { A: { kind: "text", value: label }, B: { kind: "input", value, fmt } } },
      key,
    );
  }

  inputYears(key: string, label: string, values: readonly number[], fmt: string) {
    const cells: Record<string, LazyCell> = { A: { kind: "text", value: label } };
    YEAR_COLS.forEach((c, i) => (cells[c] = { kind: "input", value: values[i], fmt }));
    this.push({ style: "normal", cells }, key);
  }

  /** A row with a formula in B only. */
  scalar(key: string, label: string, f: Lazy, expected: number | undefined, fmt: string, style: RowStyle = "normal") {
    this.push(
      { style, cells: { A: { kind: "text", value: label }, B: { kind: "formula", f, expected, fmt } } },
      key,
    );
  }

  /** A row with arbitrary cells. */
  custom(key: string | undefined, style: RowStyle, cells: Record<string, LazyCell>) {
    return this.push({ style, cells }, key);
  }

  /**
   * A projection row: one formula per year, built from the current column `c` and previous column `p`.
   * `b` is the closing / LTM cell, when the row has one.
   */
  years(
    key: string,
    label: string,
    f: (c: string, p: string) => string,
    opts: { fmt?: string; expected?: readonly number[]; b?: LazyCell; style?: RowStyle } = {},
  ) {
    const fmt = opts.fmt ?? FMT.money;
    const cells: Record<string, LazyCell> = { A: { kind: "text", value: label } };
    if (opts.b) cells.B = { fmt, ...opts.b };
    YEAR_COLS.forEach((c, i) => {
      const e = opts.expected?.[i];
      cells[c] = {
        kind: "formula",
        f: () => f(c, prevCol(c)),
        expected: e !== undefined && Number.isFinite(e) ? e : undefined,
        fmt,
      };
    });
    this.push({ style: opts.style ?? "normal", cells }, key);
  }

  build(): SheetSpec {
    return {
      name: this.name,
      widths: this.widths,
      freeze: this.freeze,
      dataTables: this.dataTables,
      rows: this.rows.map((r) => {
        const cells: Record<string, CellSpec> = {};
        for (const [c, lazy] of Object.entries(r.cells)) {
          const { f, ...rest } = lazy;
          cells[c] = f ? { ...rest, formula: f() } : rest;
        }
        return { style: r.style, cells };
      }),
    };
  }
}

class BookBuilder {
  private sheets = new Map<string, SheetBuilder>();
  add(name: string, widths: Record<string, number>, freeze = { col: 1, row: 0 }) {
    const s = new SheetBuilder(this, name, widths, freeze);
    this.sheets.set(name, s);
    return s;
  }
  sheet(name: string) {
    const s = this.sheets.get(name);
    if (!s) throw new Error(`Unknown sheet ${name}`);
    return s;
  }
  build() {
    return [...this.sheets.values()].map((s) => s.build());
  }
}

const STD_WIDTHS = { A: 44, B: 13, C: 13, D: 13, E: 13, F: 13, G: 13 };

export function buildWorkbookSpec(a: Assumptions, opts: { liveDataTables?: boolean } = {}): WorkbookSpec {
  const live = opts.liveDataTables ?? true;
  const m = runModel(a);
  const { su, periods } = m;
  const py = (k: keyof Period, sign = 1) => periods.slice(1).map((p) => sign * (p[k] as number));
  const p0 = (k: keyof Period) => periods[0][k] as number;

  const book = new BookBuilder();
  const I = book.add("Inputs", { ...STD_WIDTHS, H: 13, I: 13 }, { col: 1, row: 4 });
  const T = book.add("Transaction", { A: 44, B: 14, C: 12, D: 12 });
  const IS = book.add("IS", STD_WIDTHS, { col: 1, row: 4 });
  const SC = book.add("Sched", STD_WIDTHS, { col: 1, row: 4 });
  const DB = book.add("Debt", STD_WIDTHS, { col: 1, row: 4 });
  const CF = book.add("CF", STD_WIDTHS, { col: 1, row: 4 });
  const BS = book.add("BS", STD_WIDTHS, { col: 1, row: 4 });
  const RT = book.add("Returns", STD_WIDTHS, { col: 1, row: 4 });

  // ───────────────────────── Inputs ─────────────────────────
  I.title(
    `${a.dealName}: assumptions`,
    "$ millions. Blue = hardcoded input, black = formula, green = link to another sheet. Every other sheet is driven from here.",
  );
  I.blank();
  {
    const cells: Record<string, LazyCell> = {
      A: { kind: "text", value: "Projection year" },
      B: { kind: "text", value: "Value" },
      C: { kind: "input", value: 1, fmt: FMT.year },
    };
    (["D", "E", "F", "G"] as const).forEach((c, i) => {
      cells[c] = { kind: "formula", f: () => `${prevCol(c)}${I.row("year")}+1`, expected: i + 2, fmt: FMT.year };
    });
    I.custom("year", "header", cells);
  }

  I.section("Scenario");
  I.input("scenario", "Active scenario (1 = base, 2 = upside, 3 = downside)", scenarioIndex(a) + 1, FMT.int);
  I.custom(undefined, "header", {
    A: { kind: "text", value: "Adjustment applied in every projection year" },
    B: { kind: "text", value: "Active" },
    C: { kind: "text", value: "Base" },
    D: { kind: "text", value: "Upside" },
    E: { kind: "text", value: "Downside" },
  });
  const scenRow = (key: "scenGrowth" | "scenMargin" | "scenRate", label: string) => {
    const r = I.nextRow;
    I.custom(key, "normal", {
      A: { kind: "text", value: label },
      B: { kind: "formula", f: () => `INDEX(C${r}:E${r},1,${I.ref("scenario", "B", { abs: true })})`, expected: a[key][scenarioIndex(a)], fmt: FMT.rate },
      C: { kind: "input", value: a[key][0], fmt: FMT.rate },
      D: { kind: "input", value: a[key][1], fmt: FMT.rate },
      E: { kind: "input", value: a[key][2], fmt: FMT.rate },
    });
  };
  scenRow("scenGrowth", "Added to revenue growth");
  scenRow("scenMargin", "Added to EBITDA margin (taken out of cost of goods sold)");
  scenRow("scenRate", "Added to SOFR");

  I.section("Transaction");
  I.input("ltmRevenue", "LTM revenue", a.ltmRevenue, FMT.money);
  I.input("ltmEbitda", "LTM EBITDA", a.ltmEbitda, FMT.money);
  I.input("entryMultiple", "Entry EV / EBITDA", a.entryMultiple, FMT.mult);
  I.input("existingNetDebt", "Existing net debt refinanced", a.existingNetDebt, FMT.money);
  I.input("txnFeePct", "Transaction fees (% of enterprise value)", a.txnFeePct, FMT.rate);
  I.input("finFeePct", "Financing fees (% of debt raised)", a.finFeePct, FMT.rate);
  I.input("minCash", "Minimum cash balance", a.minCash, FMT.money);
  I.input("rolloverEquity", "Sponsor rollover equity", a.rolloverEquity, FMT.money);

  I.section("Financing");
  I.input("revCommitment", "Revolver commitment", a.revCommitment, FMT.money);
  I.input("revDrawTurns", "Revolver drawn at close (x EBITDA)", a.revDrawTurns, FMT.turns);
  I.input("revSpread", "Revolver spread over SOFR", a.revSpread, FMT.rate);
  I.input("revUndrawnFee", "Revolver undrawn commitment fee", a.revUndrawnFee, FMT.rate);
  I.input("tlaTurns", "Term loan A (x EBITDA)", a.tlaTurns, FMT.turns);
  I.input("tlaSpread", "Term loan A spread over SOFR", a.tlaSpread, FMT.rate);
  I.input("tlaAmortPct", "Term loan A scheduled amortisation (% of original, per year)", a.tlaAmortPct, FMT.rate);
  I.input("tlaMaturity", "Term loan A maturity (years)", a.tlaMaturity, FMT.int);
  I.input("tlbTurns", "Term loan B (x EBITDA)", a.tlbTurns, FMT.turns);
  I.input("tlbSpread", "Term loan B spread over SOFR", a.tlbSpread, FMT.rate);
  I.input("tlbAmortPct", "Term loan B scheduled amortisation (% of original, per year)", a.tlbAmortPct, FMT.rate);
  I.input("tlbMaturity", "Term loan B maturity (years)", a.tlbMaturity, FMT.int);
  I.input("notesTurns", "Senior subordinated notes (x EBITDA)", a.notesTurns, FMT.turns);
  I.input("notesCoupon", "Senior subordinated notes coupon (fixed)", a.notesCoupon, FMT.rate);
  I.input("notesMaturity", "Senior subordinated notes maturity (years)", a.notesMaturity, FMT.int);
  I.input("notesPikPct", "Share of the notes coupon paid in kind", a.notesPikPct, FMT.pct);
  I.input("leverageAdj", "Leverage adjustment (turns, spread pro rata)", a.leverageAdj, FMT.turns);
  I.inputYears("sofr", "SOFR", a.sofr, FMT.rate);
  I.input("sofrFloor", "SOFR floor", a.sofrFloor, FMT.rate);
  I.input("sweepPct", "Excess cash swept to term loans", a.sweepPct, FMT.pct);
  I.input("cashYield", "Interest earned on cash", a.cashYield, FMT.rate);
  I.input("circ", "Circularity switch (1 = interest on average balances, 0 = opening balances)", a.circ ? 1 : 0, FMT.flag);

  I.section("Operations");
  I.inputYears("growth", "Revenue growth", a.growth, FMT.pct);
  I.inputYears("cogsPct", "Cost of goods sold (% of revenue)", a.cogsPct, FMT.rate);
  I.inputYears("opexPct", "Operating expenses (% of revenue)", a.opexPct, FMT.rate);
  I.inputYears("capexPct", "Capital expenditure (% of revenue)", a.capexPct, FMT.rate);
  I.input("taxRate", "Tax rate", a.taxRate, FMT.pct);
  I.input("nol0", "Tax losses brought forward at close", a.nol0, FMT.money);
  I.input("dso", "Receivable days", a.dso, FMT.int);
  I.input("dio", "Inventory days", a.dio, FMT.int);
  I.input("dpo", "Payable days", a.dpo, FMT.int);
  I.input("accruedPct", "Accrued liabilities (% of operating expenses)", a.accruedPct, FMT.pct);
  I.input("daysInYear", "Days in year", a.daysInYear, FMT.int);

  I.section("Opening balance sheet and asset lives");
  I.input("ar0", "Accounts receivable at close", a.ar0, FMT.money);
  I.input("inv0", "Inventory at close", a.inv0, FMT.money);
  I.input("ap0", "Accounts payable at close", a.ap0, FMT.money);
  I.input("accrued0", "Accrued liabilities at close", a.accrued0, FMT.money);
  I.input("ppe0", "Net PP&E at close", a.ppe0, FMT.money);
  I.input("intangibles0", "Identified intangibles at close", a.intangibles0, FMT.money);
  I.input("existingLife", "Remaining life of acquired PP&E (years)", a.existingLife, FMT.int);
  I.input("newLife", "Useful life of new capital expenditure (years)", a.newLife, FMT.int);
  I.input("intangibleLife", "Intangibles amortisation period (years)", a.intangibleLife, FMT.int);
  I.input("finFeeLife", "Financing fee amortisation period (years)", a.finFeeLife, FMT.int);

  I.section("Exit");
  I.input("exitYear", "Exit year", a.exitYear, FMT.int);
  I.input("exitMultiple", "Exit EV / EBITDA", a.exitMultiple, FMT.mult);
  I.input("fcfMultiple", "Exit EV / free cash flow to firm", a.fcfMultiple, FMT.mult);
  I.input("exitEbitdaWeight", "Weight on the EBITDA multiple (1 = EBITDA only, 0 = FCF only)", a.exitEbitdaWeight, FMT.pct);
  I.input("exitCostPct", "Exit costs (% of exit enterprise value)", a.exitCostPct, FMT.rate);

  // Sensitivity tables live on this sheet because an Excel data table must sit beside its input cells.
  const grids = [
    { g: entryGrid(a), left: entryGrid(a).rows, colInputKey: "entryMultiple", leftFmt: FMT.mult, leftLabel: "Entry EV / EBITDA down, exit multiple across" },
    { g: leverageGrid(a), left: leverageAdjAxis(a), colInputKey: "leverageAdj", leftFmt: FMT.turns, leftLabel: "Leverage adjustment (turns) down, exit multiple across" },
  ];
  const SENS_COLS = ["C", "D", "E", "F", "G", "H", "I"];
  for (const { g, left, colInputKey, leftFmt, leftLabel } of grids) {
    I.section(`Sensitivity: sponsor IRR, ${g.title.toLowerCase()}`);
    I.note(
      live
        ? `${leftLabel}. Live Excel data table: it recalculates with the model (Formulas > Calculation Options must not exclude tables).`
        : `${leftLabel}. Values from the modelling engine; rebuild as a live table with Data > What-If Analysis > Data Table.`,
    );
    const top: Record<string, LazyCell> = {
      A: { kind: "text", value: g.id === "leverage" ? "Total debt / EBITDA at close" : "" },
      B: { kind: "formula", f: () => I.ref("irr", "B", { sheet: "Returns", abs: true }), expected: Number.isFinite(m.exit.irr) ? m.exit.irr : undefined, fmt: FMT.pct },
    };
    SENS_COLS.forEach((c, j) => (top[c] = { kind: "input", value: g.cols[j], fmt: FMT.mult }));
    I.custom(undefined, "header", top);
    const first = I.nextRow;
    left.forEach((v, i) => {
      const cells: Record<string, LazyCell> = { B: { kind: "input", value: v, fmt: leftFmt } };
      if (g.id === "leverage") {
        // Total leverage shown beside the adjustment that the table substitutes.
        const r = I.nextRow;
        cells.A = {
          kind: "formula",
          f: () =>
            `${I.ref("revDrawTurns", "B", { abs: true })}+${I.ref("tlaTurns", "B", { abs: true })}+${I.ref("tlbTurns", "B", { abs: true })}+${I.ref("notesTurns", "B", { abs: true })}+B${r}`,
          expected: g.rows[i],
          fmt: FMT.turns,
        };
      }
      SENS_COLS.forEach((c, j) => {
        const v2 = g.irr[i][j];
        // A live table recalculates on open, so a wiped-out case only needs a numeric placeholder.
        cells[c] = { kind: "static", value: Number.isFinite(v2) ? v2 : live ? 0 : "n.m.", fmt: FMT.pct };
      });
      I.custom(undefined, "normal", cells);
    });
    if (live) {
      I.dataTables.push({
        ref: `C${first}:I${first + left.length - 1}`,
        rowInput: `B${I.row(g.colKey)}`,
        colInput: `B${I.row(colInputKey)}`,
      });
    }
  }

  // ───────────────────────── Transaction ─────────────────────────
  T.title(`${a.dealName}: sources and uses`, "$ millions");
  T.blank();
  T.textHeader({ A: "Uses", B: "Amount", C: "% of total", D: "x EBITDA" });
  const pctOf = (sheet: SheetBuilder, key: string, total: string) => () =>
    `${sheet.ref(key, "B")}/${sheet.ref(total, "B", { abs: true })}`;
  const turnsOf = (sheet: SheetBuilder, key: string) => () => `${sheet.ref(key, "B")}/${sheet.inp("ltmEbitda")}`;
  const suRow = (key: string, label: string, f: Lazy, expected: number, total: string, totalValue: number, style: RowStyle = "normal") =>
    T.custom(key, style, {
      A: { kind: "text", value: label },
      B: { kind: "formula", f, expected, fmt: FMT.money },
      C: { kind: "formula", f: pctOf(T, key, total), expected: totalValue !== 0 ? expected / totalValue : undefined, fmt: FMT.pct },
      D: { kind: "formula", f: turnsOf(T, key), expected: a.ltmEbitda !== 0 ? expected / a.ltmEbitda : undefined, fmt: FMT.turns },
    });

  suRow("eqPurchase", "Sponsor purchase price (equity value)", () => `${T.ref("ev", "B")}-${T.ref("refi", "B")}`, su.equityPurchasePrice, "totalUses", su.totalUses);
  suRow("refi", "Refinancing of existing net debt", () => T.inp("existingNetDebt"), su.refinancedNetDebt, "totalUses", su.totalUses);
  suRow("txnFees", "Transaction fees", () => `${T.ref("ev", "B")}*${T.inp("txnFeePct")}`, su.txnFees, "totalUses", su.totalUses);
  suRow("finFees", "Financing fees", () => `${T.ref("totalDebt", "B")}*${T.inp("finFeePct")}`, su.finFees, "totalUses", su.totalUses);
  suRow("cashBS", "Cash to balance sheet", () => T.inp("minCash"), su.cashToBalanceSheet, "totalUses", su.totalUses);
  suRow("totalUses", "Total uses", () => `SUM(${T.ref("eqPurchase", "B")}:${T.ref("cashBS", "B")})`, su.totalUses, "totalUses", su.totalUses, "total");
  T.blank();
  T.textHeader({ A: "Sources", B: "Amount", C: "% of total", D: "x EBITDA" });
  const tranche = (key: string, label: string, turnsKey: string, expected: number) =>
    suRow(key, label, () => `${T.inp(turnsKey)}*${T.ref("levFactor", "B", { abs: true })}*${T.inp("ltmEbitda")}`, expected, "totalSources", su.totalSources);
  tranche("revolver", "Revolving credit facility", "revDrawTurns", su.revolver);
  tranche("tla", "Term loan A", "tlaTurns", su.tla);
  tranche("tlb", "Term loan B", "tlbTurns", su.tlb);
  tranche("notes", "Senior subordinated debt", "notesTurns", su.notes);
  suRow("totalDebt", "Total debt", () => `SUM(${T.ref("revolver", "B")}:${T.ref("notes", "B")})`, su.totalDebt, "totalSources", su.totalSources, "total");
  suRow("rollover", "Sponsor rollover", () => T.inp("rolloverEquity"), su.rollover, "totalSources", su.totalSources);
  suRow("sponsorEquity", "Sponsor new equity (balancing figure)", () => `${T.ref("totalUses", "B")}-${T.ref("totalDebt", "B")}-${T.ref("rollover", "B")}`, su.sponsorEquity, "totalSources", su.totalSources);
  suRow("totalEquity", "Total sponsor equity", () => `${T.ref("rollover", "B")}+${T.ref("sponsorEquity", "B")}`, su.totalEquity, "totalSources", su.totalSources, "total");
  suRow("totalSources", "Total sources", () => `${T.ref("totalDebt", "B")}+${T.ref("totalEquity", "B")}`, su.totalSources, "totalSources", su.totalSources, "total");
  T.blank();
  T.scalar("variance", "Check: sources less uses (must be zero)", () => `${T.ref("totalSources", "B")}-${T.ref("totalUses", "B")}`, 0, FMT.check, "check");

  T.section("Valuation and purchase accounting");
  T.scalar("ev", "Enterprise value", () => `${T.inp("ltmEbitda")}*${T.inp("entryMultiple")}`, su.ev, FMT.money);
  T.scalar("baseTurns", "Leverage before adjustment (x EBITDA)", () => `${T.inp("revDrawTurns")}+${T.inp("tlaTurns")}+${T.inp("tlbTurns")}+${T.inp("notesTurns")}`, a.revDrawTurns + a.tlaTurns + a.tlbTurns + a.notesTurns, FMT.turns);
  T.scalar("levFactor", "Tranche scaling factor", () => `IF(${T.ref("baseTurns", "B")}=0,1,MAX(0,(${T.ref("baseTurns", "B")}+${T.inp("leverageAdj")})/${T.ref("baseTurns", "B")}))`, su.leverageFactor, "0.0000");
  T.scalar("leverage", "Total debt / LTM EBITDA", () => `${T.ref("totalDebt", "B")}/${T.inp("ltmEbitda")}`, su.leverage, FMT.turns);
  T.scalar("netIdentifiable", "Net identifiable assets acquired", () => `${T.inp("ar0")}+${T.inp("inv0")}+${T.inp("ppe0")}+${T.inp("intangibles0")}-${T.inp("ap0")}-${T.inp("accrued0")}`, su.ev - su.goodwill, FMT.money);
  T.scalar("goodwill", "Goodwill", () => `${T.ref("ev", "B")}-${T.ref("netIdentifiable", "B")}`, su.goodwill, FMT.money);

  // ───────────────────────── Income statement ─────────────────────────
  IS.title(`${a.dealName}: income statement`, "$ millions");
  IS.blank();
  IS.yearHeader("Fiscal year", "LTM");
  IS.years("revenue", "Revenue", (c, p) => `${p}${IS.row("revenue")}*(1+${IS.inpY("growth", c)}+${IS.inp("scenGrowth")})`, {
    expected: py("revenue"),
    b: { kind: "formula", f: () => IS.inp("ltmRevenue"), expected: a.ltmRevenue },
  });
  IS.years("cogs", "Cost of goods sold", (c) => `${IS.ref("revenue", c)}*(${IS.inpY("cogsPct", c)}-${IS.inp("scenMargin")})`, { expected: py("cogs") });
  IS.years("grossProfit", "Gross profit", (c) => `${IS.ref("revenue", c)}-${IS.ref("cogs", c)}`, { expected: py("grossProfit"), style: "total" });
  IS.years("opex", "Operating expenses", (c) => `${IS.ref("revenue", c)}*${IS.inpY("opexPct", c)}`, { expected: py("opex") });
  IS.years("ebitda", "EBITDA", (c) => `${IS.ref("grossProfit", c)}-${IS.ref("opex", c)}`, {
    expected: py("ebitda"),
    style: "total",
    b: { kind: "formula", f: () => IS.inp("ltmEbitda"), expected: a.ltmEbitda },
  });
  IS.years("depreciation", "Depreciation", (c) => IS.ref("dep", c, { sheet: "Sched" }), { expected: py("depreciation") });
  IS.years("amortization", "Amortisation of intangibles", (c) => IS.ref("amort", c, { sheet: "Sched" }), { expected: py("amortization") });
  IS.years("ebit", "EBIT", (c) => `${IS.ref("ebitda", c)}-${IS.ref("depreciation", c)}-${IS.ref("amortization", c)}`, { expected: py("ebit"), style: "total" });
  IS.years("intRevolver", "Interest: revolver", (c) => IS.ref("intRev", c, { sheet: "Debt" }), { expected: py("intRevolver") });
  IS.years("intCommitFee", "Interest: revolver commitment fee", (c) => IS.ref("commitFee", c, { sheet: "Debt" }), { expected: py("intCommitFee") });
  IS.years("intTla", "Interest: term loan A", (c) => IS.ref("intTla", c, { sheet: "Debt" }), { expected: py("intTla") });
  IS.years("intTlb", "Interest: term loan B", (c) => IS.ref("intTlb", c, { sheet: "Debt" }), { expected: py("intTlb") });
  IS.years("intNotes", "Interest: senior subordinated notes", (c) => IS.ref("intNotes", c, { sheet: "Debt" }), { expected: py("intNotes") });
  IS.years("cashInterest", "Cash interest expense", (c) => `SUM(${IS.ref("intRevolver", c)}:${IS.ref("intNotes", c)})`, { expected: py("cashInterest"), style: "total" });
  IS.years("feeAmort", "Amortisation of financing fees", (c) => IS.ref("feeAmort", c, { sheet: "Sched" }), { expected: py("feeAmort") });
  IS.years("pikInterest", "Paid-in-kind interest on the notes (non-cash)", (c) => IS.ref("pik", c, { sheet: "Debt" }), { expected: py("pikInterest") });
  IS.years("intIncome", "Interest income on cash", (c) => IS.ref("intIncome", c, { sheet: "Debt" }), { expected: py("intIncome") });
  IS.years("netInterest", "Net interest expense", (c) => `${IS.ref("cashInterest", c)}+${IS.ref("feeAmort", c)}+${IS.ref("pikInterest", c)}-${IS.ref("intIncome", c)}`, { expected: py("netInterest"), style: "total" });
  IS.years("ebt", "Pre-tax income", (c) => `${IS.ref("ebit", c)}-${IS.ref("netInterest", c)}`, { expected: py("ebt"), style: "total" });
  IS.years("taxes", "Taxes", (c) => `(MAX(${IS.ref("ebt", c)},0)-${IS.ref("nolUsed", c, { sheet: "Sched" })})*${IS.inp("taxRate")}`, { expected: py("taxes") });
  IS.years("netIncome", "Net income", (c) => `${IS.ref("ebt", c)}-${IS.ref("taxes", c)}`, { expected: py("netIncome"), style: "total" });
  IS.blank();
  IS.years("ebitdaMargin", "EBITDA margin", (c) => `${IS.ref("ebitda", c)}/${IS.ref("revenue", c)}`, {
    fmt: FMT.pct,
    style: "memo",
    expected: periods.slice(1).map((p) => p.ebitda / p.revenue),
    b: { kind: "formula", f: () => `${IS.ref("ebitda", "B")}/${IS.ref("revenue", "B")}`, expected: a.ltmEbitda / a.ltmRevenue },
  });

  // ───────────────────────── Supporting schedules ─────────────────────────
  SC.title(`${a.dealName}: fixed assets, intangibles and working capital`, "$ millions");
  SC.blank();
  SC.yearHeader("Fiscal year", "Close");
  SC.section("Property, plant and equipment");
  SC.years("ppeBeg", "Opening net PP&E", (_c, p) => `${p}${SC.row("ppeEnd")}`, { expected: periods.slice(0, 5).map((p) => p.ppe) });
  SC.years("capex", "Capital expenditure", (c) => `${SC.ref("revenue", c, { sheet: "IS" })}*${SC.inpY("capexPct", c)}`, { expected: py("capex") });
  SC.years(
    "dep",
    "Depreciation",
    (c) =>
      `MIN(${SC.ref("ppeBeg", c)}+${SC.ref("capex", c)},${SC.inp("ppe0")}/${SC.inp("existingLife")}+SUM($C$${SC.row("capex")}:${c}${SC.row("capex")})/${SC.inp("newLife")})`,
    { expected: py("depreciation") },
  );
  SC.years("ppeEnd", "Closing net PP&E", (c) => `${SC.ref("ppeBeg", c)}+${SC.ref("capex", c)}-${SC.ref("dep", c)}`, {
    expected: py("ppe"),
    style: "total",
    b: { kind: "formula", f: () => SC.inp("ppe0"), expected: a.ppe0 },
  });
  SC.section("Identified intangibles");
  SC.years("intBeg", "Opening intangibles", (_c, p) => `${p}${SC.row("intEnd")}`, { expected: periods.slice(0, 5).map((p) => p.intangibles) });
  SC.years("amort", "Amortisation", (c) => `MIN(${SC.ref("intBeg", c)},${SC.inp("intangibles0")}/${SC.inp("intangibleLife")})`, { expected: py("amortization") });
  SC.years("intEnd", "Closing intangibles", (c) => `${SC.ref("intBeg", c)}-${SC.ref("amort", c)}`, {
    expected: py("intangibles"),
    style: "total",
    b: { kind: "formula", f: () => SC.inp("intangibles0"), expected: a.intangibles0 },
  });
  SC.section("Capitalised financing fees");
  SC.years("feeBeg", "Opening capitalised fees", (_c, p) => `${p}${SC.row("feeEnd")}`, { expected: periods.slice(0, 5).map((p) => p.finFeesAsset) });
  SC.years("feeAmort", "Amortisation", (c) => `MIN(${SC.ref("feeBeg", c)},${SC.ref("finFees", "B", { sheet: "Transaction", abs: true })}/${SC.inp("finFeeLife")})`, { expected: py("feeAmort") });
  SC.years("feeEnd", "Closing capitalised fees", (c) => `${SC.ref("feeBeg", c)}-${SC.ref("feeAmort", c)}`, {
    expected: py("finFeesAsset"),
    style: "total",
    b: { kind: "formula", f: () => SC.ref("finFees", "B", { sheet: "Transaction", abs: true }), expected: su.finFees },
  });
  SC.section("Tax losses carried forward");
  SC.years("nolBeg", "Opening tax losses", (_c, p) => `${p}${SC.row("nolEnd")}`, { expected: periods.slice(0, 5).map((p) => p.nol) });
  SC.years("nolAdded", "Losses added", (c) => `MAX(-${SC.ref("ebt", c, { sheet: "IS" })},0)`, { expected: py("nolAdded") });
  SC.years("nolUsed", "Losses used against taxable income", (c) => `MIN(${SC.ref("nolBeg", c)},MAX(${SC.ref("ebt", c, { sheet: "IS" })},0))`, { expected: py("nolUsed") });
  SC.years("nolEnd", "Closing tax losses", (c) => `${SC.ref("nolBeg", c)}+${SC.ref("nolAdded", c)}-${SC.ref("nolUsed", c)}`, {
    expected: py("nol"),
    style: "total",
    b: { kind: "formula", f: () => SC.inp("nol0"), expected: a.nol0 },
  });
  SC.section("Net working capital");
  SC.years("ar", "Accounts receivable", (c) => `${SC.ref("revenue", c, { sheet: "IS" })}*${SC.inp("dso")}/${SC.inp("daysInYear")}`, {
    expected: py("ar"),
    b: { kind: "formula", f: () => SC.inp("ar0"), expected: a.ar0 },
  });
  SC.years("inventory", "Inventory", (c) => `${SC.ref("cogs", c, { sheet: "IS" })}*${SC.inp("dio")}/${SC.inp("daysInYear")}`, {
    expected: py("inventory"),
    b: { kind: "formula", f: () => SC.inp("inv0"), expected: a.inv0 },
  });
  SC.years("ap", "Accounts payable", (c) => `${SC.ref("cogs", c, { sheet: "IS" })}*${SC.inp("dpo")}/${SC.inp("daysInYear")}`, {
    expected: py("ap"),
    b: { kind: "formula", f: () => SC.inp("ap0"), expected: a.ap0 },
  });
  SC.years("accrued", "Accrued liabilities", (c) => `${SC.ref("opex", c, { sheet: "IS" })}*${SC.inp("accruedPct")}`, {
    expected: py("accrued"),
    b: { kind: "formula", f: () => SC.inp("accrued0"), expected: a.accrued0 },
  });
  const nwc = (p: Period) => p.ar + p.inventory - p.ap - p.accrued;
  SC.years("nwc", "Net working capital", (c) => `${SC.ref("ar", c)}+${SC.ref("inventory", c)}-${SC.ref("ap", c)}-${SC.ref("accrued", c)}`, {
    expected: periods.slice(1).map(nwc),
    style: "total",
    b: { kind: "formula", f: () => `${SC.ref("ar", "B")}+${SC.ref("inventory", "B")}-${SC.ref("ap", "B")}-${SC.ref("accrued", "B")}`, expected: nwc(periods[0]) },
  });
  SC.years("dNwc", "Increase in net working capital", (c, p) => `${SC.ref("nwc", c)}-${SC.ref("nwc", p)}`, { expected: py("dNwc") });

  // ───────────────────────── Debt schedule ─────────────────────────
  const basis = (beg: string, end: string) => `IF(${DB.inp("circ")}=1,AVERAGE(${beg},${end}),${beg})`;
  DB.title(`${a.dealName}: debt schedule`, "$ millions. Interest on average balances is circular; the workbook has iterative calculation switched on.");
  DB.blank();
  DB.yearHeader("Fiscal year", "Close");
  DB.section("Cash available for debt repayment");
  DB.years("begCash", "Opening cash", (_c, p) => DB.ref("endCash", p, { sheet: "CF" }), { expected: py("begCash") });
  DB.years("leveredFcf", "Cash flow before financing", (c) => `${DB.ref("cfo", c, { sheet: "CF" })}+${DB.ref("cfi", c, { sheet: "CF" })}`, { expected: py("leveredFcf") });
  DB.years("mandTotal", "Less: scheduled repayments", (c) => `${DB.ref("tlaMand", c)}+${DB.ref("tlbMand", c)}+${DB.ref("notesRepay", c)}`, {
    expected: periods.slice(1).map((p) => p.tlaMand + p.tlbMand + p.notesRepay),
  });
  DB.years("minCash", "Less: minimum cash balance", () => DB.inp("minCash"), { expected: periods.slice(1).map(() => a.minCash) });
  DB.years("cashPre", "Cash available before revolver", (c) => `${DB.ref("begCash", c)}+${DB.ref("leveredFcf", c)}-${DB.ref("mandTotal", c)}-${DB.ref("minCash", c)}`, { expected: py("cashPreRevolver"), style: "total" });
  DB.years("excess", "Excess cash after revolver repayment", (c) => `MAX(${DB.ref("cashPre", c)},0)-${DB.ref("revRepay", c)}`, { expected: py("excessCash") });
  DB.years("sweepPool", "Cash available for optional sweep", (c) => `${DB.ref("excess", c)}*${DB.inp("sweepPct")}`, { expected: py("sweepPool") });
  DB.years("baseRate", "SOFR after floor", (c) => `MAX(${DB.inpY("sofr", c)}+${DB.inp("scenRate")},${DB.inp("sofrFloor")})`, { expected: py("baseRate"), fmt: FMT.rate });

  DB.section("Revolving credit facility");
  DB.years("revBeg", "Opening balance", (_c, p) => `${p}${DB.row("revEnd")}`, { expected: periods.slice(0, 5).map((p) => p.revolver) });
  DB.years("revDraw", "Drawdown", (c) => `MIN(MAX(-${DB.ref("cashPre", c)},0),MAX(${DB.inp("revCommitment")}-${DB.ref("revBeg", c)},0))`, { expected: py("revDraw") });
  DB.years("revRepay", "Repayment", (c) => `MIN(MAX(${DB.ref("cashPre", c)},0),${DB.ref("revBeg", c)})`, { expected: py("revRepay") });
  DB.years("revEnd", "Closing balance", (c) => `${DB.ref("revBeg", c)}+${DB.ref("revDraw", c)}-${DB.ref("revRepay", c)}`, {
    expected: py("revolver"),
    style: "total",
    b: { kind: "formula", f: () => DB.ref("revolver", "B", { sheet: "Transaction", abs: true }), expected: su.revolver },
  });
  DB.years("revRate", "Interest rate", (c) => `${DB.ref("baseRate", c)}+${DB.inp("revSpread")}`, { fmt: FMT.rate, expected: periods.slice(1).map((p) => p.baseRate + a.revSpread) });
  DB.years("intRev", "Interest expense", (c) => `${DB.ref("revRate", c)}*${basis(DB.ref("revBeg", c), DB.ref("revEnd", c))}`, { expected: py("intRevolver") });
  DB.years("commitFee", "Undrawn commitment fee", (c) => `${DB.inp("revUndrawnFee")}*MAX(${DB.inp("revCommitment")}-${basis(DB.ref("revBeg", c), DB.ref("revEnd", c))},0)`, { expected: py("intCommitFee") });

  const termLoan = (k: "tla" | "tlb", label: string, sweepFormula: (c: string) => string) => {
    const K = k;
    DB.section(label);
    DB.years(`${K}Beg`, "Opening balance", (_c, p) => `${p}${DB.row(`${K}End`)}`, { expected: periods.slice(0, 5).map((p) => p[k]) });
    DB.years(
      `${K}Mand`,
      "Scheduled amortisation",
      (c) =>
        `MIN(${DB.ref(`${K}Beg`, c)},IF(${DB.ref("year", c)}>=${DB.inp(`${K}Maturity`)},${DB.ref(`${K}Beg`, c)},$B$${DB.row(`${K}End`)}*${DB.inp(`${K}AmortPct`)}))`,
      { expected: py(`${K}Mand` as keyof Period) },
    );
    DB.years(`${K}Sweep`, "Optional cash sweep", sweepFormula, { expected: py(`${K}Sweep` as keyof Period) });
    DB.years(`${K}End`, "Closing balance", (c) => `${DB.ref(`${K}Beg`, c)}-${DB.ref(`${K}Mand`, c)}-${DB.ref(`${K}Sweep`, c)}`, {
      expected: py(k),
      style: "total",
      b: { kind: "formula", f: () => DB.ref(k, "B", { sheet: "Transaction", abs: true }), expected: su[k] },
    });
    DB.years(`${K}Rate`, "Interest rate", (c) => `${DB.ref("baseRate", c)}+${DB.inp(`${K}Spread`)}`, {
      fmt: FMT.rate,
      expected: periods.slice(1).map((p) => p.baseRate + (k === "tla" ? a.tlaSpread : a.tlbSpread)),
    });
    DB.years(`int${K === "tla" ? "Tla" : "Tlb"}`, "Interest expense", (c) => `${DB.ref(`${K}Rate`, c)}*${basis(DB.ref(`${K}Beg`, c), DB.ref(`${K}End`, c))}`, {
      expected: py(k === "tla" ? "intTla" : "intTlb"),
    });
  };
  termLoan("tla", "Term loan A", (c) => `MIN(${DB.ref("sweepPool", c)},${DB.ref("tlaBeg", c)}-${DB.ref("tlaMand", c)})`);
  termLoan("tlb", "Term loan B", (c) => `MIN(${DB.ref("sweepPool", c)}-${DB.ref("tlaSweep", c)},${DB.ref("tlbBeg", c)}-${DB.ref("tlbMand", c)})`);

  DB.section("Senior subordinated notes");
  DB.years("notesBeg", "Opening balance", (_c, p) => `${p}${DB.row("notesEnd")}`, { expected: periods.slice(0, 5).map((p) => p.notes) });
  DB.years("pik", "Paid-in-kind interest added to principal", (c) => `${DB.inp("notesCoupon")}*${DB.inp("notesPikPct")}*${basis(DB.ref("notesBeg", c), DB.ref("notesEnd", c))}`, { expected: py("pikInterest") });
  DB.years("notesRepay", "Repayment at maturity", (c) => `IF(${DB.ref("year", c)}>=${DB.inp("notesMaturity")},${DB.ref("notesBeg", c)}+${DB.ref("pik", c)},0)`, { expected: py("notesRepay") });
  DB.years("notesEnd", "Closing balance", (c) => `${DB.ref("notesBeg", c)}+${DB.ref("pik", c)}-${DB.ref("notesRepay", c)}`, {
    expected: py("notes"),
    style: "total",
    b: { kind: "formula", f: () => DB.ref("notes", "B", { sheet: "Transaction", abs: true }), expected: su.notes },
  });
  DB.years("intNotes", "Interest expense", (c) => `${DB.inp("notesCoupon")}*(1-${DB.inp("notesPikPct")})*${basis(DB.ref("notesBeg", c), DB.ref("notesEnd", c))}`, { expected: py("intNotes") });

  DB.section("Cash and credit statistics");
  DB.years("intIncome", "Interest income on cash", (c) => `${DB.inp("cashYield")}*${basis(DB.ref("begCash", c), DB.ref("endCash", c, { sheet: "CF" }))}`, { expected: py("intIncome") });
  DB.years("totalDebt", "Total debt", (c) => `${DB.ref("revEnd", c)}+${DB.ref("tlaEnd", c)}+${DB.ref("tlbEnd", c)}+${DB.ref("notesEnd", c)}`, {
    expected: py("totalDebt"),
    style: "total",
    b: { kind: "formula", f: () => `${DB.ref("revEnd", "B")}+${DB.ref("tlaEnd", "B")}+${DB.ref("tlbEnd", "B")}+${DB.ref("notesEnd", "B")}`, expected: su.totalDebt },
  });
  DB.years("leverage", "Total debt / EBITDA", (c) => `${DB.ref("totalDebt", c)}/${DB.ref("ebitda", c, { sheet: "IS" })}`, {
    fmt: FMT.turns,
    style: "memo",
    expected: py("leverage"),
    b: { kind: "formula", f: () => `${DB.ref("totalDebt", "B")}/${DB.ref("ebitda", "B", { sheet: "IS" })}`, expected: p0("leverage") },
  });
  DB.years("netLeverage", "Net debt / EBITDA", (c) => `(${DB.ref("totalDebt", c)}-${DB.ref("endCash", c, { sheet: "CF" })})/${DB.ref("ebitda", c, { sheet: "IS" })}`, {
    fmt: FMT.turns,
    style: "memo",
    expected: py("netLeverage"),
  });
  DB.years("cover", "EBITDA / cash interest", (c) => `IF(${DB.ref("cashInterest", c, { sheet: "IS" })}=0,0,${DB.ref("ebitda", c, { sheet: "IS" })}/${DB.ref("cashInterest", c, { sheet: "IS" })})`, {
    fmt: FMT.turns,
    style: "memo",
    expected: py("interestCover"),
  });

  // ───────────────────────── Cash flow statement ─────────────────────────
  CF.title(`${a.dealName}: cash flow statement`, "$ millions");
  CF.blank();
  CF.yearHeader("Fiscal year", "Close");
  CF.section("Operating activities");
  CF.years("netIncome", "Net income", (c) => CF.ref("netIncome", c, { sheet: "IS" }), { expected: py("netIncome") });
  CF.years("dep", "Depreciation", (c) => CF.ref("depreciation", c, { sheet: "IS" }), { expected: py("depreciation") });
  CF.years("amort", "Amortisation of intangibles", (c) => CF.ref("amortization", c, { sheet: "IS" }), { expected: py("amortization") });
  CF.years("feeAmort", "Amortisation of financing fees", (c) => CF.ref("feeAmort", c, { sheet: "IS" }), { expected: py("feeAmort") });
  CF.years("pik", "Paid-in-kind interest", (c) => CF.ref("pikInterest", c, { sheet: "IS" }), { expected: py("pikInterest") });
  CF.years("dAr", "(Increase) / decrease in receivables", (c, p) => `${CF.ref("ar", p, { sheet: "Sched" })}-${CF.ref("ar", c, { sheet: "Sched" })}`, { expected: py("dAr", -1) });
  CF.years("dInv", "(Increase) / decrease in inventory", (c, p) => `${CF.ref("inventory", p, { sheet: "Sched" })}-${CF.ref("inventory", c, { sheet: "Sched" })}`, { expected: py("dInv", -1) });
  CF.years("dAp", "Increase / (decrease) in payables", (c, p) => `${CF.ref("ap", c, { sheet: "Sched" })}-${CF.ref("ap", p, { sheet: "Sched" })}`, { expected: py("dAp") });
  CF.years("dAccrued", "Increase / (decrease) in accrued liabilities", (c, p) => `${CF.ref("accrued", c, { sheet: "Sched" })}-${CF.ref("accrued", p, { sheet: "Sched" })}`, { expected: py("dAccrued") });
  CF.years("cfo", "Cash flow from operations", (c) => `SUM(${CF.ref("netIncome", c)}:${CF.ref("dAccrued", c)})`, { expected: py("cfo"), style: "total" });
  CF.section("Investing activities");
  CF.years("capex", "Capital expenditure", (c) => `-${CF.ref("capex", c, { sheet: "Sched" })}`, { expected: py("capex", -1) });
  CF.years("cfi", "Cash flow from investing", (c) => CF.ref("capex", c), { expected: py("cfi"), style: "total" });
  CF.section("Financing activities");
  CF.years("revNet", "Revolver drawdown / (repayment)", (c) => `${CF.ref("revDraw", c, { sheet: "Debt" })}-${CF.ref("revRepay", c, { sheet: "Debt" })}`, { expected: periods.slice(1).map((p) => p.revDraw - p.revRepay) });
  CF.years("tlaMand", "Term loan A scheduled amortisation", (c) => `-${CF.ref("tlaMand", c, { sheet: "Debt" })}`, { expected: py("tlaMand", -1) });
  CF.years("tlaSweep", "Term loan A cash sweep", (c) => `-${CF.ref("tlaSweep", c, { sheet: "Debt" })}`, { expected: py("tlaSweep", -1) });
  CF.years("tlbMand", "Term loan B scheduled amortisation", (c) => `-${CF.ref("tlbMand", c, { sheet: "Debt" })}`, { expected: py("tlbMand", -1) });
  CF.years("tlbSweep", "Term loan B cash sweep", (c) => `-${CF.ref("tlbSweep", c, { sheet: "Debt" })}`, { expected: py("tlbSweep", -1) });
  CF.years("notesRepay", "Senior subordinated notes repayment", (c) => `-${CF.ref("notesRepay", c, { sheet: "Debt" })}`, { expected: py("notesRepay", -1) });
  CF.years("cff", "Cash flow from financing", (c) => `SUM(${CF.ref("revNet", c)}:${CF.ref("notesRepay", c)})`, { expected: py("cff"), style: "total" });
  CF.section("Cash");
  CF.years("netChange", "Net change in cash", (c) => `${CF.ref("cfo", c)}+${CF.ref("cfi", c)}+${CF.ref("cff", c)}`, { expected: py("netCashChange") });
  CF.years("begCash", "Opening cash", (_c, p) => `${p}${CF.row("endCash")}`, { expected: py("begCash") });
  CF.years("endCash", "Closing cash", (c) => `${CF.ref("begCash", c)}+${CF.ref("netChange", c)}`, {
    expected: py("cash"),
    style: "total",
    b: { kind: "formula", f: () => CF.ref("cashBS", "B", { sheet: "Transaction", abs: true }), expected: su.cashToBalanceSheet },
  });
  CF.section("Memo");
  CF.years(
    "fcff",
    "Free cash flow to firm",
    (c) =>
      `${CF.ref("ebit", c, { sheet: "IS" })}*(1-${CF.inp("taxRate")})+${CF.ref("depreciation", c, { sheet: "IS" })}+${CF.ref("amortization", c, { sheet: "IS" })}-${CF.ref("dNwc", c, { sheet: "Sched" })}-${CF.ref("capex", c, { sheet: "Sched" })}`,
    { expected: py("fcff"), style: "memo" },
  );
  CF.years("leveredFcf", "Cash flow before financing", (c) => `${CF.ref("cfo", c)}+${CF.ref("cfi", c)}`, { expected: py("leveredFcf"), style: "memo" });

  // ───────────────────────── Balance sheet ─────────────────────────
  const sched = (key: string) => (c: string) => BS.ref(key, c, { sheet: "Sched" });
  const debtEnd = (key: string) => (c: string) => BS.ref(key, c, { sheet: "Debt" });
  BS.title(`${a.dealName}: balance sheet`, "$ millions");
  BS.blank();
  BS.yearHeader("Fiscal year", "Close");
  BS.section("Assets");
  BS.years("cash", "Cash", (c) => BS.ref("endCash", c, { sheet: "CF" }), { expected: py("cash"), b: { kind: "formula", f: () => BS.ref("endCash", "B", { sheet: "CF" }), expected: p0("cash") } });
  BS.years("ar", "Accounts receivable", sched("ar"), { expected: py("ar"), b: { kind: "formula", f: () => sched("ar")("B"), expected: p0("ar") } });
  BS.years("inventory", "Inventory", sched("inventory"), { expected: py("inventory"), b: { kind: "formula", f: () => sched("inventory")("B"), expected: p0("inventory") } });
  const sumB = (from: string, to: string) => (c: string) => `SUM(${BS.ref(from, c)}:${BS.ref(to, c)})`;
  BS.years("currentAssets", "Total current assets", sumB("cash", "inventory"), { expected: py("currentAssets"), style: "total", b: { kind: "formula", f: () => sumB("cash", "inventory")("B"), expected: p0("currentAssets") } });
  BS.years("ppe", "Net PP&E", sched("ppeEnd"), { expected: py("ppe"), b: { kind: "formula", f: () => sched("ppeEnd")("B"), expected: p0("ppe") } });
  BS.years("goodwill", "Goodwill", (_c, p) => `${p}${BS.row("goodwill")}`, { expected: py("goodwill"), b: { kind: "formula", f: () => BS.ref("goodwill", "B", { sheet: "Transaction", abs: true }), expected: su.goodwill } });
  BS.years("intangibles", "Identified intangibles", sched("intEnd"), { expected: py("intangibles"), b: { kind: "formula", f: () => sched("intEnd")("B"), expected: p0("intangibles") } });
  BS.years("finFees", "Capitalised financing fees", sched("feeEnd"), { expected: py("finFeesAsset"), b: { kind: "formula", f: () => sched("feeEnd")("B"), expected: p0("finFeesAsset") } });
  const totalAssets = (c: string) => `${BS.ref("currentAssets", c)}+SUM(${BS.ref("ppe", c)}:${BS.ref("finFees", c)})`;
  BS.years("totalAssets", "Total assets", totalAssets, { expected: py("totalAssets"), style: "total", b: { kind: "formula", f: () => totalAssets("B"), expected: p0("totalAssets") } });
  BS.section("Liabilities");
  BS.years("ap", "Accounts payable", sched("ap"), { expected: py("ap"), b: { kind: "formula", f: () => sched("ap")("B"), expected: p0("ap") } });
  BS.years("accrued", "Accrued liabilities", sched("accrued"), { expected: py("accrued"), b: { kind: "formula", f: () => sched("accrued")("B"), expected: p0("accrued") } });
  BS.years("currentLiabilities", "Total current liabilities", sumB("ap", "accrued"), { expected: py("currentLiabilities"), style: "total", b: { kind: "formula", f: () => sumB("ap", "accrued")("B"), expected: p0("currentLiabilities") } });
  BS.years("revolver", "Revolving credit facility", debtEnd("revEnd"), { expected: py("revolver"), b: { kind: "formula", f: () => debtEnd("revEnd")("B"), expected: p0("revolver") } });
  BS.years("tla", "Term loan A", debtEnd("tlaEnd"), { expected: py("tla"), b: { kind: "formula", f: () => debtEnd("tlaEnd")("B"), expected: p0("tla") } });
  BS.years("tlb", "Term loan B", debtEnd("tlbEnd"), { expected: py("tlb"), b: { kind: "formula", f: () => debtEnd("tlbEnd")("B"), expected: p0("tlb") } });
  BS.years("notes", "Senior subordinated notes", debtEnd("notesEnd"), { expected: py("notes"), b: { kind: "formula", f: () => debtEnd("notesEnd")("B"), expected: p0("notes") } });
  const totalLiab = (c: string) => `${BS.ref("currentLiabilities", c)}+SUM(${BS.ref("revolver", c)}:${BS.ref("notes", c)})`;
  BS.years("totalLiabilities", "Total liabilities", totalLiab, { expected: py("totalLiabilities"), style: "total", b: { kind: "formula", f: () => totalLiab("B"), expected: p0("totalLiabilities") } });
  BS.section("Shareholders' equity");
  BS.years("commonEquity", "Sponsor common equity", (_c, p) => `${p}${BS.row("commonEquity")}`, { expected: py("commonEquity"), b: { kind: "formula", f: () => BS.ref("totalEquity", "B", { sheet: "Transaction", abs: true }), expected: su.totalEquity } });
  BS.years("retained", "Retained earnings", (c, p) => `${p}${BS.row("retained")}+${BS.ref("netIncome", c, { sheet: "IS" })}`, { expected: py("retainedEarnings"), b: { kind: "formula", f: () => `-${BS.ref("txnFees", "B", { sheet: "Transaction", abs: true })}`, expected: -su.txnFees } });
  const totalEq = (c: string) => `${BS.ref("commonEquity", c)}+${BS.ref("retained", c)}`;
  BS.years("totalEquity", "Total shareholders' equity", totalEq, { expected: py("totalEquity"), style: "total", b: { kind: "formula", f: () => totalEq("B"), expected: p0("totalEquity") } });
  const totalLE = (c: string) => `${BS.ref("totalLiabilities", c)}+${BS.ref("totalEquity", c)}`;
  BS.years("totalLE", "Total liabilities and equity", totalLE, { expected: periods.slice(1).map((p) => p.totalLiabilities + p.totalEquity), style: "total", b: { kind: "formula", f: () => totalLE("B"), expected: p0("totalLiabilities") + p0("totalEquity") } });
  BS.blank();
  const check = (c: string) => `${BS.ref("totalAssets", c)}-${BS.ref("totalLE", c)}`;
  BS.years("check", "Check: assets less liabilities and equity (must be zero)", check, { expected: periods.slice(1).map(() => 0), fmt: FMT.check, style: "check", b: { kind: "formula", f: () => check("B"), expected: 0 } });

  // ───────────────────────── Returns ─────────────────────────
  const { exits } = m;
  const ex = <K extends keyof (typeof exits)[number]>(k: K) => exits.map((e) => e[k] as number);
  RT.title(`${a.dealName}: sponsor returns`, "$ millions. Exit value is shown for every year; the exit year on the Inputs sheet selects the one that drives returns.");
  RT.blank();
  RT.yearHeader("Exit at end of", "Close");
  RT.section("Exit valuation");
  RT.years("ebitda", "EBITDA", (c) => RT.ref("ebitda", c, { sheet: "IS" }), { expected: ex("ebitda") });
  RT.years("fcff", "Free cash flow to firm", (c) => RT.ref("fcff", c, { sheet: "CF" }), { expected: ex("fcff") });
  RT.years("evEbitda", "Enterprise value on the EBITDA multiple", (c) => `${RT.ref("ebitda", c)}*${RT.inp("exitMultiple")}`, { expected: ex("evEbitdaMethod") });
  RT.years("evFcf", "Enterprise value on the FCF multiple", (c) => `${RT.ref("fcff", c)}*${RT.inp("fcfMultiple")}`, { expected: ex("evFcfMethod") });
  RT.years("ev", "Exit enterprise value", (c) => `${RT.inp("exitEbitdaWeight")}*${RT.ref("evEbitda", c)}+(1-${RT.inp("exitEbitdaWeight")})*${RT.ref("evFcf", c)}`, { expected: ex("ev"), style: "total" });
  RT.years("debt", "Less: debt", (c) => RT.ref("totalDebt", c, { sheet: "Debt" }), { expected: ex("debt") });
  RT.years("cash", "Plus: cash", (c) => RT.ref("cash", c, { sheet: "BS" }), { expected: ex("cash") });
  RT.years("exitCosts", "Less: exit costs", (c) => `${RT.ref("ev", c)}*${RT.inp("exitCostPct")}`, { expected: ex("exitCosts") });
  RT.years("equity", "Sponsor equity value at exit", (c) => `${RT.ref("ev", c)}-${RT.ref("debt", c)}+${RT.ref("cash", c)}-${RT.ref("exitCosts", c)}`, { expected: ex("equity"), style: "total" });
  RT.years("moicByYear", "Multiple on invested capital", (c) => `${RT.ref("equity", c)}/${RT.ref("totalEquity", "B", { sheet: "Transaction", abs: true })}`, { expected: ex("moic"), fmt: FMT.turns, style: "memo" });
  RT.years("irrByYear", "Internal rate of return", (c) => `IF(${RT.ref("moicByYear", c)}>0,${RT.ref("moicByYear", c)}^(1/${RT.ref("year", c)})-1,0)`, { expected: ex("irr"), fmt: FMT.pct, style: "memo" });

  RT.section("Sponsor cash flows");
  RT.years("flag", "Exit year flag", (c) => `IF(${RT.ref("year", c)}=${RT.inp("exitYear")},1,0)`, { fmt: FMT.flag, expected: exits.map((e) => (e.year === m.exit.year ? 1 : 0)) });
  RT.years("cashflow", "Sponsor cash flow", (c) => `${RT.ref("flag", c)}*${RT.ref("equity", c)}`, {
    expected: exits.map((e) => (e.year === m.exit.year ? e.equity : 0)),
    style: "total",
    b: { kind: "formula", f: () => `-${RT.ref("totalEquity", "B", { sheet: "Transaction", abs: true })}`, expected: -su.totalEquity },
  });

  RT.section("Returns");
  RT.scalar("invested", "Sponsor equity invested", () => `-${RT.ref("cashflow", "B")}`, su.totalEquity, FMT.money);
  RT.scalar("proceeds", "Sponsor proceeds at exit", () => `SUM(${RT.ref("cashflow", "C")}:${RT.ref("cashflow", "G")})`, m.exit.equity, FMT.money);
  RT.scalar("moic", "Multiple on invested capital", () => `${RT.ref("proceeds", "B")}/${RT.ref("invested", "B")}`, Number.isFinite(m.exit.moic) ? m.exit.moic : undefined, FMT.turns, "total");
  RT.scalar("irr", "Internal rate of return", () => `IRR(${RT.ref("cashflow", "B")}:${RT.ref("cashflow", "G")})`, Number.isFinite(m.exit.irr) ? m.exit.irr : undefined, FMT.pct, "total");

  return { sheets: book.build(), model: m };
}
