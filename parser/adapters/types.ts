/**
 * Types and contracts for framework adapters.
 *
 * An adapter enriches files with concrete roles and extracts exact routes
 * using framework-specific AST inspections and conventions.
 *
 * No Next, React, or database imports are permitted in parser code.
 */

import type { SourceFile } from "ts-morph";
import type { ParsedFile, ParsedRoute } from "../types";

export interface FrameworkDetectionContext {
  /** Absolute path to the repository root. */
  root: string;
  /** Absolute paths of all identified source files. */
  sourcePaths: string[];
  /** Relative paths of all identified source files. */
  relativePaths: string[];
  /** Parsed package.json if present in the repository root. */
  packageJson: Record<string, unknown> | null;
}

export interface FrameworkAdapter {
  /** The human-readable name of the framework, e.g. "Next.js", "NestJS", "React". */
  readonly name: string;

  /**
   * Evaluates whether this repository matches the framework.
   * Evaluated in fixed order; the first match wins.
   */
  matches(context: FrameworkDetectionContext): boolean;

  /**
   * Enriches a file with framework-specific metadata (e.g. concrete role).
   * Called once per file after the file object is built.
   */
  enrichFile(file: ParsedFile, sourceFile?: SourceFile): ParsedFile;

  /**
   * Extracts exact routes from this file's AST.
   * Routes are exact or absent: if either the method or full pattern
   * requires inference or cannot be recovered from syntax, emits nothing.
   */
  extractRoutes(file: ParsedFile, sourceFile?: SourceFile): ParsedRoute[];
}
