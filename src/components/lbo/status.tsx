"use client";

import { memo } from "react";
import { motion } from "framer-motion";
// A tick, a warning triangle and a cross are the literal states of a check, each shown beside its label.
// avoid-ai-design-ignore: I3
import { Check, TriangleAlert, X } from "lucide-react";
import type { Check as CheckResult, Model } from "@/lib/lbo/types";
import { fmtMoney, fmtMult, fmtPct } from "@/lib/lbo/format";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** A headline figure. It dips and recovers for an instant whenever its value changes. */
function Figure({ label, value, tone, note, lead }: { label: string; value: string; tone?: string; note?: string; lead?: boolean }) {
  return (
    <div className="min-w-0 py-3 lg:px-5 lg:first:pl-0">
      <div className="truncate text-xs text-ink-muted">{label}</div>
      <motion.div
        key={value}
        initial={{ opacity: 0.45 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
        className={cn("fig whitespace-nowrap", lead ? "text-2xl" : "text-xl text-ink/90", tone ?? (lead ? "text-ink" : undefined))}
      >
        {value}
      </motion.div>
      {note ? <div className="truncate text-2xs text-ink-muted">{note}</div> : null}
    </div>
  );
}

export const Headline = memo(function Headline({ m }: { m: Model }) {
  const { exit, su, a } = m;
  const wiped = !Number.isFinite(exit.irr);
  // A return computed on a model that fails its own checks is not a result; say so instead of colouring it green.
  // Credit profile and maturities describe risk in the deal; the others say whether the model itself holds together.
  const INTEGRITY = ["su", "bs", "circ", "eq", "liq"];
  const failing = m.checks.filter((c) => c.level === "fail" && INTEGRITY.includes(c.id)).length;
  const irrTone = wiped || exit.irr < 0 ? "text-neg" : failing ? "text-warn" : exit.irr >= a.hurdleIrr ? "text-pos" : "text-warn";
  return (
    <div className="grid grid-cols-2 gap-x-4 divide-line border-b border-line px-5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-x-0 lg:divide-x">
      <Figure
        lead
        label="Sponsor IRR"
        value={fmtPct(exit.irr)}
        tone={irrTone}
        note={
          wiped
            ? "Equity wiped out"
            : failing
              ? `Unreliable: ${failing} ${failing === 1 ? "check fails" : "checks fail"}`
              : `${exit.irr >= a.hurdleIrr ? "Clears" : "Under"} the ${fmtPct(a.hurdleIrr, 0)} hurdle`
        }
      />
      <Figure lead label="MoIC" value={fmtMult(exit.moic, 2)} note={`Exit in year ${exit.year}`} />
      <Figure label="Enterprise value" value={fmtMoney(su.ev)} note={`${fmtMult(a.entryMultiple)} LTM EBITDA`} />
      <Figure
        label="Sponsor equity"
        value={fmtMoney(su.totalEquity)}
        tone={su.sponsorEquity <= 0 ? "text-neg" : undefined}
        note={`${fmtPct(su.equityPct)} of sources`}
      />
      <Figure label="Leverage at close" value={fmtMult(su.leverage, 2)} note={`${fmtMoney(su.totalDebt)} of debt`} />
      <Figure
        label="Equity at exit"
        value={fmtMoney(exit.equity)}
        tone={exit.equity < 0 ? "text-neg" : undefined}
        note={`Net debt ${fmtMult(m.periods[exit.year].netLeverage)} EBITDA`}
      />
    </div>
  );
});

const ICON = { ok: Check, warn: TriangleAlert, fail: X };
const TONE = { ok: "text-pos", warn: "text-warn", fail: "text-neg" };
const WORD = { ok: "passes", warn: "warning", fail: "fails" };

function CheckItem({ c }: { c: CheckResult }) {
  const Icon = ICON[c.level];
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <li
          tabIndex={0}
          className="flex h-8 shrink-0 items-center gap-1.5 rounded-sm px-2 text-xs whitespace-nowrap text-ink-muted hover:bg-raised"
        >
          <Icon aria-hidden className={cn("size-3.5", TONE[c.level])} strokeWidth={2.5} />
          <span className={c.level === "ok" ? undefined : TONE[c.level]}>{c.label}</span>
          <span className="sr-only">
            {WORD[c.level]}: {c.detail}
          </span>
          {c.level !== "ok" ? <span className="hidden text-ink-muted xl:inline">{c.detail}</span> : null}
        </li>
      </TooltipTrigger>
      <TooltipContent side="top">{c.detail}</TooltipContent>
    </Tooltip>
  );
}

/** The tie-out strip: the model's integrity checks, on screen at all times. */
export const TieOut = memo(function TieOut({ checks }: { checks: CheckResult[] }) {
  const bad = checks.filter((c) => c.level === "fail").length;
  const warn = checks.filter((c) => c.level === "warn").length;
  return (
    <footer className="flex items-center gap-1 border-t border-line bg-panel px-2" aria-label="Model checks">
      <div
        role="status"
        className={cn("fig shrink-0 px-2 text-xs", bad ? "text-neg" : warn ? "text-warn" : "text-pos")}
      >
        {bad ? `${bad} failing` : warn ? `${warn} to review` : "Model ties out"}
      </div>
      <ul className="flex min-w-0 flex-1 items-center overflow-x-auto">
        {checks.map((c) => (
          <CheckItem key={c.id} c={c} />
        ))}
      </ul>
    </footer>
  );
});
