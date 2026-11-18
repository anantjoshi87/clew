/**
 * Section 02: Pipeline Stage SVGs.
 *
 * Four bespoke 120px-tall architectural SVG diagrams:
 * - Stage 1: Abstract Syntax Tree branching from root token into hierarchical leaf nodes
 * - Stage 2: Cross-file reference bridges linking isolated document blocks via precise anchor points
 * - Stage 3: Property graph cluster with directed edges and centrality rings
 * - Stage 4: Deterministic traversal path across graph feeding into a structured document block
 *
 * Strict rules:
 * - 120px height, viewBox="0 0 240 120"
 * - High geometric density (>25 primitives each)
 * - Dotted 16px background pattern
 * - Token-driven CSS variables only (zero hex/rgb/hsl literals)
 */

import React from "react";

/** Stage 1: Tree-sitter AST */
export function PipelineAstSvg() {
  return (
    <svg viewBox="0 0 240 120" className="w-full h-[120px]" aria-hidden="true" fill="none">
      <defs>
        <pattern id="ast-grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="0.75" fill="var(--muted-foreground)" opacity="0.3" />
        </pattern>
      </defs>

      <rect width="240" height="120" fill="url(#ast-grid)" />

      {/* Root Node */}
      <rect x="95" y="10" width="50" height="18" rx="2" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
      <rect x="105" y="17" width="30" height="4" rx="2" fill="var(--foreground)" />

      {/* Branch Lines from Root to Mid Layer */}
      <path d="M 120 28 V 40 H 50 V 48" stroke="var(--border)" strokeWidth="1.5" />
      <path d="M 120 28 V 48" stroke="var(--border-accent)" strokeWidth="1.5" />
      <path d="M 120 28 V 40 H 190 V 48" stroke="var(--border)" strokeWidth="1.5" />

      {/* Mid Layer Nodes */}
      <rect x="25" y="48" width="50" height="16" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="33" y="54" width="28" height="4" rx="2" fill="var(--muted-foreground)" opacity="0.8" />

      <rect x="95" y="48" width="50" height="16" rx="2" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
      <rect x="103" y="54" width="34" height="4" rx="2" fill="var(--foreground)" />

      <rect x="165" y="48" width="50" height="16" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="173" y="54" width="26" height="4" rx="2" fill="var(--muted-foreground)" opacity="0.8" />

      {/* Branch Lines from Mid to Leaf Layer */}
      <path d="M 50 64 V 74 H 24 V 82" stroke="var(--border)" strokeWidth="1" strokeDasharray="2 2" />
      <path d="M 50 64 V 74 H 68 V 82" stroke="var(--border)" strokeWidth="1" strokeDasharray="2 2" />

      <path d="M 120 64 V 74 H 92 V 82" stroke="var(--border)" strokeWidth="1" />
      <path d="M 120 64 V 74 H 144 V 82" stroke="var(--border-accent)" strokeWidth="1.5" />

      <path d="M 190 64 V 74 H 172 V 82" stroke="var(--border)" strokeWidth="1" strokeDasharray="2 2" />
      <path d="M 190 64 V 74 H 212 V 82" stroke="var(--border)" strokeWidth="1" strokeDasharray="2 2" />

      {/* Leaf Nodes */}
      <rect x="10" y="82" width="28" height="14" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="14" y="87" width="16" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />

      <rect x="54" y="82" width="28" height="14" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="58" y="87" width="18" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />

      <rect x="78" y="82" width="30" height="14" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="83" y="87" width="18" height="3" rx="1.5" fill="var(--foreground)" opacity="0.6" />

      <rect x="130" y="82" width="34" height="16" rx="2" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
      <rect x="135" y="88" width="22" height="4" rx="2" fill="var(--border-accent)" />

      <rect x="160" y="82" width="26" height="14" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="164" y="87" width="16" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />

      <rect x="200" y="82" width="28" height="14" rx="2" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="204" y="87" width="18" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.6" />

      {/* Hierarchy Tick Indicators */}
      <circle cx="120" cy="40" r="2" fill="var(--foreground)" />
      <circle cx="120" cy="74" r="2" fill="var(--border-accent)" />
    </svg>
  );
}

