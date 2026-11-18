"use client";

import React from "react";
import { useRouter } from "next/navigation";
import type { ParsedFile, ParsedEdge, CoverageSummary, ParsedRoute } from "../../../../parser/types";
import type { InsightsResult } from "@/lib/graph/insights";
import { DeleteRepoButton } from "@/components/dashboard/delete-repo-button";
import { RoutesTable } from "../routes-table";
import { InsightsPanel } from "./insights-panel";
import { FileRowItem } from "./file-row-item";

export interface RepositoryRestingViewProps {
  repoName: string;
  commitSha?: string | null;
  repoUrl?: string | null;
  detectedFramework?: string;
  files: ParsedFile[];
  edges: ParsedEdge[];
  coverage?: CoverageSummary;
  routesCount: number;
  unidentifiedCount: number;
  insights: InsightsResult;
  activeRoutes: ParsedRoute[];
  mostDependedFiles: ParsedFile[];
  readingStartFiles: ParsedFile[];
  projectId?: string;
  selectedId?: string | null;
  hoveredId?: string | null;
  onSelectFile: (filePath: string) => void;
  onHoverId: (id: string | null) => void;
}

export function RepositoryRestingView({
  repoName,
  commitSha,
  repoUrl,
  detectedFramework,
  files,
  edges,
  coverage,
  routesCount,
  unidentifiedCount,
  insights,
  activeRoutes,
  mostDependedFiles,
  readingStartFiles,
  projectId,
  selectedId,
  hoveredId,
  onSelectFile,
  onHoverId,
}: RepositoryRestingViewProps) {
  const router = useRouter();

  return (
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
      <InsightsPanel
        insights={insights}
        detectedFramework={detectedFramework}
        selectedId={selectedId}
        hoveredId={hoveredId}
        onSelectFile={onSelectFile}
        onHoverId={onHoverId}
      />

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
          {mostDependedFiles.map((f) => (
            <FileRowItem
              key={`ranked-in-${f.path}`}
              file={f}
              detectedFramework={detectedFramework}
              selectedId={selectedId}
              hoveredId={hoveredId}
              onSelectFile={onSelectFile}
              onHoverId={onHoverId}
              metaRight={
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  ↓{f.fanIn}
                </span>
              }
              keySuffix="ranked-in"
            />
          ))}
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
          {readingStartFiles.map((f) => (
            <FileRowItem
              key={`ranked-out-${f.path}`}
              file={f}
              detectedFramework={detectedFramework}
              selectedId={selectedId}
              hoveredId={hoveredId}
              onSelectFile={onSelectFile}
              onHoverId={onHoverId}
              metaRight={
                f.fanOut > 0 ? (
                  <span className="text-amber-600 dark:text-amber-400">
                    ↑{f.fanOut}
                  </span>
                ) : undefined
              }
              keySuffix="ranked-out"
            />
          ))}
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
            onDeleted={() => router.push("/workspace")}
          />
        </div>
      )}
    </div>
  );
}
