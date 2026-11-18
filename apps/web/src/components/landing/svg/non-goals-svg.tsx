/**
 * Section 04: Non-Goals Architectural SVG.
 *
 * Visualizes a fortified system boundary box rejecting external noise vectors
 * (arbitrary code execution, hallucinated inferences, ratings, mutations).
 *
 * Strict rules:
 * - Dotted 16px background pattern
 * - Bounded perimeter with corner crosshairs
 * - Deflected external vectors with termination bars
 * - High geometric density (>25 primitives)
 * - Token-driven CSS variables only
 */

import React from "react";

export function NonGoalsSvg() {
  return (
    <svg viewBox="0 0 360 220" className="w-full h-auto max-h-[220px]" aria-hidden="true" fill="none">
      <defs>
        <pattern id="non-goals-grid" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="8" cy="8" r="0.75" fill="var(--muted-foreground)" opacity="0.3" />
        </pattern>
      </defs>

      <rect width="360" height="220" fill="url(#non-goals-grid)" />

      {/* Internal Protected Core System Box */}
      <rect x="110" y="45" width="140" height="130" rx="4" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />

      {/* Header bar of Protected Core */}
      <rect x="110" y="45" width="140" height="22" rx="4" fill="var(--secondary)" opacity="0.6" />
      <line x1="110" y1="67" x2="250" y2="67" stroke="var(--border-subtle)" strokeWidth="1" />
      <circle cx="122" cy="56" r="2.5" fill="var(--border-accent)" />
      <rect x="130" y="54" width="48" height="4" rx="2" fill="var(--foreground)" />

      {/* Core Graph Nodes inside Protected Perimeter */}
      <circle cx="145" cy="100" r="10" fill="var(--secondary)" stroke="var(--border)" strokeWidth="1" />
      <rect x="140" y="99" width="10" height="2" rx="1" fill="var(--foreground)" opacity="0.8" />

      <circle cx="215" cy="100" r="10" fill="var(--secondary)" stroke="var(--border)" strokeWidth="1" />
      <rect x="210" y="99" width="10" height="2" rx="1" fill="var(--foreground)" opacity="0.8" />

      <circle cx="180" cy="140" r="12" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
      <circle cx="180" cy="140" r="3.5" fill="var(--border-accent)" />

      {/* Verified Internal Connections */}
      <line x1="155" y1="100" x2="205" y2="100" stroke="var(--border)" strokeWidth="1" />
      <line x1="152" y1="107" x2="173" y2="131" stroke="var(--border-accent)" strokeWidth="1.5" />
      <line x1="208" y1="107" x2="187" y2="131" stroke="var(--border-accent)" strokeWidth="1.5" />

      {/* Perimeter Boundary Corner Crosshairs */}
      <path d="M 104 45 H 100 V 41" stroke="var(--muted-foreground)" strokeWidth="1" />
      <path d="M 256 45 H 260 V 41" stroke="var(--muted-foreground)" strokeWidth="1" />
      <path d="M 104 175 H 100 V 179" stroke="var(--muted-foreground)" strokeWidth="1" />
      <path d="M 256 175 H 260 V 179" stroke="var(--muted-foreground)" strokeWidth="1" />

      {/* ========================================================
          DEFLECTED EXTERNAL NOISE VECTORS
         ======================================================== */}
      {/* External Vector 1: Approaching from Top-Left, Deflected */}
      <path d="M 35 25 L 85 45" stroke="var(--destructive)" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.8" />
      <line x1="85" y1="41" x2="85" y2="49" stroke="var(--destructive)" strokeWidth="2" />
      <path d="M 85 45 L 60 70" stroke="var(--destructive)" strokeWidth="1" opacity="0.5" />

      {/* External Vector 2: Approaching from Left Mid, Blocked */}
      <line x1="30" y1="110" x2="95" y2="110" stroke="var(--destructive)" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.8" />
      <line x1="95" y1="104" x2="95" y2="116" stroke="var(--destructive)" strokeWidth="2" />
      <circle cx="95" cy="110" r="2" fill="var(--destructive)" />

      {/* External Vector 3: Approaching from Bottom-Left, Deflected */}
      <path d="M 40 195 L 90 165" stroke="var(--destructive)" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.8" />
      <line x1="90" y1="161" x2="90" y2="169" stroke="var(--destructive)" strokeWidth="2" />
      <path d="M 90 165 L 65 140" stroke="var(--destructive)" strokeWidth="1" opacity="0.5" />

      {/* External Vector 4: Approaching from Right, Blocked */}
      <line x1="330" y1="90" x2="265" y2="90" stroke="var(--destructive)" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.8" />
      <line x1="265" y1="84" x2="265" y2="96" stroke="var(--destructive)" strokeWidth="2" />

      {/* External Vector 5: Approaching from Bottom-Right, Deflected */}
      <path d="M 320 195 L 270 165" stroke="var(--destructive)" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.8" />
      <line x1="270" y1="161" x2="270" y2="169" stroke="var(--destructive)" strokeWidth="2" />
      <path d="M 270 165 L 295 140" stroke="var(--destructive)" strokeWidth="1" opacity="0.5" />

      {/* Boundary Hash Ticks on Outer Bounds */}
      <line x1="110" y1="85" x2="105" y2="85" stroke="var(--border)" strokeWidth="1" />
      <line x1="110" y1="135" x2="105" y2="135" stroke="var(--border)" strokeWidth="1" />
      <line x1="250" y1="135" x2="255" y2="135" stroke="var(--border)" strokeWidth="1" />
    </svg>
  );
}

