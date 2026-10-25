/**
 * Right detail pane component.
 *
 * Exists as a permanent column in this phase.
 * Per spec: It is not a modal, a drawer, or an overlay, and it does not get
 * rebuilt or relocated later. Later phases fill this; they do not move it.
 */

import type { ParsedFile } from "../../../parser/types";

interface RightPaneProps {
  selected?: {
    type: "node" | "file";
    id: string;
    file?: ParsedFile;
  } | null;
}

export function RightPane({ selected }: RightPaneProps) {
  return (
    <aside className="flex h-full w-80 shrink-0 flex-col border-l border-border bg-zinc-50 dark:bg-zinc-900 select-none">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border bg-zinc-100/50 dark:bg-zinc-900/80 px-3">
        <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Details
        </span>
        {selected && (
          <span className="font-mono text-[10px] text-muted-foreground uppercase">
            {selected.type}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4 overflow-y-auto">
        {!selected ? (
          <div className="flex flex-1 items-center justify-center text-center">
            <p className="text-xs text-muted-foreground">
              No item selected
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <div>
              <span className="text-[10px] uppercase font-mono text-muted-foreground">
                {selected.type === "node" ? "Module Folder" : "File"}
              </span>
              <p className="font-mono text-xs font-semibold text-foreground break-all mt-0.5">
                {selected.id}
              </p>
            </div>

            {selected.file && (
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border font-mono text-xs">
                <div>
                  <span className="text-[10px] text-muted-foreground">Lines</span>
                  <p className="font-medium">{selected.file.lines}</p>
                </div>
                <div>
                  <span className="text-[10px] text-muted-foreground">Extension</span>
                  <p className="font-medium">{selected.file.extension}</p>
                </div>
                <div>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400">Fan-In (incoming)</span>
                  <p className="font-medium">{selected.file.fanIn}</p>
                </div>
                <div>
                  <span className="text-[10px] text-amber-600 dark:text-amber-400">Fan-Out (outgoing)</span>
                  <p className="font-medium">{selected.file.fanOut}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
