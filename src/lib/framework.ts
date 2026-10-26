/**
 * Framework detection logic.
 *
 * Infers framework from imported packages or key configuration files.
 * Pure function: no IO, no network, runs entirely in-memory.
 */

import type { ParsedEdge, ParsedFile } from "../../parser/types";

export function detectFramework(
  edges: ParsedEdge[],
  files: ParsedFile[]
): string {
  // Check imports and external package reasons
  for (const edge of edges) {
    const spec = edge.importSpecifier.toLowerCase();
    const reason = edge.unresolvedReason?.toLowerCase() ?? "";

    if (
      spec === "next" ||
      spec.startsWith("next/") ||
      reason.includes("package: next")
    ) {
      return "Next.js";
    }
    if (
      spec === "hono" ||
      spec.startsWith("hono/") ||
      reason.includes("package: hono")
    ) {
      return "Hono";
    }
    if (
      spec === "express" ||
      spec.startsWith("express/") ||
      reason.includes("package: express")
    ) {
      return "Express";
    }
    if (
      spec === "fastify" ||
      spec.startsWith("fastify/") ||
      reason.includes("package: fastify")
    ) {
      return "Fastify";
    }
    if (
      spec === "remix" ||
      spec.startsWith("@remix-run/") ||
      reason.includes("package: @remix-run")
    ) {
      return "Remix";
    }
    if (
      spec === "astro" ||
      spec.startsWith("astro/") ||
      reason.includes("package: astro")
    ) {
      return "Astro";
    }
    if (
      spec === "svelte" ||
      spec.startsWith("@sveltejs/") ||
      reason.includes("package: @sveltejs")
    ) {
      return "SvelteKit";
    }
  }

  // Check file naming patterns
  for (const file of files) {
    const rel = file.relativePath.toLowerCase();
    if (
      rel.includes("next.config.") ||
      rel.startsWith("src/app/") ||
      rel.startsWith("app/")
    ) {
      return "Next.js";
    }
    if (rel.includes("astro.config.")) {
      return "Astro";
    }
    if (
      rel.includes("vite.config.") &&
      files.some((f) => f.extension === ".tsx")
    ) {
      return "Vite + React";
    }
  }

  return "None detected";
}
