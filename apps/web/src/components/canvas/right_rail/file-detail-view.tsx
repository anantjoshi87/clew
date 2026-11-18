"use client";

import React from "react";
import type { ParsedFile, ParsedRoute } from "../../../../parser/types";
import { categorizeFile, CATEGORY_META } from "@/lib/categories";
import { renderPathWithBreaks } from "../explanation-renderer";
import { Sparkles, ArrowDownLeft, ArrowUpRight, X } from "lucide-react";
import { FileRowItem } from "./file-row-item";

export interface FileDetailViewProps {
  selectedFile: ParsedFile;
  aiRoles: Record<string, string>;
  detectedFramework?: string;
  dependents: ParsedFile[];
  dependencies: ParsedFile[];
  selectedFileRoutes: ParsedRoute[];
  blastRadiusItems: { file: ParsedFile; depth: number }[];
  dependencyChainItems: { file: ParsedFile; depth: number }[];
  activeWalk: "blastRadius" | "dependencyChain" | null;
  setActiveWalk: React.Dispatch<
    React.SetStateAction<"blastRadius" | "dependencyChain" | null>
  >;
  selectedId?: string | null;
  hoveredId?: string | null;
  onSelectFile: (filePath: string) => void;
  onHoverId: (id: string | null) => void;
  setActiveTab: (tab: "structure" | "explanation") => void;
  handleExplain: (force?: boolean) => Promise<void> | void;
}

