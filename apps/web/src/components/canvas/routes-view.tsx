/**
 * Full-width Routes view for the center canvas workspace.
 *
 * Implements the exact layout from the reference design:
 *   - Subtitle: "Listed only where the method and the full path are both written in the code."
 *   - Three clean columns: Method | Pattern | Declared in
 *   - Monospace typography for paths and declaration lines
 *   - Dense developer tool aesthetic with subtle row hover & selection states
 */

"use client";

import React, { useState, useMemo } from "react";
import type { ParsedRoute } from "../../../parser/types";

interface RoutesViewProps {
  routes: ParsedRoute[];
  selectedFile?: string | null;
  onSelectFile: (filePath: string) => void;
  onSwitchToMap?: () => void;
}

export function RoutesView({
  routes,
  selectedFile = null,
  onSelectFile,
  onSwitchToMap,
}: RoutesViewProps) {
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
    <div className="flex h-full w-full flex-col bg-[var(--bg-canvas)] text-foreground overflow-hidden select-none">
      {/* Subtitle description */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-3 bg-[var(--bg-canvas)]">
        <p className="text-xs text-muted-foreground font-normal">
          Listed only where the method and the full path are both written in the code.
        </p>
        {routes.length > 8 && (
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Filter routes..."
            className="rounded border border-[var(--border-subtle)] bg-[var(--bg-panel)] px-2.5 py-1 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-blue-500 w-56"
          />
        )}
      </div>

      {/* Routes Table */}
      <div className="flex-1 overflow-auto">
        <table className="w-full border-collapse text-left font-mono text-xs">
          <thead>
            <tr className="border-b border-[var(--border-subtle)] text-muted-foreground font-normal">
              <th className="py-2.5 px-6 font-normal w-28">Method</th>
              <th className="py-2.5 px-6 font-normal w-72">Pattern</th>
              <th className="py-2.5 px-6 font-normal">Declared in</th>
            </tr>
          </thead>
          <tbody>
            {filteredRoutes.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-8 text-center text-xs text-muted-foreground">
                  {routes.length === 0
                    ? "No exact API routes detected in this codebase."
                    : "No matching routes found."}
                </td>
              </tr>
            ) : (
              filteredRoutes.map((route, idx) => {
                const isSelected = selectedFile === route.sourceFile;
                const declarationText = route.line
                  ? `${route.sourceFile}:${route.line}`
                  : route.sourceFile;

                return (
                  <tr
                    key={`${route.method}-${route.path}-${route.sourceFile}-${idx}`}
                    onClick={() => {
                      onSelectFile(route.sourceFile);
                      if (onSwitchToMap) {
                        onSwitchToMap();
                      }
                    }}
                    className={`cursor-pointer border-b border-[var(--border-subtle)]/40 transition-colors ${
                      isSelected
                        ? "bg-[var(--bg-selection)] text-foreground font-medium"
                        : "hover:bg-[var(--bg-panel)]/60 text-muted-foreground hover:text-foreground"
                    }`}
                    title={`Click to inspect ${route.sourceFile} on map`}
                  >
                    <td className="py-2 px-6 font-semibold text-foreground">
                      {route.method}
                    </td>
                    <td className="py-2 px-6 text-foreground">
                      {route.path}
                    </td>
                    <td className="py-2 px-6 text-muted-foreground hover:text-foreground">
                      {declarationText}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
