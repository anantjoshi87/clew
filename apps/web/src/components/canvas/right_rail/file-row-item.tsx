"use client";

import React from "react";
import type { ParsedFile } from "../../../../parser/types";
import { categorizeFile, CATEGORY_META } from "@/lib/categories";

export interface FileRowItemProps {
  file: ParsedFile;
  detectedFramework?: string;
  selectedId?: string | null;
  hoveredId?: string | null;
  onSelectFile: (filePath: string) => void;
  onHoverId: (id: string | null) => void;
  metaRight?: React.ReactNode;
  keySuffix?: string;
}

export function FileRowItem({
  file,
  detectedFramework,
  selectedId,
  hoveredId = null,
  onSelectFile,
  onHoverId,
  metaRight,
  keySuffix = "",
}: FileRowItemProps) {
  const category = categorizeFile(file, detectedFramework);
  const meta = CATEGORY_META[category] ?? CATEGORY_META.other;
  const isHovered =
    hoveredId !== null &&
    (hoveredId === file.path ||
      hoveredId === file.relativePath ||
      file.path.replace(/^\/+/g, "") === hoveredId.replace(/^\/+/g, "") ||
      (file.relativePath && file.relativePath.replace(/^\/+/g, "") === hoveredId.replace(/^\/+/g, "")));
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
}
