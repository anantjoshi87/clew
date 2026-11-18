"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import {
  INSIGHT_SENTENCES,
  MAX_CYCLES,
  type InsightsResult,
} from "@/lib/graph/insights";
import { FileRowItem } from "./file-row-item";

export interface InsightsPanelProps {
  insights: InsightsResult;
  detectedFramework?: string;
  selectedId?: string | null;
  hoveredId?: string | null;
  onSelectFile: (filePath: string) => void;
  onHoverId: (id: string | null) => void;
}

export function InsightsPanel({
  insights,
  detectedFramework,
  selectedId,
  hoveredId,
  onSelectFile,
  onHoverId,
}: InsightsPanelProps) {
  const [isInsightsOpen, setIsInsightsOpen] = useState(false);
  const [openInsightKind, setOpenInsightKind] = useState<
    "unimported" | "unusualFanIn" | "cycles" | "oversized" | null
  >("unimported");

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
                  insights.unimportedFiles.map((file) => (
                    <FileRowItem
                      key={`ins-unimported-${file.path}`}
                      file={file}
                      detectedFramework={detectedFramework}
                      selectedId={selectedId}
                      hoveredId={hoveredId}
                      onSelectFile={onSelectFile}
                      onHoverId={onHoverId}
                      metaRight={`${file.lines}L`}
                      keySuffix="ins-unimported"
                    />
                  ))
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
                  insights.unusualFanInFiles.map((file) => (
                    <FileRowItem
                      key={`ins-unusual-${file.path}`}
                      file={file}
                      detectedFramework={detectedFramework}
                      selectedId={selectedId}
                      hoveredId={hoveredId}
                      onSelectFile={onSelectFile}
                      onHoverId={onHoverId}
                      metaRight={
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          ↓{file.fanIn}
                        </span>
                      }
                      keySuffix="ins-unusual"
                    />
                  ))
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
                  insights.oversizedFiles.map((file) => (
                    <FileRowItem
                      key={`ins-oversized-${file.path}`}
                      file={file}
                      detectedFramework={detectedFramework}
                      selectedId={selectedId}
                      hoveredId={hoveredId}
                      onSelectFile={onSelectFile}
                      onHoverId={onHoverId}
                      metaRight={
                        <span className="font-semibold text-foreground font-mono">
                          {file.lines}L
                        </span>
                      }
                      keySuffix="ins-oversized"
                    />
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
