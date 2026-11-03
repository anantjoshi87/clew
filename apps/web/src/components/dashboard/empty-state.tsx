export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border p-12 text-center">
      <div className="mx-auto max-w-sm space-y-2">
        <h3 className="text-sm font-medium text-foreground">
          No analyses recorded
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed">
          This organization has not analyzed any repositories yet. When an
          analysis runs, the parsed dependency graph and structural breakdown
          will appear here.
        </p>
      </div>
    </div>
  );
}
