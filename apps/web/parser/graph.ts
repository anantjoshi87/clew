/**
 * Graph calculations: fan-in, fan-out.
 *
 * Pure functions over a file list and an edge list.
 * No data fetching, no side effects, nothing to mock.
 *
 * No web framework, UI, or database imports anywhere in this file.
 */

import type { ParsedFile, ParsedEdge } from "./types";

/**
 * Compute fan-in and fan-out for every file and return updated copies.
 *
 * - fan-out: number of distinct resolved targets this file imports.
 * - fan-in:  number of distinct source files that import this file.
 *
 * Duplicates are collapsed before counting: two imports of the same specifier
 * from the same source count as one edge.
 */
export function computeFanCounts(
  files: ParsedFile[],
  edges: ParsedEdge[]
): ParsedFile[] {
  // Only resolved edges participate in fan counts.
  const resolvedEdges = edges.filter((e) => e.isResolved && e.targetFile !== null);

  // fan-out: per source file, count distinct resolved targets.
  const fanOut = new Map<string, Set<string>>();
  // fan-in:  per target file, count distinct sources.
  const fanIn = new Map<string, Set<string>>();

  for (const edge of resolvedEdges) {
    const target = edge.targetFile!;

    if (!fanOut.has(edge.sourceFile)) fanOut.set(edge.sourceFile, new Set());
    fanOut.get(edge.sourceFile)!.add(target);

    if (!fanIn.has(target)) fanIn.set(target, new Set());
    fanIn.get(target)!.add(edge.sourceFile);
  }

  return files.map((file) => ({
    ...file,
    fanOut: fanOut.get(file.path)?.size ?? 0,
    fanIn: fanIn.get(file.path)?.size ?? 0,
  }));
}
