/**
 * Routes Table component.
 *
 * Implements Phase 8 specification:
 *   - Shows exact extracted routes with methods and full patterns.
 *   - Dense developer tool layout: small type, tight spacing, monospace paths.
 *   - Clicking any route selects that file on the map and right pane.
 *   - Bidirectional hover highlighting with canvas.
 *   - Empty table rendered when a repository matches no adapter or defines no routes.
 */

"use client";

import React, { useState, useMemo } from "react";
import type { ParsedRoute } from "../../../parser/types";
import { Search } from "lucide-react";

interface RoutesTableProps {
  routes: ParsedRoute[];
  hoveredId?: string | null;
  selectedId?: string | null;
  onSelectFile: (filePath: string) => void;
  onHoverId: (id: string | null) => void;
}

const METHOD_STYLES: Record<string, string> = {
  GET: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/30",
  POST: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
  PUT: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30",
  DELETE: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/30",
  PATCH: "text-purple-600 dark:text-purple-400 bg-purple-500/10 border-purple-500/30",
  OPTIONS: "text-zinc-600 dark:text-zinc-400 bg-zinc-500/10 border-zinc-500/30",
  HEAD: "text-zinc-600 dark:text-zinc-400 bg-zinc-500/10 border-zinc-500/30",
  ALL: "text-indigo-600 dark:text-indigo-400 bg-indigo-500/10 border-indigo-500/30",
};

export function RoutesTable({
  routes,
  hoveredId = null,
  selectedId = null,
  onSelectFile,
  onHoverId,
}: RoutesTableProps) {
  const [filterQuery, setFilterQuery] = useState("");

  const filteredRoutes = useMemo(() => {
    if (!filterQuery.trim()) return routes;
    const query = filterQuery.toLowerCase().trim();
    return routes.filter(
      (r) =>
        r.path.toLowerCase().includes(query) ||
        r.method.toLowerCase().includes(query) ||
        r.sourceFile.toLowerCase().includes(query)
    );
  }, [routes, filterQuery]);

  return (
    <div className="space-y-2 rounded border border-border bg-card p-2 text-foreground">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border pb-1.5">
        <div className="flex items-center gap-1.5">
          <span className="font-mono text-xs font-semibold text-foreground">
            Routes
          </span>
          <span className="font-mono text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
            {routes.length}
          </span>
        </div>
        <span className="font-mono text-[10px] text-muted-foreground">
          Exact patterns
        </span>
      </div>

      {/* Filter input if more than 6 routes */}
      {routes.length > 6 && (
        <div className="relative flex items-center">
          <Search className="absolute left-2 h-3 w-3 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter routes (path, method, file)..."
            className="w-full rounded border border-border bg-muted/30 py-1 pl-7 pr-2 font-mono text-[11px] text-foreground placeholder:text-muted-foreground/60 focus:outline-hidden focus:ring-1 focus:ring-blue-500"
          />
        </div>
      )}

      {/* Routes list or empty state */}
      {routes.length === 0 ? (
        <div className="rounded border border-dashed border-border/80 bg-muted/10 py-3 px-2 text-center">
          <p className="font-mono text-[11px] text-muted-foreground">
            No routes detected
          </p>
          <p className="font-mono text-[10px] text-muted-foreground/75 mt-0.5">
            Routes are exact or absent.
          </p>
        </div>
      ) : filteredRoutes.length === 0 ? (
        <p className="font-mono text-[11px] text-muted-foreground italic py-2 text-center">
          No matching routes
        </p>
      ) : (
        <div className="space-y-1 max-h-60 overflow-y-auto pr-0.5">
          {filteredRoutes.map((route, idx) => {
            const isHovered =
              hoveredId !== null &&
              (hoveredId === route.sourceFile ||
                route.sourceFile.replace(/^\/+/g, "") === hoveredId.replace(/^\/+/g, ""));
            const isSelected =
              selectedId !== null &&
              (selectedId === route.sourceFile ||
                route.sourceFile.replace(/^\/+/g, "") === selectedId.replace(/^\/+/g, ""));
            const methodStyle =
              METHOD_STYLES[route.method] ??
              "text-zinc-600 dark:text-zinc-400 bg-zinc-500/10 border-zinc-500/30";
            const fileName = route.sourceFile.split("/").pop() ?? route.sourceFile;

            return (
              <div
                key={`${route.method}-${route.path}-${route.sourceFile}-${idx}`}
                onClick={() => {
                  onHoverId(null);
                  onSelectFile(route.sourceFile);
                }}
                onMouseEnter={() => onHoverId(route.sourceFile)}
                onMouseLeave={() => onHoverId(null)}
                className={`group flex items-center justify-between gap-1.5 rounded px-2 py-1 text-xs cursor-pointer border transition-colors ${
                  isSelected
                    ? "bg-blue-500/15 border-blue-500/40 text-blue-600 dark:text-blue-400 font-medium"
                    : isHovered
                      ? "bg-sky-500/10 border-sky-500/30 text-sky-600 dark:text-sky-400 font-medium"
                      : "border-transparent bg-muted/20 hover:bg-muted/60 text-foreground"
                }`}
                title={`Open ${route.sourceFile} (${route.method} ${route.path})`}
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span
                    className={`font-mono text-[10px] font-semibold px-1 py-0.2 rounded border shrink-0 ${methodStyle}`}
                  >
                    {route.method}
                  </span>
                  <span className="font-mono text-[11px] font-medium truncate">
                    {route.path}
                  </span>
                </div>

                <span
                  className="font-mono text-[10px] text-muted-foreground shrink-0 truncate max-w-[90px] group-hover:text-foreground group-hover:underline"
                  title={route.sourceFile}
                >
                  {fileName}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
