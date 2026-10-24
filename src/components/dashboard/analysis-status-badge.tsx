import { AnalysisStatus } from "@/lib/types";

interface AnalysisStatusBadgeProps {
  status: AnalysisStatus;
}

export function AnalysisStatusBadge({ status }: AnalysisStatusBadgeProps) {
  const styles: Record<AnalysisStatus, string> = {
    completed:
      "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    analyzing:
      "border-sky-500/20 bg-sky-500/10 text-sky-600 dark:text-sky-400",
    parsing:
      "border-sky-500/20 bg-sky-500/10 text-sky-600 dark:text-sky-400",
    pending:
      "border-border bg-muted/50 text-muted-foreground",
    failed:
      "border-amber-500/20 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  };

  const labels: Record<AnalysisStatus, string> = {
    completed: "completed",
    analyzing: "analyzing",
    parsing: "parsing",
    pending: "pending",
    failed: "failed",
  };

  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-mono uppercase tracking-wider border font-medium ${
        styles[status] ?? styles.pending
      }`}
    >
      {labels[status] ?? status}
    </span>
  );
}
