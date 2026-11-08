"use client";

import React, { useActionState, useState } from "react";
import { submitRepositoryAction, type SubmitRepoState } from "@/server/actions";

export function AnalyzeRepoForm({ initialRepo = "" }: { initialRepo?: string }) {
  const [prevInitialRepo, setPrevInitialRepo] = useState(initialRepo);
  const [repoValue, setRepoValue] = useState(initialRepo);

  if (initialRepo !== prevInitialRepo) {
    setPrevInitialRepo(initialRepo);
    setRepoValue(initialRepo);
  }

  const [state, formAction, isPending] = useActionState<SubmitRepoState | null, FormData>(
    submitRepositoryAction,
    null
  );

  return (
    <form action={formAction} className="space-y-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <input
            type="text"
            name="repoUrl"
            id="repo-url-input"
            value={repoValue}
            onChange={(e) => setRepoValue(e.target.value)}
            required
            disabled={isPending}
            placeholder="e.g. https://github.com/owner/repo or owner/repo"
            className="w-full rounded-md border border-border bg-card px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:opacity-50"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex shrink-0 items-center justify-center rounded-md bg-sky-600 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:ring-offset-1 disabled:opacity-50 dark:bg-sky-500 dark:hover:bg-sky-400 dark:text-zinc-950 font-mono"
        >
          {isPending ? "Analyzing..." : "Analyze"}
        </button>
      </div>

      {state?.error && (
        <p className="font-mono text-xs text-amber-600 dark:text-amber-400">
          {state.error}
        </p>
      )}
    </form>
  );
}
