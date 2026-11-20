const money1 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const money0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

const DASH = "–";

/** $ millions to one decimal, negatives in parentheses, zero as a dash. */
export function fmtMoney(n: number, digits: 0 | 1 = 1): string {
  if (!Number.isFinite(n)) return "n.m.";
  const f = digits === 0 ? money0 : money1;
  const s = f.format(Math.abs(n));
  if (Number(s.replace(/,/g, "")) === 0) return DASH;
  return n < 0 ? `(${s})` : s;
}

export function fmtPct(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return "n.m.";
  const v = (n * 100).toFixed(digits);
  return n < 0 ? `(${v.slice(1)}%)` : `${v}%`;
}

export function fmtMult(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return "n.m.";
  return `${n.toFixed(digits)}x`;
}

export function fmtInt(n: number): string {
  return Number.isFinite(n) ? String(Math.round(n)) : "n.m.";
}

export type Fmt = "money" | "pct" | "rate" | "mult" | "turns" | "int" | "check";

export function fmt(n: number, kind: Fmt): string {
  switch (kind) {
    case "money":
      return fmtMoney(n);
    case "pct":
      return fmtPct(n, 1);
    case "rate":
      return fmtPct(n, 2);
    case "mult":
      return fmtMult(n, 1);
    case "turns":
      return fmtMult(n, 2);
    case "int":
      return fmtInt(n);
    case "check":
      return Number.isFinite(n) ? Math.abs(n).toFixed(3) : "n.m.";
  }
}
