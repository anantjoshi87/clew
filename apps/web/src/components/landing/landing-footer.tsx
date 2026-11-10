/**
 * Landing page minimal footer.
 *
 * Full-width hairline rule above, 3rem vertical padding inside 1140px rails.
 * Left: "Built by Anant Joshi" (subtle underlined link to LINKEDIN_URL).
 * Right: "Source on GitHub ↗" (link to GITHUB_URL).
 * Single source of truth for external links via @/lib/constants.
 */

import React from "react";
import { AUTHOR_NAME, GITHUB_URL, LINKEDIN_URL } from "@/lib/constants";

export function LandingFooter() {
  return (
    <footer className="w-full border-t border-[var(--border-subtle)] bg-background">
      <div className="mx-auto flex max-w-[1140px] flex-col items-start justify-between gap-4 border-x border-[var(--border-subtle)] px-6 py-12 sm:flex-row sm:items-center">
        {/* Left: Author Signature */}
        <p className="font-mono text-xs text-muted-foreground">
          Built by{" "}
          <a
            href={LINKEDIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground underline decoration-[var(--border-subtle)] underline-offset-4 transition-colors hover:decoration-foreground"
          >
            {AUTHOR_NAME}
          </a>
        </p>

        {/* Right: GitHub Source Link */}
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          Source on GitHub ↗
        </a>
      </div>
    </footer>
  );
}

