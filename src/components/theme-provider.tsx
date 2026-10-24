/**
 * Theme provider with three states: system, light, dark.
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

type ThemeChoice = "system" | "light" | "dark";

interface ThemeContextValue {
  theme: ThemeChoice;
  setTheme: (t: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "system",
  setTheme: () => {},
});

const STORAGE_KEY = "clew-theme";

function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement;
  if (choice === "system") {
    const prefersDark = window.matchMedia(
      "(prefers-color-scheme: dark)",
    ).matches;
    root.classList.toggle("dark", prefersDark);
  } else {
    root.classList.toggle("dark", choice === "dark");
  }
}

function readStoredTheme(): ThemeChoice {
  if (typeof window === "undefined") return "system";
  return (localStorage.getItem(STORAGE_KEY) as ThemeChoice | null) ?? "system";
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
  const getServerSnapshot = useCallback((): ThemeChoice => "system", []);

  const theme = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const setTheme = useCallback((choice: ThemeChoice) => {
    themeRef.current = choice;
    localStorage.setItem(STORAGE_KEY, choice);
    applyTheme(choice);
    // Notify subscribers so React re-renders
    listenersRef.current.forEach((fn) => fn());
  }, []);

  // Apply theme on mount and listen for system preference changes
  useEffect(() => {
    applyTheme(themeRef.current);

    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const handler = () => {
      if (themeRef.current === "system") {
        applyTheme("system");
      }
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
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
