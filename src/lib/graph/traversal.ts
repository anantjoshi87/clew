/**
 * Transitive graph traversal.
 *
 * Implements Blast radius (dependents) and Dependency chain (dependencies).
 * Both are the same transitive walk over the edge list with a direction
 * argument and depth limit (default 2 levels deep).
 *
 * Pure function: no React, Next.js, or database dependencies.
 */

import type { ParsedEdge, ParsedFile } from "../../../parser/types";

export interface TraversalItem {
  file: ParsedFile;
  depth: number;
}

export type TraversalDirection = "dependents" | "dependencies";

/**
 * Transitive walk over the edge list.
 *
 * - "dependents" (Blast radius): files that import the target, and files that import those files.
 * - "dependencies" (Dependency chain): files that the source imports, and files those import.
 */
export function transitiveWalk(
  startFilePath: string,
  edges: ParsedEdge[],
  files: ParsedFile[],
  direction: TraversalDirection,
  maxDepth = 2
): TraversalItem[] {
  const fileByPath = new Map<string, ParsedFile>();
  for (const f of files) {
    fileByPath.set(f.path, f);
  }

  // Build adjacency list for the requested direction
  // Edges represent: sourceFile imports targetFile
  const adj = new Map<string, Set<string>>();
  for (const e of edges) {
    if (!e.isResolved || !e.targetFile) continue;
    // For dependents (blast radius): who imports targetFile? -> sourceFile
    // For dependencies (dependency chain): what does sourceFile import? -> targetFile
    const from = direction === "dependents" ? e.targetFile : e.sourceFile;
    const to = direction === "dependents" ? e.sourceFile : e.targetFile;

    let neighbors = adj.get(from);
    if (!neighbors) {
      neighbors = new Set();
      adj.set(from, neighbors);
    }
    neighbors.add(to);
  }

  const results: TraversalItem[] = [];
  const visited = new Set<string>([startFilePath]);
  let currentLevel: string[] = [startFilePath];

  // Breadth-first walk up to maxDepth levels
  for (let depth = 1; depth <= maxDepth; depth++) {
    const nextLevel: string[] = [];

    for (const curr of currentLevel) {
      const neighbors = adj.get(curr);
      if (!neighbors) continue;

      for (const next of neighbors) {
        if (!visited.has(next)) {
          visited.add(next);
          nextLevel.push(next);
          const fileObj = fileByPath.get(next);
          if (fileObj) {
            results.push({ file: fileObj, depth });
          }
        }
      }
    }

    currentLevel = nextLevel;
  }

  return results;
}
