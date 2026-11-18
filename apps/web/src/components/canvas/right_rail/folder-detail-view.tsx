"use client";

import React from "react";
import type { FoldedNode } from "@/lib/graph/types";
import { renderPathWithBreaks } from "../explanation-renderer";
import { Sparkles } from "lucide-react";
import { FileRowItem } from "./file-row-item";

export interface FolderDetailViewProps {
  selectedFolderNode: FoldedNode;
  folderCategories: { id: string; name: string; color: string; count: number }[];
  detectedFramework?: string;
  selectedId?: string | null;
  hoveredId?: string | null;
  onSelectFile: (filePath: string) => void;
  onSelectNode: (folder: string) => void;
  onHoverId: (id: string | null) => void;
  setActiveTab: (tab: "structure" | "explanation") => void;
  handleExplain: (force?: boolean) => Promise<void> | void;
}

export function FolderDetailView({
  selectedFolderNode,
  folderCategories,
  detectedFramework,
  selectedId,
  hoveredId,
  onSelectFile,
  onSelectNode,
  onHoverId,
  setActiveTab,
  handleExplain,
}: FolderDetailViewProps) {
  return (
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
        <div className="min-w-0 flex items-start justify-between gap-2">
          <p
            className="font-mono text-xs font-semibold text-foreground min-w-0 break-all cursor-pointer hover:underline"
            title={selectedFolderNode.folder}
            onClick={() => onSelectNode(selectedFolderNode.folder)}
          >
            {renderPathWithBreaks(selectedFolderNode.folder)}
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTab("explanation");
              handleExplain();
            }}
            className="inline-flex items-center gap-1 shrink-0 rounded bg-muted/80 hover:bg-muted px-2 py-0.5 font-mono text-[11px] font-medium text-foreground transition-colors cursor-pointer border border-border"
            title="Explain this folded folder"
          >
            <Sparkles className="h-3 w-3 text-amber-500" />
            Explain
          </button>
        </div>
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
          {selectedFolderNode.files.map((file) => (
            <FileRowItem
              key={`fld-${file.path}`}
              file={file}
              detectedFramework={detectedFramework}
              selectedId={selectedId}
              hoveredId={hoveredId}
              onSelectFile={onSelectFile}
              onHoverId={onHoverId}
              metaRight={`${file.lines}L`}
              keySuffix="fld"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
