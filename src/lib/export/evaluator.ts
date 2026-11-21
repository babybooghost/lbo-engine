/**
 * A small spreadsheet evaluator used by the tests to check the exported workbook.
 *
 * It evaluates the same formula strings that go into the .xlsx file and resolves circular
 * references the way Excel does with iterative calculation switched on: repeated passes over
 * every formula until nothing moves. It supports exactly the grammar the export emits.
 */
import type { WorkbookSpec } from "./spec";

type Node =
  | { t: "num"; v: number }
  | { t: "ref"; sheet: string; addr: string }
  | { t: "range"; sheet: string; from: string; to: string }
  | { t: "neg"; a: Node }
  | { t: "bin"; op: string; a: Node; b: Node }
  | { t: "call"; name: string; args: Node[] };

const TOKEN = /\s*(?:(\d+(?:\.\d+)?)|([A-Za-z_][A-Za-z0-9_]*!)?(\$?[A-Z]{1,2}\$?\d+)|([A-Za-z]+)(?=\()|(<=|>=|<>|[-+*/^(),:=<>]))/y;

interface Tok {
  k: "num" | "ref" | "fn" | "op";
  v: string;
  sheet?: string;
}

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  TOKEN.lastIndex = 0;
  while (TOKEN.lastIndex < src.length) {
    const start = TOKEN.lastIndex;
    const m = TOKEN.exec(src);
    if (!m) throw new Error(`Cannot tokenize "${src}" at ${start}`);
    if (m[1] !== undefined) out.push({ k: "num", v: m[1] });
    else if (m[3] !== undefined) out.push({ k: "ref", v: m[3].replace(/\$/g, ""), sheet: m[2]?.slice(0, -1) });
    else if (m[4] !== undefined) out.push({ k: "fn", v: m[4].toUpperCase() });
    else out.push({ k: "op", v: m[5] });
  }
  return out;
}

export function parse(src: string, ownSheet: string): Node {
  const toks = tokenize(src);
  let i = 0;
  const peek = () => toks[i];
  const eat = (v?: string) => {
    const t = toks[i++];
    if (!t || (v !== undefined && t.v !== v)) throw new Error(`Unexpected token in "${src}"`);
    return t;
  };
  const isOp = (...ops: string[]) => peek()?.k === "op" && ops.includes(peek().v);

  const primary = (): Node => {
    const t = eat();
    if (t.k === "num") return { t: "num", v: Number(t.v) };
    if (t.k === "ref") {
      const sheet = t.sheet ?? ownSheet;
      if (isOp(":")) {
        eat(":");
        const to = eat();
        if (to.k !== "ref") throw new Error(`Bad range in "${src}"`);
        return { t: "range", sheet, from: t.v, to: to.v };
      }
      return { t: "ref", sheet, addr: t.v };
    }
    if (t.k === "fn") {
      eat("(");
      const args: Node[] = [];
      if (!isOp(")")) {
        args.push(compare());
        while (isOp(",")) {
          eat(",");
          args.push(compare());
        }
      }
      eat(")");
      return { t: "call", name: t.v, args };
    }
    if (t.v === "(") {
      const e = compare();
      eat(")");
      return e;
    }
    throw new Error(`Unexpected "${t.v}" in "${src}"`);
  };
  // Excel binds unary minus tighter than ^.
  const unary = (): Node => {
    if (isOp("-")) {
      eat("-");
      return { t: "neg", a: unary() };
    }
    if (isOp("+")) {
      eat("+");
      return unary();
    }
    return primary();
  };
  const power = (): Node => {
    let a = unary();
    while (isOp("^")) {
      eat("^");
      a = { t: "bin", op: "^", a, b: unary() };
    }
    return a;
  };
  const term = (): Node => {
    let a = power();
    while (isOp("*", "/")) {
      const op = eat().v;
      a = { t: "bin", op, a, b: power() };
    }
    return a;
  };
  const sum = (): Node => {
    let a = term();
    while (isOp("+", "-")) {
      const op = eat().v;
      a = { t: "bin", op, a, b: term() };
    }
    return a;
  };
  function compare(): Node {
    let a = sum();
    while (isOp("=", "<>", "<", ">", "<=", ">=")) {
      const op = eat().v;
      a = { t: "bin", op, a, b: sum() };
    }
    return a;
  }
  const root = compare();
  if (i !== toks.length) throw new Error(`Trailing tokens in "${src}"`);
  return root;
}

const colNum = (c: string) => c.split("").reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const colName = (n: number) => (n > 26 ? String.fromCharCode(64 + Math.floor((n - 1) / 26)) : "") + String.fromCharCode(65 + ((n - 1) % 26));
const split = (addr: string) => {
  const m = /^([A-Z]+)(\d+)$/.exec(addr)!;
  return { col: colNum(m[1]), row: Number(m[2]) };
};

