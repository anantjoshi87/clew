/**
 * Right detail pane component.
 *
 * Implements Phase 5 specification:
 *  - Structure & Explanation tabs (active tab survives selection changes)
 *  - Repository summary resting state (when nothing selected: framework, counts,
 *    ranked lists of most depended-on files and where reading starts, unidentified count)
 *  - File selection detail (kind, lines, fan-in, fan-out, full list of dependencies and dependents)
 *  - Folded folder selection detail (counts by file kind, files list)
 *  - Every file path is clickable and moves the map's selection to that file
 *  - Bidirectional hover highlighting between pane and canvas with 0ms delay
 *  - Permanent fixed column layout (no modal on small screens)
 */

"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ParsedFile, ParsedEdge, CoverageSummary, ParsedRoute } from "../../../parser/types";
import type { FoldedNode } from "@/lib/graph/types";
import { DeleteRepoButton } from "@/components/dashboard/delete-repo-button";
import { categorizeFile, CATEGORY_META, getFileCategories } from "@/lib/categories";
import { detectFramework, countRoutes } from "@/lib/framework";
import { RoutesTable } from "./routes-table";
import {
  X,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { transitiveWalk } from "@/lib/graph/traversal";
import {
  computeInsights,
  INSIGHT_SENTENCES,
  MAX_CYCLES,
  type InsightsResult,
} from "@/lib/graph/insights";

export interface RightPaneProps {
  repoName?: string;
  commitSha?: string | null;
  projectId?: string;
  repoUrl?: string | null;
  files: ParsedFile[];
  edges: ParsedEdge[];
  routes?: ParsedRoute[];
  framework?: string;
  coverage?: CoverageSummary;
  foldedNodes?: FoldedNode[];
  selectedId: string | null;
  hoveredId?: string | null;
  onSelectFile: (filePath: string) => void;
  onSelectNode: (folder: string) => void;
  onHoverId: (id: string | null) => void;
  onDeselect: () => void;
}

export function RightPane({
  repoName = "hono",
  commitSha,
  projectId,
  repoUrl,
  files,
  edges,
  routes,
  framework,
  coverage,
  foldedNodes = [],
  selectedId,
  hoveredId = null,
  onSelectFile,
  onSelectNode,
  onHoverId,
  onDeselect,
}: RightPaneProps) {
  const router = useRouter();
  // Tab state survives changing selection
  const [activeTab, setActiveTab] = useState<"structure" | "explanation">("structure");

  // Transitive walk state for selected file: "blastRadius" | "dependencyChain" | null
  const [activeWalk, setActiveWalk] = useState<
    "blastRadius" | "dependencyChain" | null
  >(null);

  // Insights panel state (starts collapsed per spec: "never as the first thing you see")
  const [isInsightsOpen, setIsInsightsOpen] = useState(false);
  const [openInsightKind, setOpenInsightKind] = useState<
    "unimported" | "unusualFanIn" | "cycles" | "oversized" | null
  >("unimported");

  // Map file path to ParsedFile
  const fileByPath = useMemo(() => {
    const map = new Map<string, ParsedFile>();
    for (const f of files) {
      map.set(f.path, f);
    }
    return map;
  }, [files]);

  // Detected framework
  const detectedFramework = useMemo(() => {
    return framework || detectFramework(edges, files);
  }, [framework, edges, files]);

  // Active routes list
  const activeRoutes = useMemo(() => {
    return routes ?? [];
  }, [routes]);

  // Routes count derived from extracted routes or conventions
  const routesCount = useMemo(() => {
    if (routes !== undefined) return routes.length;
    return countRoutes(detectedFramework, files);
  }, [routes, detectedFramework, files]);

  // Selected file (if a file is selected)
  const selectedFile = useMemo(() => {
    if (!selectedId) return null;
    return fileByPath.get(selectedId) ?? null;
  }, [selectedId, fileByPath]);

  // Routes defined specifically by the selected file
  const selectedFileRoutes = useMemo(() => {
    if (!selectedFile) return [];
    return activeRoutes.filter(
      (r) =>
        r.sourceFile === selectedFile.relativePath ||
        r.sourceFile === selectedFile.path ||
        selectedFile.path.endsWith(r.sourceFile)
    );
  }, [selectedFile, activeRoutes]);

  // Selected folder node (if a folder is selected)
  const selectedFolderNode = useMemo(() => {
    if (!selectedId || selectedFile) return null;
    return (
      foldedNodes.find((n) => n.id === selectedId || n.folder === selectedId) ?? null
    );
  }, [selectedId, selectedFile, foldedNodes]);

  // Transitive walk calculations (dynamically updates whenever selectedFile changes)
  const blastRadiusItems = useMemo(() => {
    if (!selectedFile) return [];
    return transitiveWalk(selectedFile.path, edges, files, "dependents", 2);
  }, [selectedFile, edges, files]);

  const dependencyChainItems = useMemo(() => {
    if (!selectedFile) return [];
    return transitiveWalk(selectedFile.path, edges, files, "dependencies", 2);
  }, [selectedFile, edges, files]);

  // Insights calculation (pure fact extraction over edge and file lists)
  const insights: InsightsResult = useMemo(() => {
    return computeInsights(edges, files, detectedFramework);
  }, [edges, files, detectedFramework]);

  // Dependencies (outgoing: files imported by selectedFile)
  const dependencies = useMemo(() => {
    if (!selectedFile) return [];
    const set = new Set<string>();
    for (const edge of edges) {
      if (edge.sourceFile === selectedFile.path && edge.isResolved && edge.targetFile) {
        set.add(edge.targetFile);
      }
    }
    const list: ParsedFile[] = [];
    for (const targetPath of set) {
      const f = fileByPath.get(targetPath);
      if (f) {
        list.push(f);
      } else {
        list.push({
          path: targetPath,
          relativePath: targetPath,
          folder: "",
          name: targetPath.split("/").pop() ?? targetPath,
          extension: "",
          lines: 0,
          contentHash: "",
          fanIn: 0,
          fanOut: 0,
        });
      }
    }
    return list.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  }, [selectedFile, edges, fileByPath]);

  // Dependents (incoming: files that import selectedFile)
  const dependents = useMemo(() => {
    if (!selectedFile) return [];
    const set = new Set<string>();
    for (const edge of edges) {
      if (edge.targetFile === selectedFile.path && edge.isResolved && edge.sourceFile) {
        set.add(edge.sourceFile);
      }
    }
    const list: ParsedFile[] = [];
    for (const sourcePath of set) {
      const f = fileByPath.get(sourcePath);
      if (f) {
        list.push(f);
      } else {
        list.push({
          path: sourcePath,
          relativePath: sourcePath,
          folder: "",
          name: sourcePath.split("/").pop() ?? sourcePath,
          extension: "",
          lines: 0,
          contentHash: "",
          fanIn: 0,
          fanOut: 0,
        });
      }
    }
    return list.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  }, [selectedFile, edges, fileByPath]);

  // Repository-level ranked lists:
  // 1. What the rest of the repository leans on most (fanIn > 0, ordered by fanIn descending)
  const mostDependedFiles = useMemo(() => {
    return files
      .filter((f) => f.fanIn > 0)
      .sort((a, b) => b.fanIn - a.fanIn || a.relativePath.localeCompare(b.relativePath));
  }, [files]);

  // 2. The files nothing imports at all, which is where reading starts (fanIn === 0)
  const readingStartFiles = useMemo(() => {
    return files
      .filter((f) => f.fanIn === 0)
      .sort((a, b) => b.fanOut - a.fanOut || a.relativePath.localeCompare(b.relativePath));
  }, [files]);

  // Count of how many files no convention could identify
  const unidentifiedCount = useMemo(() => {
    return files.filter((f) => {
      const cat = categorizeFile(f, detectedFramework);
      return cat === "other" || cat === "unclassified";
    }).length;
  }, [files, detectedFramework]);

  // Categories breakdown for folder if folder is selected
  const folderCategories = useMemo(() => {
    if (!selectedFolderNode) return [];
    return getFileCategories(selectedFolderNode.files, detectedFramework).filter(
      (cat) => cat.count > 0
    );
  }, [selectedFolderNode, detectedFramework]);

  // Helper to render a clickable, hoverable file row
  const renderFileRow = (
    file: ParsedFile,
    metaRight?: React.ReactNode,
    keySuffix = ""
  ) => {
    const category = categorizeFile(file, detectedFramework);
    const meta = CATEGORY_META[category] ?? CATEGORY_META.other;
    const isHovered = hoveredId === file.path;
    const isSelected = selectedId === file.path;

    return (
      <div
        key={`${file.path}-${keySuffix}`}
        className={`group flex items-center justify-between gap-1.5 rounded px-2 py-1 text-xs cursor-pointer transition-colors ${
          isSelected
            ? "bg-blue-500/20 text-blue-600 dark:text-blue-400 font-medium ring-1 ring-inset ring-blue-500/40"
            : isHovered
              ? "bg-sky-500/15 text-sky-600 dark:text-sky-400 font-medium ring-1 ring-inset ring-sky-500/40"
              : "text-foreground hover:bg-muted/60"
        }`}
        onClick={() => {
          onHoverId(null);
          onSelectFile(file.path);
        }}
        onMouseEnter={() => onHoverId(file.path)}
        onMouseLeave={() => onHoverId(null)}
        title={file.relativePath}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="h-2 w-2 shrink-0 rounded-[1.5px]"
            style={{ backgroundColor: meta.color }}
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] truncate leading-tight">
            {file.relativePath}
          </span>
        </div>

        {metaRight && (
          <span className="shrink-0 font-mono text-[10px] text-muted-foreground ml-1">
            {metaRight}
          </span>
        )}
      </div>
    );
  };

  const renderInsightsPanel = () => {
    return (
      <div className="rounded border border-border bg-card overflow-hidden mt-2">
        <button
          type="button"
          onClick={() => setIsInsightsOpen(!isInsightsOpen)}
          className="flex w-full items-center justify-between p-2 text-left hover:bg-muted/40 transition-colors cursor-pointer select-none"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {isInsightsOpen ? (
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            ) : (
              <ChevronRight className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
            )}
            <span className="font-mono text-xs font-semibold text-foreground">
              Insights
            </span>
          </div>
          <span className="font-mono text-[10px] text-muted-foreground">
            Observations
          </span>
        </button>

        {isInsightsOpen && (
          <div className="border-t border-border p-2 space-y-3 bg-muted/10">
            {/* 1. Files nothing imports (Leads the list per spec) */}
            <div className="space-y-1">
              <button
                type="button"
                onClick={() =>
                  setOpenInsightKind(
                    openInsightKind === "unimported" ? null : "unimported"
                  )
                }
                className="flex w-full items-start justify-between gap-2 py-0.5 text-left cursor-pointer group"
              >
                <span className="font-mono text-[11px] font-medium text-foreground group-hover:text-blue-500 transition-colors leading-snug">
                  {INSIGHT_SENTENCES.unimported}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0 leading-tight">
                  {insights.unimportedFiles.length}
                </span>
              </button>

              {openInsightKind === "unimported" && (
                <div className="space-y-0.5 max-h-48 overflow-y-auto pt-1">
                  {insights.unimportedFiles.length === 0 ? (
                    <p className="text-[11px] font-mono text-muted-foreground italic py-0.5">
                      None
                    </p>
                  ) : (
                    insights.unimportedFiles.map((file) =>
                      renderFileRow(file, `${file.lines}L`, "ins-unimported")
                    )
                  )}
                </div>
              )}
            </div>

            {/* 2. Files an unusual number of things import */}
            <div className="space-y-1 border-t border-border/40 pt-2.5">
              <button
                type="button"
                onClick={() =>
                  setOpenInsightKind(
                    openInsightKind === "unusualFanIn" ? null : "unusualFanIn"
                  )
                }
                className="flex w-full items-start justify-between gap-2 py-0.5 text-left cursor-pointer group"
              >
                <span className="font-mono text-[11px] font-medium text-foreground group-hover:text-blue-500 transition-colors leading-snug">
                  {INSIGHT_SENTENCES.unusualFanIn}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0 leading-tight">
                  {insights.unusualFanInFiles.length}
                </span>
              </button>

              {openInsightKind === "unusualFanIn" && (
                <div className="space-y-0.5 max-h-48 overflow-y-auto pt-1">
                  {insights.unusualFanInFiles.length === 0 ? (
                    <p className="text-[11px] font-mono text-muted-foreground italic py-0.5">
                      None
                    </p>
                  ) : (
                    insights.unusualFanInFiles.map((file) =>
                      renderFileRow(
                        file,
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          ↓{file.fanIn}
                        </span>,
                        "ins-unusual"
                      )
                    )
                  )}
                </div>
              )}
            </div>

            {/* 3. Import cycles */}
            <div className="space-y-1 border-t border-border/40 pt-2.5">
              <button
                type="button"
                onClick={() =>
                  setOpenInsightKind(
                    openInsightKind === "cycles" ? null : "cycles"
                  )
                }
                className="flex w-full items-start justify-between gap-2 py-0.5 text-left cursor-pointer group"
              >
                <span className="font-mono text-[11px] font-medium text-foreground group-hover:text-blue-500 transition-colors leading-snug">
                  {INSIGHT_SENTENCES.cycles}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0 leading-tight">
                  {insights.cycles.length >= MAX_CYCLES
                    ? `${MAX_CYCLES}+`
                    : insights.cycles.length}
                </span>
              </button>

              {openInsightKind === "cycles" && (
                <div className="space-y-1.5 max-h-48 overflow-y-auto pt-1">
                  {insights.cycles.length === 0 ? (
                    <p className="text-[11px] font-mono text-muted-foreground italic py-0.5">
                      No cycles detected (up to 8 files)
                    </p>
                  ) : (
                    insights.cycles.map((cycle, cIdx) => (
                      <div
                        key={cIdx}
                        className="rounded border border-border/60 bg-background/60 p-1.5"
                      >
                        <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
                          {cycle.files.map((f, fIdx) => (
                            <React.Fragment key={`${f.path}-${fIdx}`}>
                              <button
                                type="button"
                                onClick={() => {
                                  onHoverId(null);
                                  onSelectFile(f.path);
                                }}
                                onMouseEnter={() => onHoverId(f.path)}
                                onMouseLeave={() => onHoverId(null)}
                                className="text-foreground hover:text-blue-500 hover:underline cursor-pointer truncate max-w-[150px]"
                                title={f.relativePath}
                              >
                                {f.name}
                              </button>
                              {fIdx < cycle.files.length - 1 && (
                                <span className="text-muted-foreground font-bold">
                                  →
                                </span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* 4. Files that are simply too long */}
            <div className="space-y-1 border-t border-border/40 pt-2.5">
              <button
                type="button"
                onClick={() =>
                  setOpenInsightKind(
                    openInsightKind === "oversized" ? null : "oversized"
                  )
                }
                className="flex w-full items-start justify-between gap-2 py-0.5 text-left cursor-pointer group"
              >
                <span className="font-mono text-[11px] font-medium text-foreground group-hover:text-blue-500 transition-colors leading-snug">
                  {INSIGHT_SENTENCES.oversized}
                </span>
                <span className="font-mono text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded shrink-0 leading-tight">
                  {insights.oversizedFiles.length}
                </span>
              </button>

              {openInsightKind === "oversized" && (
                <div className="space-y-0.5 max-h-48 overflow-y-auto pt-1">
                  {insights.oversizedFiles.length === 0 ? (
                    <p className="text-[11px] font-mono text-muted-foreground italic py-0.5">
                      None
                    </p>
                  ) : (
                    insights.oversizedFiles.map((file) =>
                      renderFileRow(
                        file,
                        <span className="font-semibold text-foreground font-mono">
                          {file.lines}L
                        </span>,
                        "ins-oversized"
                      )
                    )
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-border bg-zinc-50 dark:bg-zinc-900 select-none">
      {/* Top Header with Tabs & Deselect */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border bg-zinc-100/50 dark:bg-zinc-900/80 px-2.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setActiveTab("structure")}
            className={`px-2 py-0.5 text-xs font-medium rounded transition-colors ${
              activeTab === "structure"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Structure
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("explanation")}
            className={`px-2 py-0.5 text-xs font-medium rounded transition-colors ${
              activeTab === "explanation"
                ? "bg-background text-foreground shadow-xs font-semibold"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Explanation
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {selectedId ? (
            <>
              <span className="font-mono text-[10px] text-muted-foreground uppercase">
                {selectedFile ? "File" : "Folder"}
              </span>
              <button
                type="button"
                onClick={() => {
                  setActiveWalk(null);
                  onDeselect();
                }}
                className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                title="Deselect (return to repository summary)"
              >
                <X className="h-3 w-3" />
              </button>
            </>
          ) : (
            <span className="font-mono text-[10px] text-muted-foreground uppercase">
              Repository
            </span>
          )}
        </div>
      </div>

      {/* Pane Content */}
      <div className="flex flex-1 flex-col overflow-y-auto p-3 pb-8 text-foreground">
        {/* TAB: EXPLANATION */}
        {activeTab === "explanation" && (
          <div className="flex flex-1 flex-col space-y-3">
            <div className="border-b border-border pb-2">
              <span className="font-mono text-[10px] uppercase text-muted-foreground tracking-wider">
                {selectedFile
                  ? "File Explanation"
                  : selectedFolderNode
                    ? "Folder Explanation"
                    : "Repository Explanation"}
              </span>
              <p className="font-mono text-xs font-semibold text-foreground break-all mt-0.5">
                {selectedFile
                  ? selectedFile.relativePath
                  : selectedFolderNode
                    ? selectedFolderNode.folder
                    : repoName}
              </p>
            </div>

            <div className="rounded border border-dashed border-border/80 bg-muted/20 p-3 text-center">
              <p className="text-xs text-muted-foreground leading-relaxed">
                No explanation available yet.
              </p>
              <p className="mt-1 font-mono text-[10px] text-muted-foreground/75">
                Generated explanations will appear here once model analysis is enabled.
              </p>
            </div>
          </div>
        )}

        {/* TAB: STRUCTURE */}
        {activeTab === "structure" && (
          <>
            {/* VIEW 1: FILE SELECTED */}
            {selectedFile && (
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
                            CATEGORY_META[categorizeFile(selectedFile, detectedFramework)]?.color ??
                            CATEGORY_META.other.color,
                        }}
                      />
                      {CATEGORY_META[categorizeFile(selectedFile, detectedFramework)]?.name ?? "Other"}
                    </span>
                  </div>
                  <p
                    className="font-mono text-xs font-semibold text-foreground break-all select-text"
                    title={selectedFile.path}
                  >
                    {selectedFile.relativePath}
                  </p>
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
                        ).map((item) =>
                          renderFileRow(
                            item.file,
                            <span
                              className={`font-mono text-[10px] ${
                                activeWalk === "blastRadius"
                                  ? "text-emerald-600 dark:text-emerald-400 font-semibold"
                                  : "text-amber-600 dark:text-amber-400 font-semibold"
                              }`}
                            >
                              {item.depth === 1 ? "1 hop" : "2 hops"}
                            </span>,
                            `walk-${item.file.path}`
                          )
                        )}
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
                      {dependencies.map((dep) =>
                        renderFileRow(
                          dep,
                          dep.lines > 0 ? `${dep.lines}L` : undefined,
                          "dep"
                        )
                      )}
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
                      {dependents.map((src) =>
                        renderFileRow(
                          src,
                          src.lines > 0 ? `${src.lines}L` : undefined,
                          "src"
                        )
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* VIEW 2: FOLDER SELECTED */}
            {!selectedFile && selectedFolderNode && (
              <div className="space-y-4">
                {/* Folder Header */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Module Folder
                    </span>
                    <span className="text-[11px] font-mono text-muted-foreground">
                      {selectedFolderNode.files.length} files
                    </span>
                  </div>
                  <p
                    className="font-mono text-xs font-semibold text-foreground break-all cursor-pointer hover:underline"
                    title={selectedFolderNode.folder}
                    onClick={() => onSelectNode(selectedFolderNode.folder)}
                  >
                    {selectedFolderNode.folder}
                  </p>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-3 gap-2 rounded border border-border bg-muted/20 p-2 font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-muted-foreground block">Files</span>
                    <span className="font-semibold text-foreground">
                      {selectedFolderNode.files.length}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 block">
                      Fan-In
                    </span>
                    <span className="font-semibold text-foreground">
                      ↓{selectedFolderNode.fanIn}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-amber-600 dark:text-amber-400 block">
                      Fan-Out
                    </span>
                    <span className="font-semibold text-foreground">
                      ↑{selectedFolderNode.fanOut}
                    </span>
                  </div>
                </div>

                {/* Kinds of files inside it */}
                <div className="space-y-1.5">
                  <span className="font-mono text-[11px] font-medium text-foreground block border-b border-border pb-1">
                    File Kinds ({folderCategories.length})
                  </span>
                  <div className="space-y-1">
                    {folderCategories.map((cat) => (
                      <div
                        key={cat.id}
                        className="flex items-center justify-between text-xs py-0.5 px-1"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="h-2 w-2 rounded-[1.5px]"
                            style={{ backgroundColor: cat.color }}
                            aria-hidden="true"
                          />
                          <span className="font-medium text-[11px]">
                            {cat.name}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-muted-foreground">
                          {cat.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Files in folder list */}
                <div className="space-y-1.5">
                  <span className="font-mono text-[11px] font-medium text-foreground block border-b border-border pb-1">
                    Files ({selectedFolderNode.files.length})
                  </span>
                  <div className="space-y-0.5 max-h-56 overflow-y-auto">
                    {selectedFolderNode.files.map((file) =>
                      renderFileRow(file, `${file.lines}L`, "fld")
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* VIEW 3: RESTING STATE (NOTHING SELECTED) */}
            {!selectedFile && !selectedFolderNode && (
              <div className="space-y-4">
                {/* Repository Title & Framework */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
                      Repository
                    </span>
                    <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
                      {detectedFramework}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-mono text-sm font-semibold text-foreground truncate">
                      {repoName}
                    </h3>
                    {commitSha && (
                      <a
                        href={repoUrl ? `${repoUrl}/commit/${commitSha}` : undefined}
                        target={repoUrl ? "_blank" : undefined}
                        rel={repoUrl ? "noopener noreferrer" : undefined}
                        className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground hover:bg-muted/80 transition-colors shrink-0"
                        title={`Cloned commit: ${commitSha}`}
                      >
                        [{commitSha.slice(0, 7)}]
                      </a>
                    )}
                  </div>
                </div>

                {/* Repository Counts Grid */}
                <div className="grid grid-cols-3 gap-2 rounded border border-border bg-muted/20 p-2 font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-muted-foreground block">Files</span>
                    <span className="font-semibold text-foreground">{files.length}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">Imports</span>
                    <span className="font-semibold text-foreground">
                      {coverage?.totalImportsSeen ?? edges.length}
                    </span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">Routes</span>
                    <span className="font-semibold text-foreground">{routesCount}</span>
                  </div>
                </div>

                {/* Unidentified count banner */}
                <div className="flex items-center justify-between text-[11px] font-mono rounded bg-muted/40 px-2 py-1 text-muted-foreground">
                  <span>No convention identified:</span>
                  <span className="font-semibold text-foreground">{unidentifiedCount}</span>
                </div>

                {/* Insights panel (rendered exclusively in repository resting state) */}
                {renderInsightsPanel()}

                {/* Routes Table (shows methods and exact patterns) */}
                <RoutesTable
                  routes={activeRoutes}
                  hoveredId={hoveredId}
                  selectedId={selectedId}
                  onSelectFile={onSelectFile}
                  onHoverId={onHoverId}
                />

                {/* Ranked List 1: Most Depended On */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between border-b border-border pb-1">
                    <span className="font-mono text-[11px] font-medium text-foreground">
                      Most Depended On ({mostDependedFiles.length})
                    </span>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      Imports
                    </span>
                  </div>

                  <div className="space-y-0.5 max-h-52 overflow-y-auto">
                    {mostDependedFiles.map((f) =>
                      renderFileRow(
                        f,
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          ↓{f.fanIn}
                        </span>,
                        "ranked-in"
                      )
                    )}
                  </div>
                </div>

                {/* Ranked List 2: Where Reading Starts */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between border-b border-border pb-1">
                    <span className="font-mono text-[11px] font-medium text-foreground">
                      Where Reading Starts ({readingStartFiles.length})
                    </span>
                    <span className="text-[10px] text-muted-foreground font-mono">
                      0 dependents
                    </span>
                  </div>

                  <div className="space-y-0.5 max-h-52 overflow-y-auto">
                    {readingStartFiles.map((f) =>
                      renderFileRow(
                        f,
                        f.fanOut > 0 ? (
                          <span className="text-amber-600 dark:text-amber-400">
                            ↑{f.fanOut}
                          </span>
                        ) : undefined,
                        "ranked-out"
                      )
                    )}
                  </div>
                </div>

                {/* Delete repository action */}
                {projectId && (
                  <div className="pt-3 border-t border-border flex items-center justify-between">
                    <span className="text-[11px] font-mono text-muted-foreground">
                      Delete repository
                    </span>
                    <DeleteRepoButton
                      projectId={projectId}
                      projectName={repoName}
                      onDeleted={() => router.push("/")}
                    />
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
}