/** Stage 2: SCIP Index Resolution */
export function PipelineScipSvg() {
  return (
    <svg viewBox="0 0 240 120" className="w-full h-[120px]" aria-hidden="true" fill="none">
      <defs>
        <pattern id="scip-grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="0.75" fill="var(--muted-foreground)" opacity="0.3" />
        </pattern>
      </defs>

      <rect width="240" height="120" fill="url(#scip-grid)" />

      {/* Document Block A (Left) */}
      <rect x="20" y="18" width="70" height="84" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <line x1="20" y1="32" x2="90" y2="32" stroke="var(--border-subtle)" strokeWidth="1" />
      <circle cx="28" cy="25" r="2" fill="var(--muted-foreground)" />
      <rect x="36" y="23" width="24" height="4" rx="1" fill="var(--muted-foreground)" opacity="0.7" />

      <rect x="28" y="42" width="34" height="3" rx="1" fill="var(--foreground)" opacity="0.7" />
      <rect x="28" y="50" width="48" height="3" rx="1" fill="var(--foreground)" opacity="0.5" />
      {/* Anchor point 1 */}
      <rect x="28" y="60" width="40" height="6" rx="2" fill="var(--secondary)" stroke="var(--border-accent)" strokeWidth="1" />
      <rect x="32" y="62" width="24" height="2" rx="1" fill="var(--border-accent)" />
      <circle cx="90" cy="63" r="3" fill="var(--border-accent)" />

      <rect x="28" y="74" width="46" height="3" rx="1" fill="var(--foreground)" opacity="0.5" />
      <rect x="28" y="82" width="30" height="3" rx="1" fill="var(--foreground)" opacity="0.4" />

      {/* Bridge Lines with Offset Orthogonal Routing */}
      <path d="M 90 63 H 115 V 45 H 150" stroke="var(--border-accent)" strokeWidth="1.5" />
      <path d="M 90 63 H 115 V 75 H 150" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" opacity="0.7" />

      {/* Cross-Reference Anchor Pins */}
      <circle cx="115" cy="45" r="2" fill="var(--border-accent)" />
      <circle cx="115" cy="75" r="2" fill="var(--muted-foreground)" />

      {/* Document Block B (Right) */}
      <rect x="150" y="18" width="70" height="84" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <line x1="150" y1="32" x2="220" y2="32" stroke="var(--border-subtle)" strokeWidth="1" />
      <circle cx="158" cy="25" r="2" fill="var(--muted-foreground)" />
      <rect x="166" y="23" width="24" height="4" rx="1" fill="var(--muted-foreground)" opacity="0.7" />

      {/* Resolved Symbol Anchor in Block B */}
      <circle cx="150" cy="45" r="3" fill="var(--border-accent)" />
      <rect x="158" y="42" width="44" height="6" rx="2" fill="var(--secondary)" stroke="var(--border-accent)" strokeWidth="1" />
      <rect x="162" y="44" width="26" height="2" rx="1" fill="var(--border-accent)" />

      <rect x="158" y="56" width="38" height="3" rx="1" fill="var(--foreground)" opacity="0.6" />
      {/* Secondary Target Anchor */}
      <circle cx="150" cy="75" r="2.5" fill="var(--muted-foreground)" />
      <rect x="158" y="73" width="36" height="5" rx="1.5" fill="var(--muted)" stroke="var(--border)" strokeWidth="1" />
      <rect x="158" y="85" width="48" height="3" rx="1" fill="var(--foreground)" opacity="0.4" />
    </svg>
  );
}

