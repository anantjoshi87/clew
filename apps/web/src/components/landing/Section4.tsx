import { SchematicFrame } from "./schematic-frame";
import { NonGoalsSvg } from "./svg/non-goals-svg";

export default function Section4() {
  return (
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
            Clew is an architectural technical manual, not an IDE copilot or
            code grader. Preserving explicit non-goals keeps analysis fast,
            deterministic, and safe to run against untrusted repositories.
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
                <span className="font-mono text-xs font-bold text-destructive">
                  [ ! ]
                </span>
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                  No Arbitrary Code Execution
                </h3>
              </div>
              <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground pl-6">
                Clew never runs `npm install`, executes package build scripts,
                or runs user code in a sandbox. Pure static AST parsing
                guarantees that inspecting a public repository takes seconds
                without host security risks.
              </p>
            </div>

            {/* Non-Goal 2 */}
            <div className="py-6">
              <div className="mb-2 flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-destructive">
                  [ ! ]
                </span>
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                  No Ungrounded Chat Hallucinations
                </h3>
              </div>
              <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground pl-6">
                The query agent is strictly forbidden from inferring unverified
                links or speculating on missing dependencies. If a file or edge
                was not discovered by the parser, Clew reports it as absent
                rather than guessing.
              </p>
            </div>

            {/* Non-Goal 3 */}
            <div className="py-6">
              <div className="mb-2 flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-destructive">
                  [ ! ]
                </span>
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                  No Codebase Grading or Rating
                </h3>
              </div>
              <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground pl-6">
                Clew explains codebases; it does not grade, review, or score
                them. It emits no arbitrary quality badges, health metrics, or
                severity lists. Absent beats approximate.
              </p>
            </div>

            {/* Non-Goal 4 */}
            <div className="py-6">
              <div className="mb-2 flex items-start gap-2.5">
                <span className="font-mono text-xs font-bold text-destructive">
                  [ ! ]
                </span>
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-foreground">
                  No Repository Mutation or Rewriting
                </h3>
              </div>
              <p className="max-w-[46ch] text-xs leading-relaxed text-muted-foreground pl-6">
                Clew is a read-only architectural visualization and query tool.
                It does not create pull requests, generate refactoring patches,
                or modify repository source files.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
