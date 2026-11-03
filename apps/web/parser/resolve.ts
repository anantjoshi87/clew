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
 * Strip comments (// and /* *\/) and trailing commas from JSON strings (JSONC).
 */
export function stripJsonComments(json: string): string {
  let insideString = false;
  let stringChar = "";
  let isEscaped = false;
  let result = "";

  for (let i = 0; i < json.length; i++) {
    const char = json[i];
    const nextChar = json[i + 1];

    if (insideString) {
      result += char;
      if (isEscaped) {
        isEscaped = false;
      } else if (char === "\\") {
        isEscaped = true;
      } else if (char === stringChar) {
        insideString = false;
      }
      continue;
    }

    if (char === '"' || char === "'") {
      insideString = true;
      stringChar = char;
      result += char;
      continue;
    }

    if (char === "/" && nextChar === "/") {
      const newlineIdx = json.indexOf("\n", i);
      if (newlineIdx === -1) break;
      i = newlineIdx;
      result += "\n";
      continue;
    }

    if (char === "/" && nextChar === "*") {
      const closeIdx = json.indexOf("*/", i + 2);
      if (closeIdx === -1) break;
      i = closeIdx + 1;
      continue;
    }

    result += char;
  }

  return result.replace(/,\s*([}\]])/g, "$1");
}

/**
 * Parse a tsconfig.json or jsconfig.json file into PathAliases.
 * Supports JSONC, extends, and baseUrl.
 */
export function parseTsConfigFile(
  configPath: string,
  visited = new Set<string>()
): PathAliases {
  if (!fs.existsSync(configPath) || visited.has(configPath)) return {};
  visited.add(configPath);

  const configDir = path.dirname(configPath);
  let raw: unknown;
  try {
    const content = stripJsonComments(fs.readFileSync(configPath, "utf8"));
    raw = JSON.parse(content);
  } catch {
    return {};
  }

  if (typeof raw !== "object" || raw === null) return {};

  const record = raw as Record<string, unknown>;
  let extendedAliases: PathAliases = {};

  if (typeof record.extends === "string") {
    let extendedPath = record.extends;
    if (extendedPath.startsWith(".")) {
      extendedPath = path.resolve(configDir, extendedPath);
      if (!extendedPath.endsWith(".json")) {
        extendedPath =
          fs.existsSync(extendedPath) && fs.statSync(extendedPath).isDirectory()
            ? path.join(extendedPath, "tsconfig.json")
            : extendedPath + ".json";
      }
      extendedAliases = parseTsConfigFile(extendedPath, visited);
    }
  }

  if (
    !("compilerOptions" in record) ||
    typeof record.compilerOptions !== "object" ||
    record.compilerOptions === null
  ) {
    return extendedAliases;
  }

  const co = record.compilerOptions as Record<string, unknown>;
  if (typeof co.paths !== "object" || co.paths === null) {
    return extendedAliases;
  }

  const rawPaths = co.paths as Record<string, unknown>;
  const baseUrl =
    typeof co.baseUrl === "string"
      ? path.resolve(configDir, co.baseUrl)
      : configDir;

  const currentAliases: PathAliases = {};
  for (const [pattern, targets] of Object.entries(rawPaths)) {
    if (!Array.isArray(targets)) continue;
    currentAliases[pattern] = targets.map((t: unknown) => {
      if (typeof t !== "string") return baseUrl;
      return path.resolve(baseUrl, t);
    });
  }

  return { ...extendedAliases, ...currentAliases };
}

/** Cache mapping directory path to resolved PathAliases. */
const dirAliasesCache = new Map<string, PathAliases>();

/**
 * Get path aliases for a specific source file by locating the nearest tsconfig.json
 * or jsconfig.json in its directory hierarchy up to repository root.
 */
