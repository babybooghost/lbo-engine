"use client";

import type { ReactNode } from "react";
import { scenarioIndex } from "@/lib/lbo/engine";
import { SCENARIOS, type Assumptions, type Model, type PerScenario, type PerYear } from "@/lib/lbo/types";
import { fmtMoney, fmtMult, fmtPct } from "@/lib/lbo/format";
import { Switch } from "@/components/ui/switch";
import { Drawer } from "./drawer";
import { Field, Segmented, SliderField, YearHeader, YearRow } from "./fields";

type YearKey = "sofr" | "growth" | "cogsPct" | "opexPct" | "capexPct";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2.5 border-t border-line pt-3.5 first:border-t-0 first:pt-0">
      <h3 className="text-xs font-semibold text-ink-muted">{title}</h3>
      {children}
    </div>
  );
}

export function AssumptionsRail({
  a,
  m,
  set,
}: {
  a: Assumptions;
  m: Model;
  set: (patch: Partial<Assumptions>) => void;
}) {
  const setYear = (key: YearKey) => (i: number, v: number) => {
    const next = [...a[key]] as PerYear;
    next[i] = v;
    set({ [key]: next });
  };

  const setScen = (key: "scenGrowth" | "scenMargin" | "scenRate", s: number, v: number) => {
    const next = [...a[key]] as PerScenario;
    next[s] = v;
    set({ [key]: next });
  };

  return (
    <div className="space-y-2.5">
      <Drawer title="Transaction" summary={`${fmtMoney(m.su.ev, 0)} at ${fmtMult(a.entryMultiple)}`}>
        <SliderField label="Entry EV / EBITDA" unit="mult" digits={2} value={a.entryMultiple} onChange={(v) => set({ entryMultiple: v })} min={0.5} max={40} step={0.25} sliderMin={5} sliderMax={16} />
        <Field label="Enterprise value" hint="Editing this resets the multiple" unit="money" value={m.su.ev} min={1} step={5} onChange={(v) => a.ltmEbitda > 0 && set({ entryMultiple: v / a.ltmEbitda })} />
        <Field label="LTM revenue" unit="money" value={a.ltmRevenue} min={1} step={5} onChange={(v) => set({ ltmRevenue: v })} />
        <Field label="LTM EBITDA" unit="money" value={a.ltmEbitda} min={1} step={1} onChange={(v) => set({ ltmEbitda: v })} />
        <Field label="Existing net debt refinanced" hint="Negative if the target holds net cash" unit="money" value={a.existingNetDebt} step={5} onChange={(v) => set({ existingNetDebt: v })} />
        <Field label="Transaction fees" hint="Share of enterprise value" unit="pct" digits={2} value={a.txnFeePct} min={0} max={0.2} step={0.0025} onChange={(v) => set({ txnFeePct: v })} />
        <Field label="Financing fees" hint="Share of debt raised" unit="pct" digits={2} value={a.finFeePct} min={0} max={0.2} step={0.0025} onChange={(v) => set({ finFeePct: v })} />
        <Field label="Minimum cash balance" unit="money" value={a.minCash} min={0} step={1} onChange={(v) => set({ minCash: v })} />
        <Field label="Sponsor rollover" unit="money" value={a.rolloverEquity} min={0} step={5} onChange={(v) => set({ rolloverEquity: v })} />
      </Drawer>

      <Drawer title="Financing" defaultOpen={false} summary={`${fmtMult(m.su.leverage, 2)} debt / EBITDA`}>
        <Group title="Revolving credit facility">
          <Field label="Commitment" unit="money" value={a.revCommitment} min={0} step={5} onChange={(v) => set({ revCommitment: v })} />
          <Field label="Drawn at close" unit="mult" digits={2} value={a.revDrawTurns} min={0} max={5} step={0.05} onChange={(v) => set({ revDrawTurns: v })} />
          <Field label="Spread over SOFR" unit="pct" digits={2} value={a.revSpread} min={0} max={0.3} step={0.0025} onChange={(v) => set({ revSpread: v })} />
          <Field label="Undrawn commitment fee" unit="pct" digits={3} value={a.revUndrawnFee} min={0} max={0.05} step={0.00125} onChange={(v) => set({ revUndrawnFee: v })} />
        </Group>
        <Group title="Term loan A">
          <SliderField label="Size" unit="mult" digits={2} value={a.tlaTurns} min={0} max={40} step={0.25} sliderMin={0} sliderMax={4} onChange={(v) => set({ tlaTurns: v })} />
          <Field label="Spread over SOFR" unit="pct" digits={2} value={a.tlaSpread} min={0} max={0.3} step={0.0025} onChange={(v) => set({ tlaSpread: v })} />
          <Field label="Scheduled amortisation" hint="Share of original principal, a year" unit="pct" digits={1} value={a.tlaAmortPct} min={0} max={1} step={0.01} onChange={(v) => set({ tlaAmortPct: v })} />
          <Field label="Maturity" unit="years" digits={0} value={a.tlaMaturity} min={1} max={15} step={1} onChange={(v) => set({ tlaMaturity: Math.round(v) })} />
        </Group>
        <Group title="Term loan B">
          <SliderField label="Size" unit="mult" digits={2} value={a.tlbTurns} min={0} max={40} step={0.25} sliderMin={0} sliderMax={5} onChange={(v) => set({ tlbTurns: v })} />
          <Field label="Spread over SOFR" unit="pct" digits={2} value={a.tlbSpread} min={0} max={0.3} step={0.0025} onChange={(v) => set({ tlbSpread: v })} />
          <Field label="Scheduled amortisation" hint="Share of original principal, a year" unit="pct" digits={1} value={a.tlbAmortPct} min={0} max={1} step={0.01} onChange={(v) => set({ tlbAmortPct: v })} />
          <Field label="Maturity" unit="years" digits={0} value={a.tlbMaturity} min={1} max={15} step={1} onChange={(v) => set({ tlbMaturity: Math.round(v) })} />
        </Group>
        <Group title="Senior subordinated notes">
          <SliderField label="Size" unit="mult" digits={2} value={a.notesTurns} min={0} max={40} step={0.25} sliderMin={0} sliderMax={3} onChange={(v) => set({ notesTurns: v })} />
          <Field label="Fixed coupon" unit="pct" digits={2} value={a.notesCoupon} min={0} max={0.3} step={0.0025} onChange={(v) => set({ notesCoupon: v })} />
          <Field label="Maturity" unit="years" digits={0} value={a.notesMaturity} min={1} max={15} step={1} onChange={(v) => set({ notesMaturity: Math.round(v) })} />
          <Field label="Coupon paid in kind" hint="Share accrued to principal, not paid in cash" unit="pct" digits={0} value={a.notesPikPct} min={0} max={1} step={0.05} onChange={(v) => set({ notesPikPct: v })} />
        </Group>
        <Group title="Rates and cash sweep">
          <YearHeader unit="%" />
          <YearRow label="SOFR" values={a.sofr} onChange={setYear("sofr")} digits={2} min={0} max={0.3} step={0.0025} />
          <Field label="SOFR floor" unit="pct" digits={2} value={a.sofrFloor} min={0} max={0.1} step={0.0025} onChange={(v) => set({ sofrFloor: v })} />
          <SliderField label="Excess cash swept to term loans" unit="pct" digits={0} value={a.sweepPct} min={0} max={1} step={0.05} sliderMin={0} sliderMax={1} onChange={(v) => set({ sweepPct: v })} />
          <Field label="Interest earned on cash" unit="pct" digits={2} value={a.cashYield} min={0} max={0.2} step={0.0025} onChange={(v) => set({ cashYield: v })} />
          <label className="flex items-center justify-between gap-3 text-xs text-ink-muted">
            <span>
              Interest on average balances
              <span className="block text-2xs text-ink-faint">Circular: solved by iteration. Off uses opening balances.</span>
            </span>
            <Switch checked={a.circ} onCheckedChange={(v) => set({ circ: v })} aria-label="Interest on average balances" />
          </label>
        </Group>
      </Drawer>

      <Drawer title="Operations" defaultOpen={false} summary={`${fmtPct(a.growth[0])} growth in year 1`}>
        <YearHeader unit="%" />
        <YearRow label="Revenue growth" values={a.growth} onChange={setYear("growth")} min={-0.9} max={3} step={0.005} />
        <YearRow label="Cost of goods sold, share of revenue" values={a.cogsPct} onChange={setYear("cogsPct")} digits={2} min={0} max={1} step={0.0025} />
        <YearRow label="Operating expenses, share of revenue" values={a.opexPct} onChange={setYear("opexPct")} digits={2} min={0} max={1} step={0.0025} />
        <YearRow label="Capital expenditure, share of revenue" values={a.capexPct} onChange={setYear("capexPct")} digits={2} min={0} max={1} step={0.0025} />
        <Field label="Tax rate" unit="pct" value={a.taxRate} min={0} max={0.9} step={0.01} onChange={(v) => set({ taxRate: v })} />
        <Field label="Tax losses brought forward" hint="Sheltered before any tax is paid" unit="money" value={a.nol0} min={0} step={5} onChange={(v) => set({ nol0: v })} />
      </Drawer>

      <Drawer title="Scenarios" defaultOpen={false} summary={`${SCENARIOS[scenarioIndex(a)]} case active`}>
        <p className="text-xs text-ink-muted">
          Each case adds these amounts to the assumptions above in every projection year. The base case adds nothing.
        </p>
        {([1, 2] as const).map((s) => (
          <Group key={s} title={`${SCENARIOS[s]} case`}>
            <Field label="Added to revenue growth" unit="pct" digits={1} value={a.scenGrowth[s]} min={-0.5} max={0.5} step={0.005} onChange={(v) => setScen("scenGrowth", s, v)} />
            <Field label="Added to EBITDA margin" unit="pct" digits={1} value={a.scenMargin[s]} min={-0.5} max={0.5} step={0.005} onChange={(v) => setScen("scenMargin", s, v)} />
            <Field label="Added to SOFR" unit="pct" digits={2} value={a.scenRate[s]} min={-0.1} max={0.2} step={0.0025} onChange={(v) => setScen("scenRate", s, v)} />
          </Group>
        ))}
      </Drawer>

      <Drawer title="Working capital and assets" defaultOpen={false} summary={`${a.dso.toFixed(0)} / ${a.dio.toFixed(0)} / ${a.dpo.toFixed(0)} days`}>
        <Group title="Working capital drivers">
          <Field label="Receivable days" unit="days" digits={0} value={a.dso} min={0} max={365} step={1} onChange={(v) => set({ dso: v })} />
          <Field label="Inventory days" unit="days" digits={0} value={a.dio} min={0} max={365} step={1} onChange={(v) => set({ dio: v })} />
          <Field label="Payable days" unit="days" digits={0} value={a.dpo} min={0} max={365} step={1} onChange={(v) => set({ dpo: v })} />
          <Field label="Accrued liabilities" hint="Share of operating expenses" unit="pct" value={a.accruedPct} min={0} max={5} step={0.01} onChange={(v) => set({ accruedPct: v })} />
        </Group>
        <Group title="Balance sheet at close">
          <Field label="Accounts receivable" unit="money" value={a.ar0} min={0} step={1} onChange={(v) => set({ ar0: v })} />
          <Field label="Inventory" unit="money" value={a.inv0} min={0} step={1} onChange={(v) => set({ inv0: v })} />
          <Field label="Accounts payable" unit="money" value={a.ap0} min={0} step={1} onChange={(v) => set({ ap0: v })} />
          <Field label="Accrued liabilities" unit="money" value={a.accrued0} min={0} step={1} onChange={(v) => set({ accrued0: v })} />
          <Field label="Net PP&E" unit="money" value={a.ppe0} min={0} step={5} onChange={(v) => set({ ppe0: v })} />
          <Field label="Identified intangibles" unit="money" value={a.intangibles0} min={0} step={5} onChange={(v) => set({ intangibles0: v })} />
        </Group>
        <Group title="Asset lives">
          <Field label="Remaining life of acquired PP&E" unit="years" digits={0} value={a.existingLife} min={5} max={50} step={1} onChange={(v) => set({ existingLife: Math.round(v) })} />
          <Field label="Useful life of new capex" unit="years" digits={0} value={a.newLife} min={5} max={50} step={1} onChange={(v) => set({ newLife: Math.round(v) })} />
          <Field label="Intangibles amortisation period" unit="years" digits={0} value={a.intangibleLife} min={1} max={50} step={1} onChange={(v) => set({ intangibleLife: Math.round(v) })} />
          <Field label="Financing fee amortisation period" unit="years" digits={0} value={a.finFeeLife} min={1} max={50} step={1} onChange={(v) => set({ finFeeLife: Math.round(v) })} />
        </Group>
      </Drawer>

      <Drawer title="Exit" defaultOpen={false} summary={`${fmtMult(m.exit.impliedMultiple)} in year ${m.exit.year}`}>
        <Segmented
          label="Exit year"
          value={a.exitYear}
          onChange={(v) => set({ exitYear: v })}
          options={[3, 4, 5].map((y) => ({ value: y, label: `Year ${y}` }))}
        />
        <Segmented
          label="Value the exit on"
          value={a.exitEbitdaWeight}
          onChange={(v) => set({ exitEbitdaWeight: v })}
          options={[
            { value: 1, label: "EBITDA" },
            { value: 0.5, label: "Blend" },
            { value: 0, label: "FCF" },
          ]}
        />
        <SliderField label="Exit EV / EBITDA" unit="mult" digits={2} value={a.exitMultiple} min={0.5} max={40} step={0.25} sliderMin={5} sliderMax={16} onChange={(v) => set({ exitMultiple: v })} />
        <SliderField label="Exit EV / free cash flow" unit="mult" digits={1} value={a.fcfMultiple} min={1} max={60} step={0.5} sliderMin={8} sliderMax={30} onChange={(v) => set({ fcfMultiple: v })} />
        <Field label="Exit costs" hint="Share of exit enterprise value" unit="pct" digits={2} value={a.exitCostPct} min={0} max={0.2} step={0.0025} onChange={(v) => set({ exitCostPct: v })} />
        <Field label="Hurdle IRR" hint="Sets the colour midpoint" unit="pct" digits={0} value={a.hurdleIrr} min={0} max={1} step={0.01} onChange={(v) => set({ hurdleIrr: v })} />
      </Drawer>
    </div>
  );
}
