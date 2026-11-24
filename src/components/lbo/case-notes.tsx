import { memo } from "react";
import { BASIS_LABEL, DISCLAIMER, type Basis, type CaseStudy } from "@/lib/lbo/cases";
import { cn } from "@/lib/utils";

const BASIS_TONE: Record<Basis, string> = {
  filed: "text-pos",
  derived: "text-ink",
  press: "text-warn",
  assumed: "text-ink-muted",
};

/** Where every figure in the loaded case comes from, and what the model cannot represent. */
export const CaseNotes = memo(function CaseNotes({ study, edited }: { study: CaseStudy | null; edited: boolean }) {
  if (!study) {
    return (
      <div className="p-6">
        <h2 className="text-base font-medium text-ink">No case loaded</h2>
        <p className="mt-1 max-w-prose text-sm text-ink-muted">
          Use Load case in the top bar to open a deal rebuilt from public filings, or an illustrative profile. This
          tab then lists every figure with the document it came from and marks which inputs are modelling
          assumptions.
        </p>
      </div>
    );
  }
  const docs = new Map(study.sources.map((s) => [s.id, s]));
  const counts = study.lines.reduce<Record<string, number>>((n, l) => ({ ...n, [l.basis]: (n[l.basis] ?? 0) + 1 }), {});
  return (
    <div className="space-y-4 p-3">
      <header className="space-y-1">
        <h2 className="text-base font-medium text-ink">{study.name}</h2>
        <p className="max-w-prose text-sm text-ink-muted">{study.summary}</p>
        {study.kind === "filed" ? <p className="max-w-prose text-xs text-ink-muted">{DISCLAIMER}</p> : null}
        {edited ? (
          <p role="status" className="text-xs text-warn">
            Assumptions have been edited since this case was loaded, so the model no longer matches the figures below.
          </p>
        ) : null}
      </header>

      {study.lines.length ? (
        <section className="overflow-x-auto rounded-lg bg-panel">
          <table className="ledger min-w-[46rem] table-fixed text-xs">
            <caption className="sr-only">Figures in this case and their sources</caption>
            <colgroup>
              <col className="w-[22%]" />
              <col className="w-[18%]" />
              <col className="w-[13%]" />
              <col className="w-[47%]" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col" className="h-8 px-3 text-left font-medium text-ink-muted">Figure</th>
                <th scope="col" className="h-8 px-3 text-right font-medium text-ink-muted">Value</th>
                <th scope="col" className="h-8 px-3 text-left font-medium text-ink-muted">Basis</th>
                <th scope="col" className="h-8 px-3 text-left font-medium text-ink-muted">Source and notes</th>
              </tr>
            </thead>
            <tbody>
              {study.lines.map((l) => {
                const doc = l.source ? docs.get(l.source) : undefined;
                return (
                  <tr key={l.item}>
                    <th scope="row" className="px-3 py-1.5 text-left align-top font-normal text-ink">{l.item}</th>
                    <td className="fig px-3 py-1.5 text-right align-top text-ink">{l.value}</td>
                    <td className={cn("px-3 py-1.5 align-top", BASIS_TONE[l.basis])}>{BASIS_LABEL[l.basis]}</td>
                    <td className="px-3 py-1.5 align-top text-ink-muted">
                      {doc ? (
                        <a href={doc.url} target="_blank" rel="noreferrer" className="text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink">
                          {doc.label}
                        </a>
                      ) : null}
                      {doc && l.note ? ". " : null}
                      {l.note}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="border-t border-line px-3 py-2 text-xs text-ink-muted">
            {(["filed", "derived", "press", "assumed"] as const)
              .filter((b) => counts[b])
              .map((b) => `${counts[b]} ${BASIS_LABEL[b].toLowerCase()}`)
              .join(", ")}
            .
          </p>
        </section>
      ) : null}

      {study.mapping.length ? (
        <section>
          <h3 className="text-sm font-medium text-ink">How the capital structure was fitted to the model</h3>
          <ul className="mt-1 max-w-prose list-disc space-y-1 pl-4 text-sm text-ink-muted">
            {study.mapping.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      ) : null}

      <section>
        <h3 className="text-sm font-medium text-ink">What this case does not capture</h3>
        <ul className="mt-1 max-w-prose list-disc space-y-1 pl-4 text-sm text-ink-muted">
          {study.caveats.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      {study.sources.length ? (
        <section>
          <h3 className="text-sm font-medium text-ink">Documents</h3>
          <ul className="mt-1 space-y-1 text-sm">
            {study.sources.map((s) => (
              <li key={s.id}>
                <a href={s.url} target="_blank" rel="noreferrer" className="text-ink underline decoration-line-strong underline-offset-2 hover:decoration-ink">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
});
