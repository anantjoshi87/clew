/**
 * Left rail component.
 *
 * Narrow sidebar that lists categories of files:
 * swatch colour, category name, and file count.
 * Per spec: Nothing happens when you click one yet.
 */

import type { FileCategory } from "@/lib/categories";

interface LeftRailProps {
  categories: FileCategory[];
  totalFiles: number;
  selectedCategory?: string | null;
  onSelectCategory?: (categoryId: string | null) => void;
}

export function LeftRail({
  categories,
  totalFiles,
  selectedCategory = null,
  onSelectCategory,
}: LeftRailProps) {
  return (
    <aside className="flex h-full w-56 shrink-0 flex-col border-r border-[var(--border-subtle)] bg-[var(--bg-panel)] select-none">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-panel)] px-3">
        <span className="text-xs text-muted-foreground font-mono">
          Categories · {totalFiles} files
        </span>
        {selectedCategory && (
          <button
            type="button"
            onClick={() => onSelectCategory?.(null)}
            className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer font-mono"
            title="Clear category filter"
          >
            clear
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-1.5">
        <div className="space-y-0.5">
          {categories.map((category) => {
            const isSelected = selectedCategory === category.id;

            return (
              <div
                key={category.id}
                role="button"
                tabIndex={0}
                onClick={() =>
                  onSelectCategory?.(isSelected ? null : category.id)
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectCategory?.(isSelected ? null : category.id);
                  }
                }}
                className={`flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-xs cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-[var(--bg-selection)] text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/30"
                }`}
                title={
                  isSelected
                    ? "Click to remove category filter"
                    : `Filter to ${category.name} (${category.count} files)`
                }
              >
                <span className="truncate">{category.name}</span>
                <span className="font-mono text-xs tabular-nums text-muted-foreground shrink-0 pl-2 text-right">
                  {category.count}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
