"use client";

import React, { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import type { CoverageSummary } from "../../../parser/types";

interface CoverageBannerProps {
  coverage: CoverageSummary;
}

export function CoverageBanner({ coverage }: CoverageBannerProps) {
  const [collapsed, setCollapsed] = useState(false);

  const internalTotal = coverage.resolved + coverage.unresolved;
  const percent =
    internalTotal > 0
      ? Math.round((coverage.resolved / internalTotal) * 1000) / 10
      : 100;

  // Banner appears when graph is partial (coverage < 95% or any unresolved internal imports)
  const isPartial = percent < 95 || coverage.unresolved > 0;

  if (!isPartial) {
    return null;
  }

  return (
    <div className="shrink-0 border-b border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200 transition-all font-mono">
      {collapsed ? (
        // Collapsed state: single line that still names the figure
        <div className="flex items-center justify-between px-3 py-1.5 text-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="font-semibold">
              Partial graph: {percent}% coverage
            </span>
            <span className="text-amber-700/80 dark:text-amber-300/80 text-[11px]">
              ({coverage.unresolved} unresolved internal import{coverage.unresolved === 1 ? "" : "s"})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            className="flex items-center gap-1 text-[11px] font-medium text-amber-700 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-100 underline underline-offset-2"
          >
            <span>Details</span>
            <ChevronDown className="h-3 w-3" />
          </button>
        </div>
      ) : (
        // Expanded state
        <div className="p-3 text-xs space-y-2">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-900 dark:text-amber-100">
                  Graph is partial — {percent}% coverage
                </p>
                <p className="text-[11px] text-amber-800 dark:text-amber-300/90 mt-0.5 leading-relaxed">
                  {coverage.resolved} resolved internal edges out of {internalTotal} internal imports seen.{" "}
                  {coverage.unresolved} import(s) could not be resolved statically.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCollapsed(true)}
              className="flex items-center gap-1 text-[11px] font-medium text-amber-700 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-100 shrink-0"
            >
              <span>Collapse</span>
              <ChevronUp className="h-3 w-3" />
            </button>
          </div>

          {coverage.unresolvedExamples.length > 0 && (
            <div className="rounded border border-amber-500/20 bg-background/60 p-2 text-[11px] space-y-1">
              <span className="font-semibold text-muted-foreground block text-[10px] uppercase tracking-wider">
                Unresolved examples ({coverage.unresolvedExamples.length}):
              </span>
              <ul className="space-y-1 max-h-24 overflow-y-auto">
                {coverage.unresolvedExamples.slice(0, 4).map((ex, i) => (
                  <li key={i} className="text-muted-foreground">
                    <code className="text-foreground">{ex.importSpecifier}</code> in{" "}
                    <span className="text-muted-foreground truncate">{ex.sourceFile.split("/").slice(-2).join("/")}</span>{" "}
                    <span className="text-amber-600 dark:text-amber-400">({ex.reason})</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
