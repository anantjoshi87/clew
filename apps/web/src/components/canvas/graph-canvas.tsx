/**
 * Interactive React Flow graph canvas.
 *
 * Implements:
 *  - Folded module nodes opening into panels on click
 *  - Panel header click closes panel
 *  - Node height carrying fan-in
 *  - File row selection with incoming (green) and outgoing (amber) edge highlighting
 *  - Deterministic Dagre layout
 *  - Refit-on-open that only ever zooms out, never in
 */

"use client";

import React, {
  useCallback,
  useMemo,
  useState,
  useRef,
  useEffect,
} from "react";
import {
  ReactFlow,
  Controls,
  useReactFlow,
  ReactFlowProvider,
  BaseEdge,
  getBezierPath,
  Position,
  type Node,
  type Edge,
  type EdgeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";

import type { ParsedFile, ParsedEdge } from "../../../parser/types";
import { computeFoldedNodes } from "@/lib/graph/folding";
import { deriveGraphEdges } from "@/lib/graph/edges";
import { computeLayout } from "@/lib/graph/layout";
import { useTheme } from "@/components/theme-provider";
import { categorizeFile } from "@/lib/categories";
import { FolderNode, type FolderNodeData } from "./folder-node";

function CustomEdge(props: EdgeProps) {
  const {
    id,
    source,
    target,
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    style,
    markerEnd,
  } = props;

  const edgeStyle = useMemo(
    () => ({ ...style, pointerEvents: "none" as const }),
    [style]
  );

  // Handle intra-folder connections (both endpoints on same folder panel)
  if (source === target) {
    const isLeft =
      sourcePosition === Position.Left && targetPosition === Position.Left;
    const isRight =
      sourcePosition === Position.Right && targetPosition === Position.Right;

    if (isLeft || isRight) {
      const dy = targetY - sourceY;
      if (dy === 0) return null;
      const dist = Math.abs(dy);
      // Bow outwards into canvas margin proportional to row distance
      const bow = Math.min(40, Math.max(16, dist * 0.5));
      const cX = isLeft ? sourceX - bow : sourceX + bow;
      const path = `M ${sourceX} ${sourceY} C ${cX} ${sourceY}, ${cX} ${targetY}, ${targetX} ${targetY}`;
      return (
        <BaseEdge
          id={id}
          path={path}
          style={edgeStyle}
          markerEnd={markerEnd}
          interactionWidth={0}
        />
      );
    }
  }

  const [edgePath] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  });

  return (
    <BaseEdge
      id={id}
      path={edgePath}
      style={edgeStyle}
      markerEnd={markerEnd}
      interactionWidth={0}
    />
  );
}

const nodeTypes = {
  folder: FolderNode,
};

const edgeTypes = {
  custom: CustomEdge,
};

interface GraphCanvasInnerProps {
  files: ParsedFile[];
  rawEdges: ParsedEdge[];
  selectedId?: string | null;
  selectedCategory?: string | null;
  onSelectDetail?: (selected: { type: "node" | "file"; id: string; file?: ParsedFile } | null) => void;
  hoveredId?: string | null;
  onHoverId?: (id: string | null) => void;
}