function expand(from: string, to: string) {
  const a = split(from);
  const b = split(to);
  const out: string[] = [];
  for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++)
    for (let c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) out.push(`${colName(c)}${r}`);
  return out;
}

function irr(flows: number[]) {
  const npv = (r: number) => flows.reduce((s, f, i) => s + f / Math.pow(1 + r, i), 0);
  let lo = -0.9999;
  let hi = 100;
  if (npv(lo) * npv(hi) > 0) return NaN;
  for (let n = 0; n < 300; n++) {
    const mid = (lo + hi) / 2;
    if (npv(lo) * npv(mid) <= 0) hi = mid;
    else lo = mid;
  }
  return (lo + hi) / 2;
}

export interface Evaluation {
  values: Map<string, number>; // "Sheet!A1" -> value
  passes: number;
  converged: boolean;
  errors: string[];
}

/** Collects every numeric and formula cell of the spec, keyed "Sheet!A1". */
export function cellsOf(spec: WorkbookSpec) {
  const constants = new Map<string, number>();
  const formulas = new Map<string, { sheet: string; formula: string }>();
  for (const s of spec.sheets) {
    s.rows.forEach((row, r) => {
      for (const [col, cell] of Object.entries(row.cells)) {
        const key = `${s.name}!${col}${r + 1}`;
        if (cell.kind === "formula") formulas.set(key, { sheet: s.name, formula: cell.formula! });
        else if (typeof cell.value === "number") constants.set(key, cell.value);
      }
    });
  }
  return { constants, formulas };
}

export function evaluate(spec: WorkbookSpec, maxPasses = 400): Evaluation {
  const { constants, formulas } = cellsOf(spec);
  const values = new Map<string, number>(constants);
  const asts = [...formulas].map(([key, f]) => ({ key, ast: parse(f.formula, f.sheet) }));
  for (const { key } of asts) values.set(key, 0);
  let errors: string[] = [];

  const get = (sheet: string, addr: string) => values.get(`${sheet}!${addr}`) ?? 0;
  const ev = (n: Node): number => {
    switch (n.t) {
      case "num":
        return n.v;
      case "ref":
        return get(n.sheet, n.addr);
      case "range":
        throw new Error("Range used outside a function");
      case "neg":
        return -ev(n.a);
      case "bin": {
        const a = ev(n.a);
        const b = ev(n.b);
        switch (n.op) {
          case "+": return a + b;
          case "-": return a - b;
          case "*": return a * b;
          case "/": return a / b;
          case "^": return Math.pow(a, b);
          case "=": return a === b ? 1 : 0;
          case "<>": return a !== b ? 1 : 0;
          case "<": return a < b ? 1 : 0;
          case ">": return a > b ? 1 : 0;
          case "<=": return a <= b ? 1 : 0;
          case ">=": return a >= b ? 1 : 0;
        }
        throw new Error(`Unknown operator ${n.op}`);
      }
      case "call": {
        if (n.name === "IF") return ev(n.args[0]) !== 0 ? ev(n.args[1]) : ev(n.args[2]);
        if (n.name === "INDEX") {
          // INDEX(row range, 1, column number): the only form the export emits.
          const range = n.args[0];
          if (range.t !== "range" || n.args.length !== 3 || ev(n.args[1]) !== 1) throw new Error("Unsupported INDEX form");
          const cells = expand(range.from, range.to);
          return get(range.sheet, cells[Math.round(ev(n.args[2])) - 1]);
        }
        const flat: number[] = [];
        for (const arg of n.args) {
          if (arg.t === "range") for (const addr of expand(arg.from, arg.to)) flat.push(get(arg.sheet, addr));
          else flat.push(ev(arg));
        }
        switch (n.name) {
          case "SUM": return flat.reduce((s, v) => s + v, 0);
          case "MIN": return Math.min(...flat);
          case "MAX": return Math.max(...flat);
          case "AVERAGE": return flat.reduce((s, v) => s + v, 0) / flat.length;
          case "IRR": return irr(flat);
        }
        throw new Error(`Unsupported function ${n.name}`);
      }
    }
  };

  let passes = 0;
  let delta = Infinity;
  while (passes < maxPasses && delta > 1e-11) {
    passes++;
    delta = 0;
    errors = [];
    for (const { key, ast } of asts) {
      let v = ev(ast);
      if (!Number.isFinite(v)) {
        errors.push(key);
        v = 0; // a transient division by zero while upstream cells are still settling
      }
      delta = Math.max(delta, Math.abs(v - (values.get(key) ?? 0)));
      values.set(key, v);
    }
  }
  return { values, passes, converged: delta <= 1e-11, errors };
}
