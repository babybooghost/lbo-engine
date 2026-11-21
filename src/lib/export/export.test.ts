import ExcelJS from "exceljs";
import { HyperFormula } from "hyperformula";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { BASE_CASE } from "@/lib/lbo/defaults";
import type { Assumptions } from "@/lib/lbo/types";
import { cellsOf, evaluate } from "./evaluator";
import { buildWorkbookSpec, type WorkbookSpec } from "./spec";
import { buildXlsx, FONT, renderWorkbook } from "./xlsx";

const with_ = (o: Partial<Assumptions>): Assumptions => ({ ...BASE_CASE, ...o });

const CASES: Record<string, Assumptions> = {
  "base case": BASE_CASE,
  "circularity off": with_({ circ: false }),
  "exit in year 3 on a blended multiple": with_({ exitYear: 3, exitEbitdaWeight: 0.5 }),
  "exit on the FCF multiple": with_({ exitEbitdaWeight: 0 }),
  "revolver drawn in a downturn": with_({
    growth: [-0.3, 0.25, 0.1, 0.05, 0.05],
    cogsPct: [0.62, 0.55, 0.55, 0.55, 0.55],
    revDrawTurns: 0.2,
  }),
  "maturity wall and partial sweep": with_({ tlaMaturity: 3, tlbMaturity: 5, notesMaturity: 4, sweepPct: 0.5 }),
  "leverage adjustment and SOFR floor": with_({ leverageAdj: 0.75, sofrFloor: 0.04, minCash: 40 }),
  "revolver exhausted": with_({ revCommitment: 5, growth: [-0.4, -0.1, 0, 0, 0] }),
  "paid-in-kind notes maturing inside the horizon": with_({ notesPikPct: 0.6, notesCoupon: 0.13, notesMaturity: 4 }),
  "losses first, then sheltered profits": with_({ growth: [-0.25, 0.05, 0.3, 0.2, 0.1], cogsPct: [0.66, 0.6, 0.54, 0.52, 0.52], nol0: 12 }),
  "downside scenario": with_({ scenario: 2 }),
  "upside scenario with custom adjustments": with_({ scenario: 1, scenGrowth: [0, 0.035, -0.08], scenMargin: [0, 0.015, -0.03], scenRate: [0, -0.01, 0.02] }),
};

function expectedCells(spec: WorkbookSpec) {
  const out: { key: string; expected: number }[] = [];
  for (const s of spec.sheets)
    s.rows.forEach((row, r) => {
      for (const [col, cell] of Object.entries(row.cells))
        if (cell.kind === "formula" && cell.expected !== undefined)
          out.push({ key: `${s.name}!${col}${r + 1}`, expected: cell.expected });
    });
  return out;
}

describe("exported formulas reproduce the engine", () => {
  for (const [name, a] of Object.entries(CASES)) {
    it(name, () => {
      const spec = buildWorkbookSpec(a);
      const ev = evaluate(spec);
      expect(ev.converged).toBe(true);
      expect(ev.errors).toEqual([]);
      const cells = expectedCells(spec);
      expect(cells.length).toBeGreaterThan(550);
      for (const { key, expected } of cells) {
        const got = ev.values.get(key)!;
        expect(Math.abs(got - expected), `${key}: workbook ${got} vs engine ${expected}`).toBeLessThan(1e-6);
      }
    });
  }

  it("ties out the two integrity checks inside the workbook", () => {
    const spec = buildWorkbookSpec(BASE_CASE);
    const ev = evaluate(spec);
    const find = (sheet: string, label: string) => {
      const s = spec.sheets.find((x) => x.name === sheet)!;
      const r = s.rows.findIndex((row) => String(row.cells.A?.value ?? "").startsWith(label));
      return { s, r: r + 1 };
    };
    const su = find("Transaction", "Check: sources less uses");
    expect(Math.abs(ev.values.get(`Transaction!B${su.r}`)!)).toBeLessThan(1e-9);
    const bs = find("BS", "Check: assets less liabilities");
    for (const c of ["B", "C", "D", "E", "F", "G"]) expect(Math.abs(ev.values.get(`BS!${c}${bs.r}`)!)).toBeLessThan(1e-7);
  });
});

