/**
 * File categorization logic.
 *
 * Derives visual categories and swatch colours from file paths and extensions.
 * Follows the project spec: a handful of colours for what sort of thing a file is,
 * with everything else staying greyscale.
 */

import type { ParsedFile } from "../../parser/types";

export interface FileCategory {
  id: string;
  name: string;
  color: string;
  count: number;
}

export const CATEGORY_META: Record<string, { name: string; color: string }> = {
  typescript: { name: "TypeScript", color: "#3b82f6" },
  component: { name: "Components", color: "#06b6d4" },
  test: { name: "Tests", color: "#a855f7" },
  javascript: { name: "JavaScript", color: "#eab308" },
  other: { name: "Other", color: "#64748b" },
};

export function categorizeFile(file: ParsedFile): string {
  const rel = file.relativePath.toLowerCase();
  if (
    rel.includes(".test.") ||
    rel.includes(".spec.") ||
    rel.startsWith("test/") ||
    rel.includes("/test/") ||
    rel.includes("/tests/") ||
    rel.includes("/__tests__/")
  ) {
    return "test";
  }
  if (file.extension === ".tsx" || file.extension === ".jsx") {
    return "component";
  }
  if (
    file.extension === ".ts" ||
    file.extension === ".mts" ||
    file.extension === ".cts"
  ) {
    return "typescript";
  }
  if (
    file.extension === ".js" ||
    file.extension === ".mjs" ||
    file.extension === ".cjs"
  ) {
    return "javascript";
  }
  return "other";
}

export function getFileCategories(files: ParsedFile[]): FileCategory[] {
  const counts: Record<string, number> = {};

  for (const f of files) {
    const cat = categorizeFile(f);
    counts[cat] = (counts[cat] || 0) + 1;
  }

  return Object.entries(CATEGORY_META)
    .filter(([id]) => (counts[id] ?? 0) > 0)
    .map(([id, meta]) => ({
      id,
      name: meta.name,
      color: meta.color,
      count: counts[id] ?? 0,
    }))
    .sort((a, b) => b.count - a.count);
}
