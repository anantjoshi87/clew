/**
 * Core parser.
 *
 * Takes a repository root and an optional adapter.
 * Returns ParseResult. Does not write anything, does not fetch anything.
 *
 * ts-morph is used for AST parsing — it understands TypeScript syntax without
 * running the compiler, which means it's fast and produces no output files.
 *
 * No web framework, UI, or database imports anywhere in this file.
 */

import * as path from "node:path";
import * as fs from "node:fs";
import { Project, SyntaxKind, StringLiteral } from "ts-morph";

import { walkRepository, countLines, hashFile } from "./walk";
import { resolveSpecifier, parseTsConfigPaths } from "./resolve";
import { computeFanCounts } from "./graph";
import { nullAdapter } from "./adapter";
import type { FrameworkAdapter } from "./adapter";
import type {
  ParsedFile,
  ParsedEdge,
  ParseResult,
  EdgeKind,
  CoverageSummary,
} from "./types";

/**
 * Extract all import edges from a single source file using the ts-morph AST.
 *
 * Covers:
 *  - Static import declarations:    import x from "..."
 *  - Static re-export declarations: export { x } from "..."  /  export * from "..."
 *  - Dynamic imports with a literal string argument: import("...")
 *
 * Everything else is left for later phases.
 */
function extractEdges(
  sourceFile: import("ts-morph").SourceFile,
  absolutePath: string,
  root: string,
  aliases: import("./resolve.js").PathAliases
): ParsedEdge[] {
  const edges: ParsedEdge[] = [];

  function addEdge(specifier: string, kind: EdgeKind): void {
    const outcome = resolveSpecifier(specifier, absolutePath, root, aliases);

    if (outcome.kind === "external") {
      // External edges are counted for coverage but don't become graph edges.
      edges.push({
        sourceFile: absolutePath,
        targetFile: null,
        importSpecifier: specifier,
        kind,
        isResolved: false,
        unresolvedReason: `external package: ${outcome.specifier}`,
      });
      return;
    }

    if (outcome.kind === "unresolved") {
      edges.push({
        sourceFile: absolutePath,
        targetFile: null,
        importSpecifier: specifier,
        kind,
        isResolved: false,
        unresolvedReason: outcome.reason,
      });
      return;
    }

    edges.push({
      sourceFile: absolutePath,
      targetFile: outcome.absolutePath,
      importSpecifier: specifier,
      kind,
      isResolved: true,
    });
  }

  // Static import declarations.
  for (const decl of sourceFile.getImportDeclarations()) {
    addEdge(decl.getModuleSpecifierValue(), "import");
  }

  // Re-export declarations (export { x } from "..." and export * from "...").
  for (const decl of sourceFile.getExportDeclarations()) {
    const specifier = decl.getModuleSpecifierValue();
    if (specifier !== undefined) {
      addEdge(specifier, "reexport");
    }
  }

  // Dynamic imports: import("...") — only literal string arguments.
  sourceFile.forEachDescendant((node) => {
    if (node.getKind() !== SyntaxKind.CallExpression) return;
    const call = node.asKindOrThrow(SyntaxKind.CallExpression);
    if (call.getExpression().getKind() !== SyntaxKind.ImportKeyword) return;
    const args = call.getArguments();
    if (args.length === 0) return;
    const first = args[0];
    if (first.getKind() === SyntaxKind.StringLiteral) {
      addEdge((first as StringLiteral).getLiteralValue(), "dynamic");
    }
    // Non-literal dynamic imports (import(variable)) are silently skipped —
    // they cannot be resolved statically and the spec says don't guess.
  });

  return edges;
}

/**
 * Build the coverage summary from all edges collected across all files.
 */
