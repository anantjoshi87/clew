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

import React, { useMemo, useState, useEffect, useCallback, useSyncExternalStore, useRef } from "react";
import { useRouter } from "next/navigation";
import type { ParsedFile, ParsedEdge, CoverageSummary, ParsedRoute } from "../../../parser/types";
import type { FoldedNode } from "@/lib/graph/types";
import { categorizeFile, getFileCategories } from "@/lib/categories";
import { detectFramework, countRoutes } from "@/lib/framework";
import { X } from "lucide-react";
import { transitiveWalk } from "@/lib/graph/traversal";
import { computeInsights, type InsightsResult } from "@/lib/graph/insights";
import {
  classifyFileAction,
  getAgentStatusAction,
  type ExplainResult,
} from "@/server/explain-actions";
import { reanalyseRepositoryAction } from "@/server/actions";
import { AskPanel } from "./ask-panel";
import {
  ExplanationTab,
  FileDetailView,
  FolderDetailView,
  RepositoryRestingView,
} from "./right_rail";

export interface RightPaneProps {
  analysisId?: string;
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
  analysisId,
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
  // Primary pane mode: Overview vs Ask (Ask replaces pane, toggling out returns to selected)
  const [paneMode, setPaneMode] = useState<"overview" | "ask">("overview");

  // Tab state survives changing selection
  const [activeTab, setActiveTab] = useState<"structure" | "explanation">("structure");

  // Transitive walk state for selected file: "blastRadius" | "dependencyChain" | null
  const [activeWalk, setActiveWalk] = useState<
    "blastRadius" | "dependencyChain" | null
  >(null);

