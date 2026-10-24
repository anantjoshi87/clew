/**
 * Theme provider with two states: light and dark.
 *
 * Writes the resolved class to <html> so Tailwind's dark: variant
 * and the CSS custom properties key off it. Choice is persisted
 * to localStorage and survives a reload.
 *
 * Nothing moves on its own — the theme only changes when clicked.
 */

"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";

type ThemeChoice = "light" | "dark";

interface ThemeContextValue {
  theme: ThemeChoice;
  setTheme: (t: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  setTheme: () => {},
});

const STORAGE_KEY = "clew-theme";

function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  root.classList.toggle("dark", choice === "dark");
}

function readStoredTheme(): ThemeChoice {
  if (typeof window === "undefined") return "light";
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;

  // Resolve the previous system setting once so older saved preferences remain useful.
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  // Track subscribers for useSyncExternalStore
  const listenersRef = useRef(new Set<() => void>());
  const themeRef = useRef<ThemeChoice>(readStoredTheme());

  const subscribe = useCallback((listener: () => void) => {
    listenersRef.current.add(listener);
    return () => listenersRef.current.delete(listener);
  }, []);

  const getSnapshot = useCallback(() => themeRef.current, []);
  const getServerSnapshot = useCallback((): ThemeChoice => "light", []);

  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setTheme = useCallback((choice: ThemeChoice) => {
    themeRef.current = choice;
    localStorage.setItem(STORAGE_KEY, choice);
    applyTheme(choice);
    // Notify subscribers so React re-renders
    listenersRef.current.forEach((fn) => fn());
  }, []);

  // Apply the saved choice on mount; changes happen only through the toggle.
  useEffect(() => {
    applyTheme(themeRef.current);
  }, []);

  return (
    <ThemeContext value={{ theme, setTheme }}>
      {children}
    </ThemeContext>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
