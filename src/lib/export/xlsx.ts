import type { Assumptions } from "@/lib/lbo/types";
import { buildWorkbookSpec, type CellSpec, type RowStyle, type WorkbookSpec } from "./spec";

/** Investment-banking colour convention: blue hardcodes, black formulas, green links to other sheets. */
export const FONT = {
  input: "FF0000FF",
  formula: "FF000000",
  link: "FF008000",
  text: "FF000000",
  muted: "FF595959",
  inverse: "FFFFFFFF",
};
const FILL = { input: "FFFFFFCC", section: "FF1F2A37" };

export function fontColorFor(cell: CellSpec): string {
  if (cell.kind === "input") return FONT.input;
  if (cell.kind === "formula") return cell.formula!.includes("!") ? FONT.link : FONT.formula;
  return FONT.text;
}

const lastColumn = (spec: WorkbookSpec["sheets"][number]) =>
  Object.keys(spec.widths).sort((a, b) => a.localeCompare(b)).pop()!;

/** Renders the spec with ExcelJS. Returns the raw .xlsx bytes before the calculation-settings patch. */
export async function renderWorkbook(spec: WorkbookSpec): Promise<ArrayBuffer> {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "LBO modelling engine";
  wb.created = new Date();
  wb.calcProperties.fullCalcOnLoad = true;

  for (const sheet of spec.sheets) {
    const ws = wb.addWorksheet(sheet.name, {
      views: [{ state: "frozen", xSplit: sheet.freeze.col, ySplit: sheet.freeze.row, showGridLines: false }],
    });
    for (const [col, width] of Object.entries(sheet.widths)) ws.getColumn(col).width = width;
    const last = lastColumn(sheet);

    sheet.rows.forEach((row, r) => {
      const n = r + 1;
      const style: RowStyle = row.style;

      if (style === "section") {
        for (let c = "A".charCodeAt(0); c <= last.charCodeAt(0); c++) {
          ws.getCell(`${String.fromCharCode(c)}${n}`).fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: FILL.section },
          };
        }
      }

      for (const [col, cell] of Object.entries(row.cells)) {
        if (cell.kind === "text" && cell.value === "") continue;
        const x = ws.getCell(`${col}${n}`);

        if (cell.kind === "formula") {
          x.value =
            cell.expected !== undefined
              ? { formula: cell.formula!, result: cell.expected }
              : { formula: cell.formula! };
        } else {
          x.value = cell.value ?? null;
        }
        if (cell.fmt) x.numFmt = cell.fmt;

        const isLabel = col === "A" && cell.kind === "text";
        x.font = {
          name: "Arial",
          size: style === "title" ? 14 : style === "note" ? 9 : 10,
          bold: style === "title" || style === "section" || style === "header" || style === "total" || style === "check",
          italic: style === "note" || style === "memo",
          color: {
            argb: style === "section" ? FONT.inverse : style === "note" ? FONT.muted : fontColorFor(cell),
          },
        };
        x.alignment = { horizontal: isLabel || style === "title" || style === "note" ? "left" : "right", vertical: "middle" };
        if (cell.kind === "input") {
          x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: FILL.input } };
        }
        if (style === "header") x.border = { bottom: { style: "thin", color: { argb: FONT.text } } };
        if (style === "total" && !isLabel) x.border = { top: { style: "thin", color: { argb: FONT.text } } };
      }
    });

    for (const dt of sheet.dataTables) {
      ws.addConditionalFormatting({
        ref: dt.ref,
        rules: [
          {
            type: "colorScale",
            priority: 1,
            cfvo: [{ type: "min" }, { type: "percentile", value: 50 }, { type: "max" }],
            color: [{ argb: "FFF4A3A3" }, { argb: "FFF5F5F5" }, { argb: "FF9FD8B4" }],
          },
        ],
      });
    }
  }

  return (await wb.xlsx.writeBuffer()) as ArrayBuffer;
}

/**
 * ExcelJS cannot write two things this model needs, so they are patched into the package XML:
 * iterative calculation (for the interest circularity) and live two-way data tables.
 */
export async function patchWorkbook(bytes: ArrayBuffer | Uint8Array, spec: WorkbookSpec): Promise<Uint8Array> {
  const JSZip = (await import("jszip")).default;
  const zip = await JSZip.loadAsync(bytes);

  const wbPath = "xl/workbook.xml";
  let wbXml = await zip.file(wbPath)!.async("string");
  const calcPr = '<calcPr calcId="191029" iterate="1" iterateCount="100" iterateDelta="0.0001" fullCalcOnLoad="1"/>';
  wbXml = /<calcPr[^>]*\/>/.test(wbXml)
    ? wbXml.replace(/<calcPr[^>]*\/>/, calcPr)
    : wbXml.replace("</workbook>", `${calcPr}</workbook>`);
  zip.file(wbPath, wbXml);

  const rels = await zip.file("xl/_rels/workbook.xml.rels")!.async("string");
  for (const sheet of spec.sheets) {
    if (!sheet.dataTables.length) continue;
    const rid = new RegExp(`<sheet[^>]*name="${sheet.name}"[^>]*r:id="([^"]+)"`).exec(wbXml)?.[1];
    const target = rid && new RegExp(`<Relationship[^>]*Id="${rid}"[^>]*Target="([^"]+)"`).exec(rels)?.[1];
    if (!target) throw new Error(`Could not locate the worksheet part for ${sheet.name}`);
    const path = `xl/${target.replace(/^\/?xl\//, "").replace(/^\//, "")}`;
    let xml = await zip.file(path)!.async("string");
    for (const dt of sheet.dataTables) {
      const first = dt.ref.split(":")[0];
      const cell = new RegExp(`(<c r="${first}"[^>]*>)(<v>)`);
      if (!cell.test(xml)) throw new Error(`Could not find data table anchor ${sheet.name}!${first}`);
      xml = xml.replace(
        cell,
        `$1<f t="dataTable" ref="${dt.ref}" dt2D="1" dtr="1" r1="${dt.rowInput}" r2="${dt.colInput}"/>$2`,
      );
    }
    zip.file(path, xml);
  }

  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}

export async function buildXlsx(a: Assumptions, opts: { liveDataTables?: boolean } = {}) {
  const spec = buildWorkbookSpec(a, opts);
  const raw = await renderWorkbook(spec);
  return patchWorkbook(raw, spec);
}

/** Builds the workbook and hands it to the browser as a download. */
export async function downloadXlsx(a: Assumptions, opts: { liveDataTables?: boolean } = {}) {
  const bytes = await buildXlsx(a, opts);
  const blob = new Blob([bytes.slice().buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stem = a.dealName.trim().replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "") || "LBO";
  link.href = url;
  link.download = `${stem}_LBO_model.xlsx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return link.download;
}
