import { HeroSvg } from "@/components/landing/svg/hero-svg";
import { SchematicFrame } from "../schematic-frame";
import { HeroConsole } from "./HeroConsole";

interface HeroSectionProps {
  isSignedIn: boolean;
}

export function HeroSection({ isSignedIn }: HeroSectionProps) {
  return (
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
        Clew parses TypeScript and JavaScript repositories into exact dependency
        graphs using ts-morph AST. Explanations trace grounded code facts with
        zero LLM speculation.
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
  );
}
