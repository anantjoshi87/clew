import { SchematicFrame } from "./schematic-frame";
import { CapabilitiesSvg } from "./svg/capabilities-svg";

export default function Section1() {
  return (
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
            Everything displayed on screen comes from real filesystem parsing.
            Edges exist only when an import resolves to a real target file.
          </p>

          {/* Vertical Stack of 3 Bordered Specification Rows */}
          <div className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {/* Row 1 */}
            <div className="py-4">
              <div className="mb-1 flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-foreground">
                  01.
                </span>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                  Structural Graph Exploration
                </h3>
              </div>
              <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground">
                Every edge is verified by resolving import and export specifiers
                against the filesystem tree. Unresolved imports are reported
                with explicit parser diagnostics.
              </p>
            </div>

            {/* Row 2 */}
            <div className="py-4">
              <div className="mb-1 flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-foreground">
                  02.
                </span>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                  Cross-File Symbol Resolution
                </h3>
              </div>
              <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground">
                Extracts definitions, usages, and re-export chains across module
                boundaries without requiring compiler builds or running
                untrusted scripts.
              </p>
            </div>

            {/* Row 3 */}
            <div className="py-4">
              <div className="mb-1 flex items-center gap-2">
                <span className="font-mono text-xs font-semibold text-foreground">
                  03.
                </span>
                <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-foreground">
                  Traced Agentic Explanations
                </h3>
              </div>
              <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground">
                The LangGraph query agent traverses grounded database relations
                using deterministic tools, strictly refusing speculative guesses
                or code reviews.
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
  );
}
