/**
 * Section 01: Capabilities architectural SVG schematic.
 *
 * Visualizes a 3-layer orthogonal call-graph projection: entry-point route handlers,
 * intermediate service & domain modules, and leaf utility/database layers with a
 * highlighted traversal path.
 *
 * Strict engineering rules:
 * - 3-layer isometric/orthogonal projection
 * - Bounded cluster hulls with corner coordinates
 * - Varying edge stroke weights (1px, 1.5px, 2px highlight)
 * - Purely token-driven CSS variables, zero color literals
 */

import React from "react";

export function CapabilitiesSvg() {
  return (
    <svg
      viewBox="0 0 640 400"
      className="w-full h-auto max-h-[380px] overflow-visible"
      aria-hidden="true"
      fill="none"
    >
      <defs>
        {/* Background dotted matrix */}
        <pattern
          id="cap-dot-grid"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="8" cy="8" r="0.8" fill="var(--muted-foreground)" opacity="0.3" />
        </pattern>
        {/* Node highlight glow */}
        <radialGradient id="cap-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="var(--border-accent)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--card)" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Grid Canvas */}
      <rect width="640" height="400" fill="url(#cap-dot-grid)" />

      {/* ========================================================
          LAYER BOUNDS & CLUSTERS (3-Layer Hierarchy)
         ======================================================== */}
      {/* Layer 1 Bounding Cage: Entry & Route Handlers */}
      <rect x="40" y="30" width="160" height="340" rx="4" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="4 4" fill="var(--card)" fillOpacity="0.4" />
      <rect x="40" y="30" width="160" height="20" rx="4" fill="var(--secondary)" opacity="0.4" />
      <line x1="40" y1="50" x2="200" y2="50" stroke="var(--border-subtle)" strokeWidth="1" />
      <rect x="52" y="38" width="36" height="4" rx="2" fill="var(--muted-foreground)" opacity="0.7" />

      {/* Layer 2 Bounding Cage: Core Domain & Services */}
      <rect x="240" y="30" width="160" height="340" rx="4" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="4 4" fill="var(--card)" fillOpacity="0.4" />
      <rect x="240" y="30" width="160" height="20" rx="4" fill="var(--secondary)" opacity="0.4" />
      <line x1="240" y1="50" x2="400" y2="50" stroke="var(--border-subtle)" strokeWidth="1" />
      <rect x="252" y="38" width="44" height="4" rx="2" fill="var(--muted-foreground)" opacity="0.7" />

      {/* Layer 3 Bounding Cage: Utilities & Database */}
      <rect x="440" y="30" width="160" height="340" rx="4" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="4 4" fill="var(--card)" fillOpacity="0.4" />
      <rect x="440" y="30" width="160" height="20" rx="4" fill="var(--secondary)" opacity="0.4" />
      <line x1="440" y1="50" x2="600" y2="50" stroke="var(--border-subtle)" strokeWidth="1" />
      <rect x="452" y="38" width="30" height="4" rx="2" fill="var(--muted-foreground)" opacity="0.7" />

      {/* ========================================================
          NODES: LAYER 1 (Routes / Endpoints)
         ======================================================== */}
      {/* Node 1A */}
      <g>
        <rect x="55" y="75" width="130" height="38" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <rect x="65" y="86" width="14" height="14" rx="2" fill="var(--muted)" stroke="var(--border)" strokeWidth="1" />
        <rect x="88" y="87" width="50" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        <rect x="88" y="95" width="28" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />
      </g>

      {/* Node 1B (Active Traversal Origin) */}
      <g>
        <rect x="55" y="145" width="130" height="38" rx="3" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
        <circle cx="72" cy="164" r="5" fill="var(--border-accent)" opacity="0.2" />
        <circle cx="72" cy="164" r="2.5" fill="var(--border-accent)" />
        <rect x="88" y="157" width="60" height="4" rx="2" fill="var(--foreground)" />
        <rect x="88" y="165" width="36" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />
      </g>

      {/* Node 1C */}
      <g>
        <rect x="55" y="215" width="130" height="38" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <rect x="65" y="226" width="14" height="14" rx="2" fill="var(--muted)" stroke="var(--border)" strokeWidth="1" />
        <rect x="88" y="227" width="42" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        <rect x="88" y="235" width="30" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>

      {/* Node 1D */}
      <g>
        <rect x="55" y="285" width="130" height="38" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <circle cx="72" cy="304" r="3" fill="var(--foreground)" opacity="0.5" />
        <rect x="88" y="297" width="46" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        <rect x="88" y="305" width="22" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>

      {/* ========================================================
          NODES: LAYER 2 (Domain Services & Logic)
         ======================================================== */}
      {/* Node 2A */}
      <g>
        <rect x="255" y="95" width="130" height="42" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <circle cx="272" cy="116" r="4" fill="var(--foreground)" opacity="0.4" />
        <rect x="286" y="109" width="56" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        <rect x="286" y="117" width="38" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>

      {/* Node 2B (Active Traversal Center) */}
      <g>
        <circle cx="320" cy="205" r="32" fill="url(#cap-glow)" />
        <rect x="255" y="180" width="130" height="50" rx="3" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="2" />
        <circle cx="274" cy="205" r="5" fill="var(--border-accent)" />
        <rect x="288" y="197" width="68" height="4" rx="2" fill="var(--foreground)" />
        <rect x="288" y="206" width="42" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.7" />
        {/* Metric indicators */}
        <rect x="288" y="214" width="20" height="3" rx="1" fill="var(--border-accent)" opacity="0.8" />
        <rect x="312" y="214" width="16" height="3" rx="1" fill="var(--foreground)" opacity="0.4" />
      </g>

      {/* Node 2C */}
      <g>
        <rect x="255" y="270" width="130" height="42" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <circle cx="272" cy="291" r="4" fill="var(--foreground)" opacity="0.4" />
        <rect x="286" y="284" width="48" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        <rect x="286" y="292" width="32" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>

      {/* ========================================================
          NODES: LAYER 3 (Utilities / Data / Schema)
         ======================================================== */}
      {/* Node 3A */}
      <g>
        <rect x="455" y="85" width="130" height="38" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <circle cx="472" cy="104" r="3" fill="var(--foreground)" opacity="0.5" />
        <rect x="486" y="97" width="46" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        <rect x="486" y="105" width="34" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>

      {/* Node 3B (Active Traversal Sink 1) */}
      <g>
        <rect x="455" y="160" width="130" height="40" rx="3" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
        <circle cx="472" cy="180" r="3.5" fill="var(--border-accent)" />
        <rect x="486" y="173" width="58" height="4" rx="2" fill="var(--foreground)" />
        <rect x="486" y="181" width="30" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />
      </g>

      {/* Node 3C (Active Traversal Sink 2) */}
      <g>
        <rect x="455" y="235" width="130" height="40" rx="3" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
        <circle cx="472" cy="255" r="3.5" fill="var(--border-accent)" />
        <rect x="486" y="248" width="50" height="4" rx="2" fill="var(--foreground)" />
        <rect x="486" y="256" width="40" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />
      </g>

      {/* Node 3D */}
      <g>
        <rect x="455" y="305" width="130" height="38" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <circle cx="472" cy="324" r="3" fill="var(--foreground)" opacity="0.5" />
        <rect x="486" y="317" width="42" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        <rect x="486" y="325" width="26" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>

      {/* ========================================================
          EDGES: Standard vs Highlighted Traversal
         ======================================================== */}
      {/* Secondary Edges (Layer 1 -> Layer 2) */}
      <path d="M 185 94 H 220 V 116 H 255" stroke="var(--border)" strokeWidth="1" opacity="0.5" />
      <path d="M 185 234 H 220 V 291 H 255" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
      <path d="M 185 304 H 230 V 291 H 255" stroke="var(--border)" strokeWidth="1" opacity="0.5" />

      {/* Secondary Edges (Layer 2 -> Layer 3) */}
      <path d="M 385 116 H 420 V 104 H 455" stroke="var(--border)" strokeWidth="1" opacity="0.5" />
      <path d="M 385 291 H 420 V 324 H 455" stroke="var(--border)" strokeWidth="1" opacity="0.5" />

      {/* PRIMARY TRAVERSAL PATH (Highlighted: 1B -> 2B -> 3B & 3C) */}
      <path d="M 185 164 H 220 V 205 H 255" stroke="var(--border-accent)" strokeWidth="2" />
      <circle cx="220" cy="205" r="3" fill="var(--border-accent)" />

      <path d="M 385 200 H 420 V 180 H 455" stroke="var(--border-accent)" strokeWidth="2" />
      <circle cx="420" cy="180" r="3" fill="var(--border-accent)" />

      <path d="M 385 210 H 420 V 255 H 455" stroke="var(--border-accent)" strokeWidth="2" />
      <circle cx="420" cy="255" r="3" fill="var(--border-accent)" />

      {/* Crosshair anchors at column boundaries */}
      <g opacity="0.4">
        <line x1="220" y1="20" x2="220" y2="380" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="2 2" />
        <line x1="420" y1="20" x2="420" y2="380" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="2 2" />
      </g>
    </svg>
  );
}

