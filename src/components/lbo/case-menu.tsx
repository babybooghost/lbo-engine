"use client";

import { useState } from "react";
import { FolderOpen } from "lucide-react";
import type { CaseStudy } from "@/lib/lbo/cases";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

function Section({ title, cases, activeId, onPick }: { title: string; cases: CaseStudy[]; activeId: string | null; onPick: (c: CaseStudy) => void }) {
  if (!cases.length) return null;
  return (
    <div>
      <h3 className="px-2 pb-1 text-xs font-semibold text-ink">{title}</h3>
      <ul>
        {cases.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onPick(c)}
              aria-current={c.id === activeId ? "true" : undefined}
              className="block w-full rounded-md px-2 py-1.5 text-left hover:bg-ground/60 aria-[current=true]:bg-ground/60"
            >
              <span className="block text-sm text-ink">{c.name}</span>
              <span className="block text-xs text-ink-muted">{c.tagline}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CaseMenu({ cases, activeId, onPick }: { cases: CaseStudy[]; activeId: string | null; onPick: (c: CaseStudy) => void }) {
  const [open, setOpen] = useState(false);
  const pick = (c: CaseStudy) => {
    onPick(c);
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <FolderOpen data-icon="inline-start" />
          Load case
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="max-h-[min(36rem,calc(100dvh-5rem))] w-96 gap-3 overflow-y-auto border border-line p-2">
        <Section title="Deals rebuilt from public filings" cases={cases.filter((c) => c.kind === "filed")} activeId={activeId} onPick={pick} />
        <Section title="Illustrative profiles (invented figures)" cases={cases.filter((c) => c.kind === "illustrative")} activeId={activeId} onPick={pick} />
        <p className="px-2 pb-1 text-xs text-ink-faint">Loading a case replaces every assumption. Undo restores what you had.</p>
      </PopoverContent>
    </Popover>
  );
}
