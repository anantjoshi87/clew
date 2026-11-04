/**
 * Custom node component for the canvas.
 *
 * Renders either:
 *  1. Folded node: compact box whose height carries fan-in, width carries label.
 *  2. Opened panel: bordered box with header (name, file count, fan-in/fan-out)
 *     and file rows with individual edge handles.
 *
 * Selection dims non-connected nodes and rows.
 */

"use client";

import React, { memo } from "react";
import { Handle, Position, useUpdateNodeInternals } from "@xyflow/react";
import type { ParsedFile } from "../../../parser/types";
import { categorizeFile, CATEGORY_META } from "@/lib/categories";
import { ChevronRight, ChevronDown } from "lucide-react";

export interface FolderNodeData extends Record<string, unknown> {
  folder: string;
  label: string;
  files: ParsedFile[];
  fanIn: number;
  fanOut: number;
  isOpen: boolean;
  actualWidth: number;
  actualHeight: number;
  selectedId: string | null; // Selected node folder or file path
  selectedCategory?: string | null; // Category filter from left rail
  connectedIds: Set<string>; // Ids kept at full strength
  hoveredId: string | null; // Hovered node folder or file path
  visibleFileSet?: Set<string>;
  onToggleOpen: (folder: string) => void;
  onSelectNode: (folder: string) => void;
  onSelectFile: (filePath: string) => void;
  onHover?: (id: string | null) => void;
  onVisibleRangeChange?: (folder: string, start: number, end: number) => void;
}

function pathsMatch(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  return a.replace(/^\/+/g, "") === b.replace(/^\/+/g, "");
}