function GraphCanvasInner({
  files,
  rawEdges,
  selectedId: propSelectedId,
  selectedCategory = null,
  onSelectDetail,
  hoveredId = null,
  onHoverId,
}: GraphCanvasInnerProps) {
  const { fitView, getZoom } = useReactFlow();
  const [openNodeIds, setOpenNodeIds] = useState<Set<string>>(new Set());
  const [visibleRanges, setVisibleRanges] = useState<
    Map<string, { start: number; end: number }>
  >(new Map());
  const [internalSelectedId, setInternalSelectedId] = useState<string | null>(null);
  const selectedId = propSelectedId !== undefined ? propSelectedId : internalSelectedId;
  const { theme } = useTheme();

  // 1. Compute folded nodes (stable pure function)
  const { nodes: foldedNodes, fileToNodeId } = useMemo(() => {
    return computeFoldedNodes(files, rawEdges);
  }, [files, rawEdges]);

  // Set of valid node IDs
  const existingNodeIds = useMemo(() => {
    return new Set(foldedNodes.map((n) => n.id));
  }, [foldedNodes]);

  // Automatically keep owning folder panel open if a file is selected
  const selectedFileOwner = selectedId ? fileToNodeId.get(selectedId) : null;
  const effectiveOpenNodeIds = useMemo(() => {
    if (selectedFileOwner && !openNodeIds.has(selectedFileOwner)) {
      const next = new Set(openNodeIds);
      next.add(selectedFileOwner);
      return next;
    }
    return openNodeIds;
  }, [openNodeIds, selectedFileOwner]);

  // Map file path to ParsedFile
  const fileByPath = useMemo(() => {
    const map = new Map<string, ParsedFile>();
    for (const f of files) {
      map.set(f.path, f);
    }
    return map;
  }, [files]);

  // 2. Compute deterministic layout with Dagre
  const { positionedNodes } = useMemo(() => {
    // Initial edge list for Dagre (coarse inter-node connections)
    const initialEdges = deriveGraphEdges(
      rawEdges,
      fileToNodeId,
      existingNodeIds,
      effectiveOpenNodeIds
    );
    return computeLayout(foldedNodes, initialEdges, effectiveOpenNodeIds);
  }, [foldedNodes, rawEdges, fileToNodeId, existingNodeIds, effectiveOpenNodeIds]);

  // Derive visible files for open panels (defaults to first 10 files if un-scrolled, or centered around selected file)
  const visibleFilesByFolder = useMemo(() => {
    const map = new Map<string, Set<string>>();
    const VISIBLE_COUNT = 10;

    for (const pn of positionedNodes) {
      if (!pn.isOpen) continue;
      let range = visibleRanges.get(pn.folder);
      if (!range) {
        const selectedIdx = selectedId
          ? pn.files.findIndex((f) => f.path === selectedId)
          : -1;
        if (selectedIdx !== -1) {
          const start = Math.max(
            0,
            Math.min(selectedIdx - 2, pn.files.length - VISIBLE_COUNT)
          );
          range = {
            start,
            end: Math.min(pn.files.length, start + VISIBLE_COUNT),
          };
        } else {
          range = {
            start: 0,
            end: Math.min(pn.files.length, VISIBLE_COUNT),
          };
        }
      }
      const visibleFiles = new Set(
        pn.files.slice(range.start, range.end).map((f) => f.path)
      );
      map.set(pn.folder, visibleFiles);
    }

    return map;
  }, [positionedNodes, visibleRanges, selectedId]);

  // 3. Derive accurate canvas edges (connecting to rows when open, filtered to visible files)
  const graphEdges = useMemo(() => {
    return deriveGraphEdges(
      rawEdges,
      fileToNodeId,
      existingNodeIds,
      effectiveOpenNodeIds,
      visibleFilesByFolder,
      selectedId
    );
  }, [
    rawEdges,
    fileToNodeId,
    existingNodeIds,
    effectiveOpenNodeIds,
    visibleFilesByFolder,
    selectedId,
  ]);

  // 4. Determine connected IDs for dimming when an element is selected
  const connectedIds = useMemo(() => {
    const connected = new Set<string>();

    if (!selectedId) {
      return connected;
    }

    connected.add(selectedId);

    // If a file is selected, its owning folder node is always kept at full strength
    const ownerNodeId = fileToNodeId.get(selectedId);
    if (ownerNodeId) {
      connected.add(ownerNodeId);
    }

    for (const edge of rawEdges) {
      if (!edge.isResolved || !edge.targetFile) continue;
      const sNode = fileToNodeId.get(edge.sourceFile);
      const tNode = fileToNodeId.get(edge.targetFile);

      const match = (a: string | null | undefined, b: string | null | undefined) => {
        if (!a || !b) return false;
        if (a === b) return true;
        return a.replace(/^\/+/g, "") === b.replace(/^\/+/g, "");
      };

      // Node-level selection
      if (selectedId === sNode || (sNode && match(selectedId, sNode))) {
        if (tNode) {
          connected.add(tNode);
          connected.add(edge.targetFile);
        }
      }
      if (selectedId === tNode || (tNode && match(selectedId, tNode))) {
        if (sNode) {
          connected.add(sNode);
          connected.add(edge.sourceFile);
        }
      }

      // File-level selection
      if (selectedId === edge.sourceFile || match(selectedId, edge.sourceFile)) {
        connected.add(edge.targetFile);
        if (sNode) connected.add(sNode);
        if (tNode) connected.add(tNode);
      }
      if (selectedId === edge.targetFile || match(selectedId, edge.targetFile)) {
        connected.add(edge.sourceFile);
        if (sNode) connected.add(sNode);
        if (tNode) connected.add(tNode);
      }
    }

    return connected;
  }, [selectedId, rawEdges, fileToNodeId]);

  // Handlers
  const handleToggleOpen = useCallback(
    (folder: string) => {
      const isCurrentlyOpen = effectiveOpenNodeIds.has(folder);

      if (isCurrentlyOpen) {
        // When closing the folder that owns the currently selected file, clear selection
        if (selectedFileOwner === folder) {
          setInternalSelectedId(null);
          onSelectDetail?.(null);
        }
        setOpenNodeIds((prev) => {
          const next = new Set(prev);
          next.delete(folder);
          return next;
        });
      } else {
        setOpenNodeIds((prev) => {
          const next = new Set(prev);
          next.add(folder);
          return next;
        });

        // Spec: "Refitting on open may only ever zoom out, never in."
        setTimeout(() => {
          const currentZoom = getZoom();
          fitView({
            padding: 0.15,
            maxZoom: currentZoom, // Strictly prevents zooming in
            duration: 300,
          });
        }, 30);
      }
    },
    [effectiveOpenNodeIds, selectedFileOwner, onSelectDetail, fitView, getZoom]
  );

  const handleSelectNode = useCallback(
    (folder: string) => {
      const next = selectedId === folder ? null : folder;
      setInternalSelectedId(next);
      onSelectDetail?.(next ? { type: "node", id: next } : null);
    },
    [onSelectDetail, selectedId]
  );

  const handleSelectFile = useCallback(
    (filePath: string) => {
      const next = selectedId === filePath ? null : filePath;
      setInternalSelectedId(next);
      const file = fileByPath.get(filePath);
      onSelectDetail?.(next ? { type: "file", id: next, file } : null);
    },
    [fileByPath, onSelectDetail, selectedId]
  );

  const handleVisibleRangeChange = useCallback(
    (folder: string, start: number, end: number) => {
      setVisibleRanges((prev) => {
        const current = prev.get(folder);
        if (current && current.start === start && current.end === end) {
          return prev;
        }
        const next = new Map(prev);
        next.set(folder, { start, end });
        return next;
      });
    },
    []
  );

  // 5. Convert to React Flow Nodes
  const rfNodes: Node<FolderNodeData>[] = useMemo(() => {
    return positionedNodes.map((pn) => ({
      id: pn.id,
      type: "folder",
      position: { x: pn.x, y: pn.y },
      zIndex: pn.isOpen ? 20 : 5,
      data: {
        folder: pn.folder,
        label: pn.label,
        files: pn.files,
        fanIn: pn.fanIn,
        fanOut: pn.fanOut,
        isOpen: pn.isOpen,
        actualWidth: pn.actualWidth,
        actualHeight: pn.actualHeight,
        selectedId,
        selectedCategory,
        connectedIds,
        hoveredId,
        visibleFileSet: visibleFilesByFolder.get(pn.folder),
        onToggleOpen: handleToggleOpen,
        onSelectNode: handleSelectNode,
        onSelectFile: handleSelectFile,
        onHover: onHoverId,
        onVisibleRangeChange: handleVisibleRangeChange,
      },
    }));
  }, [
    positionedNodes,
    selectedId,
    selectedCategory,
    connectedIds,
    hoveredId,
    visibleFilesByFolder,
    handleToggleOpen,
    handleSelectNode,
    handleSelectFile,
    onHoverId,
    handleVisibleRangeChange,
  ]);

  // 6. Convert to React Flow Edges with directional coloring
  const rfEdges: Edge[] = useMemo(() => {
    const matchPath = (a: string | null | undefined, b: string | null | undefined): boolean => {
      if (!a || !b) return false;
      if (a === b) return true;
      return a.replace(/^\/+/g, "") === b.replace(/^\/+/g, "");
    };

    return graphEdges.map((ge) => {
      const isOut =
        selectedId !== null &&
        (matchPath(selectedId, ge.sourceNodeId) ||
          matchPath(selectedId, ge.sourceFile) ||
          Boolean(ge.sourceFiles?.some((sf) => matchPath(selectedId, sf))));
      const isIn =
        selectedId !== null &&
        (matchPath(selectedId, ge.targetNodeId) ||
          matchPath(selectedId, ge.targetFile) ||
          Boolean(ge.targetFiles?.some((tf) => matchPath(selectedId, tf))));
      const isHovered =
        hoveredId !== null &&
        (matchPath(hoveredId, ge.sourceNodeId) ||
          matchPath(hoveredId, ge.targetNodeId) ||
          matchPath(hoveredId, ge.sourceFile) ||
          matchPath(hoveredId, ge.targetFile) ||
          Boolean(ge.sourceFiles?.some((sf) => matchPath(hoveredId, sf))) ||
          Boolean(ge.targetFiles?.some((tf) => matchPath(hoveredId, tf))));

      let stroke =
        theme === "dark"
          ? "rgba(161, 161, 170, 0.65)" // Crisp zinc-400 in dark mode
          : "rgba(100, 116, 139, 0.65)"; // Slate-500 in light mode
      let strokeWidth = 1.25;
      let opacity = 0.9;
      let zIndex = 0;

      if (selectedId !== null) {
        if (isOut) {
          // Spec: Outgoing is amber
          stroke = "#f59e0b";
          strokeWidth = isHovered ? 2.5 : 1.75;
          opacity = 1;
          zIndex = isHovered ? 4 : 2;
        } else if (isIn) {
          // Spec: Incoming is green
          stroke = "#10b981";
          strokeWidth = isHovered ? 2.5 : 1.75;
          opacity = 1;
          zIndex = isHovered ? 4 : 2;
        } else if (isHovered) {
          // Unconnected to selection, but connects to hovered element
          stroke = theme === "dark" ? "#38bdf8" : "#0284c7";
          strokeWidth = 2.25;
          opacity = 1;
          zIndex = 3;
        } else {
          // Unconnected edges dimmed when selection is active
          stroke =
            theme === "dark"
              ? "rgba(161, 161, 170, 0.2)"
              : "rgba(100, 116, 139, 0.2)";
          strokeWidth = 1;
          opacity = 0.12;
          zIndex = 0;
        }
      } else if (isHovered) {
        // Hover lighting elevates edge with sky blue
        stroke = theme === "dark" ? "#38bdf8" : "#0284c7";
        strokeWidth = 2.25;
        opacity = 1;
        zIndex = 3;
      } else if (selectedCategory !== null) {
        // Category filter active in resting state (when nothing is selected)
        const sources =
          ge.sourceFiles ?? (ge.sourceFile ? [ge.sourceFile] : []);
        const targets =
          ge.targetFiles ?? (ge.targetFile ? [ge.targetFile] : []);
        const sourceMatches = sources.some((path) => {
          const fileObj = fileByPath.get(path);
          return fileObj ? categorizeFile(fileObj) === selectedCategory : false;
        });
        const targetMatches = targets.some((path) => {
          const fileObj = fileByPath.get(path);
          return fileObj ? categorizeFile(fileObj) === selectedCategory : false;
        });

        // Dim edges that do not connect to any file in the selected category
        if (!sourceMatches && !targetMatches) {
          opacity = 0.1;
          strokeWidth = 1;
        }
      }

      return {
        id: ge.id,
        source: ge.sourceNodeId,
        target: ge.targetNodeId,
        sourceHandle: ge.sourceHandle,
        targetHandle: ge.targetHandle,
        type: "custom",
        interactionWidth: 0,
        focusable: false,
        style: {
          stroke,
          strokeWidth,
          opacity,
          pointerEvents: "none",
        },
        zIndex,
      };
    });
  }, [graphEdges, selectedId, selectedCategory, hoveredId, theme, fileByPath]);

  // Initial fitView on mount
  const initialFitRef = useRef(false);
  useEffect(() => {
    if (!initialFitRef.current && positionedNodes.length > 0) {
      initialFitRef.current = true;
      setTimeout(() => {
        fitView({ padding: 0.1, maxZoom: 1 });
      }, 50);
    }
  }, [positionedNodes, fitView]);

  // Bring node into view when selected from right pane or rail
  useEffect(() => {
    if (!selectedId) return;

    const targetNodeId = fileToNodeId.get(selectedId) ?? selectedId;
    if (!targetNodeId || !existingNodeIds.has(targetNodeId)) return;

    // Bring node into view on canvas without over-zooming
    const timer = setTimeout(() => {
      const currentZoom = getZoom();
      fitView({
        nodes: [{ id: targetNodeId }],
        padding: 0.35,
        maxZoom: Math.min(currentZoom, 1),
        duration: 350,
      });
    }, 60);

    return () => clearTimeout(timer);
  }, [selectedId, fileToNodeId, existingNodeIds, fitView, getZoom]);

  return (
    <div
      className="h-full w-full relative bg-[var(--bg-canvas)]"
      onClick={() => {
        setInternalSelectedId(null);
        if (onSelectDetail) onSelectDetail(null);
      }}
    >
      <ReactFlow
        nodes={rfNodes}
        edges={rfEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        colorMode={theme}
        className="bg-[var(--bg-canvas)]"
        elevateEdgesOnSelect={false}
        fitView
        fitViewOptions={{ padding: 0.1, maxZoom: 1 }}
        minZoom={0.1}
        maxZoom={1.5}
      >
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}

export function GraphCanvas(props: GraphCanvasInnerProps) {
  return (
    <ReactFlowProvider>
      <GraphCanvasInner {...props} />
    </ReactFlowProvider>
  );
}
