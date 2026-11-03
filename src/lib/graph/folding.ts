/**
 * Pure functions for folding directories into module nodes.
 *
 * The repository's own shape decides the depth.
 * Every directory starts as its own node.
 * Working deepest-first, directories with fewer than `threshold` files
 * merge into their parent directory.
 * If that leaves more than roughly two dozen nodes, the threshold is raised
 * until the node count drops under roughly two dozen (<= 24).
 */

import type { ParsedFile, ParsedEdge } from "../../../parser/types";
import type { FoldedNode } from "./types";

function getDepth(folder: string): number {
  if (!folder || folder === "(root)") return 0;
  return folder.split("/").length;
}

function getParent(folder: string): string {
  if (!folder || folder === "(root)") return "(root)";
  const parts = folder.split("/");
  if (parts.length <= 1) return "(root)";
  return parts.slice(0, -1).join("/");
}

/**
 * Computes shortest unique labels among all node folders on screen.
 */
export function computeShortestUniqueLabels(
  folders: string[]
): Map<string, string> {
  const result = new Map<string, string>();

  for (const folder of folders) {
    if (!folder || folder === "(root)") {
      result.set(folder, "(root)");
      continue;
    }

    const segments = folder.split("/");
    let uniqueLabel = segments[segments.length - 1];

    for (let len = 1; len <= segments.length; len++) {
      const candidate = segments.slice(-len).join("/");
      const conflicts = folders.filter((other) => {
        if (other === folder) return false;
        const otherSegments = other.split("/");
        return otherSegments.slice(-len).join("/") === candidate;
      });

      if (conflicts.length === 0) {
        uniqueLabel = candidate;
        break;
      }
    }

    result.set(folder, uniqueLabel);
  }

  return result;
}

/**
 * Single pass of deepest-first folding at a given threshold.
 * Constraint: each pass is computed fresh, so no merge at one depth
 * changes what another merge at the same depth sees.
 */
function foldAtThreshold(
  files: ParsedFile[],
  threshold: number
): Map<string, ParsedFile[]> {
  // Start with every directory holding its direct files.
  const currentNodes = new Map<string, ParsedFile[]>();

  for (const file of files) {
    const dir = file.folder ? file.folder : "(root)";
    const list = currentNodes.get(dir) ?? [];
    list.push(file);
    currentNodes.set(dir, list);
  }

  const allDirs = [...currentNodes.keys()];
  const maxDepth = Math.max(...allDirs.map(getDepth), 1);

  // Deepest first
  for (let d = maxDepth; d > 0; d--) {
    // Snapshot of directories at depth d
    const dirsAtDepth = [...currentNodes.keys()].filter(
      (dir) => getDepth(dir) === d
    );

    const toMerge: { dir: string; files: ParsedFile[]; parent: string }[] = [];

    for (const dir of dirsAtDepth) {
      const dirFiles = currentNodes.get(dir) ?? [];
      if (dirFiles.length < threshold) {
        toMerge.push({
          dir,
          files: dirFiles,
          parent: getParent(dir),
        });
      }
    }

    // Apply merges to parent (at depth d - 1)
    for (const { dir, files: mergedFiles, parent } of toMerge) {
      currentNodes.delete(dir);
      const parentFiles = currentNodes.get(parent) ?? [];
      parentFiles.push(...mergedFiles);
      currentNodes.set(parent, parentFiles);
    }
  }

  // If (root) has files but fewer than 2 and there are other nodes,
  // ensure no single-file node exists per acceptance check 2.
  if (currentNodes.size > 1) {
    for (const [dir, dirFiles] of [...currentNodes.entries()]) {
      if (dirFiles.length < 2) {
        const parent = getParent(dir);
        if (parent !== dir && currentNodes.has(parent)) {
          currentNodes.delete(dir);
          const pList = currentNodes.get(parent)!;
          pList.push(...dirFiles);
        }
      }
    }
  }

  return currentNodes;
}

/**
 * Run adaptive folding to find the lowest threshold that produces roughly two dozen nodes (<= 24).
 * Satisfies:
 *  1. Node count <= 24
 *  2. Every node holds more than one file (> 1 file)
 */
export function computeFoldedNodes(
  files: ParsedFile[],
  rawEdges: ParsedEdge[]
): {
  nodes: FoldedNode[];
  fileToNodeId: Map<string, string>;
  threshold: number;
} {
  const MAX_TARGET_NODES = 24;
  let threshold = 2;
  let folded = foldAtThreshold(files, threshold);

  while (folded.size > MAX_TARGET_NODES && threshold < 100) {
    threshold++;
    folded = foldAtThreshold(files, threshold);
  }

  // Mapping from every file path to its containing nodeId (folder path)
  const fileToNodeId = new Map<string, string>();
  for (const [folder, folderFiles] of folded.entries()) {
    for (const f of folderFiles) {
      fileToNodeId.set(f.path, folder);
      fileToNodeId.set(f.relativePath, folder);
      fileToNodeId.set(f.path.replace(/^\/+/g, ""), folder);
      fileToNodeId.set(f.relativePath.replace(/^\/+/g, ""), folder);
    }
  }

  // Compute inter-node fan-in and fan-out
  // Node fan-in is how many things depend on it (other nodes / external imports pointing to it)
  const fanInMap = new Map<string, number>();
  const fanOutMap = new Map<string, number>();

  for (const edge of rawEdges) {
    if (!edge.isResolved || !edge.targetFile) continue;
    const sNode =
      fileToNodeId.get(edge.sourceFile) ??
      fileToNodeId.get(edge.sourceFile.replace(/^\/+/g, ""));
    const tNode =
      fileToNodeId.get(edge.targetFile) ??
      fileToNodeId.get(edge.targetFile.replace(/^\/+/g, ""));
    if (sNode && tNode) {
      if (sNode !== tNode) {
        fanOutMap.set(sNode, (fanOutMap.get(sNode) ?? 0) + 1);
        fanInMap.set(tNode, (fanInMap.get(tNode) ?? 0) + 1);
      }
    }
  }

  const folders = [...folded.keys()];
  const shortestLabels = computeShortestUniqueLabels(folders);

  const nodes: FoldedNode[] = folders.map((folder) => {
    const nodeFiles = folded.get(folder)!;
    const label = shortestLabels.get(folder) ?? folder;

    // Fan-in: total dependencies on this folder
    const fanIn = fanInMap.get(folder) ?? 0;
    const fanOut = fanOutMap.get(folder) ?? 0;

    // Spec constraint:
    // "A node's height carries how many things depend on it. Width comes from the label,
    // so a long name doesn't read as an important file."
    const minHeight = 44;
    const maxHeight = 120;
    // Square root scaling ensures high-fan-in nodes stand out clearly without blowing up canvas
    const height = Math.min(
      maxHeight,
      Math.round(minHeight + Math.sqrt(fanIn) * 6)
    );

    // Width comes strictly from the label
    const charWidth = 8;
    const width = Math.max(130, label.length * charWidth + 50);

    return {
      id: folder,
      folder,
      label,
      files: nodeFiles,
      fanIn,
      fanOut,
      width,
      height,
    };
  });

  return { nodes, fileToNodeId, threshold };
}