/** Stage 3: Neo4j Graph Construction */
export function PipelineGraphSvg() {
  return (
    <svg viewBox="0 0 240 120" className="w-full h-[120px]" aria-hidden="true" fill="none">
      <defs>
        <pattern id="graph-grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="0.75" fill="var(--muted-foreground)" opacity="0.3" />
        </pattern>
      </defs>

      <rect width="240" height="120" fill="url(#graph-grid)" />

      {/* Centrality Concentric Rings */}
      <circle cx="120" cy="60" r="46" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
      <circle cx="120" cy="60" r="26" stroke="var(--border-subtle)" strokeWidth="1" strokeDasharray="2 2" opacity="0.7" />

      {/* Primary Edges */}
      <line x1="120" y1="60" x2="68" y2="40" stroke="var(--border)" strokeWidth="1" />
      <line x1="120" y1="60" x2="72" y2="85" stroke="var(--border)" strokeWidth="1" strokeDasharray="2 2" />
      <line x1="120" y1="60" x2="170" y2="38" stroke="var(--border-accent)" strokeWidth="2" />
      <line x1="120" y1="60" x2="168" y2="82" stroke="var(--border)" strokeWidth="1" />
      <line x1="170" y1="38" x2="204" y2="60" stroke="var(--border-accent)" strokeWidth="1.5" />
      <line x1="168" y1="82" x2="204" y2="60" stroke="var(--border)" strokeWidth="1" strokeDasharray="2 2" />
      <line x1="68" y1="40" x2="36" y2="60" stroke="var(--border)" strokeWidth="1" />
      <line x1="72" y1="85" x2="36" y2="60" stroke="var(--border)" strokeWidth="1" />

      {/* Outer Peripheral Nodes */}
      <circle cx="36" cy="60" r="7" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="33" y="59" width="6" height="2" rx="1" fill="var(--muted-foreground)" />

      <circle cx="68" cy="40" r="9" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="64" y="39" width="8" height="2" rx="1" fill="var(--foreground)" opacity="0.7" />

      <circle cx="72" cy="85" r="8" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="68" y="84" width="8" height="2" rx="1" fill="var(--muted-foreground)" opacity="0.7" />

      {/* Right Cluster Nodes */}
      <circle cx="170" cy="38" r="11" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
      <rect x="165" y="37" width="10" height="2" rx="1" fill="var(--border-accent)" />

      <circle cx="168" cy="82" r="9" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <rect x="164" y="81" width="8" height="2" rx="1" fill="var(--muted-foreground)" opacity="0.7" />

      <circle cx="204" cy="60" r="9" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1" />
      <rect x="200" y="59" width="8" height="2" rx="1" fill="var(--border-accent)" />

      {/* Central Hub Node (Highest Degree) */}
      <circle cx="120" cy="60" r="15" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="2" />
      <circle cx="120" cy="60" r="4" fill="var(--border-accent)" />
    </svg>
  );
}

/** Stage 4: LLM Summarization & Trace */
export function PipelineTraceSvg() {
  return (
    <svg viewBox="0 0 240 120" className="w-full h-[120px]" aria-hidden="true" fill="none">
      <defs>
        <pattern id="trace-grid" width="12" height="12" patternUnits="userSpaceOnUse">
          <circle cx="6" cy="6" r="0.75" fill="var(--muted-foreground)" opacity="0.3" />
        </pattern>
      </defs>

      <rect width="240" height="120" fill="url(#trace-grid)" />

      {/* Stepped Traversal Path on Left */}
      <path d="M 22 25 H 55 V 60 H 90 V 95 H 125" stroke="var(--border-accent)" strokeWidth="2" />

      {/* Traversal Checkpoint Nodes */}
      <circle cx="22" cy="25" r="4" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
      <circle cx="55" cy="60" r="5" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
      <circle cx="55" cy="60" r="2" fill="var(--border-accent)" />
      <circle cx="90" cy="60" r="4" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />
      <circle cx="125" cy="95" r="4" fill="var(--card)" stroke="var(--border-accent)" strokeWidth="1.5" />

      {/* Secondary Untraveled Branch (Rejected) */}
      <path d="M 55 60 H 80 V 30 H 105" stroke="var(--border)" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />
      <circle cx="105" cy="30" r="3" fill="var(--muted)" stroke="var(--border)" strokeWidth="1" opacity="0.6" />

      {/* Connector into Structured Document Container */}
      <path d="M 125 95 H 145 V 60 H 155" stroke="var(--border-accent)" strokeWidth="1.5" />
      <circle cx="145" cy="60" r="2" fill="var(--border-accent)" />

      {/* Structured Document Block (Right) */}
      <rect x="155" y="18" width="68" height="84" rx="3" fill="var(--card)" stroke="var(--border)" strokeWidth="1" />
      <line x1="155" y1="32" x2="223" y2="32" stroke="var(--border-subtle)" strokeWidth="1" />
      <circle cx="163" cy="25" r="2" fill="var(--border-accent)" />
      <rect x="170" y="23" width="28" height="4" rx="1" fill="var(--foreground)" />

      {/* Structured Answer Lines */}
      <rect x="163" y="40" width="50" height="3" rx="1.5" fill="var(--foreground)" opacity="0.8" />
      <rect x="163" y="48" width="38" height="3" rx="1.5" fill="var(--foreground)" opacity="0.8" />
      {/* Code badge in explanation */}
      <rect x="163" y="58" width="46" height="8" rx="2" fill="var(--secondary)" stroke="var(--border-accent)" strokeWidth="1" />
      <rect x="167" y="61" width="30" height="2" rx="1" fill="var(--border-accent)" />

      <rect x="163" y="74" width="48" height="3" rx="1.5" fill="var(--foreground)" opacity="0.6" />
      <rect x="163" y="82" width="32" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.5" />
      <rect x="163" y="90" width="20" height="3" rx="1.5" fill="var(--muted-foreground)" opacity="0.4" />
    </svg>
  );
}

