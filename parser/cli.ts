#!/usr/bin/env node
/**
 * CLI: run the parser against a directory, print a summary, optionally write output.
 *
 * Usage:
 *   node --import tsx/esm parser/cli.ts <directory> [--out <file.json>]
 *
 * The printed summary covers:
 *   - files found, files parsed, files skipped (the three must add up)
 *   - reasons for every skip
 *   - coverage breakdown (resolved / external / unresolved)
 *   - examples of unresolved imports
 *   - distinct folder count
 *
 * If --out is supplied, the full ParseResult is written as JSON to that path.
 * Reading it back with JSON.parse gives the same structure (types hold).
 *
 * No web framework, UI, or database imports anywhere in this file.
 */

import * as path from "node:path";
import * as fs from "node:fs";
import { parse } from "./index";
import type { ParseResult } from "./types";

function fail(msg: string): never {
  console.error(`error: ${msg}`);
  process.exit(1);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0) {
    console.log(
      "Usage: parse <directory> [--out <output.json>]\n\n" +
        "Parses a TypeScript/JavaScript repository and prints a summary.\n" +
        "With --out, writes the full result as JSON to the given file."
    );
    process.exit(0);
  }

  const dirArg = args[0];
  if (!dirArg) fail("first argument must be a directory path");

  const root = path.resolve(dirArg);
  if (!fs.existsSync(root)) fail(`directory not found: ${root}`);
  if (!fs.statSync(root).isDirectory()) fail(`not a directory: ${root}`);

  let outFile: string | null = null;
  const outIdx = args.indexOf("--out");
  if (outIdx !== -1) {
    outFile = args[outIdx + 1] ?? null;
    if (!outFile) fail("--out requires a filename");
    outFile = path.resolve(outFile);
  }

  console.log(`\nParsing ${root}\n`);

  const result: ParseResult = await parse(root);

  // ── Summary ────────────────────────────────────────────────────────────────

  const { files, edges, skipped, coverage, framework, routes } = result;

  const sourceCount = files.length;
  const skippedCount = skipped.length;
  const totalSeen = sourceCount + skippedCount;

  if (framework) {
    console.log(`Framework:    ${framework}`);
  }
  if (routes && routes.length > 0) {
    console.log(`Routes:       ${routes.length}`);
  }
  console.log(`Files seen:   ${totalSeen}`);
  console.log(`  Parsed:     ${sourceCount}`);
  console.log(`  Skipped:    ${skippedCount}`);
  console.log(`  (sum:       ${sourceCount + skippedCount})`);
  console.log();

  // ── Skip breakdown ─────────────────────────────────────────────────────────

  if (skippedCount > 0) {
    // Group by reason.
    const byReason = new Map<string, number>();
    for (const s of skipped) {
      // Simplify for readability: collapse per-extension into one line.
      const coarse = s.reason === "non_source" && s.detail?.startsWith("extension")
        ? `non_source: ${s.detail}`
        : s.reason;
      byReason.set(coarse, (byReason.get(coarse) ?? 0) + 1);
    }
    console.log("Skip reasons:");
    for (const [reason, count] of [...byReason.entries()].sort((a, b) => b[1] - a[1])) {
      console.log(`  ${count.toString().padStart(5)}  ${reason}`);
    }
    console.log();
  }

  // ── Folders ────────────────────────────────────────────────────────────────

  const distinctFolders = new Set(files.map((f) => f.folder || "(root)"));
  console.log(`Distinct folders: ${distinctFolders.size}`);

  // List a sample of folders (up to 10) for quick inspection.
  const folderList = [...distinctFolders].sort().slice(0, 10);
  for (const folder of folderList) {
    const count = files.filter((f) => (f.folder || "(root)") === folder).length;
    console.log(`  ${folder}  (${count} file${count !== 1 ? "s" : ""})`);
  }
  if (distinctFolders.size > 10) {
    console.log(`  … and ${distinctFolders.size - 10} more`);
  }
  console.log();

  // ── Edges ──────────────────────────────────────────────────────────────────

  const importCount = edges.filter((e) => e.kind === "import").length;
  const reexportCount = edges.filter((e) => e.kind === "reexport").length;
  const dynamicCount = edges.filter((e) => e.kind === "dynamic").length;
  const requireCount = edges.filter((e) => e.kind === "require").length;

  console.log(`Edges (deduplicated):`);
  console.log(`  import   ${importCount}`);
  console.log(`  reexport ${reexportCount}`);
  console.log(`  dynamic  ${dynamicCount}`);
  console.log(`  require  ${requireCount}`);
  console.log(`  total    ${edges.length}`);
  console.log();

  // ── Coverage ───────────────────────────────────────────────────────────────

  console.log(`Coverage:`);
  console.log(`  Total imports seen:  ${coverage.totalImportsSeen}`);
  console.log(`  Resolved (internal): ${coverage.resolved}`);
  console.log(`  External (packages): ${coverage.external}`);
  console.log(`  Unresolved:          ${coverage.unresolved}`);

  if (coverage.unresolvedExamples.length > 0) {
    console.log();
    console.log("Unresolved examples:");
    for (const ex of coverage.unresolvedExamples) {
      const relSrc = path.relative(root, ex.sourceFile);
      console.log(`  ${relSrc}`);
      console.log(`    import ${JSON.stringify(ex.importSpecifier)}`);
      console.log(`    reason: ${ex.reason}`);
    }
  }
  console.log();

  // ── Re-export audit (for barrel-file repos) ─────────────────────────────

  const reexportEdges = edges.filter((e) => e.kind === "reexport");
  if (reexportEdges.length > 0) {
    const resolvedReexports = reexportEdges.filter((e) => e.isResolved).length;
    const externalReexports = reexportEdges.filter((e) => !e.isResolved && e.unresolvedReason?.startsWith("external package:")).length;
    const unresolvedReexports = reexportEdges.filter((e) => !e.isResolved && !e.unresolvedReason?.startsWith("external")).length;
    console.log(`Re-exports: ${reexportEdges.length} found, ${resolvedReexports} resolved`);
    if (externalReexports > 0) {
      console.log(`  (${externalReexports} external package re-export${externalReexports > 1 ? "s" : ""})`);
    }
    if (unresolvedReexports > 0) {
      console.log(`  ${unresolvedReexports} unresolved re-exports (see coverage examples above for reasons)`);
    }
    console.log();
  }

  // ── Write output ──────────────────────────────────────────────────────────

  if (outFile !== null) {
    const json = JSON.stringify(result, null, 2);
    fs.writeFileSync(outFile, json, "utf8");
    console.log(`Output written to ${outFile}`);
    console.log(`  ${json.length.toLocaleString()} bytes`);

    // Round-trip check: parse the JSON back and verify top-level field counts.
    const roundTripped = JSON.parse(fs.readFileSync(outFile, "utf8")) as ParseResult;
    const match =
      roundTripped.files.length === result.files.length &&
      roundTripped.edges.length === result.edges.length &&
      roundTripped.skipped.length === result.skipped.length;
    console.log(`  Round-trip: ${match ? "✓ types hold" : "✗ MISMATCH — investigate"}`);
    console.log();
  }

  console.log(`Parsed at: ${result.parsedAt}`);
  console.log();
}

void main();