export const FolderNode = memo(function FolderNode({
  data,
}: {
  data: FolderNodeData;
}) {
  const updateNodeInternals = useUpdateNodeInternals();
  const [scrollIndex, setScrollIndex] = React.useState(0);

  const VISIBLE_COUNT = 10;
  const ROW_HEIGHT = 24;
  const lastRangeRef = React.useRef({ start: 0, end: VISIBLE_COUNT });
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  const {
    folder,
    label,
    files,
    fanIn,
    fanOut,
    isOpen,
    actualWidth,
    actualHeight,
    selectedId,
    selectedCategory = null,
    connectedIds,
    hoveredId,
    visibleFileSet,
    onToggleOpen,
    onSelectNode,
    onSelectFile,
    onHover,
    onVisibleRangeChange,
  } = data;

  const handleScroll = React.useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      const top = e.currentTarget.scrollTop;
      const newStart = Math.floor(top / ROW_HEIGHT);
      const newEnd = Math.min(
        files.length,
        Math.ceil((top + 240) / ROW_HEIGHT)
      );
      if (
        newStart !== lastRangeRef.current.start ||
        newEnd !== lastRangeRef.current.end
      ) {
        lastRangeRef.current = { start: newStart, end: newEnd };
        setScrollIndex(newStart);
        onVisibleRangeChange?.(folder, newStart, newEnd);
      }
    },
    [files.length, folder, onVisibleRangeChange]
  );

  // Auto-scroll to reveal selected or connected file when selection changes
  React.useEffect(() => {
    if (!isOpen || !selectedId || !scrollContainerRef.current) return;

    // Prioritize selected file first, then fall back to connected files
    let targetIdx = files.findIndex((f) => f.path === selectedId);
    if (targetIdx === -1) {
      targetIdx = files.findIndex((f) => connectedIds.has(f.path));
    }

    if (targetIdx !== -1) {
      const currentStart = lastRangeRef.current.start;
      const currentEnd = lastRangeRef.current.end;

      // Scroll to file with padding if outside viewport or on initial panel open
      if (targetIdx < currentStart || targetIdx >= currentEnd) {
        const targetScrollTop = Math.max(0, (targetIdx - 2) * ROW_HEIGHT);
        scrollContainerRef.current.scrollTop = targetScrollTop;

        const newStart = Math.floor(targetScrollTop / ROW_HEIGHT);
        const newEnd = Math.min(
          files.length,
          Math.ceil((targetScrollTop + 240) / ROW_HEIGHT)
        );

        lastRangeRef.current = { start: newStart, end: newEnd };
        setScrollIndex(newStart);
        onVisibleRangeChange?.(folder, newStart, newEnd);
      }
    }
  }, [isOpen, selectedId, connectedIds, files, folder, onVisibleRangeChange]);

  React.useEffect(() => {
    updateNodeInternals(folder);
  }, [isOpen, folder, scrollIndex, visibleFileSet, selectedId, updateNodeInternals]);

  const matchedCategoryCount = React.useMemo(() => {
    if (!selectedCategory) return 0;
    return files.filter((f) => categorizeFile(f) === selectedCategory).length;
  }, [files, selectedCategory]);

  const isSelected =
    selectedId !== null &&
    (pathsMatch(selectedId, folder) || pathsMatch(selectedId, label));
  const isNodeHovered =
    hoveredId !== null &&
    (pathsMatch(hoveredId, folder) ||
      pathsMatch(hoveredId, label) ||
      files.some((f) => pathsMatch(f.path, hoveredId) || pathsMatch(f.relativePath, hoveredId)));
  const isOwnerOfSelectedFile =
    selectedId !== null &&
    files.some((f) => pathsMatch(f.path, selectedId) || pathsMatch(f.relativePath, selectedId));
  const isFolderActive =
    isSelected ||
    isOwnerOfSelectedFile ||
    connectedIds.has(folder) ||
    (label ? connectedIds.has(label) : false) ||
    isNodeHovered;
  const isDimmed =
    !isFolderActive &&
    (selectedId !== null || (selectedCategory !== null && matchedCategoryCount === 0));

  if (!isOpen) {
    // Folded module node
    return (
      <div
        className={`group relative flex flex-col justify-between rounded border cursor-pointer select-none bg-[var(--bg-node)] text-card-foreground shadow-xs transition-colors ${
          isSelected
            ? "border-[var(--border-accent)] ring-1 ring-[var(--border-accent)]"
            : isNodeHovered
              ? "border-[var(--border-accent)]/80"
              : "border-[var(--border-subtle)] hover:border-foreground/40"
        } ${isDimmed ? "opacity-25" : "opacity-100"}`}
        style={{ width: actualWidth, height: actualHeight }}
        onClick={(e) => {
          e.stopPropagation();
          onSelectNode(folder);
        }}
        onDoubleClick={(e) => {
          e.stopPropagation();
          onToggleOpen(folder);
        }}
        onMouseEnter={() => onHover?.(folder)}
        onMouseLeave={() => onHover?.(null)}
      >
        <Handle
          type="target"
          position={Position.Left}
          className="!w-1.5 !h-1.5 !bg-muted-foreground/60 !border-none !pointer-events-none"
        />

        {/* Header row */}
        <div className="flex items-center justify-between px-2 pt-1.5 gap-1.5">
          <span
            className="truncate font-mono text-xs font-semibold text-foreground tracking-tight"
            title={folder}
          >
            {label}
          </span>
          <button
            type="button"
            className="shrink-0 p-0.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded"
            title="Open folder panel"
            onClick={(e) => {
              e.stopPropagation();
              onToggleOpen(folder);
            }}
          >
            <ChevronRight className="h-3 w-3" />
          </button>
        </div>

        {/* Footer row: count and fan-in indicator */}
        <div className="flex items-center justify-between px-2 pb-1.5 font-mono text-[10px] text-muted-foreground">
          {selectedCategory ? (
            <span
              className={
                matchedCategoryCount > 0
                  ? "font-semibold text-blue-600 dark:text-blue-400"
                  : "text-muted-foreground/60"
              }
            >
              {matchedCategoryCount} of {files.length}
            </span>
          ) : (
            <span>{files.length} files</span>
          )}
          <span className="flex items-center gap-1.5">
            <span title="fan-in (dependencies on this folder)" className="text-emerald-600 dark:text-emerald-400">
              ↓{fanIn}
            </span>
            <span title="fan-out" className="text-amber-600 dark:text-amber-400">
              ↑{fanOut}
            </span>
          </span>
        </div>

        <Handle
          type="source"
          position={Position.Right}
          className="!w-1.5 !h-1.5 !bg-muted-foreground/60 !border-none !pointer-events-none"
        />
      </div>
    );
  }

  // Opened folder panel
  return (
    <div
      className={`group relative flex flex-col rounded border bg-[var(--bg-node-active)] text-card-foreground shadow-md select-none overflow-hidden transition-colors ${
        isSelected
          ? "border-[var(--border-accent)] ring-1 ring-[var(--border-accent)]"
          : isNodeHovered
            ? "border-[var(--border-accent)]/80"
            : "border-[var(--border-subtle)]"
      } ${isDimmed ? "opacity-25" : "opacity-100"}`}
      style={{ width: actualWidth, height: actualHeight }}
    >
      {/* Panel Header */}
      <div
        className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-node)]/80 px-2.5 cursor-pointer hover:bg-muted/40 transition-colors"
        onClick={(e) => {
          e.stopPropagation();
          onToggleOpen(folder);
        }}
        onMouseEnter={() => onHover?.(folder)}
        onMouseLeave={() => onHover?.(null)}
        title="Click header to close folder panel"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate font-mono text-xs font-semibold text-foreground">
            {label}
          </span>
          <span className="font-mono text-[10px] text-muted-foreground">
            ({files.length})
          </span>
          {selectedCategory && (
            <span
              className={`font-mono text-[10px] px-1 py-0.5 rounded border ${
                matchedCategoryCount > 0
                  ? "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30 font-medium"
                  : "bg-muted text-muted-foreground border-border"
              }`}
            >
              {matchedCategoryCount} matched
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px] text-muted-foreground shrink-0">
          <span title="fan-in" className="text-emerald-600 dark:text-emerald-400">
            ↓{fanIn}
          </span>
          <span title="fan-out" className="text-amber-600 dark:text-amber-400">
            ↑{fanOut}
          </span>
        </div>
      </div>

      {/* File Rows with scrolling */}
      <div
        ref={scrollContainerRef}
        className="nowheel nopan nodrag flex-1 min-h-0 flex flex-col overflow-y-auto overflow-x-hidden divide-y divide-[var(--border-subtle)]/40 cursor-default"
        onScroll={handleScroll}
      >
        {files.map((file, idx) => {
          const isFileSelected =
            selectedId !== null &&
            (pathsMatch(selectedId, file.path) || pathsMatch(selectedId, file.relativePath));
          const isFileHovered =
            hoveredId !== null &&
            (pathsMatch(hoveredId, file.path) || pathsMatch(hoveredId, file.relativePath));
          const isConnected =
            selectedId !== null && connectedIds.has(file.path);
          const isCategoryMatch =
            !selectedCategory || categorizeFile(file) === selectedCategory;
          const isFileActive = isFileSelected || isConnected || isFileHovered;
          const isFileDimmed =
            !isFileActive &&
            (selectedId !== null || (selectedCategory !== null && !isCategoryMatch));

          const category = categorizeFile(file);
          const meta = CATEGORY_META[category] ?? CATEGORY_META.other;

          // Only render handle if file is currently present in the visible viewport
          const isHandleVisible =
            files.length <= VISIBLE_COUNT ||
            (visibleFileSet
              ? visibleFileSet.has(file.path)
              : idx >= scrollIndex && idx < scrollIndex + VISIBLE_COUNT);

          return (
            <div
              key={file.path}
              className={`nodrag relative flex h-6 w-full min-w-0 shrink-0 items-center px-2.5 text-xs hover:bg-accent/40 cursor-pointer transition-colors ${
                isFileSelected
                  ? "bg-[var(--bg-selection)] text-foreground font-medium ring-1 ring-inset ring-[var(--border-accent)]/30"
                  : isFileHovered
                    ? "bg-[var(--bg-selection)]/75 text-foreground font-medium"
                    : isConnected
                      ? "text-foreground font-medium"
                      : "text-foreground"
              } ${isFileDimmed ? "opacity-30 text-muted-foreground" : "opacity-100"}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelectFile(file.path);
              }}
              onMouseEnter={() => onHover?.(file.path)}
              onMouseLeave={() => onHover?.(null)}
            >
              {/* Target handle for this specific file row (only when visible) */}
              {isHandleVisible && (
                <Handle
                  type="target"
                  position={Position.Left}
                  id={`target-${file.path}`}
                  className="!w-1.5 !h-1.5 !bg-muted-foreground/60 !border-none !pointer-events-none"
                />
              )}

              {/* File kind swatch */}
              <span
                className="h-2 w-2 shrink-0 rounded-[1.5px] mr-1.5"
                style={{ backgroundColor: meta.color }}
                aria-hidden="true"
              />

              {/* Filename */}
              <span
                className="truncate min-w-0 font-mono text-[11px] leading-none"
                title={file.relativePath}
              >
                {file.name}
              </span>

              {/* File fan-in/fan-out metrics */}
              <span className="ml-auto font-mono text-[10px] text-muted-foreground shrink-0 pl-2 flex items-center gap-1.5">
                {file.fanIn > 0 && (
                  <span title="fan-in (incoming)" className="text-emerald-600 dark:text-emerald-400">
                    ↓{file.fanIn}
                  </span>
                )}
                {file.fanOut > 0 && (
                  <span title="fan-out (outgoing)" className="text-amber-600 dark:text-amber-400">
                    ↑{file.fanOut}
                  </span>
                )}
                <span>{file.lines}L</span>
              </span>

              {/* Source handle for this specific file row (only when visible) */}
              {isHandleVisible && (
                <>
                  <Handle
                    type="source"
                    position={Position.Right}
                    id={`source-${file.path}`}
                    className="!w-1.5 !h-1.5 !bg-muted-foreground/60 !border-none !pointer-events-none"
                  />
                  <Handle
                    type="target"
                    position={Position.Right}
                    id={`intra-target-${file.path}`}
                    className="!w-1.5 !h-1.5 !bg-transparent !border-none !pointer-events-none"
                  />
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});
