"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";
import { Slider } from "@/components/ui/slider";

export type Unit = "money" | "pct" | "mult" | "years" | "days" | "plain";

const SUFFIX: Record<Unit, string> = { money: "$m", pct: "%", mult: "x", years: "yrs", days: "days", plain: "" };
const scaleOf = (unit: Unit) => (unit === "pct" ? 100 : 1);

function show(value: number, unit: Unit, digits: number) {
  return (value * scaleOf(unit)).toFixed(digits);
}

interface NumProps {
  value: number;
  onChange: (v: number) => void;
  unit?: Unit;
  digits?: number;
  min?: number;
  max?: number;
  step?: number; // in model units, used by the arrow keys
  label: string; // accessible name
  className?: string;
  suffix?: boolean;
  id?: string;
}

/**
 * A numeric input cell. Blue text marks it as a hardcoded assumption, as in a banker's spreadsheet.
 * The draft string is kept locally while the field has focus, and every valid keystroke is committed
 * so the model recalculates as you type.
 */
export function NumField({
  value,
  onChange,
  unit = "plain",
  digits = 1,
  min = -Infinity,
  max = Infinity,
  step,
  label,
  className,
  suffix = true,
  id,
}: NumProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const k = scaleOf(unit);
  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  const text = draft ?? show(value, unit, digits);
  const s = SUFFIX[unit];

  const commit = (raw: string) => {
    const n = Number(raw.replace(/,/g, ""));
    if (raw.trim() !== "" && Number.isFinite(n)) onChange(clamp(n / k));
  };

  return (
    <span
      className={cn(
        "inline-flex h-7 items-center rounded-md border border-line bg-ground/60 pr-1.5 hover:border-line-strong focus-within:border-entry focus-within:bg-entry-soft",
        "transition-[border-color,background-color] duration-(--dur-micro)",
        className,
      )}
    >
      <input
        id={id}
        aria-label={label}
        inputMode="decimal"
        autoComplete="off"
        spellCheck={false}
        value={text}
        onFocus={(e) => {
          setDraft(show(value, unit, digits));
          e.currentTarget.select();
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          commit(e.target.value);
        }}
        onBlur={() => setDraft(null)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if ((e.key === "ArrowUp" || e.key === "ArrowDown") && step) {
            e.preventDefault();
            const next = clamp(value + (e.key === "ArrowUp" ? step : -step) * (e.shiftKey ? 10 : 1));
            onChange(next);
            setDraft(show(next, unit, digits));
          }
        }}
        className="fig h-full w-full min-w-0 bg-transparent px-1.5 text-right text-xs text-entry outline-none"
      />
      {suffix && s ? <span className="shrink-0 text-2xs text-ink-faint">{s}</span> : null}
    </span>
  );
}

/** Label on the left, input cell on the right. */
export function Field({ label, hint, ...props }: Omit<NumProps, "label"> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_6.25rem] items-center gap-2">
      <label htmlFor={id} className="min-w-0 text-xs leading-tight text-ink-muted">
        {label}
        {hint ? <span className="block text-2xs text-ink-faint">{hint}</span> : null}
      </label>
      <NumField id={id} label={label} {...props} />
    </div>
  );
}

/** A field with a slider underneath for the assumptions people drag most. */
export function SliderField({
  sliderMin,
  sliderMax,
  ...props
}: Omit<NumProps, "label"> & { label: string; hint?: string; sliderMin: number; sliderMax: number; step: number }) {
  return (
    <div className="space-y-1.5">
      <Field {...props} />
      <Slider
        aria-label={props.label}
        value={[Math.min(sliderMax, Math.max(sliderMin, props.value))]}
        min={sliderMin}
        max={sliderMax}
        step={props.step}
        onValueChange={([v]) => props.onChange(v)}
        className="py-1"
      />
    </div>
  );
}

/** Five cells across, one per projection year. */
export function YearRow({
  label,
  values,
  onChange,
  unit = "pct",
  digits = 1,
  min,
  max,
  step,
}: {
  label: string;
  values: readonly number[];
  onChange: (index: number, v: number) => void;
  unit?: Unit;
  digits?: number;
  min?: number;
  max?: number;
  step?: number;
}) {
  return (
    <div className="space-y-1">
      <div className="text-xs text-ink-muted">{label}</div>
      <div className="grid grid-cols-5 gap-1">
        {values.map((v, i) => (
          <NumField
            key={i}
            label={`${label}, year ${i + 1}`}
            value={v}
            onChange={(n) => onChange(i, n)}
            unit={unit}
            digits={digits}
            min={min}
            max={max}
            step={step}
            suffix={false}
          />
        ))}
      </div>
    </div>
  );
}

export function YearHeader({ unit }: { unit: string }) {
  return (
    <div className="grid grid-cols-5 gap-1 text-right text-2xs text-ink-faint" aria-hidden>
      {[1, 2, 3, 4, 5].map((y) => (
        <span key={y} className="pr-1.5">
          Yr {y}
          {y === 5 ? ` (${unit})` : ""}
        </span>
      ))}
    </div>
  );
}

/** A small set of mutually exclusive options. */
export function Segmented<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="text-xs text-ink-muted" id={`seg-${label}`}>
        {label}
      </div>
      <div role="radiogroup" aria-label={label} className="flex rounded-md border border-line bg-ground/60 p-0.5">
        {options.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={String(o.value)}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.value)}
              className={cn(
                "h-6 flex-1 rounded-sm px-2 text-xs transition-[background-color,color] duration-(--dur-micro)",
                on ? "bg-entry-soft text-entry" : "text-ink-muted hover:bg-raised hover:text-ink",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
