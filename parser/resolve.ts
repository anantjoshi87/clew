/**
 * Import resolver.
 *
 * Given a source file and a raw import specifier, resolves to an absolute
 * path inside the repository (or reports why it couldn't).
 *
 * Resolution order:
 *  1. Bare package specifier  → "external"
 *  2. Relative path           → try exact, then with each candidate extension,
 *                               then as an index file inside a directory
 *  3. Absolute path           → "external" (outside repository)
 *
 * This resolver is structural: it reads the filesystem, resolves aliases from
 * tsconfig paths, and reports failures. It does not guess. It does not invent.
 *
 * No web framework, UI, or database imports anywhere in this file.
 */

import * as path from "node:path";
import * as fs from "node:fs";

/** Extensions tried in order when a specifier has no extension. */
const CANDIDATE_EXTENSIONS = [
  ".ts",
  ".tsx",
  ".js",
  ".jsx",
  ".mts",
  ".mjs",
  ".cts",
  ".cjs",
];

/** Index filenames tried when a specifier resolves to a directory. */
const INDEX_NAMES = CANDIDATE_EXTENSIONS.map((ext) => `index${ext}`);

export type ResolveOutcome =
  | { kind: "resolved"; absolutePath: string }
  | { kind: "external"; specifier: string }
  | { kind: "unresolved"; reason: string };

/**
 * Path aliases extracted from a tsconfig: maps from prefix to list of target dirs.
 * e.g. { "@/*": ["/repo/src/"] }
 */
export type PathAliases = Record<string, string[]>;

/**
 * Parse the `paths` section of a tsconfig.json into PathAliases.
 * Returns an empty object if none exist.
 */
export function parseTsConfigPaths(root: string): PathAliases {
  const tsconfigPath = path.join(root, "tsconfig.json");
  if (!fs.existsSync(tsconfigPath)) return {};

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(tsconfigPath, "utf8"));
  } catch {
    return {};
  }

  if (
    typeof raw !== "object" ||
    raw === null ||
    !("compilerOptions" in raw) ||
    typeof (raw as Record<string, unknown>).compilerOptions !== "object"
  ) {
    return {};
  }

  const co = (raw as Record<string, unknown>).compilerOptions as Record<
    string,
    unknown
  >;
  if (typeof co.paths !== "object" || co.paths === null) return {};

  const rawPaths = co.paths as Record<string, unknown>;

  // baseUrl is needed to resolve the path targets.
  const baseUrl =
    typeof co.baseUrl === "string"
      ? path.resolve(root, co.baseUrl)
      : root;

  const aliases: PathAliases = {};
  for (const [pattern, targets] of Object.entries(rawPaths)) {
    if (!Array.isArray(targets)) continue;
    // Strip trailing `*` from pattern to get prefix.
    const prefix = pattern.endsWith("/*")
      ? pattern.slice(0, -2)
      : pattern.endsWith("*")
      ? pattern.slice(0, -1)
      : pattern;

    aliases[prefix] = targets.map((t: unknown) => {
      if (typeof t !== "string") return baseUrl;
      // Strip trailing `*` from target.
      const stripped = t.endsWith("/*")
        ? t.slice(0, -2)
        : t.endsWith("*")
        ? t.slice(0, -1)
        : t;
      return path.resolve(baseUrl, stripped);
    });
  }
  return aliases;
}

/** Apply path aliases, returning the resolved specifier or null if no alias matched. */
function applyAliases(
  specifier: string,
  aliases: PathAliases
): string | null {
  for (const [prefix, targets] of Object.entries(aliases)) {
    if (specifier === prefix || specifier.startsWith(prefix + "/")) {
      const rest = specifier.slice(prefix.length);
      // Use the first target (same as tsc default).
      const target = targets[0];
      if (target === undefined) continue;
      return path.join(target, rest);
    }
  }
  return null;
}

function tryExtensions(base: string): string | null {
  // Exact path (specifier already had extension or resolved to exact file).
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return base;

  // Try appending each candidate extension.
  for (const ext of CANDIDATE_EXTENSIONS) {
    const candidate = base + ext;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
      return candidate;
    }
  }

  // Try as a directory with an index file.
  if (fs.existsSync(base) && fs.statSync(base).isDirectory()) {
    for (const idx of INDEX_NAMES) {
      const candidate = path.join(base, idx);
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return candidate;
      }
    }
  }

  return null;
}

/**
 * Resolve an import specifier to an absolute path.
 *
 * @param specifier   The raw import string from the source.
 * @param sourceFile  Absolute path of the file containing the import.
 * @param root        Absolute path of the repository root.
 * @param aliases     Path aliases from tsconfig.
 */
export function resolveSpecifier(
  specifier: string,
  sourceFile: string,
  root: string,
  aliases: PathAliases
): ResolveOutcome {
  // 1. Bare package specifier (not relative, not absolute).
  if (!specifier.startsWith(".") && !specifier.startsWith("/")) {
    // Check if an alias matches before concluding it's external.
    const aliasResolved = applyAliases(specifier, aliases);
    if (aliasResolved !== null) {
      const found = tryExtensions(aliasResolved);
      if (found !== null) {
        return { kind: "resolved", absolutePath: found };
      }
      return {
        kind: "unresolved",
        reason: `alias matched (${specifier} → ${aliasResolved}) but no file found`,
      };
    }
    return { kind: "external", specifier };
  }

  // 2. Absolute path (starts with /).
  if (specifier.startsWith("/")) {
    if (!specifier.startsWith(root)) {
      return { kind: "external", specifier };
    }
    const found = tryExtensions(specifier);
    return found !== null
      ? { kind: "resolved", absolutePath: found }
      : { kind: "unresolved", reason: `absolute path not found: ${specifier}` };
  }

  // 3. Relative path.
  const sourceDir = path.dirname(sourceFile);
  const resolved = path.resolve(sourceDir, specifier);

  // Make sure the resolved path is inside the root.
  const rel = path.relative(root, resolved);
  if (rel.startsWith("..")) {
    return { kind: "external", specifier };
  }

  const found = tryExtensions(resolved);
  if (found !== null) {
    return { kind: "resolved", absolutePath: found };
  }

  return {
    kind: "unresolved",
    reason: `file not found: ${path.relative(root, resolved)}`,
  };
}
