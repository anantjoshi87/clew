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
    <aside className="flex h-full w-56 shrink-0 flex-col border-r border-border bg-zinc-50 dark:bg-zinc-950 select-none">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border/60 bg-zinc-100/40 dark:bg-zinc-900/40 px-3">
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
            const isAnySelected = selectedCategory !== null;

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
                    ? "bg-blue-600/15 text-blue-400 font-medium ring-1 ring-inset ring-blue-500/30"
                    : isAnySelected
                      ? "text-muted-foreground/60 hover:text-foreground hover:bg-muted/30"
                      : category.count === 0
                        ? "text-muted-foreground/50 hover:text-foreground hover:bg-muted/20"
                        : "text-zinc-300 hover:bg-muted/40 hover:text-white"
                }`}
                title={
                  isSelected
                    ? "Click to remove category filter"
                    : `Filter to ${category.name} (${category.count} files)`
                }
              >
                <span className="truncate">{category.name}</span>
                <span className="font-mono text-xs text-muted-foreground shrink-0 pl-2">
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
