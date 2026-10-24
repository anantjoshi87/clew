/**
 * Application shell.
 *
 * Full-height flex column: header at top, content fills the rest.
 * Everything later renders inside {children}.
 */

import type { ReactNode } from "react";
import { AppHeader } from "./app-header";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <AppHeader />
      <main className="flex flex-1 overflow-hidden">{children}</main>
    </div>
  );
}
