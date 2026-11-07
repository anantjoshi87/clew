/**
 * Hero architectural SVG diagram.
 *
 * Visualizes a multi-layer dependency topology: source file cluster on the left,
 * central AST/SCIP resolution matrix in the middle, and resolved dependency subgraph
 * on the right with a highlighted traversal path.
 *
 * Strict engineering rules:
 * - Dotted 16px background matrix layer
 * - High technical density (>40 primitives)
 * - Zero text labels inside nodes (geometric pill bars only)
 * - Purely token-driven CSS variables (no hex/rgb/hsl literals)
 */

import React from "react";

export function HeroSvg() {
  return (
    <svg
      viewBox="0 0 800 280"
      className="w-full h-auto max-h-[300px] overflow-visible"
      aria-hidden="true"
      fill="none"
    >
      <defs>
        {/* Background dotted matrix */}
        <pattern
          id="hero-dot-grid"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="8" cy="8" r="0.8" fill="var(--muted-foreground)" opacity="0.3" />
        </pattern>
        {/* Gradient for subtle node highlights */}
        <linearGradient id="hero-node-glow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="var(--border-accent)" stopOpacity="0.18" />
          <stop offset="100%" stopColor="var(--card)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Background grid canvas */}
      <rect width="800" height="280" fill="url(#hero-dot-grid)" />

      {/* Layer dividing boundary hairlines */}
      <line x1="240" y1="20" x2="240" y2="260" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />
      <line x1="530" y1="20" x2="530" y2="260" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />

      {/* Layer column coordinates */}
      <g opacity="0.6">
        <circle cx="240" cy="20" r="2" fill="var(--muted-foreground)" />
        <circle cx="240" cy="260" r="2" fill="var(--muted-foreground)" />
        <circle cx="530" cy="20" r="2" fill="var(--muted-foreground)" />
        <circle cx="530" cy="260" r="2" fill="var(--muted-foreground)" />
      </g>

      {/* ========================================================
          LEFT: Source Files Cluster (x: 40 - 200)
         ======================================================== */}
      {/* File Node 1 */}
      <g>
        <rect x="50" y="36" width="130" height="36" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <circle cx="64" cy="54" r="3" fill="var(--foreground)" opacity="0.5" />
        <rect x="74" y="50" width="46" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        <rect x="74" y="58" width="28" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>

      {/* File Node 2 (Active in path) */}
      <g>
        <rect x="50" y="88" width="130" height="36" rx="3" fill="url(#hero-node-glow)" stroke="var(--border-accent)" strokeWidth="1.5" />
        <circle cx="64" cy="106" r="3" fill="var(--border-accent)" />
        <rect x="74" y="102" width="60" height="4" rx="2" fill="var(--foreground)" />
        <rect x="74" y="110" width="34" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />
      </g>

      {/* File Node 3 */}
      <g>
        <rect x="50" y="140" width="130" height="36" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <circle cx="64" cy="158" r="3" fill="var(--foreground)" opacity="0.5" />
        <rect x="74" y="154" width="38" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        <rect x="74" y="162" width="52" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>

      {/* File Node 4 */}
      <g>
        <rect x="50" y="192" width="130" height="36" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <circle cx="64" cy="210" r="3" fill="var(--foreground)" opacity="0.5" />
        <rect x="74" y="206" width="50" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        <rect x="74" y="214" width="24" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.5" />
      </g>

      {/* ========================================================
          CONNECTORS: Source to Resolution Matrix
         ======================================================== */}
      {/* Secondary connectors */}
      <path d="M 180 54 H 260 V 90 H 300" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />
      <path d="M 180 158 H 250 V 140 H 300" stroke="var(--border)" strokeWidth="1" opacity="0.6" />
      <path d="M 180 210 H 260 V 170 H 300" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />

      {/* PRIMARY TRAVERSAL CONNECTOR (Highlighted) */}
      <path d="M 180 106 H 300" stroke="var(--border-accent)" strokeWidth="2" />
      <circle cx="240" cy="106" r="3.5" fill="var(--border-accent)" />

      {/* ========================================================
          CENTER: AST / SCIP Resolution Matrix (x: 300 - 470)
         ======================================================== */}
      {/* Outer Matrix Cage */}
      <rect x="300" y="44" width="170" height="176" rx="4" fill="var(--bg-panel)" stroke="var(--border)" strokeWidth="1" />

      {/* Matrix Header Band */}
      <rect x="300" y="44" width="170" height="24" rx="4" fill="var(--secondary)" opacity="0.5" />
      <line x1="300" y1="68" x2="470" y2="68" stroke="var(--border-subtle)" strokeWidth="1" />
      <circle cx="314" cy="56" r="2.5" fill="var(--muted-foreground)" />
      <circle cx="324" cy="56" r="2.5" fill="var(--muted-foreground)" opacity="0.6" />
      <rect x="336" y="54" width="40" height="4" rx="2" fill="var(--muted-foreground)" opacity="0.7" />

      {/* Matrix Horizontal Grid Lines */}
      <line x1="300" y1="104" x2="470" y2="104" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="2 2" opacity="0.7" />
      <line x1="300" y1="140" x2="470" y2="140" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="2 2" opacity="0.7" />
      <line x1="300" y1="176" x2="470" y2="176" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="2 2" opacity="0.7" />

      {/* Matrix Cells / Bus Registers */}
      <rect x="314" y="78" width="60" height="18" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="320" y="85" width="32" height="4" rx="1.5" fill="var(--foreground)" opacity="0.7" />

      <rect x="388" y="78" width="68" height="18" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="394" y="85" width="40" height="4" rx="1.5" fill="var(--foreground)" opacity="0.7" />

      {/* Active Resolution Hub (Highlighted) */}
      <rect x="314" y="114" width="142" height="20" rx="2" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
      <circle cx="325" cy="124" r="3" fill="var(--border-accent)" />
      <rect x="336" y="122" width="70" height="4" rx="2" fill="var(--foreground)" />
      <rect x="414" y="122" width="30" height="4" rx="2" fill="var(--border-accent)" opacity="0.8" />

      <rect x="314" y="150" width="76" height="18" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="320" y="157" width="44" height="4" rx="1.5" fill="var(--foreground)" opacity="0.7" />

      <rect x="402" y="150" width="54" height="18" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="408" y="157" width="28" height="4" rx="1.5" fill="var(--foreground)" opacity="0.7" />

      <rect x="314" y="186" width="142" height="18" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="320" y="193" width="52" height="4" rx="1.5" fill="var(--foreground)" opacity="0.5" />

      {/* ========================================================
          CONNECTORS: Matrix to Resolved Subgraph
         ======================================================== */}
      {/* Inactive outgoing buses */}
      <path d="M 470 87 H 510 V 60 H 570" stroke="var(--border)" strokeWidth="1" opacity="0.6" />
      <path d="M 470 159 H 510 V 190 H 570" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" opacity="0.6" />

      {/* PRIMARY TRAVERSAL CONNECTOR (Highlighted) */}
      <path d="M 470 124 H 570" stroke="var(--border-accent)" strokeWidth="2" />
      <circle cx="530" cy="124" r="3.5" fill="var(--border-accent)" />

      {/* ========================================================
          RIGHT: Resolved Subgraph (x: 570 - 750)
         ======================================================== */}
      {/* Target Node A (Top) */}
      <g>
        <circle cx="610" cy="60" r="14" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <rect x="602" y="58" width="16" height="4" rx="2" fill="var(--foreground)" opacity="0.8" />
        {/* Branch out from Node A */}
        <line x1="624" y1="60" x2="690" y2="40" stroke="var(--border)" strokeWidth="1" strokeDasharray="2 2" />
        <circle cx="704" cy="40" r="10" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <rect x="698" y="39" width="12" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />
      </g>

      {/* Target Node B (Central Primary Target) */}
      <g>
        <circle cx="610" cy="124" r="18" fill="url(#hero-node-glow)" stroke="var(--border-accent)" strokeWidth="2" />
        <rect x="599" y="122" width="22" height="4" rx="2" fill="var(--foreground)" />
        {/* Outgoing Primary Edges */}
        <path d="M 628 124 H 686" stroke="var(--border-accent)" strokeWidth="2" />
        <path d="M 622 136 L 686 190" stroke="var(--border-accent)" strokeWidth="1.5" strokeDasharray="3 3" />
      </g>

      {/* Target Node C (Bottom) */}
      <g>
        <circle cx="610" cy="190" r="14" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <rect x="602" y="188" width="16" height="4" rx="2" fill="var(--foreground)" opacity="0.7" />
      </g>

      {/* Target Leaf Nodes (Deep Graph) */}
      <g>
        {/* Leaf 1 (Highlighted endpoint) */}
        <circle cx="704" cy="124" r="14" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
        <rect x="696" y="122" width="16" height="4" rx="2" fill="var(--border-accent)" />

        {/* Leaf 2 */}
        <circle cx="704" cy="194" r="12" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
        <rect x="697" y="193" width="14" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />

        {/* Inter-leaf edge */}
        <line x1="704" y1="138" x2="704" y2="182" stroke="var(--border)" strokeWidth="1" opacity="0.5" />
      </g>

      {/* Coordinate ticks along bottom */}
      <g opacity="0.5">
        <line x1="50" y1="268" x2="60" y2="268" stroke="var(--muted-foreground)" strokeWidth="1" />
        <line x1="180" y1="268" x2="190" y2="268" stroke="var(--muted-foreground)" strokeWidth="1" />
        <line x1="300" y1="268" x2="310" y2="268" stroke="var(--muted-foreground)" strokeWidth="1" />
        <line x1="470" y1="268" x2="480" y2="268" stroke="var(--muted-foreground)" strokeWidth="1" />
        <line x1="610" y1="268" x2="620" y2="268" stroke="var(--muted-foreground)" strokeWidth="1" />
        <line x1="704" y1="268" x2="714" y2="268" stroke="var(--muted-foreground)" strokeWidth="1" />
      </g>
    </svg>
  );
}

