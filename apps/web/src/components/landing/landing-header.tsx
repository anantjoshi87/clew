/**
 * Landing page sticky header.
 *
 * 56px height, full-width hairline border-b, backdrop blur.
 * Framed inside 1140px rail:
 * - Left: Clew wordmark + monospace status tag (AST / SCIP)
 * - Right: GitHub link (inline SVG + "GitHub"), LinkedIn link (inline SVG + "LinkedIn"),
 *   existing ThemeToggle, and primary entry action ("Sign in" or "Open workspace").
 */

"use client";

import React from "react";
import Link from "next/link";
import { useAuth, UserButton } from "@clerk/nextjs";
import { clerkAppearance } from "@/lib/clerk-appearance";
import { ThemeToggle } from "@/components/theme-toggle";
import { GITHUB_URL, LINKEDIN_URL } from "@/lib/constants";

interface LandingHeaderProps {
  initialIsSignedIn?: boolean;
}

export function LandingHeader({ initialIsSignedIn }: LandingHeaderProps = {}) {
  const { isSignedIn: clientIsSignedIn, isLoaded } = useAuth();
  const isSignedIn = isLoaded ? Boolean(clientIsSignedIn) : Boolean(initialIsSignedIn);

  return (
    <header className="sticky top-0 z-50 h-14 w-full border-b border-[var(--border-subtle)] bg-background/90 backdrop-blur-sm">
      {/* Skip link for keyboard accessibility */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-4 focus:z-50 focus:rounded focus:border focus:border-border focus:bg-background focus:px-3 focus:py-1.5 focus:font-mono focus:text-xs focus:text-foreground"
      >
        Skip to main content
      </a>

      {/* Structural 1140px rail */}
      <div className="mx-auto flex h-full max-w-[1140px] items-center justify-between border-x border-[var(--border-subtle)] px-6">
        {/* Left: Brand + Status */}
        <div className="flex items-center gap-2.5">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight text-foreground transition-opacity hover:opacity-80"
          >
            <span className="font-mono text-sm font-bold">Clew</span>
          </Link>
        </div>

        {/* Right: GitHub, LinkedIn, ThemeToggle, Entry Action */}
        <div className="flex items-center gap-4 sm:gap-5">
          {/* LinkedIn link with inline SVG mark */}
          <a
            href={LINKEDIN_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
            title="Creator LinkedIn profile"
          >
            <svg
              viewBox="0 0 16 16"
              className="h-3.5 w-3.5 fill-current"
              aria-hidden="true"
            >
              <path d="M0 1.146C0 .513.526 0 1.175 0h13.65C15.474 0 16 .513 16 1.146v13.708c0 .633-.526 1.146-1.175 1.146H1.175C.526 16 0 15.487 0 14.854V1.146zm4.943 12.248V6.169H2.542v7.225h2.401zm-1.2-8.212c.837 0 1.358-.554 1.358-1.248-.015-.709-.52-1.248-1.342-1.248-.822 0-1.359.54-1.359 1.248 0 .694.521 1.248 1.327 1.248h.016zm4.908 8.212V9.359c0-.216.016-.432.08-.586.173-.431.568-.878 1.232-.878.869 0 1.216.662 1.216 1.634v3.865h2.401V9.25c0-2.22-1.184-3.252-2.764-3.252-1.274 0-1.845.7-2.165 1.193v.025h-.016a5.54 5.54 0 0 1 .016-.025V6.169h-2.4c.03.678 0 7.225 0 7.225h2.4z" />
            </svg>
            <span>LinkedIn</span>
          </a>

          {/* GitHub link with inline SVG mark */}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:flex items-center gap-1.5 font-mono text-xs text-muted-foreground hover:text-foreground transition-colors"
            title="Source code on GitHub"
          >
            <svg
              viewBox="0 0 16 16"
              className="h-3.5 w-3.5 fill-current"
              aria-hidden="true"
            >
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
            </svg>
            <span>GitHub</span>
          </a>

          {/* Theme Toggle */}
          <ThemeToggle />

          {/* Primary Entry Action */}
          {isSignedIn ? (
            <div className="flex items-center gap-3">
              <Link
                href="/workspace"
                className="rounded bg-foreground px-3 py-1.5 font-mono text-xs font-medium text-background transition-opacity hover:opacity-90"
              >
                Open workspace
              </Link>
              <UserButton
                userProfileProps={{ appearance: clerkAppearance }}
                appearance={{
                  ...clerkAppearance,
                  elements: {
                    avatarBox: "h-6 w-6",
                  },
                }}
              />
            </div>
          ) : (
            <Link
              href="/sign-in?redirect_url=/workspace"
              className="rounded border border-border bg-card px-3 py-1.5 font-mono text-xs font-medium text-foreground transition-colors hover:border-foreground"
            >
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}

