/**
 * The contract for parser output.
 *
 * Everything downstream reads this shape. Changing it is a breaking change
 * to any code that consumes the output file.
 */

export type EdgeKind = "import" | "reexport" | "dynamic" | "require";

export interface ParsedEdge {
  /** Absolute path of the file that contains the import statement. */
  sourceFile: string;
  /**
   * Absolute path of the resolved target file, or null if unresolved.
   * Unresolved edges always have a reason; resolved edges never do.
   */
  targetFile: string | null;
  /** The raw import specifier as it appeared in source. */
  importSpecifier: string;
  kind: EdgeKind;
  isResolved: boolean;
  /** Present only when isResolved is false. */
  unresolvedReason?: string;
}

export interface ParsedFile {
  /** Database ID of the file record when loaded from storage. */
  id?: string;
  /** Absolute path to the file. */
  path: string;
  /** Path relative to the repository root, used as the stable identifier. */
  relativePath: string;
  /** Directory portion of relativePath, e.g. "src/components". */
  folder: string;
  /** Filename without directory. */
  name: string;
  /** File extension including the dot, e.g. ".ts". */
  extension: string;
  /** Number of source lines. */
  lines: number;
  /** SHA-256 hex digest of file contents. */
  contentHash: string;
  /** How many other files import this file (computed after dedup). */
  fanIn: number;
  /** How many files this file imports (computed after dedup, resolved only). */
  fanOut: number;
  /** Role assigned by the framework adapter, e.g. "page", "controller", "service". */
  role?: string;
  /** Exported names from the module (ES named exports or CommonJS exports). */
  exports?: string[];
}

export interface ParsedRoute {
  /** Relative path of the file defining this route. */
  sourceFile: string;
  /** Complete URL pattern, e.g. "/cats/:id" or "/api/users/[id]". */
  path: string;
  /** HTTP method in uppercase, e.g. "GET", "POST", "ALL". */
  method: string;
  /** Line number where route handler is declared (1-indexed). */
  line?: number;
}

export type SkipReason =
  | "ignored_pattern"   // matched .gitignore or a built-in exclusion list
  | "non_source"        // not a .ts/.tsx/.js/.jsx/.mts/.mjs file
  | "parse_error";      // file is source but ts-morph threw during parse

export interface SkippedFile {
  path: string;
  relativePath: string;
  reason: SkipReason;
  detail?: string;
}

export type CoverageOutcome =
  | "resolved"       // resolved to a file inside the repository
  | "external"       // resolved to a node_modules package or absolute path outside root
  | "unresolved";    // could not be resolved; reason is stored on the edge

export interface CoverageSummary {
  totalImportsSeen: number;
  resolved: number;
  external: number;
  unresolved: number;
  /** Up to 10 example unresolved edges, for quick diagnosis. */
  unresolvedExamples: Array<{
    sourceFile: string;
    importSpecifier: string;
    reason: string;
  }>;
}

export interface ParseResult {
  /** Absolute path of the repository root that was parsed. */
  root: string;
  /** ISO 8601 timestamp of when this run completed. */
  parsedAt: string;
  /** Detected framework name if an adapter matched, e.g. "Next.js", "NestJS", "React". */
  framework?: string;
  files: ParsedFile[];
  edges: ParsedEdge[];
  /** Routes extracted by framework adapters with exact methods and patterns. */
  routes?: ParsedRoute[];
  skipped: SkippedFile[];
  coverage: CoverageSummary;
}
