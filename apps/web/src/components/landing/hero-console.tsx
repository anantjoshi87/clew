/**
 * Hero Input Console.
 *
 * Tactile developer command dock:
 * - Monospace prompt symbol (git://)
 * - 48px hit area monospace input with accessible label
 * - High-contrast submit button ("Inspect repository →")
 * - Inline format validation
 * - Clickable quick-fill pills for real public repositories
 * - Resumes flow through sign-in if visitor is signed out
 */

"use client";

import React, { useState, useTransition } from "react";
import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { submitRepositoryAction } from "@/server/actions";

const QUICK_FILL_REPOS = [
  "https://github.com/anantjoshi87/clew"
] as const;

export function HeroConsole() {
  const { isSignedIn } = useAuth();
  const router = useRouter();
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (isSignedIn) {
    return null;
  }

  const validateUrl = (raw: string): string | null => {
    const trimmed = raw.trim();
    if (!trimmed) {
      return "Please enter a GitHub repository URL or owner/repo shorthand.";
    }

    // Accept https://github.com/owner/repo (with optional .git or trailing slash) or owner/repo
    const githubRegex = /^(?:https?:\/\/github\.com\/)?([a-zA-Z0-9_.-]+)\/([a-zA-Z0-9_.-]+?)(?:\.git|\/)?$/;
    if (!githubRegex.test(trimmed)) {
      return "Invalid repository format. Please use owner/repo (e.g. honojs/hono) or a GitHub URL.";
    }

    return null;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateUrl(url);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    const cleanRepo = url.trim();

    if (!isSignedIn) {
      // Carry URL through sign-in and resume seamlessly at /workspace
      const targetUrl = `/workspace?repo=${encodeURIComponent(cleanRepo)}`;
      const signInUrl = `/sign-in?redirect_url=${encodeURIComponent(targetUrl)}`;
      router.push(signInUrl);
      return;
    }

    // Signed in: execute server action
    startTransition(async () => {
      try {
        const formData = new FormData();
        formData.set("repoUrl", cleanRepo);
        const res = await submitRepositoryAction(null, formData);
        if (res?.error) {
          setError(res.error);
        }
      } catch (err) {
        if (isRedirectError(err)) {
          throw err;
        }
        setError("Failed to submit repository. Please try again.");
      }
    });
  };

  const handleQuickFill = (repoName: string) => {
    setUrl(repoName);
    setError(null);
  };

  return (
    <div className="w-full max-w-[620px]">
      <form onSubmit={handleSubmit} className="w-full">
        {/* Dock Container */}
        <div className="relative flex items-center rounded-md border border-border bg-[var(--bg-panel)] p-1.5 shadow-xs transition-colors focus-within:border-foreground focus-within:ring-1 focus-within:ring-foreground">
          {/* Prompt prefix symbol */}
          <span
            aria-hidden="true"
            className="flex h-12 items-center pl-3 pr-1.5 font-mono text-xs text-muted-foreground select-none"
          >
            git://
          </span>

          {/* Accessible input */}
          <label htmlFor="hero-repo-input" className="sr-only">
            GitHub repository URL or owner/repo shorthand
          </label>
          <input
            id="hero-repo-input"
            type="text"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              if (error) setError(null);
            }}
            disabled={isPending}
            placeholder="github.com/owner/repo or owner/repo"
            autoComplete="off"
            spellCheck="false"
            className="h-12 flex-1 bg-transparent px-2 font-mono text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none disabled:opacity-50"
          />

          {/* High-contrast submit button */}
          <button
            type="submit"
            disabled={isPending}
            className="flex h-10 shrink-0 items-center justify-center rounded bg-foreground px-4 font-mono text-xs font-medium text-background transition-opacity hover:opacity-90 disabled:opacity-50"
          >
            {isPending ? (
              <span>Inspecting...</span>
            ) : (
              <span>Inspect repository →</span>
            )}
          </button>
        </div>

        {/* Validation error message */}
        {error && (
          <p
            role="alert"
            className="mt-2 font-mono text-[11px] text-amber-600 dark:text-amber-400"
          >
            {error}
          </p>
        )}
      </form>

      {/* Quick-fill pills */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          Quick test:
        </span>
        {QUICK_FILL_REPOS.map((repo) => (
          <button
            key={repo}
            type="button"
            onClick={() => handleQuickFill(repo)}
            className="rounded border border-border/70 bg-secondary/50 px-2 py-0.5 font-mono text-[11px] text-muted-foreground transition-colors hover:border-foreground hover:text-foreground"
          >
            {repo}
          </button>
        ))}
      </div>
    </div>
  );
}

