/**
 * Adapter registry and detection engine.
 *
 * Runs framework detection in fixed priority order:
 *   1. Next.js
 *   2. NestJS
 *   3. Express
 *   4. React
 *   5. Fallback (None detected)
 *
 * First match wins. A repository matching nothing receives generic roles
 * and an empty route table.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import type { FrameworkAdapter, FrameworkDetectionContext } from "./types";
import { nextjsAdapter } from "./nextjs";
import { nestjsAdapter } from "./nestjs";
import { expressAdapter } from "./express";
import { reactAdapter } from "./react";
import { nullAdapter } from "./null";

export * from "./types";
export { nextjsAdapter } from "./nextjs";
export { nestjsAdapter } from "./nestjs";
export { expressAdapter } from "./express";
export { reactAdapter } from "./react";
export { nullAdapter } from "./null";

export const ADAPTER_CHAIN: readonly FrameworkAdapter[] = [
  nextjsAdapter,
  nestjsAdapter,
  expressAdapter,
  reactAdapter,
  nullAdapter,
];

/**
 * Detect the appropriate framework adapter for a repository root and source files.
 * Detection runs in a fixed order and the first match wins.
 */
export function detectAdapter(
  root: string,
  sourcePaths: string[]
): FrameworkAdapter {
  let packageJson: Record<string, unknown> | null = null;
  const pkgPath = path.join(root, "package.json");
  if (fs.existsSync(pkgPath)) {
    try {
      const raw = fs.readFileSync(pkgPath, "utf8");
      packageJson = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      packageJson = null;
    }
  }

  const relativePaths = sourcePaths.map((p) => path.relative(root, p));
  const context: FrameworkDetectionContext = {
    root,
    sourcePaths,
    relativePaths,
    packageJson,
  };

  // 1. Dependency checks: every adapter's dependency check runs before path heuristics
  if (context.packageJson) {
    const depContext: FrameworkDetectionContext = {
      ...context,
      sourcePaths: [],
      relativePaths: [],
    };
    for (const adapter of ADAPTER_CHAIN) {
      if (adapter !== nullAdapter && adapter.matches(depContext)) {
        return adapter;
      }
    }
  }

  // 2. Path heuristics and full matches in fixed priority order
  for (const adapter of ADAPTER_CHAIN) {
    if (adapter.matches(context)) {
      return adapter;
    }
  }

  return nullAdapter;
}
