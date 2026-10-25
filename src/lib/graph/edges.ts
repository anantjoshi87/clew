/**
 * Edge derivation and mapping.
 *
 * Connects folded nodes or specific file rows inside opened panels.
 * Ensures every edge terminates on a node that exists.
 */

import type { ParsedEdge } from "../../../parser/types";
import type { GraphEdge } from "./types";

export function deriveGraphEdges(
  rawEdges: ParsedEdge[],
  fileToNodeId: Map<string, string>,
  existingNodeIds: Set<string>,
  openNodeIds: Set<string>,
  visibleFilesByFolder?: Map<string, Set<string>>,
  selectedId?: string | null
): GraphEdge[] {
  const result: GraphEdge[] = [];
  const edgeKeyCounts = new Map<string, number>();

  for (const raw of rawEdges) {
    if (!raw.isResolved || !raw.targetFile) continue;

    const sourceNodeId = fileToNodeId.get(raw.sourceFile);
    const targetNodeId = fileToNodeId.get(raw.targetFile);

    // Both source and target nodes must exist in the folded node set
    if (!sourceNodeId || !targetNodeId) continue;
    if (!existingNodeIds.has(sourceNodeId) || !existingNodeIds.has(targetNodeId))
      continue;

    // Internal dependencies within the same folder node are not drawn as canvas edges
    if (sourceNodeId === targetNodeId) {
      continue;
    }

    const isSourceOpen = openNodeIds.has(sourceNodeId);
    const isTargetOpen = openNodeIds.has(targetNodeId);

    const isConnectedToSelection =
      selectedId != null &&
      (raw.sourceFile === selectedId ||
        raw.targetFile === selectedId ||
        sourceNodeId === selectedId ||
        targetNodeId === selectedId);

    // For unselected edges, only show if endpoints in open panels are currently visible
    if (!isConnectedToSelection && visibleFilesByFolder) {
      if (isSourceOpen) {
        const sourceVisibleFiles = visibleFilesByFolder.get(sourceNodeId);
        if (!sourceVisibleFiles || !sourceVisibleFiles.has(raw.sourceFile)) {
          continue;
        }
      }

      if (isTargetOpen) {
        const targetVisibleFiles = visibleFilesByFolder.get(targetNodeId);
        if (!targetVisibleFiles || !targetVisibleFiles.has(raw.targetFile)) {
          continue;
        }
      }
    }

    // Determine handles
    let sourceHandle: string | undefined;
    let targetHandle: string | undefined;

    if (isSourceOpen) {
      const sourceVisibleFiles = visibleFilesByFolder?.get(sourceNodeId);
      if (sourceVisibleFiles?.has(raw.sourceFile)) {
        sourceHandle = `source-${raw.sourceFile}`;
      }
    }

    if (isTargetOpen) {
      const targetVisibleFiles = visibleFilesByFolder?.get(targetNodeId);
      if (targetVisibleFiles?.has(raw.targetFile)) {
        targetHandle = `target-${raw.targetFile}`;
      }
    }

    // Dedup key
    const edgeKey = `${sourceNodeId}:${sourceHandle ?? "node"}->${targetNodeId}:${targetHandle ?? "node"}`;
    const currentCount = edgeKeyCounts.get(edgeKey) ?? 0;
    edgeKeyCounts.set(edgeKey, currentCount + 1);

    if (currentCount === 0) {
      result.push({
        id: edgeKey,
        sourceNodeId,
        targetNodeId,
        sourceHandle,
        targetHandle,
        sourceFile: raw.sourceFile,
        targetFile: raw.targetFile,
      });
    }
  }

  // Assign multiplicity counts
  for (const edge of result) {
    edge.count = edgeKeyCounts.get(edge.id) ?? 1;
  }

  return result;
}
