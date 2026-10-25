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
}

export function LeftRail({ categories, totalFiles }: LeftRailProps) {
  return (
    <aside className="flex h-full w-56 shrink-0 flex-col border-r border-border bg-zinc-50 dark:bg-zinc-900 select-none">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border bg-zinc-100/50 dark:bg-zinc-900/80 px-3">
        <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Categories
        </span>
        <span className="font-mono text-[11px] text-muted-foreground">
          {totalFiles} files
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-2">
        <div className="space-y-0.5">
          {categories.map((category) => (
            <div
              key={category.id}
              className="flex items-center gap-2 rounded px-2 py-1.5 text-xs text-foreground hover:bg-muted/50 transition-colors"
            >
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                style={{ backgroundColor: category.color }}
                aria-hidden="true"
              />
              <span className="truncate font-medium">{category.name}</span>
              <span className="ml-auto font-mono text-[11px] text-muted-foreground">
                {category.count}
              </span>
            </div>
          ))}
        </div>
      </div>
    </aside>
  );
}