describe("every case in the library exports faithfully", () => {
  it("reproduces the engine for each case, including the ones that end in distress", async () => {
    const { CASES: LIBRARY } = await import("@/lib/lbo/cases");
    for (const c of LIBRARY) {
      const spec = buildWorkbookSpec(c.assumptions);
      const ev = evaluate(spec);
      expect(ev.converged, c.id).toBe(true);
      for (const { key, expected } of expectedCells(spec)) {
        const got = ev.values.get(key)!;
        const scale = Math.max(1, Math.abs(expected));
        expect(Math.abs(got - expected) / scale, `${c.id} ${key}: workbook ${got} vs engine ${expected}`).toBeLessThan(1e-8);
      }
    }
  });
});

describe("an independent spreadsheet engine agrees", () => {
  it("matches HyperFormula once the interest loop is pinned", () => {
    // HyperFormula rejects circular references outright, so the six interest rows that close the
    // loop are pinned to the engine's values. Every other formula is then evaluated independently.
    const spec = buildWorkbookSpec(BASE_CASE);
    const mine = evaluate(spec);
    const loop = new Set(["Interest expense", "Undrawn commitment fee", "Interest income on cash", "Paid-in-kind interest added to principal"]);
    const sheets: Record<string, (string | number | null)[][]> = {};
    const compared: string[] = [];
    for (const s of spec.sheets) {
      sheets[s.name] = s.rows.map((row, r) => {
        const line: (string | number | null)[] = [];
        const pinned = s.name === "Debt" && loop.has(String(row.cells.A?.value));
        for (const [col, cell] of Object.entries(row.cells)) {
          const i = col.charCodeAt(0) - 65;
          while (line.length <= i) line.push(null);
          if (cell.kind === "formula") {
            if (pinned) line[i] = cell.expected!;
            else {
              line[i] = `=${cell.formula}`;
              compared.push(`${s.name}!${col}${r + 1}`);
            }
          } else line[i] = (cell.value as string | number | undefined) ?? null;
        }
        return line;
      });
    }
    const hf = HyperFormula.buildFromSheets(sheets, { licenseKey: "gpl-v3" });
    expect(compared.length).toBeGreaterThan(550);
    for (const key of compared) {
      const [sheet, addr] = key.split("!");
      const m = /^([A-Z]+)(\d+)$/.exec(addr)!;
      const v = hf.getCellValue({ sheet: hf.getSheetId(sheet)!, col: m[1].charCodeAt(0) - 65, row: Number(m[2]) - 1 });
      expect(typeof v, `${key} evaluated to ${JSON.stringify(v)}`).toBe("number");
      expect(Math.abs((v as number) - mine.values.get(key)!), key).toBeLessThan(1e-6);
    }
  });
});

describe("formula hygiene", () => {
  it("has no hardcoded numbers in any formula beyond the structural 0 and 1", () => {
    for (const a of Object.values(CASES)) {
      const { formulas } = cellsOf(buildWorkbookSpec(a));
      for (const [key, { formula }] of formulas) {
        const bare = formula.replace(/(?:[A-Za-z_][A-Za-z0-9_]*!)?\$?[A-Z]{1,2}\$?\d+/g, "REF");
        const literals = bare.match(/\d+(?:\.\d+)?/g) ?? [];
        expect(literals.filter((n) => n !== "0" && n !== "1"), `${key}: ${formula}`).toEqual([]);
      }
    }
  });

  it("uses real SUM, IF, MIN, MAX and IRR formulas", () => {
    const all = [...cellsOf(buildWorkbookSpec(BASE_CASE)).formulas.values()].map((f) => f.formula).join("\n");
    for (const fn of ["SUM(", "IF(", "MIN(", "MAX(", "AVERAGE(", "IRR(", "INDEX("]) expect(all).toContain(fn);
  });

  it("stores every assumption as an input cell, never inside a formula", () => {
    const spec = buildWorkbookSpec(BASE_CASE);
    const inputs = spec.sheets.flatMap((s) => s.rows.flatMap((r) => Object.values(r.cells).filter((c) => c.kind === "input")));
    expect(inputs.length).toBeGreaterThan(90);
    for (const s of spec.sheets.filter((x) => x.name !== "Inputs"))
      for (const row of s.rows) for (const c of Object.values(row.cells)) expect(c.kind).not.toBe("input");
  });
});

