/**
 * Three-column canvas shell.
 *
 * Permanent layout:
 *  - Left: Narrow rail (categories with swatches and counts)
 *  - Center: Map canvas with folded module nodes and open panels
 *  - Right: Detail pane
 */

"use client";

import React, { useState, useMemo, useCallback } from "react";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { ChevronLeft } from "lucide-react";
import type { ParseResult, ParsedFile } from "../../../parser/types";
import { getFileCategories } from "@/lib/categories";
import { computeFoldedNodes } from "@/lib/graph/folding";
import { ThemeToggle } from "@/components/theme-toggle";
import { clerkAppearance } from "@/lib/clerk-appearance";
import { LeftRail } from "./left-rail";
import { RightPane } from "./right-pane";
import { GraphCanvas } from "./graph-canvas";
import { RoutesView } from "./routes-view";
import { CoverageBanner } from "./coverage-banner";

interface CanvasShellProps {
  analysisId?: string;
  data: ParseResult;
  repoName?: string;
  commitSha?: string | null;
  projectId?: string;
  repoUrl?: string | null;
}

export function CanvasShell({
  analysisId,
  data,
  repoName = "repository",
  commitSha,
  projectId,
  repoUrl,
}: CanvasShellProps) {
  const categories = useMemo(
    () => getFileCategories(data.files, data.framework),
    [data.files, data.framework]
  );
  const routes = useMemo(() => data.routes ?? [], [data.routes]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"map" | "routes">("map");
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const hoverTimeoutRef = React.useRef<NodeJS.Timeout | null>(null);

  const handleHoverId = useCallback((id: string | null) => {
    if (hoverTimeoutRef.current) {
      clearTimeout(hoverTimeoutRef.current);
      hoverTimeoutRef.current = null;
    }
    if (id) {
      setHoveredId(id);
    } else {
      // Small buffer to avoid flickering when crossing borders, gaps, or handles
      hoverTimeoutRef.current = setTimeout(() => {
        setHoveredId(null);
      }, 40);
    }
  }, []);

  React.useEffect(() => {
    return () => {
      if (hoverTimeoutRef.current) {
        clearTimeout(hoverTimeoutRef.current);
      }
    };
  }, []);

  // Stable folded nodes computation
  const { nodes: foldedNodes } = useMemo(() => {
    return computeFoldedNodes(data.files, data.edges);
  }, [data.files, data.edges]);

  const handleSelectFile = useCallback((filePath: string) => {
    setSelectedId((prev) => (prev === filePath ? null : filePath));
  }, []);

  const handleSelectNode = useCallback((folder: string) => {
    setSelectedId((prev) => (prev === folder ? null : folder));
  }, []);

  const handleDeselect = useCallback(() => {
    setSelectedId(null);
  }, []);

  const handleSelectDetail = useCallback(
    (detail: { type: "node" | "file"; id: string; file?: ParsedFile } | null) => {
      setSelectedId(detail ? detail.id : null);
    },
    []
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--bg-panel)] text-foreground">
      {/* Top canvas bar */}
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="font-semibold text-xs tracking-tight text-foreground hover:text-sky-500 transition-colors"
          >
            Clew
          </Link>
          <span className="text-border">/</span>
          <Link
            href="/workspace"
            className="flex items-center justify-center rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            title="Back to workspace"
            aria-label="Back to workspace"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Link>
          <span className="font-mono text-xs text-foreground font-medium">
            {repoName}
          </span>
          {commitSha && (
            <a
              href={repoUrl ? `${repoUrl}/commit/${commitSha}` : undefined}
              target={repoUrl ? "_blank" : undefined}
              rel={repoUrl ? "noopener noreferrer" : undefined}
              className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground hover:bg-muted/80 transition-colors"
              title={`Cloned commit: ${commitSha}`}
            >
              [{commitSha.slice(0, 7)}]
            </a>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
            <span>
              <strong className="text-foreground">{data.files.length}</strong> files
            </span>
            <span className="text-border">·</span>
            <span>
              <strong className="text-foreground">{data.edges.length}</strong> edges
            </span>
            <span className="text-border">·</span>
            <span>
              <strong className="text-foreground">{data.coverage.resolved}</strong> resolved
            </span>
          </div>
          <ThemeToggle />
          <UserButton
            userProfileProps={{ appearance: clerkAppearance }}
            appearance={{
              ...clerkAppearance,
              elements: {
                avatarBox: "h-6 w-6",
              },
            }}
          />
        </div>
      </header>

      {/* Coverage banner when graph is partial */}
      <CoverageBanner coverage={data.coverage} />

      {/* Three-column layout */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Rail */}
        <LeftRail
          categories={categories}
          totalFiles={data.files.length}
          selectedCategory={selectedCategory}
          onSelectCategory={setSelectedCategory}
        />

        {/* Center: Graph Canvas or Routes View */}
        <main
          className="flex-1 min-w-0 h-full flex flex-col relative overflow-hidden bg-[var(--bg-canvas)]"
          data-testid="canvas-center"
        >
          {/* Top workspace view tabs: Map | Routes */}
          <div className="flex h-9 shrink-0 items-center border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-4 gap-6 select-none">
            <button
              type="button"
              onClick={() => setViewMode("map")}
              className={`h-full text-xs font-mono font-medium relative flex items-center transition-colors cursor-pointer ${
                viewMode === "map"
                  ? "text-foreground border-b-2 border-zinc-900 dark:border-zinc-200"
                  : "text-muted-foreground hover:text-foreground border-b-2 border-transparent"
              }`}
            >
              Map
            </button>

            <button
              type="button"
              onClick={() => setViewMode("routes")}
              className={`h-full text-xs font-mono font-medium relative flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === "routes"
                  ? "text-foreground border-b-2 border-zinc-900 dark:border-zinc-200"
                  : "text-muted-foreground hover:text-foreground border-b-2 border-transparent"
              }`}
            >
              <span>Routes</span>
              <span className="font-mono text-[11px] text-muted-foreground">
                {routes.length}
              </span>
            </button>
          </div>

          <div className="flex-1 min-h-0 relative bg-[var(--bg-canvas)]">
            {viewMode === "map" ? (
              <GraphCanvas
                files={data.files}
                rawEdges={data.edges}
                selectedId={selectedId}
                selectedCategory={selectedCategory}
                onSelectDetail={handleSelectDetail}
                hoveredId={hoveredId}
                onHoverId={handleHoverId}
              />
            ) : (
              <RoutesView
                routes={routes}
                selectedFile={selectedId}
                onSelectFile={handleSelectFile}
              />
            )}
          </div>
        </main>

        {/* Right Detail Pane */}
        <RightPane
          analysisId={analysisId}
          repoName={repoName}
          commitSha={commitSha}
          projectId={projectId}
          repoUrl={repoUrl}
          files={data.files}
          edges={data.edges}
          routes={data.routes}
          framework={data.framework}
          coverage={data.coverage}
          foldedNodes={foldedNodes}
          selectedId={selectedId}
          hoveredId={hoveredId}
          onSelectFile={handleSelectFile}
          onSelectNode={handleSelectNode}
          onHoverId={handleHoverId}
          onDeselect={handleDeselect}
        />
      </div>
    </div>
  );
}
