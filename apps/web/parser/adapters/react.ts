/**
 * Framework adapter for React.
 *
 * Catches plain React applications (e.g. Vite + React, CRA) that did not
 * match the Next.js adapter.
 */

import type { ParsedFile, ParsedRoute } from "../types";
import type { FrameworkAdapter, FrameworkDetectionContext } from "./types";

export const reactAdapter: FrameworkAdapter = {
  name: "React",

  matches(context: FrameworkDetectionContext): boolean {
    const deps = (context.packageJson?.dependencies || {}) as Record<
      string,
      unknown
    >;
    const devDeps = (context.packageJson?.devDependencies || {}) as Record<
      string,
      unknown
    >;

    if (deps["react"] !== undefined || devDeps["react"] !== undefined) {
      return true;
    }

    return context.relativePaths.some(
      (p) => p.endsWith(".tsx") || p.endsWith(".jsx")
    );
  },

  enrichFile(file: ParsedFile): ParsedFile {
    const rel = file.relativePath.toLowerCase();
    const name = file.name.toLowerCase();

    // 1. Tests
    if (
      name.includes(".test.") ||
      name.includes(".spec.") ||
      rel.includes("/__tests__/") ||
      rel.startsWith("test/") ||
      rel.includes("/test/")
    ) {
      return { ...file, role: "test" };
    }

    // 2. Custom Hooks
    if (
      name.startsWith("use") &&
      (file.extension === ".ts" || file.extension === ".tsx" || file.extension === ".js")
    ) {
      return { ...file, role: "hook" };
    }

    // 3. Context / State
    if (
      name.includes("context") ||
      name.includes("store") ||
      rel.includes("/context/") ||
      rel.includes("/stores/")
    ) {
      return { ...file, role: "context" };
    }

    // 4. Components
    if (
      file.extension === ".tsx" ||
      file.extension === ".jsx" ||
      rel.includes("/components/")
    ) {
      return { ...file, role: "component" };
    }

    // 5. Utilities
    if (
      rel.includes("/lib/") ||
      rel.includes("/utils/") ||
      rel.includes("/helpers/")
    ) {
      return { ...file, role: "utility" };
    }

    return { ...file, role: "other" };
  },

  extractRoutes(): ParsedRoute[] {
    // Pure React repositories have no syntax-recoverable file-system routes
    return [];
  },
};
