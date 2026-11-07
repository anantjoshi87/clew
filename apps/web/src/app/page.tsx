/**
 * Landing Page for Clew.
 *
 * Implements Phase 13 specification:
 * - Exposed Architectural Grid with continuous 1140px vertical spine rails
 * - Strict section index badges (01 // CAPABILITIES, 02 // PIPELINE, 03 // ECOSYSTEM, 04 // NON-GOALS)
 * - Schematic Frames for all SVG diagrams with corner crosshair markers
 * - Purely token-driven CSS variables, zero color literals
 * - Single source of truth for external links (GITHUB_URL, LINKEDIN_URL, AUTHOR_NAME)
 */

import React from "react";
import { auth } from "@clerk/nextjs/server";
import { LandingHeader } from "@/components/landing/landing-header";
import { LandingFooter } from "@/components/landing/landing-footer";
import { HeroConsole } from "@/components/landing/hero-console";
import { SchematicFrame } from "@/components/landing/schematic-frame";
import { HeroSvg } from "@/components/landing/hero-svg";
import { CapabilitiesSvg } from "@/components/landing/capabilities-svg";
import {
  PipelineAstSvg,
  PipelineScipSvg,
  PipelineGraphSvg,
  PipelineTraceSvg,
} from "@/components/landing/pipeline-svgs";
import { NonGoalsSvg } from "@/components/landing/non-goals-svg";

export const metadata = {
  title: "Clew — Architectural Dependency Maps for Codebases",
  description:
    "Clew parses public TypeScript and JavaScript repositories into exact dependency graphs using Tree-sitter AST and SCIP symbol indices. Explanations trace grounded code facts with no LLM hallucinations.",
};

export const instant = false;

