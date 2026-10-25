/**
 * Three-column canvas shell.
 *
 * Permanent layout:
 *  - Left: Narrow rail (categories with swatches and counts)
 *  - Center: Map canvas with folded module nodes and open panels
 *  - Right: Detail pane
 */

"use client";

import React, { useState } from "react";
import type { ParseResult, ParsedFile } from "../../../parser/types";
import { getFileCategories } from "@/lib/categories";
import { LeftRail } from "./left-rail";
import { RightPane } from "./right-pane";
import { GraphCanvas } from "./graph-canvas";

interface CanvasShellProps {
  data: ParseResult;
  repoName?: string;
}

export function CanvasShell({ data, repoName = "hono" }: CanvasShellProps) {
  const categories = getFileCategories(data.files);
  const [selectedDetail, setSelectedDetail] = useState<{
    type: "node" | "file";
    id: string;
    file?: ParsedFile;
  } | null>(null);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-zinc-50 dark:bg-zinc-900 text-foreground">
      {/* Top canvas bar */}
      <header className="flex h-10 shrink-0 items-center justify-between border-b border-border bg-zinc-50 dark:bg-zinc-900 px-3">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-xs tracking-tight text-foreground">
            Clew
          </span>
          <span className="text-border">/</span>
          <span className="font-mono text-xs text-foreground font-medium">
            {repoName}
          </span>
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
            preview
          </span>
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

      {/* Three-column layout */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Rail */}
        <LeftRail categories={categories} totalFiles={data.files.length} />

        {/* Center: Graph Canvas */}
        <main
          className="flex-1 min-w-0 h-full relative overflow-hidden bg-white dark:bg-black"
          data-testid="canvas-center"
        >
          <GraphCanvas
            files={data.files}
            rawEdges={data.edges}
            onSelectDetail={setSelectedDetail}
          />
        </main>

        {/* Right Detail Pane */}
        <RightPane selected={selectedDetail} />
      </div>
    </div>
  );
}