describe("xlsx file", () => {
  it("writes blue inputs, black formulas and green cross-sheet links", async () => {
    const spec = buildWorkbookSpec(BASE_CASE);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await renderWorkbook(spec));
    const seen = { input: 0, formula: 0, link: 0 };
    for (const s of spec.sheets) {
      const ws = wb.getWorksheet(s.name)!;
      s.rows.forEach((row, r) => {
        for (const [col, cell] of Object.entries(row.cells)) {
          const x = ws.getCell(`${col}${r + 1}`);
          const argb = x.font?.color?.argb;
          if (cell.kind === "input") {
            expect(argb, `${s.name}!${col}${r + 1}`).toBe(FONT.input);
            expect(x.formula).toBeUndefined();
            seen.input++;
          } else if (cell.kind === "formula") {
            expect(x.formula, `${s.name}!${col}${r + 1}`).toBe(cell.formula);
            const cross = cell.formula!.includes("!");
            expect(argb, `${s.name}!${col}${r + 1}`).toBe(cross ? FONT.link : FONT.formula);
            seen[cross ? "link" : "formula"]++;
          }
        }
      });
    }
    expect(seen.input).toBeGreaterThan(90);
    expect(seen.formula).toBeGreaterThan(200);
    expect(seen.link).toBeGreaterThan(200);
  });

  it("switches on iterative calculation and embeds two live data tables", async () => {
    const bytes = await buildXlsx(BASE_CASE);
    const zip = await JSZip.loadAsync(bytes);
    const wbXml = await zip.file("xl/workbook.xml")!.async("string");
    expect(wbXml).toMatch(/<calcPr[^>]*iterate="1"[^>]*fullCalcOnLoad="1"/);
    expect(wbXml.match(/<calcPr/g)!.length).toBe(1);
    const sheet1 = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    const tables = sheet1.match(/<f t="dataTable"[^>]*\/>/g)!;
    expect(tables.length).toBe(2);
    for (const t of tables) expect(t).toMatch(/ref="C\d+:I\d+" dt2D="1" dtr="1" r1="B\d+" r2="B\d+"/);
    // The patched package must still parse as a workbook.
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bytes.slice().buffer);
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Inputs", "Transaction", "IS", "Sched", "Debt", "CF", "BS", "Returns"]);
  });

  it("can export the sensitivities as plain values instead", async () => {
    const zip = await JSZip.loadAsync(await buildXlsx(BASE_CASE, { liveDataTables: false }));
    expect(await zip.file("xl/worksheets/sheet1.xml")!.async("string")).not.toContain("dataTable");
  });
});

// Run with WRITE_SAMPLE=1 to save the base-case workbook into exports/ for opening in Excel.
describe.runIf(process.env.WRITE_SAMPLE)("sample workbook", () => {
  it("writes exports/Project_Atlas_LBO_model.xlsx", async () => {
    const { mkdir, writeFile } = await import("node:fs/promises");
    await mkdir("exports", { recursive: true });
    await writeFile("exports/Project_Atlas_LBO_model.xlsx", await buildXlsx(BASE_CASE));
  });
});
