/**
 * Theme toggle: cycles system → light → dark → system.
 * Small, dense — just an icon button in the header.
 */

"use client";

import { useTheme } from "./theme-provider";
import { Monitor, Moon, Sun } from "lucide-react";

const icons = {
  system: Monitor,
  light: Sun,
  dark: Moon,
} as const;

const next: Record<string, "system" | "light" | "dark"> = {
  system: "light",
  light: "dark",
  dark: "system",
};

const labels: Record<string, string> = {
  system: "Follow system",
  light: "Light mode",
  dark: "Dark mode",
};

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const Icon = icons[theme];

  return (
    <button
      id="theme-toggle"
      onClick={() => setTheme(next[theme])}
      className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground"
      title={labels[theme]}
      aria-label={labels[theme]}
    >
      <Icon size={14} />
    </button>
  );
}
