import { SchematicFrame } from "./schematic-frame";

export default function Section3() {
  return (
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
            Clew understands language grammar and framework-specific file
            conventions statically. It extracts entry points, route hierarchies,
            and cross-file imports without needing `node_modules` or running
            Docker containers.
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
                    <td className="py-3.5 pr-4 text-muted-foreground">
                      Tree-sitter TS/JS
                    </td>
                    <td className="py-3.5 pr-4 text-muted-foreground">
                      SCIP / Full AST
                    </td>
                    <td className="py-3.5 text-foreground">
                      Import, Export, Dynamic
                    </td>
                  </tr>

                  {/* Row 2 */}
                  <tr>
                    <td className="py-3.5 pr-4 text-foreground font-semibold flex items-center gap-2">
                      <span className="inline-block h-2 w-2 rounded-full border border-foreground bg-foreground" />
                      Next.js (App/Pages)
                    </td>
                    <td className="py-3.5 pr-4 text-muted-foreground">
                      Convention AST
                    </td>
                    <td className="py-3.5 pr-4 text-muted-foreground">
                      Route Extraction
                    </td>
                    <td className="py-3.5 text-foreground">
                      Server / Client Boundaries
                    </td>
                  </tr>

                  {/* Row 3 */}
                  <tr>
                    <td className="py-3.5 pr-4 text-foreground font-semibold flex items-center gap-2">
                      <span className="inline-block h-2 w-2 rounded-full border border-border-accent bg-transparent" />
                      React 19 & JSX
                    </td>
                    <td className="py-3.5 pr-4 text-muted-foreground">
                      JSX Syntax Tree
                    </td>
                    <td className="py-3.5 pr-4 text-muted-foreground">
                      Component Hierarchy
                    </td>
                    <td className="py-3.5 text-foreground">
                      Custom Hooks & Providers
                    </td>
                  </tr>

                  {/* Row 4 */}
                  <tr>
                    <td className="py-3.5 pr-4 text-foreground font-semibold flex items-center gap-2">
                      <span className="inline-block h-2 w-2 rounded-full border border-muted-foreground bg-muted-foreground" />
                      Express & Hono
                    </td>
                    <td className="py-3.5 pr-4 text-muted-foreground">
                      Adapter AST
                    </td>
                    <td className="py-3.5 pr-4 text-muted-foreground">
                      Route Table Mapping
                    </td>
                    <td className="py-3.5 text-foreground">
                      HTTP Handlers & Middleware
                    </td>
                  </tr>

                  {/* Row 5 */}
                  <tr>
                    <td className="py-3.5 pr-4 text-foreground font-semibold flex items-center gap-2">
                      <span className="inline-block h-2 w-2 rounded-full border border-muted-foreground bg-transparent" />
                      Tailwind & Styles
                    </td>
                    <td className="py-3.5 pr-4 text-muted-foreground">
                      CSS / Asset Scanner
                    </td>
                    <td className="py-3.5 pr-4 text-muted-foreground">
                      Entry Linkage
                    </td>
                    <td className="py-3.5 text-foreground">
                      Style Imports & Modules
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </SchematicFrame>
        </div>
      </div>
    </section>
  );
}
