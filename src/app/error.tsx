"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 px-6">
      <h1 className="text-lg font-semibold text-ink">The model stopped unexpectedly</h1>
      <p className="text-sm text-ink-muted">
        {error.message || "An unknown error occurred."} Your saved assumptions are untouched. Reload the model, and
        if it fails again clear the saved assumptions in this browser.
      </p>
      <div className="flex gap-2">
        <Button size="sm" onClick={reset} className="bg-ink text-ground hover:bg-ink/85">
          Reload the model
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            window.localStorage.removeItem("lbo-engine.assumptions.v1");
            reset();
          }}
        >
          Clear saved assumptions
        </Button>
      </div>
    </main>
  );
}
