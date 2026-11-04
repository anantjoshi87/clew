/**
 * Framework detection logic.
 *
 * Infers framework from imported packages or key configuration files.
 * Pure function: no IO, no network, runs entirely in-memory.
 */

import type { ParsedEdge, ParsedFile } from "../../parser/types";

function getPackageRoot(specifier: string): string {
  const clean = specifier.trim().toLowerCase();
  if (clean.startsWith("@")) {
    const parts = clean.split("/");
    return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : clean;
  }
  return clean.split("/")[0];
}

function getEdgeSpecifiers(edge: ParsedEdge): string[] {
  const specs: string[] = [];
  if (edge.importSpecifier) {
    specs.push(edge.importSpecifier);
  }
  if (edge.unresolvedReason) {
    const prefix = "external package:";
    const lower = edge.unresolvedReason.toLowerCase();
    const idx = lower.indexOf(prefix);
    if (idx !== -1) {
      specs.push(edge.unresolvedReason.slice(idx + prefix.length).trim());
    }
  }
  return specs;
}

const APP_ROUTER_REGEX =
  /^(?:(?:apps|packages)\/[^/]+\/)?(?:src\/)?app\/(.+)$/i;

const PAGES_ROUTER_REGEX =
  /^(?:(?:apps|packages)\/[^/]+\/)?(?:src\/)?pages\/(.+)$/i;

export function detectFramework(
  edges: ParsedEdge[],
  files: ParsedFile[]
): string {
  // Check imports and external package reasons using exact package root matching
  for (const edge of edges) {
    for (const spec of getEdgeSpecifiers(edge)) {
      const root = getPackageRoot(spec);

      if (root === "next") {
        return "Next.js";
      }
      if (root === "hono") {
        return "Hono";
      }
      if (root === "express") {
        return "Express";
      }
      if (root === "fastify") {
        return "Fastify";
      }
      if (root === "remix" || root.startsWith("@remix-run/")) {
        return "Remix";
      }
      if (root === "astro") {
        return "Astro";
      }
      if (root === "svelte" || root.startsWith("@sveltejs/")) {
        return "SvelteKit";
      }
    }
  }

  // Check file naming patterns
  for (const file of files) {
    const rel = file.relativePath.toLowerCase();
    if (rel.includes("next.config.") || APP_ROUTER_REGEX.test(rel)) {
      return "Next.js";
    }
    // pages/ path only counts as Next.js evidence when there is also a Next.js
    // config file or an app/ path, to avoid classifying Astro or other projects
    // that happen to have a folder named "pages/".
    if (PAGES_ROUTER_REGEX.test(rel)) {
      const hasNextEvidence = files.some(
        (f) =>
          f.relativePath.toLowerCase().includes("next.config.") ||
          APP_ROUTER_REGEX.test(f.relativePath.toLowerCase())
      );
      if (hasNextEvidence) {
        return "Next.js";
      }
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

/**
 * Count recoverable routes based on framework conventions.
 * If routes are not syntax-recoverable by conventions, returns 0.
 */
export function countRoutes(framework: string, files: ParsedFile[]): number {
  if (framework !== "Next.js") {
    return 0;
  }

  return files.filter((file) => {
    const rel = file.relativePath.toLowerCase();
    const name = file.name.toLowerCase();

    // App Router
    const isAppPage =
      APP_ROUTER_REGEX.test(rel) &&
      (name === "page.tsx" ||
        name === "page.jsx" ||
        name === "page.js" ||
        name === "page.ts");

    const isAppRoute =
      APP_ROUTER_REGEX.test(rel) &&
      (name === "route.ts" || name === "route.js");

    // Pages Router
    const pagesMatch = PAGES_ROUTER_REGEX.exec(rel);
    if (pagesMatch) {
      const afterPages = pagesMatch[1];
      const isSpecialFile =
        name.startsWith("_") ||
        afterPages.split("/").some((seg) => seg.startsWith("_"));

      if (!isSpecialFile) {
        return true;
      }
    }

    return isAppPage || isAppRoute;
  }).length;
}