export function getAliasesForFile(sourceFile: string, root: string): PathAliases {
  const dir = path.dirname(sourceFile);
  if (!dir.startsWith(root)) return {};

  if (dirAliasesCache.has(dir)) {
    return dirAliasesCache.get(dir)!;
  }

  // Build directory chain from root down to dir
  const chain: string[] = [];
  let curr = dir;
  while (curr.startsWith(root)) {
    chain.push(curr);
    if (curr === root) break;
    curr = path.dirname(curr);
  }
  chain.reverse();

  let accumulatedAliases: PathAliases = {};
  for (const d of chain) {
    if (dirAliasesCache.has(d)) {
      accumulatedAliases = dirAliasesCache.get(d)!;
      continue;
    }

    const tsconfig = path.join(d, "tsconfig.json");
    const jsconfig = path.join(d, "jsconfig.json");
    let localAliases: PathAliases = {};

    if (fs.existsSync(tsconfig)) {
      localAliases = parseTsConfigFile(tsconfig);
    } else if (fs.existsSync(jsconfig)) {
      localAliases = parseTsConfigFile(jsconfig);
    }

    accumulatedAliases = { ...accumulatedAliases, ...localAliases };
    dirAliasesCache.set(d, accumulatedAliases);
  }

  return accumulatedAliases;
}

/**
 * Parse the `paths` section of a tsconfig.json into PathAliases.
 * Returns an empty object if none exist.
 */
export function parseTsConfigPaths(root: string): PathAliases {
  const tsconfig = path.join(root, "tsconfig.json");
  if (fs.existsSync(tsconfig)) {
    return parseTsConfigFile(tsconfig);
  }
  const jsconfig = path.join(root, "jsconfig.json");
  if (fs.existsSync(jsconfig)) {
    return parseTsConfigFile(jsconfig);
  }
  return {};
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
    // 1. Check exact alias match
    if (aliases[specifier]) {
      for (const target of aliases[specifier]) {
        if (
          target.includes(`${path.sep}node_modules${path.sep}`) ||
          target.includes("/node_modules/")
        ) {
          const found = tryExtensions(target);
          if (found !== null) return { kind: "resolved", absolutePath: found };
          return { kind: "external", specifier };
        }
        const found = tryExtensions(target);
        if (found !== null) return { kind: "resolved", absolutePath: found };
      }
      return {
        kind: "unresolved",
        reason: `alias matched (${specifier}) but no file found`,
      };
    }

    // 2. Check wildcard & prefix aliases
    // Sort patterns by descending length so most specific pattern matches first
    const sortedAliases = Object.entries(aliases).sort(
      (a, b) => b[0].length - a[0].length
    );

    for (const [pattern, targets] of sortedAliases) {
      if (pattern.includes("*")) {
        const starIdx = pattern.indexOf("*");
        const prefix = pattern.slice(0, starIdx);
        const suffix = pattern.slice(starIdx + 1);

        if (specifier.startsWith(prefix) && specifier.endsWith(suffix)) {
          const starVal = specifier.slice(
            prefix.length,
            specifier.length - suffix.length
          );

          for (const target of targets) {
            const aliasResolved = target.includes("*")
              ? target.replace("*", starVal)
              : path.join(target, starVal);

            if (
              aliasResolved.includes(`${path.sep}node_modules${path.sep}`) ||
              aliasResolved.includes("/node_modules/")
            ) {
              const found = tryExtensions(aliasResolved);
              if (found !== null) return { kind: "resolved", absolutePath: found };
              return { kind: "external", specifier };
            }

            const found = tryExtensions(aliasResolved);
            if (found !== null) return { kind: "resolved", absolutePath: found };
          }

          return {
            kind: "unresolved",
            reason: `alias matched (${pattern}) but no file found`,
          };
        }
      } else if (specifier === pattern || specifier.startsWith(pattern + "/")) {
        const rest = specifier.slice(pattern.length).replace(/^\/+/, "");
        for (const target of targets) {
          const aliasResolved = path.join(target, rest);
          if (
            aliasResolved.includes(`${path.sep}node_modules${path.sep}`) ||
            aliasResolved.includes("/node_modules/")
          ) {
            const found = tryExtensions(aliasResolved);
            if (found !== null) return { kind: "resolved", absolutePath: found };
            return { kind: "external", specifier };
          }
          const found = tryExtensions(aliasResolved);
          if (found !== null) return { kind: "resolved", absolutePath: found };
        }
        return {
          kind: "unresolved",
          reason: `alias matched (${pattern}) but no file found`,
        };
      }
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
