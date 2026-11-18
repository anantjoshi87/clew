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

import { auth } from "@clerk/nextjs/server";
import { LandingHeader } from "@/components/landing/landing-header";
import { LandingFooter } from "@/components/landing/landing-footer";
import { HeroSection } from "@/components/landing/hero_section/HeroSection";
import Section1 from "@/components/landing/Section1";
import Section2 from "@/components/landing/Section2";
import Section3 from "@/components/landing/Section3";
import Section4 from "@/components/landing/Section4";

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
          <HeroSection isSignedIn={isSignedIn} />

          {/* SECTION 01: CAPABILITIES */}
          <Section1 />

          {/* SECTION 02: PIPELINE */}
          <Section2 />

          {/* SECTION 03: ECOSYSTEM */}
          <Section3 />

          {/* SECTION 04: NON-GOALS */}
          <Section4 />
        </div>
      </main>

      {/* 3. Minimal Footer */}
      <LandingFooter />
    </div>
  );
}
