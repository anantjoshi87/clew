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
import type { ParseResult, ParsedFile } from "../../../parser/types";
import { getFileCategories } from "@/lib/categories";
import { computeFoldedNodes } from "@/lib/graph/folding";
import { LeftRail } from "./left-rail";
import { RightPane } from "./right-pane";
import { GraphCanvas } from "./graph-canvas";
import { CoverageBanner } from "./coverage-banner";

interface CanvasShellProps {
  data: ParseResult;
  repoName?: string;
  commitSha?: string | null;
  projectId?: string;
  repoUrl?: string | null;
}

export function CanvasShell({
  data,
  repoName = "repository",
  commitSha,
  projectId,
  repoUrl,
}: CanvasShellProps) {
  const categories = getFileCategories(data.files);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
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
    <div className="flex h-full w-full flex-col overflow-hidden bg-zinc-50 dark:bg-zinc-900 text-foreground">
      {/* Top canvas bar */}
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-border bg-zinc-50 dark:bg-zinc-900 px-3">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="font-semibold text-xs tracking-tight text-foreground hover:text-sky-500 transition-colors"
          >
            Clew
          </Link>
          <span className="text-border">/</span>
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

        <div className="flex items-center gap-3 font-mono text-[11px] text-muted-foreground">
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

        {/* Center: Graph Canvas */}
        <main
          className="flex-1 min-w-0 h-full relative overflow-hidden bg-white dark:bg-black"
          data-testid="canvas-center"
        >
          <GraphCanvas
            files={data.files}
            rawEdges={data.edges}
            selectedId={selectedId}
            selectedCategory={selectedCategory}
            onSelectDetail={handleSelectDetail}
            hoveredId={hoveredId}
            onHoverId={handleHoverId}
          />
        </main>

        {/* Right Detail Pane */}
        <RightPane
          repoName={repoName}
          commitSha={commitSha}
          projectId={projectId}
          repoUrl={repoUrl}
          files={data.files}
          edges={data.edges}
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
