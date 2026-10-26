/**
 * Deterministic graph layout calculation using Dagre.
 *
 * Same data produces the exact same layout every time.
 */

import dagre from "dagre";
import type { FoldedNode, GraphEdge } from "./types";

export interface PositionedNode extends FoldedNode {
  x: number;
  y: number;
  isOpen: boolean;
  actualWidth: number;
  actualHeight: number;
}

export function computeLayout(
  nodes: FoldedNode[],
  edges: GraphEdge[],
  openNodeIds: Set<string>
): {
  positionedNodes: PositionedNode[];
} {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: "LR",
    align: "UL",
    nodesep: 40,
    ranksep: 80,
    marginx: 40,
    marginy: 40,
  });

  // Register nodes with their dimensions
  for (const node of nodes) {
    const isOpen = openNodeIds.has(node.id);
    let actualWidth = node.width;
    let actualHeight = node.height;

    if (isOpen) {
      // Panel dimensions: header (36px) + visible rows (capped at 12 rows ~ 288px) + padding
      const displayRows = Math.min(node.files.length, 12);
      actualWidth = Math.max(280, node.width + 50);
      actualHeight = 36 + displayRows * 24 + 12;
    }

    g.setNode(node.id, {
      width: actualWidth,
      height: actualHeight,
    });
  }

  // Register edges
  for (const edge of edges) {
    g.setEdge(edge.sourceNodeId, edge.targetNodeId);
  }

  // Compute layout
  dagre.layout(g);

  // Extract positions (Dagre coordinates are center-based; convert to top-left)
  const positionedNodes: PositionedNode[] = nodes.map((node) => {
    const dagreNode = g.node(node.id);
    const isOpen = openNodeIds.has(node.id);
    const actualWidth = dagreNode.width;
    const actualHeight = dagreNode.height;

    return {
      ...node,
      isOpen,
      actualWidth,
      actualHeight,
      x: dagreNode.x - actualWidth / 2,
      y: dagreNode.y - actualHeight / 2,
    };
  });

  return { positionedNodes };
}
