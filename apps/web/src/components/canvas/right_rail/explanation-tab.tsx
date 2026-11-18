"use client";

import React from "react";
import type { ParsedFile } from "../../../../parser/types";
import type { FoldedNode } from "@/lib/graph/types";
import type { ExplainResult } from "@/server/explain-actions";
import { ExplanationRenderer, renderPathWithBreaks } from "../explanation-renderer";
import { RefreshCw, AlertTriangle, Sparkles } from "lucide-react";

export interface ExplanationTabProps {
  selectedFile: ParsedFile | null;
  selectedFolderNode: FoldedNode | null;
  repoName: string;
  tracingActive: boolean | null;
  explainError: string | null;
  isExplaining: boolean;
  currentExplanation: ExplainResult | null;
  isReanalysing: boolean;
  activeTargetKey: string | null;
  knownPaths: Set<string>;
  handleExplain: (force?: boolean) => Promise<void> | void;
  handleReanalyse: () => Promise<void> | void;
  handleSelectFilePath: (path: string) => void;
  handleHoverPath: (path: string | null) => void;
}

export function ExplanationTab({
  selectedFile,
  selectedFolderNode,
  repoName,
  tracingActive,
  explainError,
  isExplaining,
  currentExplanation,
  isReanalysing,
  activeTargetKey,
  knownPaths,
  handleExplain,
  handleReanalyse,
  handleSelectFilePath,
  handleHoverPath,
}: ExplanationTabProps) {
  return (
    <div className="flex flex-1 flex-col min-w-0 w-full max-w-full overflow-x-hidden space-y-3">
      <div className="min-w-0 flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
        <div className="min-w-0 flex-1">
          <span className="font-mono text-[10px] uppercase text-muted-foreground tracking-wider">
            {selectedFile
              ? "File Explanation"
              : selectedFolderNode
                ? "Folder Explanation"
                : "Repository Explanation"}
          </span>
          <p className="font-mono text-xs font-semibold text-foreground min-w-0 break-all mt-0.5">
            {renderPathWithBreaks(
              selectedFile
                ? selectedFile.relativePath
                : selectedFolderNode
                  ? selectedFolderNode.folder
                  : repoName
            )}
          </p>
        </div>

        {/* Tracing visibility */}
        <div className="shrink-0 flex items-center gap-1">
          {tracingActive === true ? (
            <span
              className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded shrink-0"
              title="LangSmith tracing is configured and recording runs"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 shrink-0" />
              Traced
            </span>
          ) : (
            <span
              className="inline-flex items-center gap-1 font-mono text-[10px] text-muted-foreground bg-muted/60 border border-border px-1.5 py-0.5 rounded shrink-0"
              title="LangSmith tracing is unconfigured; calls still succeed"
            >
              <span className="h-1.5 w-1.5 rounded-full border border-muted-foreground shrink-0" />
              Tracing unconfigured
            </span>
          )}
        </div>
      </div>

      {/* Error banner if any */}
      {explainError && (
        <div className="rounded border border-red-500/30 bg-red-500/10 p-2 text-xs text-red-600 dark:text-red-400">
          {explainError}
        </div>
      )}

      {/* In-flight loading (before first token arrives) */}
      {isExplaining && !currentExplanation && (
        <div className="rounded border border-border bg-muted/20 p-4 text-center space-y-2">
          <div className="flex items-center justify-center gap-2 text-xs font-mono text-muted-foreground">
            <RefreshCw className="h-3.5 w-3.5 animate-spin text-foreground" />
            <span>Explaining {selectedFile ? "file" : "folder"}...</span>
          </div>
          <p className="text-[11px] font-mono text-muted-foreground/75">
            Querying pinned model with real neighbours
          </p>
        </div>
      )}

      {/* Current explanation view (In-pane retention & live streaming) */}
      {currentExplanation && (
        <div className="space-y-3">
          {/* Staleness banner */}
          {currentExplanation.isStale && (
            <div className="rounded border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400 space-y-1.5">
              <div className="flex items-center gap-1.5 font-medium">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>Explanation is stale</span>
              </div>
              <p className="text-[11px] font-mono leading-relaxed opacity-90">
                {currentExplanation.staleReason || "Repository moved past analysed commit."}
              </p>
              <button
                type="button"
                onClick={handleReanalyse}
                disabled={isReanalysing || isExplaining}
                className="inline-flex items-center gap-1 rounded bg-amber-600 dark:bg-amber-500 text-white px-2 py-0.5 font-mono text-[11px] font-medium hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-3 w-3 ${isReanalysing ? "animate-spin" : ""}`} />
                {isReanalysing ? "Re-analysing..." : "Re-analyse"}
              </button>
            </div>
          )}

          {/* Prose content with live streaming indicator */}
          <div className="relative min-w-0 w-full max-w-full overflow-x-hidden">
            <ExplanationRenderer
              content={currentExplanation.content}
              knownPaths={knownPaths}
              onSelectFile={handleSelectFilePath}
              onHoverPath={handleHoverPath}
            />
            {isExplaining && (
              <span className="inline-block w-1.5 h-3 ml-0.5 bg-blue-500 animate-pulse align-middle" />
            )}
          </div>

          {/* Meta details */}
          {!isExplaining && (
            <div className="flex items-center justify-between border-t border-border pt-2 text-[10px] font-mono text-muted-foreground">
              <div className="flex items-center gap-2">
                {currentExplanation.cached ? (
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    ⚡ Instant (cached)
                  </span>
                ) : (
                  <span>Fresh run</span>
                )}
                <span>•</span>
                <span className="truncate max-w-[130px]" title={currentExplanation.model}>
                  {currentExplanation.model.split("/").pop()}
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleExplain(true)}
                className="hover:text-foreground underline underline-offset-2 cursor-pointer"
              >
                Re-explain
              </button>
            </div>
          )}
        </div>
      )}

      {/* Resting / prompt to explain */}
      {!isExplaining && !currentExplanation && (
        <div className="rounded border border-dashed border-border/80 bg-muted/20 p-4 text-center space-y-3">
          <p className="text-xs text-muted-foreground leading-relaxed">
            {selectedFile
              ? "Explain this file in the context of its real imports and dependents."
              : selectedFolderNode
                ? "Explain what is inside this folded folder and why external files depend on it."
                : "Select a file or folder on the canvas to view its architectural explanation."}
          </p>
          {activeTargetKey && (
            <button
              type="button"
              onClick={() => handleExplain(false)}
              className="inline-flex items-center gap-1.5 rounded bg-primary px-3 py-1 font-mono text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 transition-colors cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 text-amber-400" />
              Explain {selectedFile ? "file" : "folder"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
