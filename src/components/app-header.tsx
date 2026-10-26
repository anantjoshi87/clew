/**
 * Application shell header.
 *
 * Org switcher, theme toggle, user button — all from Clerk's
 * components or the theme system. No hand-written login forms.
 */

"use client";

import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";
import { clerkAppearance } from "@/lib/clerk-appearance";
import { ThemeToggle } from "./theme-toggle";
import Link from "next/link";

export function AppHeader() {
  return (
    <header className="flex h-10 shrink-0 items-center justify-between border-b border-border bg-background px-3">
      <div className="flex items-center gap-2">
        <span className="text-sm font-semibold tracking-tight text-foreground">
          <Link href="/">Clew</Link>
        </span>
        <span className="text-border">|</span>
        <OrganizationSwitcher
          hidePersonal
          afterCreateOrganizationUrl="/"
          afterLeaveOrganizationUrl="/"
          afterSelectOrganizationUrl="/"
          organizationProfileProps={{ appearance: clerkAppearance }}
          appearance={{
            ...clerkAppearance,
            elements: {
              rootBox: "flex items-center",
              organizationSwitcherTrigger:
                "text-xs px-1.5 py-0.5 rounded hover:bg-accent text-foreground hover:text-foreground transition-colors",
            },
            variables: {
              colorForeground: "var(--foreground)",
            },
          }}
        />
      </div>
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <UserButton
          userProfileProps={{ appearance: clerkAppearance }}
          appearance={{
            ...clerkAppearance,
            elements: {
              avatarBox: "h-5 w-5",
            },
          }}
        />
      </div>
    </header>
  );
}
