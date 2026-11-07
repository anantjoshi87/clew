/**
 * Schematic Frame container for technical SVG diagrams.
 *
 * Enforces visual hierarchy: 1px subtle hairline border, secondary surface background,
 * corner architectural crosshair markers (+), and 24px-32px internal padding.
 */

import React, { type ReactNode } from "react";

interface SchematicFrameProps {
  children: ReactNode;
  className?: string;
  headerLabel?: string;
}

export function SchematicFrame({
  children,
  className = "",
  headerLabel,
}: SchematicFrameProps) {
  return (
    <div
      className={`relative rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] p-6 sm:p-8 ${className}`}
    >
      {/* Architectural corner crosshairs */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1.5 -left-1.5 font-mono text-[10px] leading-none text-muted-foreground select-none"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1.5 -right-1.5 font-mono text-[10px] leading-none text-muted-foreground select-none"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1.5 -left-1.5 font-mono text-[10px] leading-none text-muted-foreground select-none"
      >
        +
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1.5 -right-1.5 font-mono text-[10px] leading-none text-muted-foreground select-none"
      >
        +
      </span>

      {headerLabel && (
        <div className="mb-4 flex items-center justify-between border-b border-[var(--border-subtle)] pb-2 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
          <span>{headerLabel}</span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-foreground opacity-60" />
            <span>SYS_VIEW</span>
          </span>
        </div>
      )}

      {children}
    </div>
  );
}