export function FileDetailView({
  selectedFile,
  aiRoles,
  detectedFramework,
  dependents,
  dependencies,
  selectedFileRoutes,
  blastRadiusItems,
  dependencyChainItems,
  activeWalk,
  setActiveWalk,
  selectedId,
  hoveredId,
  onSelectFile,
  onHoverId,
  setActiveTab,
  handleExplain,
}: FileDetailViewProps) {
  return (
    <div className="space-y-4">
      {/* File Header */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
            File Path
          </span>
          <span className="flex items-center gap-1 text-[11px] font-mono text-muted-foreground">
            <span
              className="h-2 w-2 rounded-[1.5px]"
              style={{
                backgroundColor:
                  CATEGORY_META[
                    aiRoles[selectedFile.path] ||
                    selectedFile.role ||
                    categorizeFile(selectedFile, detectedFramework)
                  ]?.color ?? CATEGORY_META.other.color,
              }}
            />
            {CATEGORY_META[
              aiRoles[selectedFile.path] ||
              selectedFile.role ||
              categorizeFile(selectedFile, detectedFramework)
            ]?.name ??
              (aiRoles[selectedFile.path]
                ? aiRoles[selectedFile.path].charAt(0).toUpperCase() +
                  aiRoles[selectedFile.path].slice(1)
                : "Other")}
          </span>
        </div>
        <div className="min-w-0 flex items-start justify-between gap-2">
          <p
            className="font-mono text-xs font-semibold text-foreground min-w-0 break-all select-text"
            title={selectedFile.path}
          >
            {renderPathWithBreaks(selectedFile.relativePath)}
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTab("explanation");
              handleExplain();
            }}
            className="inline-flex items-center gap-1 shrink-0 rounded bg-muted/80 hover:bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-foreground transition-colors cursor-pointer border border-border"
            title="Explain this file with model"
          >
            <Sparkles className="h-3 w-3 text-amber-500" />
            Explain
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-3 gap-2 rounded border border-border bg-muted/20 p-2 font-mono text-xs">
        <div>
          <span className="text-[10px] text-muted-foreground block">Lines</span>
          <span className="font-semibold text-foreground">
            {selectedFile.lines}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block">
            Dependents
          </span>
          <span className="font-semibold text-foreground">
            ↓{dependents.length}
          </span>
        </div>
        <div>
          <span className="text-[10px] text-amber-600 dark:text-amber-400 block">
            Dependencies
          </span>
          <span className="font-semibold text-foreground">
            ↑{dependencies.length}
          </span>
        </div>
      </div>

      {/* Routes defined in this file */}
      {selectedFileRoutes.length > 0 && (
        <div className="space-y-1 rounded border border-blue-500/30 bg-blue-500/5 p-2 font-mono">
          <span className="text-[10px] uppercase font-semibold text-blue-600 dark:text-blue-400 block tracking-wider">
            Routes defined ({selectedFileRoutes.length})
          </span>
          <div className="space-y-1 pt-0.5">
            {selectedFileRoutes.map((r, rIdx) => (
              <div
                key={rIdx}
                className="flex items-center gap-1.5 text-xs truncate"
              >
                <span className="text-[10px] font-semibold px-1 py-0.2 rounded bg-muted/60 text-foreground border border-border shrink-0">
                  {r.method}
                </span>
                <span className="truncate text-foreground font-medium">
                  {r.path}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Graph Traversal Actions: Blast radius & Dependency chain */}
      <div className="grid grid-cols-2 gap-1.5 pt-0.5">
        <button
          type="button"
          onClick={() => {
            setActiveWalk(
              activeWalk === "blastRadius" ? null : "blastRadius"
            );
          }}
          className={`font-mono text-xs px-2 py-1.5 rounded border transition-colors cursor-pointer text-left flex items-center justify-between ${
            activeWalk === "blastRadius"
              ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-600 dark:text-emerald-400 font-medium"
              : "border-border bg-muted/30 hover:bg-muted/60 text-foreground"
          }`}
        >
          <span>Blast radius</span>
          <span className="text-[10px] opacity-75">
            ({blastRadiusItems.length})
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveWalk(
              activeWalk === "dependencyChain" ? null : "dependencyChain"
            );
          }}
          className={`font-mono text-xs px-2 py-1.5 rounded border transition-colors cursor-pointer text-left flex items-center justify-between ${
            activeWalk === "dependencyChain"
              ? "bg-amber-500/20 border-amber-500/50 text-amber-600 dark:text-amber-400 font-medium"
              : "border-border bg-muted/30 hover:bg-muted/60 text-foreground"
          }`}
        >
          <span>Dependency chain</span>
          <span className="text-[10px] opacity-75">
            ({dependencyChainItems.length})
          </span>
        </button>
      </div>

      {/* Active Transitive Walk Results (dynamically updates with selected file) */}
      {activeWalk && (
        <div
          className={`space-y-1.5 rounded border p-2 ${
            activeWalk === "blastRadius"
              ? "border-emerald-500/30 bg-emerald-500/5"
              : "border-amber-500/30 bg-amber-500/5"
          }`}
        >
          <div className="flex items-center justify-between border-b border-border/60 pb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              {activeWalk === "blastRadius" ? (
                <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
              ) : (
                <ArrowUpRight className="h-3.5 w-3.5 text-amber-500 shrink-0" />
              )}
              <span className="font-mono text-[11px] font-semibold text-foreground truncate">
                {activeWalk === "blastRadius"
                  ? "Blast radius"
                  : "Dependency chain"}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-mono text-[10px] text-muted-foreground">
                {(activeWalk === "blastRadius"
                  ? blastRadiusItems
                  : dependencyChainItems
                ).length}{" "}
                files (2 lvls)
              </span>
              <button
                type="button"
                onClick={() => setActiveWalk(null)}
                className="text-muted-foreground hover:text-foreground text-xs p-0.5 rounded cursor-pointer"
                title="Close walk"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>

          {(activeWalk === "blastRadius"
            ? blastRadiusItems
            : dependencyChainItems
          ).length === 0 ? (
            <p className="text-[11px] font-mono text-muted-foreground italic py-1">
              None within 2 levels
            </p>
          ) : (
            <div className="space-y-0.5 max-h-52 overflow-y-auto">
              {(activeWalk === "blastRadius"
                ? blastRadiusItems
                : dependencyChainItems
              ).map((item) => (
                <FileRowItem
                  key={`walk-${item.file.path}`}
                  file={item.file}
                  detectedFramework={detectedFramework}
                  selectedId={selectedId}
                  hoveredId={hoveredId}
                  onSelectFile={onSelectFile}
                  onHoverId={onHoverId}
                  metaRight={
                    <span
                      className={`font-mono text-[10px] ${
                        activeWalk === "blastRadius"
                          ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                          : "text-amber-600 dark:text-amber-400 font-semibold"
                      }`}
                    >
                      {item.depth === 1 ? "1 hop" : "2 hops"}
                    </span>
                  }
                  keySuffix={`walk-${item.file.path}`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Section: Dependencies (Outgoing) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between border-b border-border pb-1">
          <span className="font-mono text-[11px] font-medium text-foreground flex items-center gap-1">
            <ArrowUpRight className="h-3 w-3 text-amber-500" />
            Dependencies ({dependencies.length})
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            Imports
          </span>
        </div>

        {dependencies.length === 0 ? (
          <p className="text-[11px] font-mono text-muted-foreground italic py-1">
            None
          </p>
        ) : (
          <div className="space-y-0.5 max-h-48 overflow-y-auto">
            {dependencies.map((dep) => (
              <FileRowItem
                key={`dep-${dep.path}`}
                file={dep}
                detectedFramework={detectedFramework}
                selectedId={selectedId}
                hoveredId={hoveredId}
                onSelectFile={onSelectFile}
                onHoverId={onHoverId}
                metaRight={dep.lines > 0 ? `${dep.lines}L` : undefined}
                keySuffix="dep"
              />
            ))}
          </div>
        )}
      </div>

      {/* Section: Dependents (Incoming) */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between border-b border-border pb-1">
          <span className="font-mono text-[11px] font-medium text-foreground flex items-center gap-1">
            <ArrowDownLeft className="h-3 w-3 text-emerald-500" />
            Dependents ({dependents.length})
          </span>
          <span className="text-[10px] text-muted-foreground font-mono">
            Imported by
          </span>
        </div>

        {dependents.length === 0 ? (
          <p className="text-[11px] font-mono text-muted-foreground italic py-1">
            None
          </p>
        ) : (
          <div className="space-y-0.5 max-h-48 overflow-y-auto">
            {dependents.map((src) => (
              <FileRowItem
                key={`src-${src.path}`}
                file={src}
                detectedFramework={detectedFramework}
                selectedId={selectedId}
                hoveredId={hoveredId}
                onSelectFile={onSelectFile}
                onHoverId={onHoverId}
                metaRight={src.lines > 0 ? `${src.lines}L` : undefined}
                keySuffix="src"
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
