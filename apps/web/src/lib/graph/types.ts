/**
 * Types for graph calculation, folding, and canvas layout.
 *
 * Pure data structures: no React or UI dependencies.
 */

import type { ParsedFile } from "../../../parser/types";

export interface FoldedNode {
  id: string; // The folder path, e.g. "adapters/aws-lambda" or "(root)"
  folder: string;
  label: string; // Shortest unique label
  files: ParsedFile[];
  fanIn: number; // Total incoming dependencies (height carries this)
  fanOut: number; // Total outgoing dependencies
  width: number;
  height: number;
}

export interface GraphEdge {
  id: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceHandle?: string;
  targetHandle?: string;
  sourceFile: string;
  targetFile: string;
  sourceFiles?: string[];
  targetFiles?: string[];
  count?: number;
}

export interface GraphState {
  nodes: FoldedNode[];
  edges: GraphEdge[];
  fileToNodeId: Map<string, string>;
  threshold: number;
}