export default async function LandingPage() {
  const { userId } = await auth();
  const isSignedIn = Boolean(userId);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground antialiased selection:bg-[var(--bg-selection)]">
      {/* 1. Sticky Header */}
      <LandingHeader initialIsSignedIn={isSignedIn} />

      {/* 2. Main Landmark */}
      <main id="main-content" className="w-full flex-1">
        {/* Continuous 1140px Structural Spine Rail */}
        <div className="mx-auto max-w-[1140px] border-x border-[var(--border-subtle)] px-6">
          {/* ========================================================
              HERO SECTION (min-height: 78vh)
             ======================================================== */}
          <section className="relative flex min-h-[78vh] flex-col justify-center py-16 md:py-24">
            {/* Top Coordinate Pill */}
            <div className="mb-6">
              <span className="inline-block rounded border border-border/80 bg-secondary/50 px-2.5 py-1 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                STATIC ANALYSIS // KNOWLEDGE GRAPH // AGENT TRACE
              </span>
            </div>

            {/* Hero Heading (Tight clamp, max 14 words) */}
            <h1 className="mb-4 text-[clamp(2.5rem,5vw,4rem)] font-semibold leading-[1.06] tracking-[-0.035em] text-foreground">
              Dependency maps for codebases nobody has read.
            </h1>

            {/* Lead Paragraph (48ch max measure) */}
            <p className="mb-8 max-w-[48ch] text-sm leading-relaxed text-muted-foreground md:text-base">
              Clew parses TypeScript and JavaScript repositories into exact dependency graphs
              using ts-morph AST. Explanations trace grounded code
              facts with zero LLM speculation.
            </p>

            {/* Hero Command Dock Console */}
            {!isSignedIn && <HeroConsole />}

            {/* Hero Schematic Frame */}
            <SchematicFrame
              headerLabel="MULTI-LAYER DEPENDENCY TOPOLOGY // RESOLUTION MATRIX"
              className={isSignedIn ? "mt-4" : "mt-12"}
            >
              <HeroSvg />
            </SchematicFrame>
          </section>

          {/* ========================================================
              SECTION 01: CAPABILITIES (8rem vertical padding)
             ======================================================== */}
          <section className="relative border-t border-[var(--border-subtle)] py-28 lg:py-32">
            <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-20">
              {/* Left Column (5fr) */}
              <div className="lg:col-span-5">
                <span className="mb-6 block font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
                  01 // CAPABILITIES
                </span>

                <h2 className="mb-4 text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-foreground">
                  Structural clarity from verified code imports.
                </h2>

                <p className="mb-8 max-w-[46ch] text-sm leading-relaxed text-muted-foreground">
                  Everything displayed on screen comes from real filesystem parsing. Edges
                  exist only when an import resolves to a real target file.
                </p>

                {/* Vertical Stack of 3 Bordered Specification Rows */}
                <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                  {/* Row 1 */}
                  <div className="py-4">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">01.</span>
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                        Structural Graph Exploration
                      </h3>
                    </div>
                    <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground">
                      Every edge is verified by resolving import and export specifiers against
                      the filesystem tree. Unresolved imports are reported with explicit parser diagnostics.
                    </p>
                  </div>

                  {/* Row 2 */}
                  <div className="py-4">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">02.</span>
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                        Cross-File Symbol Resolution
                      </h3>
                    </div>
                    <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground">
                      Extracts definitions, usages, and re-export chains across module boundaries
                      without requiring compiler builds or running untrusted scripts.
                    </p>
                  </div>

                  {/* Row 3 */}
                  <div className="py-4">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-foreground">03.</span>
                      <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                        Traced Agentic Explanations
                      </h3>
                    </div>
                    <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground">
                      The LangGraph query agent traverses grounded database relations using
                      deterministic tools, strictly refusing speculative guesses or code reviews.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column (7fr): Schematic Frame */}
              <div className="lg:col-span-7">
                <SchematicFrame headerLabel="3-LAYER CALL-GRAPH PROJECTION // SYMBOL RESOLUTION">
                  <CapabilitiesSvg />
                </SchematicFrame>
              </div>
            </div>
          </section>

          {/* ========================================================
              SECTION 02: PIPELINE (8rem vertical padding)
             ======================================================== */}
          <section className="relative border-t border-[var(--border-subtle)] py-28 lg:py-32">
            {/* Section Header (64ch max measure) */}
            <div className="mb-12">
              <span className="mb-6 block font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
                02 // PIPELINE
              </span>

              <h2 className="mb-4 text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-foreground">
                Deterministic ingestion and analysis pipeline.
              </h2>

              <p className="max-w-[64ch] text-sm leading-relaxed text-muted-foreground">
                Repositories progress through four isolated stages: syntax parsing, symbol indexing,
                property graph persistence, and traced agent reasoning.
              </p>
            </div>

            {/* 4-Cell Architectural Matrix */}
            <div className="grid grid-cols-1 overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-panel)] divide-y divide-[var(--border-subtle)] md:grid-cols-2 md:divide-y-0 md:divide-x lg:grid-cols-4">
              {/* Stage 1 */}
              <div className="flex flex-col justify-between p-5">
                <div>
                  <div className="mb-3 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                    <span className="font-semibold text-foreground">STEP 01</span>
                    <span>AST_WALK</span>
                  </div>
                  <div className="rounded border border-[var(--border-subtle)] bg-background/50 p-2">
                    <PipelineAstSvg />
                  </div>
                  <h3 className="mt-4 mb-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                    Abstract Syntax Parsing
                  </h3>
                  <p className="max-w-[42ch] text-xs leading-relaxed text-muted-foreground">
                    Tree-sitter walks every source file, extracting import declarations, re-exports,
                    and dynamic specifiers into a concrete AST.
                  </p>
                </div>
              </div>

              {/* Stage 2 */}
              <div className="flex flex-col justify-between p-5">
                <div>
                  <div className="mb-3 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                    <span className="font-semibold text-foreground">STEP 02</span>
                    <span>SCIP_INDEX</span>
                  </div>
                  <div className="rounded border border-[var(--border-subtle)] bg-background/50 p-2">
                    <PipelineScipSvg />
                  </div>
                  <h3 className="mt-4 mb-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                    Cross-File Resolution
                  </h3>
                  <p className="max-w-[42ch] text-xs leading-relaxed text-muted-foreground">
                    Resolves relative and barrel exports against the filesystem, calculating
                    module boundaries and fan-in / fan-out metrics.
                  </p>
                </div>
              </div>

              {/* Stage 3 */}
              <div className="flex flex-col justify-between p-5">
                <div>
                  <div className="mb-3 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                    <span className="font-semibold text-foreground">STEP 03</span>
                    <span>GRAPH_SYNC</span>
                  </div>
                  <div className="rounded border border-[var(--border-subtle)] bg-background/50 p-2">
                    <PipelineGraphSvg />
                  </div>
                  <h3 className="mt-4 mb-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                    Property Graph Assembly
                  </h3>
                  <p className="max-w-[42ch] text-xs leading-relaxed text-muted-foreground">
                    Persists files, edges, and HTTP route tables into Postgres with row-level
                    security bound strictly to the organization.
                  </p>
                </div>
              </div>

              {/* Stage 4 */}
              <div className="flex flex-col justify-between p-5">
                <div>
                  <div className="mb-3 flex items-center justify-between font-mono text-[10px] text-muted-foreground">
                    <span className="font-semibold text-foreground">STEP 04</span>
                    <span>AGENT_TRACE</span>
                  </div>
                  <div className="rounded border border-[var(--border-subtle)] bg-background/50 p-2">
                    <PipelineTraceSvg />
                  </div>
                  <h3 className="mt-4 mb-1.5 font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                    Traced Reasoning
                  </h3>
                  <p className="max-w-[42ch] text-xs leading-relaxed text-muted-foreground">
                    LangGraph ReAct agent answers architectural questions by querying deterministic
                    graph tools with live Server-Sent Events.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* ========================================================
              SECTION 03: ECOSYSTEM (8rem vertical padding)
             ======================================================== */}
          <section className="relative border-t border-[var(--border-subtle)] py-28 lg:py-32">
            <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-20">
              {/* Left Column (5fr) */}
              <div className="lg:col-span-5">
                <span className="mb-6 block font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
                  03 // ECOSYSTEM
                </span>

                <h2 className="mb-4 text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-foreground">
                  Supported grammars and framework conventions.
                </h2>

                <p className="max-w-[46ch] text-sm leading-relaxed text-muted-foreground">
                  Clew understands language grammar and framework-specific file conventions
                  statically. It extracts entry points, route hierarchies, and cross-file imports
                  without needing `node_modules` or running Docker containers.
                </p>
              </div>

              {/* Right Column (7fr): Technical Compatibility Matrix */}
              <div className="lg:col-span-7">
                <SchematicFrame headerLabel="PARSER GRAMMAR & RESOLUTION DEPTH MATRIX">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-xs">
                      <thead>
                        <tr className="border-b border-[var(--border-subtle)] text-[10px] uppercase tracking-wider text-muted-foreground">
                          <th className="pb-3 pr-4 font-medium">Ecosystem</th>
                          <th className="pb-3 pr-4 font-medium">Grammar</th>
                          <th className="pb-3 pr-4 font-medium">Resolution</th>
                          <th className="pb-3 font-medium">Edges</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-subtle)] text-[11px]">
                        {/* Row 1 */}
                        <tr>
                          <td className="py-3.5 pr-4 text-foreground font-semibold flex items-center gap-2">
                            <span className="inline-block h-2 w-2 rounded-full border border-border-accent bg-border-accent" />
                            TypeScript / JS
                          </td>
                          <td className="py-3.5 pr-4 text-muted-foreground">Tree-sitter TS/JS</td>
                          <td className="py-3.5 pr-4 text-muted-foreground">SCIP / Full AST</td>
                          <td className="py-3.5 text-foreground">Import, Export, Dynamic</td>
                        </tr>

                        {/* Row 2 */}
                        <tr>
                          <td className="py-3.5 pr-4 text-foreground font-semibold flex items-center gap-2">
                            <span className="inline-block h-2 w-2 rounded-full border border-foreground bg-foreground" />
                            Next.js (App/Pages)
                          </td>
                          <td className="py-3.5 pr-4 text-muted-foreground">Convention AST</td>
                          <td className="py-3.5 pr-4 text-muted-foreground">Route Extraction</td>
                          <td className="py-3.5 text-foreground">Server / Client Boundaries</td>
                        </tr>

                        {/* Row 3 */}
                        <tr>
                          <td className="py-3.5 pr-4 text-foreground font-semibold flex items-center gap-2">
                            <span className="inline-block h-2 w-2 rounded-full border border-border-accent bg-transparent" />
                            React 19 & JSX
                          </td>
                          <td className="py-3.5 pr-4 text-muted-foreground">JSX Syntax Tree</td>
                          <td className="py-3.5 pr-4 text-muted-foreground">Component Hierarchy</td>
                          <td className="py-3.5 text-foreground">Custom Hooks & Providers</td>
                        </tr>

                        {/* Row 4 */}
                        <tr>
                          <td className="py-3.5 pr-4 text-foreground font-semibold flex items-center gap-2">
                            <span className="inline-block h-2 w-2 rounded-full border border-muted-foreground bg-muted-foreground" />
                            Express & Hono
                          </td>
                          <td className="py-3.5 pr-4 text-muted-foreground">Adapter AST</td>
                          <td className="py-3.5 pr-4 text-muted-foreground">Route Table Mapping</td>
                          <td className="py-3.5 text-foreground">HTTP Handlers & Middleware</td>
                        </tr>

                        {/* Row 5 */}
                        <tr>
                          <td className="py-3.5 pr-4 text-foreground font-semibold flex items-center gap-2">
                            <span className="inline-block h-2 w-2 rounded-full border border-muted-foreground bg-transparent" />
                            Tailwind & Styles
                          </td>
                          <td className="py-3.5 pr-4 text-muted-foreground">CSS / Asset Scanner</td>
                          <td className="py-3.5 pr-4 text-muted-foreground">Entry Linkage</td>
                          <td className="py-3.5 text-foreground">Style Imports & Modules</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </SchematicFrame>
              </div>
            </div>
          </section>

          {/* ========================================================
              SECTION 04: NON-GOALS (8rem vertical padding)
             ======================================================== */}
          <section className="relative border-t border-[var(--border-subtle)] py-28 lg:py-32">
            <div className="grid items-start gap-12 lg:grid-cols-12 lg:gap-20">
              {/* Left Column (5fr) */}
              <div className="lg:col-span-5">
                <span className="mb-6 block font-mono text-xs uppercase tracking-[0.08em] text-muted-foreground">
                  04 // NON-GOALS
                </span>

                <h2 className="mb-4 text-[clamp(1.75rem,3vw,2.5rem)] font-semibold leading-[1.12] tracking-[-0.025em] text-foreground">
                  Deliberate architectural boundaries.
                </h2>

                <p className="mb-8 max-w-[46ch] text-sm leading-relaxed text-muted-foreground">
                  Clew is an architectural technical manual, not an IDE copilot or code grader.
                  Preserving explicit non-goals keeps analysis fast, deterministic, and safe to
                  run against untrusted repositories.
                </p>

                {/* System Boundary Rejection SVG */}
                <SchematicFrame headerLabel="PERIMETER BOUNDARY // REJECTED VECTORS">
                  <NonGoalsSvg />
                </SchematicFrame>
              </div>

              {/* Right Column (7fr): Vertical Ledger of Non-Goals */}
              <div className="lg:col-span-7">
                <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
                  {/* Non-Goal 1 */}
                  <div className="py-6">
                    <div className="mb-2 flex items-start gap-2.5">
                      <span className="font-mono text-xs font-bold text-destructive">[ ! ]</span>
                      <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                        No Arbitrary Code Execution
                      </h3>
                    </div>
                    <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground pl-6">
                      Clew never runs `npm install`, executes package build scripts, or runs user
                      code in a sandbox. Pure static AST parsing guarantees that inspecting a public
                      repository takes seconds without host security risks.
                    </p>
                  </div>

                  {/* Non-Goal 2 */}
                  <div className="py-6">
                    <div className="mb-2 flex items-start gap-2.5">
                      <span className="font-mono text-xs font-bold text-destructive">[ ! ]</span>
                      <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                        No Ungrounded Chat Hallucinations
                      </h3>
                    </div>
                    <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground pl-6">
                      The query agent is strictly forbidden from inferring unverified links or
                      speculating on missing dependencies. If a file or edge was not discovered by
                      the parser, Clew reports it as absent rather than guessing.
                    </p>
                  </div>

                  {/* Non-Goal 3 */}
                  <div className="py-6">
                    <div className="mb-2 flex items-start gap-2.5">
                      <span className="font-mono text-xs font-bold text-destructive">[ ! ]</span>
                      <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                        No Codebase Grading or Rating
                      </h3>
                    </div>
                    <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground pl-6">
                      Clew explains codebases; it does not grade, review, or score them. It emits no
                      arbitrary quality badges, health metrics, or severity lists. Absent beats approximate.
                    </p>
                  </div>

                  {/* Non-Goal 4 */}
                  <div className="py-6">
                    <div className="mb-2 flex items-start gap-2.5">
                      <span className="font-mono text-xs font-bold text-destructive">[ ! ]</span>
                      <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                        No Repository Mutation or Rewriting
                      </h3>
                    </div>
                    <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground pl-6">
                      Clew is a read-only architectural visualization and query tool. It does not
                      create pull requests, generate refactoring patches, or modify repository source files.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>

      {/* 3. Minimal Footer */}
      <LandingFooter />
    </div>
  );
}
