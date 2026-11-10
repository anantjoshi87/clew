/**
 * Theme toggle switches between light and dark.
 * Small, dense — just an icon button in the header.
 */

"use client";

import { useTheme } from "./theme-provider";
import { Moon, Sun } from "lucide-react";

const icons = {
  light: Sun,
  dark: Moon,
} as const;

const next = {
  light: "dark",
  dark: "light",
} as const;

const labels = {
  light: "Light mode",
  dark: "Dark mode",
} as const;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const Icon = icons[theme];

  return (
    <button
      id="theme-toggle"
      onClick={() => setTheme(next[theme])}
      className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground transition-colors hover:text-foreground cursor-pointer"
      title={labels[theme]}
      aria-label={labels[theme]}
    >
      <Icon size={14} />
    </button>
  );
}
