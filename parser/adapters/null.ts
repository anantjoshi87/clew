/**
 * Fallback framework adapter for generic or unrecognised codebases.
 *
 * Enriches files with generic syntactic roles (TypeScript, JavaScript,
 * Components, Tests, Other) and returns an empty route table.
 */

import type { ParsedFile, ParsedRoute } from "../types";
import type { FrameworkAdapter } from "./types";

export const nullAdapter: FrameworkAdapter = {
  name: "None detected",

  matches(): boolean {
    return true;
  },

  enrichFile(file: ParsedFile): ParsedFile {
    const rel = file.relativePath.toLowerCase();
    const name = file.name.toLowerCase();

    if (
      name.includes(".test.") ||
      name.includes(".spec.") ||
      rel.startsWith("test/") ||
      rel.includes("/test/") ||
      rel.includes("/tests/") ||
      rel.includes("/__tests__/")
    ) {
      return { ...file, role: "test" };
    }

    if (file.extension === ".tsx" || file.extension === ".jsx") {
      return { ...file, role: "component" };
    }

    if (
      file.extension === ".ts" ||
      file.extension === ".mts" ||
      file.extension === ".cts"
    ) {
      return { ...file, role: "typescript" };
    }

    if (
      file.extension === ".js" ||
      file.extension === ".mjs" ||
      file.extension === ".cjs"
    ) {
      return { ...file, role: "javascript" };
    }

    return { ...file, role: "other" };
  },

  extractRoutes(): ParsedRoute[] {
    return [];
  },
};