function buildCoverage(edges: ParsedEdge[]): CoverageSummary {
  let resolved = 0;
  let external = 0;
  let unresolved = 0;
  const unresolvedExamples: CoverageSummary["unresolvedExamples"] = [];

  for (const edge of edges) {
    if (edge.isResolved) {
      resolved++;
    } else if (edge.unresolvedReason?.startsWith("external package:")) {
      external++;
    } else {
      unresolved++;
      if (unresolvedExamples.length < 10) {
        unresolvedExamples.push({
          sourceFile: edge.sourceFile,
          importSpecifier: edge.importSpecifier,
          reason: edge.unresolvedReason ?? "unknown",
        });
      }
    }
  }

  return {
    totalImportsSeen: edges.length,
    resolved,
    external,
    unresolved,
    unresolvedExamples,
  };
}

/**
 * Deduplicate edges.
 *
 * Two edges with the same (sourceFile, targetFile, kind) are the same edge.
 * The spec says fan counts come from the deduplicated list.
 */
function deduplicateEdges(edges: ParsedEdge[]): ParsedEdge[] {
  const seen = new Set<string>();
  return edges.filter((e) => {
    const target = e.targetFile ?? e.importSpecifier;
    const key = `${e.sourceFile}|${target}|${e.kind}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export interface ParseOptions {
  adapter?: FrameworkAdapter;
}

/**
 * Parse a repository.
 *
 * @param root     Absolute path to the repository root.
 * @param options  Optional: provide an adapter for framework enrichment.
 */
export function parse(root: string, options: ParseOptions = {}): ParseResult {
  const adapter = options.adapter ?? nullAdapter;
  const aliases = parseTsConfigPaths(root);

  // 1. Walk the repository and identify source files.
  const { sourcePaths, skipped } = walkRepository(root);

  // 2. Create a ts-morph project.  We use addSourceFilesFromTsConfig only
  //    if a tsconfig is present — otherwise we add files individually.
  //    We always use skipAddingFilesFromTsConfig so we control exactly which
  //    files are parsed.
  const tsconfigPath = path.join(root, "tsconfig.json");
  const hasTsConfig = fs.existsSync(tsconfigPath);

  const project = new Project({
    tsConfigFilePath: hasTsConfig ? tsconfigPath : undefined,
    skipAddingFilesFromTsConfig: true,
    // Don't emit — we're only reading.
    compilerOptions: {
      noEmit: true,
      // Suppress all diagnostics; we're not type-checking, just reading imports.
      noUnusedLocals: false,
      noUnusedParameters: false,
    },
  });

  // 3. Parse each source file.
  const files: ParsedFile[] = [];
  const allEdges: ParsedEdge[] = [];

  for (const abs of sourcePaths) {
    let sourceFile: import("ts-morph").SourceFile;
    try {
      sourceFile = project.addSourceFileAtPath(abs);
    } catch (err) {
      skipped.push({
        path: abs,
        relativePath: path.relative(root, abs),
        reason: "parse_error",
        detail: err instanceof Error ? err.message : String(err),
      });
      continue;
    }

    const rel = path.relative(root, abs);
    const ext = path.extname(abs);
    const folder = path.dirname(rel);

    let file: ParsedFile = {
      path: abs,
      relativePath: rel,
      folder: folder === "." ? "" : folder,
      name: path.basename(abs),
      extension: ext,
      lines: countLines(abs),
      contentHash: hashFile(abs),
      fanIn: 0,
      fanOut: 0,
    };

    file = adapter.enrichFile(file);
    files.push(file);

    // Extract edges for this file.
    const edges = extractEdges(sourceFile, abs, root, aliases);
    allEdges.push(...edges);
  }

  // 4. Deduplicate edges, then compute fan-in/fan-out.
  const uniqueEdges = deduplicateEdges(allEdges);
  const filesWithCounts = computeFanCounts(files, uniqueEdges);

  // 5. Build the coverage summary.
  const coverage = buildCoverage(allEdges);

  return {
    root,
    parsedAt: new Date().toISOString(),
    files: filesWithCounts,
    edges: uniqueEdges,
    skipped,
    coverage,
  };
}
