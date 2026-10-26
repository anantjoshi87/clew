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
    <aside className="flex h-full w-56 shrink-0 flex-col border-r border-border bg-zinc-50 dark:bg-zinc-900 select-none">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border bg-zinc-100/50 dark:bg-zinc-900/80 px-3">
        <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Categories
        </span>
        <div className="flex items-center gap-1.5 font-mono text-[11px]">
          {selectedCategory && (
            <button
              type="button"
              onClick={() => onSelectCategory?.(null)}
              className="text-[10px] text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
              title="Clear category filter"
            >
              clear
            </button>
          )}
          <span className="text-muted-foreground">{totalFiles} files</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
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
                className={`flex items-center gap-2 rounded px-2 py-1.5 text-xs cursor-pointer transition-colors ${
                  isSelected
                    ? "bg-blue-500/15 text-blue-600 dark:text-blue-400 font-semibold ring-1 ring-inset ring-blue-500/30"
                    : isAnySelected
                      ? "text-muted-foreground opacity-60 hover:opacity-100 hover:bg-muted/40"
                      : "text-foreground hover:bg-muted/50"
                }`}
                title={
                  isSelected
                    ? "Click to remove category filter"
                    : `Filter to ${category.name} (${category.count} files)`
                }
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                  style={{ backgroundColor: category.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{category.name}</span>
                <span className="ml-auto font-mono text-[11px]">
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
