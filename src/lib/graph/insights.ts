/**
 * Graph insights calculations.
 *
 * Derives four kinds of factual structural observations from the edge list:
 *  1. Files nothing imports (excluding framework conventions)
 *  2. Files an unusual number of things import
 *  3. Import cycles (computed iteratively to protect call stack)
 *  4. Files that are simply too long
 *
 * Pure function: no React, Next.js, or database dependencies.
 * Each insight uses one of four fixed strings per spec.
 */

import type { ParsedEdge, ParsedFile } from "../../../parser/types";

export interface CycleItem {
  files: ParsedFile[];
}

export interface InsightsResult {
  unimportedFiles: ParsedFile[];
  unusualFanInFiles: ParsedFile[];
  cycles: CycleItem[];
  oversizedFiles: ParsedFile[];
}

export const INSIGHT_SENTENCES = {
  unimported: "Files nothing imports.",
  unusualFanIn: "Files an unusual number of things import.",
  cycles: "Import cycles.",
  oversized: "Files that are simply too long.",
} as const;

/**
 * Checks if a file is reached via framework conventions rather than explicit imports.
 * Pages, routes, layouts, middleware, and config files are reached by framework runtime.
 */
export function isFrameworkConvention(file: ParsedFile): boolean {
  const rel = file.relativePath.toLowerCase();
  const name = file.name.toLowerCase();

  // Route and page filenames (Next.js App Router, Remix, Nuxt, Astro, SvelteKit)
  if (
    name.startsWith("page.") ||
    name.startsWith("route.") ||
    name.startsWith("layout.") ||
    name.startsWith("loading.") ||
    name.startsWith("error.") ||
    name.startsWith("not-found.") ||
    name.startsWith("template.") ||
    name.startsWith("default.") ||
    name.startsWith("global-error.") ||
    name.startsWith("+page.") ||
    name.startsWith("+layout.") ||
    name.startsWith("+server.")
  ) {
    return true;
  }

  // Next.js Pages Router conventions & route directories
  if (
    rel.startsWith("pages/") ||
    rel.startsWith("src/pages/") ||
    rel.startsWith("routes/") ||
    rel.startsWith("src/routes/") ||
    rel.startsWith("app/routes/")
  ) {
    return true;
  }

  // Middleware & Instrumentation
  if (
    name.startsWith("middleware.") ||
    name.startsWith("instrumentation.") ||
    rel === "middleware.ts" ||
    rel === "middleware.js" ||
    rel === "src/middleware.ts" ||
    rel === "src/middleware.js"
  ) {
    return true;
  }

  // Configuration files & manifests
  if (
    name.includes("config.") ||
    name.includes(".config.") ||
    name.startsWith("tsconfig") ||
    name.startsWith(".eslintrc") ||
    name.startsWith("package.json") ||
    name.startsWith("components.json")
  ) {
    return true;
  }

  // Remix root convention
  if (rel === "app/root.tsx" || rel === "app/root.jsx") {
    return true;
  }

  return false;
}

/**
 * 1. Files nothing imports.
 * Excludes framework entry points like pages, routes, layouts, middleware, and config.
 */
export function findUnimportedFiles(files: ParsedFile[]): ParsedFile[] {
  return files.filter((f) => f.fanIn === 0 && !isFrameworkConvention(f));
}

/**
 * 2. Files an unusual number of things import.
 * Identifies high-fan-in hubs using statistical thresholding (>= 90th percentile or >= 10, min 5).
 */
export function findUnusualFanInFiles(files: ParsedFile[]): ParsedFile[] {
  const positiveFanIns = files.map((f) => f.fanIn).filter((fi) => fi > 0).sort((a, b) => a - b);
  if (positiveFanIns.length === 0) return [];

  const p90Idx = Math.floor(positiveFanIns.length * 0.9);
  const p90Value = positiveFanIns[p90Idx] ?? 10;
  const threshold = Math.max(5, Math.min(10, p90Value));

  return files
    .filter((f) => f.fanIn >= threshold)
    .sort((a, b) => b.fanIn - a.fanIn);
}

/**
 * 3. Import cycles.
 * Strictly iterative cycle finder using an explicit stack (no recursion).
 * Prevents call stack overflows on large real-world repositories.
 */
export function findImportCycles(
  edges: ParsedEdge[],
  files: ParsedFile[],
  maxCycles = 25,
  maxCycleLength = 8
): CycleItem[] {
  const fileByPath = new Map<string, ParsedFile>();
  for (const f of files) {
    fileByPath.set(f.path, f);
  }

  // Build adjacency list for resolved internal imports
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    if (!e.isResolved || !e.targetFile) continue;
    if (e.sourceFile === e.targetFile) continue;

    let neighbors = adj.get(e.sourceFile);
    if (!neighbors) {
      neighbors = [];
      adj.set(e.sourceFile, neighbors);
    }
    if (!neighbors.includes(e.targetFile)) {
      neighbors.push(e.targetFile);
    }
  }

  const nodes = Array.from(adj.keys()).sort();
  const rawCycles: string[][] = [];

  // Iterative DFS cycle search with canonical node ordering
  for (let i = 0; i < nodes.length; i++) {
    const startNode = nodes[i];
    const path = [startNode];
    const inPath = new Set<string>([startNode]);
    const stack = [{ node: startNode, edgeIdx: 0 }];

    while (stack.length > 0) {
      if (rawCycles.length >= maxCycles) break;

      const top = stack[stack.length - 1];
      const neighbors = adj.get(top.node) || [];

      if (top.edgeIdx < neighbors.length) {
        const next = neighbors[top.edgeIdx];
        top.edgeIdx++;

        if (next === startNode && path.length > 1) {
          rawCycles.push([...path, startNode]);
        } else if (next > startNode && !inPath.has(next) && path.length < maxCycleLength) {
          path.push(next);
          inPath.add(next);
          stack.push({ node: next, edgeIdx: 0 });
        }
      } else {
        stack.pop();
        const popped = path.pop();
        if (popped) inPath.delete(popped);
      }
    }

    if (rawCycles.length >= maxCycles) break;
  }

  // Map string paths to ParsedFile arrays
  return rawCycles.map((cyclePaths) => ({
    files: cyclePaths
      .map((p) => fileByPath.get(p))
      .filter((f): f is ParsedFile => f !== undefined),
  }));
}

/**
 * 4. Files that are simply too long.
 * Identifies oversized files (lines >= 500), ordered descending by line count.
 */
export function findOversizedFiles(files: ParsedFile[], lineThreshold = 500): ParsedFile[] {
  return files
    .filter((f) => f.lines >= lineThreshold)
    .sort((a, b) => b.lines - a.lines);
}

/**
 * Compute all four insights from the repository edge and file lists.
 */
export function computeInsights(
  edges: ParsedEdge[],
  files: ParsedFile[]
): InsightsResult {
  return {
    unimportedFiles: findUnimportedFiles(files),
    unusualFanInFiles: findUnusualFanInFiles(files),
    cycles: findImportCycles(edges, files),
    oversizedFiles: findOversizedFiles(files),
  };
}
