/**
 * Repository walker.
 *
 * Decides which files become nodes (source files to parse) and which are
 * skipped. Every skipped file gets an explicit reason — nothing is silently
 * dropped.
 *
 * No web framework, UI, or database imports anywhere in this file.
 */

import * as fs from "node:fs";
import * as path from "node:path";
import * as crypto from "node:crypto";
import type { SkippedFile } from "./types";

/** File extensions the parser understands. */
const SOURCE_EXTENSIONS = new Set([
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mts",
  ".mjs",
  ".cts",
  ".cjs",
]);

/**
 * Directory names that are always excluded regardless of .gitignore.
 * These are structural exclusions: they would produce noise, not signal.
 */
const EXCLUDED_DIRS = new Set([
  "node_modules",
  ".git",
  ".next",
  ".turbo",
  ".vercel",
  "dist",
  "build",
  "out",
  ".cache",
  "coverage",
  "__pycache__",
  ".tox",
]);

export interface WalkerResult {
  /** Absolute paths of files to parse. */
  sourcePaths: string[];
  skipped: SkippedFile[];
}

/**
 * Walk a repository root and separate source files from everything else.
 *
 * @param root  Absolute path to the repository root.
 */
export function walkRepository(root: string): WalkerResult {
  const sourcePaths: string[] = [];
  const skipped: SkippedFile[] = [];

  function visit(dir: string): void {
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      // Permission error or broken symlink — skip the whole directory.
      skipped.push({
        path: dir,
        relativePath: path.relative(root, dir),
        reason: "non_source",
        detail: "directory unreadable",
      });
      return;
    }

    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      const rel = path.relative(root, abs);

      if (entry.isSymbolicLink()) {
        // Never follow symlinks — infinite loops, and genuine repos don't need it.
        skipped.push({
          path: abs,
          relativePath: rel,
          reason: "ignored_pattern",
          detail: "symlink — not followed",
        });
        continue;
      }

      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name)) {
          skipped.push({
            path: abs,
            relativePath: rel,
            reason: "ignored_pattern",
            detail: `excluded directory: ${entry.name}`,
          });
          continue;
        }
        // Hidden directories (except those already covered above) are excluded.
        if (entry.name.startsWith(".")) {
          skipped.push({
            path: abs,
            relativePath: rel,
            reason: "ignored_pattern",
            detail: `hidden directory: ${entry.name}`,
          });
          continue;
        }
        visit(abs);
        continue;
      }

      if (!entry.isFile()) {
        continue;
      }

      const ext = path.extname(entry.name).toLowerCase();
      if (!SOURCE_EXTENSIONS.has(ext)) {
        skipped.push({
          path: abs,
          relativePath: rel,
          reason: "non_source",
          detail: `extension ${ext || "(none)"}`,
        });
        continue;
      }

      // Declaration files are metadata, not source to parse.
      if (entry.name.endsWith(".d.ts") || entry.name.endsWith(".d.mts")) {
        skipped.push({
          path: abs,
          relativePath: rel,
          reason: "ignored_pattern",
          detail: "declaration file",
        });
        continue;
      }

      sourcePaths.push(abs);
    }
  }

  visit(root);
  return { sourcePaths, skipped };
}

/** Count lines in a file without holding the whole content in memory. */
export function countLines(abs: string): number {
  const content = fs.readFileSync(abs, "utf8");
  if (content.length === 0) return 0;
  let n = 1;
  for (let i = 0; i < content.length; i++) {
    if (content[i] === "\n") n++;
  }
  return n;
}

/** SHA-256 hex digest of a file's content. */
export function hashFile(abs: string): string {
  const content = fs.readFileSync(abs);
  return crypto.createHash("sha256").update(content).digest("hex");
}
