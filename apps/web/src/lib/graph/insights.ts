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
import { detectFramework } from "../framework";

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
  cycles: "Import cycles (up to 8 files).",
  oversized: "Files that are simply too long.",
} as const;

/**
 * Checks if a file is reached via framework conventions rather than explicit imports.
 * Pages, routes, layouts, middleware, and config files are reached by framework runtime.
 */
export function isFrameworkConvention(
  file: ParsedFile,
  framework?: string
): boolean {
  if (framework === "None detected") {
    return false;
  }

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

const PAGES_ROUTER_REGEX =
  /^(?:(?:apps|packages)\/[^/]+\/)?(?:src\/)?pages\/(.+)$/i;

  // Directory-based exclusions only for the detected framework's conventions
  if (framework === "Next.js" || framework === "Astro") {
    if (
      rel.startsWith("pages/") ||
      rel.startsWith("src/pages/") ||
      PAGES_ROUTER_REGEX.test(rel)
    ) {
      return true;
    }
  } else if (framework === "Remix") {
    if (
      rel.startsWith("routes/") ||
      rel.startsWith("src/routes/") ||
      rel.startsWith("app/routes/") ||
      rel === "app/root.tsx" ||
      rel === "app/root.jsx"
    ) {
      return true;
    }
  } else if (framework === "SvelteKit") {
    if (rel.startsWith("src/routes/") || rel.startsWith("routes/")) {
      return true;
    }
  } else if (!framework) {
    if (
      rel.startsWith("pages/") ||
      rel.startsWith("src/pages/") ||
      PAGES_ROUTER_REGEX.test(rel) ||
      rel.startsWith("routes/") ||
      rel.startsWith("src/routes/") ||
      rel.startsWith("app/routes/") ||
      rel === "app/root.tsx" ||
      rel === "app/root.jsx"
    ) {
      return true;
    }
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

  return false;
}

/**
 * 1. Files nothing imports.
 * Excludes framework entry points like pages, routes, layouts, middleware, and config.
 */
export function findUnimportedFiles(
  files: ParsedFile[],
  framework?: string
): ParsedFile[] {
  return files.filter((f) => f.fanIn === 0 && !isFrameworkConvention(f, framework));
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

export const MAX_CYCLES = 25;
export const MAX_CYCLE_LENGTH = 8;

/**
 * Iterative Tarjan's Strongly Connected Components (SCC) algorithm.
 * Uses an explicit call stack to guarantee no call stack overflows on large repositories.
 */
function computeIterativeSCCs(
  nodes: string[],
  adj: Map<string, string[]>
): { nodeComponent: Map<string, number>; componentSize: Map<number, number> } {
  let index = 0;
  let componentCount = 0;
  const indices = new Map<string, number>();
  const lowlink = new Map<string, number>();
  const onStack = new Set<string>();
  const sccStack: string[] = [];
  const nodeComponent = new Map<string, number>();
  const componentSize = new Map<number, number>();

  for (const root of nodes) {
    if (indices.has(root)) continue;

    const callStack: { u: string; edgeIdx: number }[] = [
      { u: root, edgeIdx: 0 },
    ];
    indices.set(root, index);
    lowlink.set(root, index);
    index++;
    sccStack.push(root);
    onStack.add(root);

    while (callStack.length > 0) {
      const frame = callStack[callStack.length - 1];
      const u = frame.u;
      const neighbors = adj.get(u) || [];

      if (frame.edgeIdx < neighbors.length) {
        const v = neighbors[frame.edgeIdx];
        frame.edgeIdx++;

        if (!indices.has(v)) {
          indices.set(v, index);
          lowlink.set(v, index);
          index++;
          sccStack.push(v);
          onStack.add(v);
          callStack.push({ u: v, edgeIdx: 0 });
        } else if (onStack.has(v)) {
          const currentLow = lowlink.get(u)!;
          const vIndex = indices.get(v)!;
          if (vIndex < currentLow) {
            lowlink.set(u, vIndex);
          }
        }
      } else {
        callStack.pop();

        if (callStack.length > 0) {
          const parent = callStack[callStack.length - 1].u;
          const parentLow = lowlink.get(parent)!;
          const uLow = lowlink.get(u)!;
          if (uLow < parentLow) {
            lowlink.set(parent, uLow);
          }
        }

        if (lowlink.get(u) === indices.get(u)) {
          const compId = componentCount++;
          let count = 0;
          while (sccStack.length > 0) {
            const w = sccStack.pop()!;
            onStack.delete(w);
            nodeComponent.set(w, compId);
            count++;
            if (w === u) break;
          }
          componentSize.set(compId, count);
        }
      }
    }
  }

  return { nodeComponent, componentSize };
}

/**
 * 3. Import cycles.
 * Strictly iterative cycle finder using an explicit stack (no recursion).
 * Pre-filtered with an iterative Tarjan pass to restrict search to strongly connected components.
 * Prevents call stack overflows on large real-world repositories.
 * Results cover cycles of up to eight files, capped at 25 cycles.
 */
export function findImportCycles(
  edges: ParsedEdge[],
  files: ParsedFile[],
  maxCycles = MAX_CYCLES,
  maxCycleLength = MAX_CYCLE_LENGTH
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
  const { nodeComponent, componentSize } = computeIterativeSCCs(nodes, adj);
  const rawCycles: string[][] = [];

  // Iterative DFS cycle search with canonical node ordering within SCCs
  for (let i = 0; i < nodes.length; i++) {
    const startNode = nodes[i];
    const compId = nodeComponent.get(startNode);
    if (compId === undefined) continue;

    // Skip nodes that cannot belong to a cycle (SCC size < 2)
    const size = componentSize.get(compId) ?? 0;
    if (size < 2) continue;

    const path = [startNode];
    const inPath = new Set<string>([startNode]);
    const stack = [{ node: startNode, edgeIdx: 0 }];

    while (stack.length > 0) {
      if (rawCycles.length >= maxCycles) break;

      const top = stack[stack.length - 1];
      const allNeighbors = adj.get(top.node) || [];

      if (top.edgeIdx < allNeighbors.length) {
        const next = allNeighbors[top.edgeIdx];
        top.edgeIdx++;

        // Restrict traversal to neighbors in the same strongly connected component
        if (nodeComponent.get(next) !== compId) {
          continue;
        }

        if (next === startNode && path.length > 1) {
          rawCycles.push([...path, startNode]);
        } else if (
          next > startNode &&
          !inPath.has(next) &&
          path.length < maxCycleLength
        ) {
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
  files: ParsedFile[],
  framework?: string
): InsightsResult {
  const fw = framework ?? detectFramework(edges, files);
  return {
    unimportedFiles: findUnimportedFiles(files, fw),
    unusualFanInFiles: findUnusualFanInFiles(files),
    cycles: findImportCycles(edges, files),
    oversizedFiles: findOversizedFiles(files),
  };
}
