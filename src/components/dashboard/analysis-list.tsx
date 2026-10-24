import { Analysis } from "@/lib/types";
import { AnalysisStatusBadge } from "./analysis-status-badge";

interface AnalysisListProps {
  analyses: Analysis[];
}

export function AnalysisList({ analyses }: AnalysisListProps) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <div className="border-b border-border bg-muted/40 px-4 py-2.5">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>Repository / Analysis</span>
          <span className="font-mono">{analyses.length} total</span>
        </div>
      </div>
      <ul className="divide-y divide-border">
        {analyses.map((analysis) => {
          const project = analysis.projects;
          const stats = analysis.stats || {};
          const formattedDate = new Date(analysis.created_at).toLocaleDateString(
            "en-US",
            {
              month: "short",
              day: "numeric",
              year: "numeric",
            }
          );

          return (
            <li
              key={analysis.id}
              className="flex flex-col gap-2 p-4 transition-colors hover:bg-muted/20 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-foreground">
                    {project?.name ?? "Unknown repository"}
                  </span>
                  <AnalysisStatusBadge status={analysis.status} />
                  {analysis.commit_sha && (
                    <span className="font-mono text-xs text-muted-foreground">
                      @{analysis.commit_sha.slice(0, 7)}
                    </span>
                  )}
                </div>

                {analysis.summary && (
                  <p className="text-xs text-muted-foreground line-clamp-1">
                    {analysis.summary}
                  </p>
                )}

                {analysis.status === "failed" && stats.error && (
                  <p className="font-mono text-xs text-amber-600 dark:text-amber-400">
                    Error: {String(stats.error)}
                  </p>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-4 text-xs font-mono text-muted-foreground">
                {analysis.status === "completed" && (
                  <div className="flex items-center gap-3">
                    {typeof stats.files_count === "number" && (
                      <span>{stats.files_count} files</span>
                    )}
                    {typeof stats.edges_count === "number" && (
                      <span>{stats.edges_count} edges</span>
                    )}
                    {typeof stats.coverage_percent === "number" && (
                      <span>{stats.coverage_percent}% coverage</span>
                    )}
                  </div>
                )}

                {analysis.status === "analyzing" && (
                  <span className="text-sky-600 dark:text-sky-400">
                    analyzing dependencies…
                  </span>
                )}

                {analysis.status === "pending" && (
                  <span>queued</span>
                )}

                <span className="text-[11px] text-muted-foreground/70">
                  {formattedDate}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