  // Map file path to ParsedFile
  const fileByPath = useMemo(() => {
    const map = new Map<string, ParsedFile>();
    for (const f of files) {
      map.set(f.path, f);
      map.set(f.relativePath, f);
      map.set(f.path.replace(/^\/+/g, ""), f);
      map.set(f.relativePath.replace(/^\/+/g, ""), f);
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

  // Resizable pane dimensions (min: 280px, max: 640px, default: 360px)
  const DEFAULT_WIDTH = 360;
  const MIN_WIDTH = 280;
  const MAX_WIDTH = 640;
  const STORAGE_KEY = "clew_right_pane_width";

  const storedWidth = useSyncExternalStore(
    (callback) => {
      window.addEventListener("storage", callback);
      return () => window.removeEventListener("storage", callback);
    },
    () => {
      if (typeof window === "undefined") return DEFAULT_WIDTH;
      try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          const parsed = parseInt(saved, 10);
          if (!isNaN(parsed) && parsed >= MIN_WIDTH && parsed <= MAX_WIDTH) {
            return parsed;
          }
        }
      } catch {
        // Ignore storage errors
      }
      return DEFAULT_WIDTH;
    },
    () => DEFAULT_WIDTH
  );

  const [draggedWidth, setDraggedWidth] = useState<number | null>(null);
  const dragWidthRef = useRef<number | null>(null);
  const paneWidth = draggedWidth ?? storedWidth;
  const [isDragging, setIsDragging] = useState(false);

  // Drag-to-resize listener
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, window.innerWidth - e.clientX));
      dragWidthRef.current = newWidth;
      setDraggedWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
      const finalWidth = dragWidthRef.current;
      dragWidthRef.current = null;
      if (finalWidth !== null) {
        try {
          localStorage.setItem(STORAGE_KEY, String(finalWidth));
          window.dispatchEvent(new Event("storage"));
        } catch {
          // Ignore storage access errors
        }
      }
      setDraggedWidth(null);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";

    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isDragging]);

  // Explanations cache in-pane: targetKey -> ExplainResult (in-pane retention)
  const [explanations, setExplanations] = useState<Record<string, ExplainResult>>({});
  const [isExplaining, setIsExplaining] = useState(false);
  const [explainError, setExplainError] = useState<string | null>(null);
  const [tracingActive, setTracingActive] = useState<boolean | null>(null);

  // Non-structural AI roles assigned to unclassified files
  const [aiRoles, setAiRoles] = useState<Record<string, string>>({});
  const classifyingPathsRef = React.useRef<Set<string>>(new Set());
  // Tracks the latest explanation run so a stale run can't update shared state
  const explainRunRef = React.useRef<symbol | null>(null);

  // Set of all known file relativePaths & paths for fast prose link matching
  const knownPaths = useMemo(() => {
    const set = new Set<string>();
    for (const f of files) {
      set.add(f.relativePath);
      set.add(f.path);
      if (f.path) set.add(f.path.replace(/^\/+/g, ""));
      if (f.relativePath) set.add(f.relativePath.replace(/^\/+/g, ""));
    }
    return set;
  }, [files]);

  // Check agent status on mount for tracing visibility
  useEffect(() => {
    getAgentStatusAction()
      .then((status) => {
        setTracingActive(status.tracingActive);
      })
      .catch(() => {
        setTracingActive(false);
      });
  }, []);

  // Folder dependencies (external files importing from / exported to this folder)
  const folderDependencies = useMemo(() => {
    if (!selectedFolderNode) return { incoming: [] as string[], outgoing: [] as string[] };
    const folderFilePaths = new Set(selectedFolderNode.files.map((f) => f.path));
    const incoming = new Set<string>();
    const outgoing = new Set<string>();

    for (const edge of edges) {
      if (!edge.isResolved || !edge.targetFile || !edge.sourceFile) continue;
      const isSourceInFolder = folderFilePaths.has(edge.sourceFile);
      const isTargetInFolder = folderFilePaths.has(edge.targetFile);

      if (!isSourceInFolder && isTargetInFolder) {
        const srcFile = fileByPath.get(edge.sourceFile);
        incoming.add(srcFile ? srcFile.relativePath : edge.sourceFile);
      }
      if (isSourceInFolder && !isTargetInFolder) {
        const tgtFile = fileByPath.get(edge.targetFile);
        outgoing.add(tgtFile ? tgtFile.relativePath : edge.targetFile);
      }
    }

    return {
      incoming: Array.from(incoming).sort(),
      outgoing: Array.from(outgoing).sort(),
    };
  }, [selectedFolderNode, edges, fileByPath]);

  // Folder content hash (deterministic hash of files inside it)
  const folderContentHash = useMemo(() => {
    if (!selectedFolderNode) return "";
    const hashes = selectedFolderNode.files
      .map((f) => f.contentHash || `${f.relativePath}:${f.lines}`)
      .sort()
      .join(":");
    return hashes || selectedFolderNode.folder;
  }, [selectedFolderNode]);

  // Assign non-structural roles to unclassified files
  useEffect(() => {
    if (!selectedFile) return;
    const path = selectedFile.path;
    const cat = categorizeFile(selectedFile, detectedFramework);
    if (
      (cat === "other" || cat === "unclassified" || !selectedFile.role) &&
      !aiRoles[path] &&
      !classifyingPathsRef.current.has(path)
    ) {
      classifyingPathsRef.current.add(path);
      classifyFileAction({
        filePath: selectedFile.relativePath,
        lines: selectedFile.lines,
        imports: dependencies.map((d) => d.relativePath),
        importedBy: dependents.map((d) => d.relativePath),
        fileId: selectedFile.id,
        analysisId: analysisId,
      })
        .then((res) => {
          if (res?.role) {
            setAiRoles((prev) => ({ ...prev, [path]: res.role }));
          }
          if (res?.tracingActive !== undefined) {
            setTracingActive(res.tracingActive);
          }
        })
        .catch(() => {
          // ignore background classification failure
        })
        .finally(() => {
          classifyingPathsRef.current.delete(path);
        });
    }
  }, [selectedFile, detectedFramework, aiRoles, dependencies, dependents, analysisId]);

  // Active explanation target
  const activeTargetKey = selectedFile
    ? selectedFile.path
    : selectedFolderNode
      ? selectedFolderNode.folder
      : null;

  const currentExplanation = activeTargetKey ? explanations[activeTargetKey] : null;

  const [isReanalysing, setIsReanalysing] = useState(false);

  const handleExplain = useCallback(
    async (force = false) => {
      if (!activeTargetKey) return;
      if (!force && explanations[activeTargetKey]) {
        return;
      }

      const targetKey = activeTargetKey;
      // Unique identifier for this invocation — guards stale runs from clearing shared state
      const runId = Symbol();
      explainRunRef.current = runId;
      const isCurrentRun = () => explainRunRef.current === runId;

      setIsExplaining(true);
      setExplainError(null);

      // If forcing fresh run, reset target explanation so stream starts clean
      if (force) {
        setExplanations((prev) => {
          const next = { ...prev };
          delete next[targetKey];
          return next;
        });
      }

      try {
        const payload = selectedFile
          ? {
              analysisId: analysisId || "default",
              repoName,
              type: "file",
              fileId: selectedFile.id,
              targetPath: selectedFile.relativePath,
              contentHash:
                selectedFile.contentHash ||
                `${selectedFile.relativePath}:${selectedFile.lines}`,
              lines: selectedFile.lines,
              role:
                aiRoles[selectedFile.path] ||
                selectedFile.role ||
                categorizeFile(selectedFile, detectedFramework),
              dependencies: dependencies.map((d) => d.relativePath),
              dependents: dependents.map((d) => d.relativePath),
              repoUrl,
              commitSha,
              bypassCache: force,
            }
          : selectedFolderNode
            ? {
                analysisId: analysisId || "default",
                repoName,
                type: "folder",
                targetPath: selectedFolderNode.folder,
                contentHash: `${analysisId || "default"}:folder:${selectedFolderNode.folder}:${folderContentHash}`,
                files: selectedFolderNode.files.map((f) => ({
                  path: f.relativePath,
                  role: aiRoles[f.path] || f.role,
                })),
                incomingDependencies: folderDependencies.incoming,
                outgoingDependencies: folderDependencies.outgoing,
                repoUrl,
                commitSha,
                bypassCache: force,
              }
            : null;

        if (!payload) return;

        const response = await fetch("/api/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Agent explain service error: ${response.status} ${errorText}`);
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error("No readable stream received from explain endpoint");
        }

        const decoder = new TextDecoder();
        let buffer = "";
        let accumulated = "";
        let cached = false;
        let model = "";
        let hash = payload.contentHash;
        let tracingActive = false;
        const isStale = response.headers.get("x-is-stale") === "true";
        const staleReason = response.headers.get("x-stale-reason")
          ? decodeURIComponent(response.headers.get("x-stale-reason")!)
          : undefined;

        let receivedDone = false;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const blocks = buffer.split("\n\n");
          buffer = blocks.pop() ?? "";

          for (const block of blocks) {
            if (!block.trim()) continue;
            let eventName = "message";
            let dataStr = "";

            for (const line of block.split("\n")) {
              if (line.startsWith("event:")) eventName = line.slice(6).trim();
              else if (line.startsWith("data:")) dataStr = line.slice(5).trim();
            }

            if (eventName === "done") {
              receivedDone = true;
              continue;
            }

            if (!dataStr) continue;
            try {
              const raw: unknown = JSON.parse(dataStr);
              if (typeof raw !== "object" || raw === null) continue;
              const data = raw as Record<string, unknown>;

              if (eventName === "error") {
                const detail = typeof data.detail === "string" ? data.detail : "Stream error.";
                throw new Error(detail);
              } else if (eventName === "cached" || data.cached === true) {
                cached = true;
                if (typeof data.content === "string") accumulated = data.content;
                else if (typeof data.token === "string") accumulated = data.token;
                if (typeof data.model === "string") model = data.model;
                if (typeof data.hash === "string") hash = data.hash;
                if (data.traced !== undefined) tracingActive = Boolean(data.traced);
              } else if (eventName === "token" || typeof data.token === "string") {
                if (typeof data.token === "string") accumulated += data.token;
              } else if (eventName === "meta") {
                if (data.cached !== undefined) cached = Boolean(data.cached);
                if (typeof data.model === "string") model = data.model;
                if (typeof data.hash === "string") hash = data.hash;
                if (data.traced !== undefined) tracingActive = Boolean(data.traced);
              }

              // Update progressively as tokens stream in
              setExplanations((prev) => ({
                ...prev,
                [targetKey]: {
                  content: accumulated,
                  cached,
                  model: model || "pinned",
                  hash,
                  isStale,
                  staleReason,
                  tracingActive,
                },
              }));
              setTracingActive(tracingActive);
            } catch (parseErr) {
              if (parseErr instanceof Error && parseErr.message !== "Stream error.") {
                // Ignore partial / malformed SSE payloads
              } else {
                throw parseErr;
              }
            }
          }
        }

        if (!receivedDone && accumulated === "") {
          throw new Error("Stream ended without completing.");
        }
      } catch (err) {
        if (isCurrentRun()) {
          setExplainError(
            err instanceof Error ? err.message : "Failed to generate explanation."
          );
        }
      } finally {
        if (isCurrentRun()) {
          setIsExplaining(false);
        }
      }
    },
    [
      analysisId,
      repoName,
      activeTargetKey,
      explanations,
      selectedFile,
      selectedFolderNode,
      aiRoles,
      detectedFramework,
      dependencies,
      dependents,
      folderContentHash,
      folderDependencies,
      repoUrl,
      commitSha,
    ]
  );

  const handleReanalyse = useCallback(async () => {
    if (repoUrl) {
      setIsReanalysing(true);
      try {
        const { analysisId: newId } = await reanalyseRepositoryAction(repoUrl);
        router.push(`/analysis/${newId}`);
        return;
      } catch (err) {
        console.error("Failed to rerun repository analysis:", err);
      } finally {
        setIsReanalysing(false);
      }
    }
    // Fallback: re-explain current target bypassing cache
    await handleExplain(true);
  }, [repoUrl, router, handleExplain]);

  const handleSelectFilePath = useCallback(
    (path: string) => {
      const matched = fileByPath.get(path);
      onSelectFile(matched ? matched.path : path);
    },
    [fileByPath, onSelectFile]
  );

  const handleHoverPath = useCallback(
    (path: string | null) => {
      if (!path) {
        onHoverId(null);
        return;
      }
      const matched = fileByPath.get(path);
      onHoverId(matched ? matched.path : path);
    },
    [fileByPath, onHoverId]
  );

  return (
    <aside
      suppressHydrationWarning
      className={`relative flex h-full shrink-0 flex-col min-w-0 w-full max-w-full overflow-x-hidden border-l border-[var(--border-subtle)] bg-[var(--bg-panel)] ${
        isDragging ? "select-none" : ""
      }`}
      style={{ width: `${paneWidth}px` }}
    >
      {/* Vertical Drag Handle */}
      <div
        role="separator"
        aria-orientation="vertical"
        tabIndex={0}
        onMouseDown={handleMouseDown}
        className={`absolute top-0 bottom-0 -left-1 w-2 cursor-col-resize z-30 group flex items-center justify-center transition-colors ${
          isDragging ? "bg-blue-500/30" : "hover:bg-blue-500/25"
        }`}
        title="Drag to resize panel (280px - 640px)"
      >
        <div
          className={`w-0.5 h-8 rounded-full transition-colors ${
            isDragging ? "bg-blue-500" : "group-hover:bg-blue-500/60 bg-transparent"
          }`}
        />
      </div>
      {/* Top Header with Mode Tabs: Overview vs Ask */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5">
        <div className="flex items-center gap-1 h-full">
          <button
            type="button"
            onClick={() => setPaneMode("overview")}
            className={`h-full px-2.5 text-xs font-mono font-medium relative flex items-center transition-colors cursor-pointer ${
              paneMode === "overview"
                ? "text-foreground border-b-2 border-zinc-900 dark:border-zinc-200 font-semibold"
                : "text-muted-foreground hover:text-foreground border-b-2 border-transparent"
            }`}
          >
            Overview
          </button>
          <button
            type="button"
            onClick={() => setPaneMode("ask")}
            className={`h-full px-2.5 text-xs font-mono font-medium relative flex items-center transition-colors cursor-pointer ${
              paneMode === "ask"
                ? "text-foreground border-b-2 border-zinc-900 dark:border-zinc-200 font-semibold"
                : "text-muted-foreground hover:text-foreground border-b-2 border-transparent"
            }`}
          >
            Ask
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {paneMode === "overview" && selectedId ? (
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
          ) : paneMode === "overview" ? (
            <span className="font-mono text-[10px] text-muted-foreground uppercase">
              Repository
            </span>
          ) : selectedFile ? (
            <span
              className="font-mono text-[10px] text-muted-foreground truncate max-w-[140px]"
              title={selectedFile.path}
            >
              {selectedFile.name}
            </span>
          ) : null}
        </div>
      </div>

      <div className={`flex flex-col flex-1 min-h-0 ${paneMode === "overview" ? "" : "hidden"}`}>
        {/* Sub-header with Structure & Explanation tabs for Overview mode */}
        <div className="flex h-8 shrink-0 items-center border-b border-[var(--border-subtle)] bg-zinc-50/50 dark:bg-zinc-900/30 px-2.5">
          <div className="flex items-center gap-1 h-full">
            <button
              type="button"
              onClick={() => setActiveTab("structure")}
              className={`h-full px-2 text-xs font-mono font-medium relative flex items-center transition-colors cursor-pointer ${
                activeTab === "structure"
                  ? "text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Structure
            </button>
            <span className="text-muted-foreground/30 text-xs select-none">/</span>
            <button
              type="button"
              onClick={() => setActiveTab("explanation")}
              className={`h-full px-2 text-xs font-mono font-medium relative flex items-center transition-colors cursor-pointer ${
                activeTab === "explanation"
                  ? "text-foreground font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Explanation
            </button>
          </div>
        </div>

        {/* Pane Content */}
        <div className="flex flex-1 flex-col min-w-0 w-full max-w-full overflow-x-hidden overflow-y-auto p-3 pb-8 text-foreground">
          {/* TAB: EXPLANATION */}
          {activeTab === "explanation" && (
            <ExplanationTab
              selectedFile={selectedFile}
              selectedFolderNode={selectedFolderNode}
              repoName={repoName}
              tracingActive={tracingActive}
              explainError={explainError}
              isExplaining={isExplaining}
              currentExplanation={currentExplanation}
              isReanalysing={isReanalysing}
              activeTargetKey={activeTargetKey}
              knownPaths={knownPaths}
              handleExplain={handleExplain}
              handleReanalyse={handleReanalyse}
              handleSelectFilePath={handleSelectFilePath}
              handleHoverPath={handleHoverPath}
            />
          )}

          {/* TAB: STRUCTURE */}
          {activeTab === "structure" && (
            <>
              {selectedFile ? (
                <FileDetailView
                  selectedFile={selectedFile}
                  aiRoles={aiRoles}
                  detectedFramework={detectedFramework}
                  dependents={dependents}
                  dependencies={dependencies}
                  selectedFileRoutes={selectedFileRoutes}
                  blastRadiusItems={blastRadiusItems}
                  dependencyChainItems={dependencyChainItems}
                  activeWalk={activeWalk}
                  setActiveWalk={setActiveWalk}
                  selectedId={selectedId}
                  hoveredId={hoveredId}
                  onSelectFile={onSelectFile}
                  onHoverId={onHoverId}
                  setActiveTab={setActiveTab}
                  handleExplain={handleExplain}
                />
              ) : selectedFolderNode ? (
                <FolderDetailView
                  selectedFolderNode={selectedFolderNode}
                  folderCategories={folderCategories}
                  detectedFramework={detectedFramework}
                  selectedId={selectedId}
                  hoveredId={hoveredId}
                  onSelectFile={onSelectFile}
                  onSelectNode={onSelectNode}
                  onHoverId={onHoverId}
                  setActiveTab={setActiveTab}
                  handleExplain={handleExplain}
                />
              ) : (
                <RepositoryRestingView
                  repoName={repoName}
                  commitSha={commitSha}
                  repoUrl={repoUrl}
                  detectedFramework={detectedFramework}
                  files={files}
                  edges={edges}
                  coverage={coverage}
                  routesCount={routesCount}
                  unidentifiedCount={unidentifiedCount}
                  insights={insights}
                  activeRoutes={activeRoutes}
                  mostDependedFiles={mostDependedFiles}
                  readingStartFiles={readingStartFiles}
                  projectId={projectId}
                  selectedId={selectedId}
                  hoveredId={hoveredId}
                  onSelectFile={onSelectFile}
                  onHoverId={onHoverId}
                />
              )}
            </>
          )}
        </div>
      </div>

      <div className={`flex flex-col flex-1 min-h-0 ${paneMode === "ask" ? "" : "hidden"}`}>
        <AskPanel
          analysisId={analysisId}
          repoName={repoName}
          selectedFile={selectedFile}
          selectedFolder={selectedFolderNode}
          files={files}
          onSelectFile={handleSelectFilePath}
          onClearSelection={onDeselect}
        />
      </div>
    </aside>
  );
}
