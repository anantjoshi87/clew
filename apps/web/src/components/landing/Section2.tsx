import {
  PipelineScipSvg,
  PipelineAstSvg,
  PipelineTraceSvg,
  PipelineGraphSvg,
} from "./svg/pipeline-svgs";

export default function Section2() {
  return (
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
          Repositories progress through four isolated stages: syntax parsing,
          symbol indexing, property graph persistence, and traced agent
          reasoning.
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
              Tree-sitter walks every source file, extracting import
              declarations, re-exports, and dynamic specifiers into a concrete
              AST.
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
              Resolves relative and barrel exports against the filesystem,
              calculating module boundaries and fan-in / fan-out metrics.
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
              Persists files, edges, and HTTP route tables into Postgres with
              row-level security bound strictly to the organization.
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
              LangGraph ReAct agent answers architectural questions by querying
              deterministic graph tools with live Server-Sent Events.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
