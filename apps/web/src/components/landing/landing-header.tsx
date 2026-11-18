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
import Image from "next/image";
import { useAuth, UserButton } from "@clerk/nextjs";
import { clerkAppearance } from "@/lib/clerk-appearance";
import { ThemeToggle } from "@/components/theme-toggle";
import { GITHUB_URL, LINKEDIN_URL } from "@/lib/constants";

interface LandingHeaderProps {
  initialIsSignedIn?: boolean;
}

export function LandingHeader({ initialIsSignedIn }: LandingHeaderProps = {}) {
  const { isSignedIn: clientIsSignedIn, isLoaded } = useAuth();
  const isSignedIn = isLoaded
    ? Boolean(clientIsSignedIn)
    : Boolean(initialIsSignedIn);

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
            <Image src="/linkedIn.svg" alt="LinkedIn" width={16} height={16} />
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
            <Image src="/github.svg" alt="GitHub" width={16} height={16} />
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
