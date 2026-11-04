/**
 * File categorization and framework rail taxonomy logic.
 *
 * This module is 100% pure TypeScript: no Node filesystem or ts-morph imports,
 * ensuring browser components can import it without bloating the client bundle.
 *
 * Implements Phase 8 rail taxonomy constraints:
 *   - Category names are concrete role names (e.g. "Controllers", "Page routes"), never abstractions.
 *   - Rail order is fixed reading order: routable surfaces first, then layers behind them, then plumbing.
 *   - Fixed order per framework — the same repository always presents categories in the same order.
 */

import type { ParsedFile } from "../../parser/types";

export interface FileCategory {
  id: string;
  name: string;
  color: string;
  count: number;
}

export interface CategoryMeta {
  id: string;
  name: string;
  color: string;
}

const APP_ROUTER_REGEX =
  /^(?:(?:apps|packages)\/[^/]+\/)?(?:src\/)?app\/(.+)$/i;

const PAGES_ROUTER_REGEX =
  /^(?:(?:apps|packages)\/[^/]+\/)?(?:src\/)?pages\/(.+)$/i;

// ── Framework Taxonomies (Fixed Reading Order) ─────────────────────────────

export const NEXTJS_TAXONOMY: readonly CategoryMeta[] = [
  { id: "page", name: "Page routes", color: "#3b82f6" },
  { id: "api", name: "API endpoints", color: "#10b981" },
  { id: "server_action", name: "Server actions", color: "#8b5cf6" },
  { id: "layout", name: "Layouts", color: "#6366f1" },
  { id: "loading_error", name: "Loading & error UI", color: "#f59e0b" },
  { id: "component", name: "Components", color: "#06b6d4" },
  { id: "hook", name: "Hooks", color: "#ec4899" },
  { id: "middleware", name: "Middleware", color: "#84cc16" },
  { id: "metadata", name: "Metadata files", color: "#14b8a6" },
  { id: "instrumentation", name: "Instrumentation", color: "#a855f7" },
  { id: "config", name: "Config files", color: "#eab308" },
  { id: "test", name: "Tests", color: "#f43f5e" },
  { id: "unclassified", name: "Unclassified", color: "#64748b" },
];

export const NESTJS_TAXONOMY: readonly CategoryMeta[] = [
  { id: "controller", name: "Controllers", color: "#3b82f6" },
  { id: "service", name: "Services", color: "#10b981" },
  { id: "module", name: "Modules", color: "#8b5cf6" },
  { id: "entity", name: "Entities", color: "#f59e0b" },
  { id: "dto", name: "DTOs", color: "#06b6d4" },
  { id: "guard", name: "Guards", color: "#6366f1" },
  { id: "pipe", name: "Pipes", color: "#14b8a6" },
  { id: "interceptor", name: "Interceptors", color: "#eab308" },
  { id: "middleware", name: "Middleware", color: "#84cc16" },
  { id: "filter", name: "Filters", color: "#d946ef" },
  { id: "test", name: "Tests", color: "#ec4899" },
  { id: "other", name: "Other", color: "#64748b" },
];

export const REACT_TAXONOMY: readonly CategoryMeta[] = [
  { id: "component", name: "Components", color: "#06b6d4" },
  { id: "hook", name: "Hooks", color: "#8b5cf6" },
  { id: "context", name: "Contexts", color: "#f59e0b" },
  { id: "utility", name: "Utilities", color: "#3b82f6" },
  { id: "test", name: "Tests", color: "#ec4899" },
  { id: "other", name: "Other", color: "#64748b" },
];

export const EXPRESS_TAXONOMY: readonly CategoryMeta[] = [
  { id: "route", name: "Routes", color: "#3b82f6" },
  { id: "controller", name: "Controllers", color: "#10b981" },
  { id: "service", name: "Services", color: "#8b5cf6" },
  { id: "model", name: "Models", color: "#f59e0b" },
  { id: "middleware", name: "Middleware", color: "#84cc16" },
  { id: "view", name: "Views", color: "#06b6d4" },
  { id: "config", name: "Config files", color: "#eab308" },
  { id: "utility", name: "Utilities", color: "#14b8a6" },
  { id: "test", name: "Tests", color: "#ec4899" },
  { id: "other", name: "Other", color: "#64748b" },
];

export const GENERIC_TAXONOMY: readonly CategoryMeta[] = [
  { id: "typescript", name: "TypeScript", color: "#3b82f6" },
  { id: "component", name: "Components", color: "#06b6d4" },
  { id: "javascript", name: "JavaScript", color: "#eab308" },
  { id: "test", name: "Tests", color: "#ec4899" },
  { id: "other", name: "Other", color: "#64748b" },
];

/**
 * Global fallback lookup map for category swatches and names.
 */
export const CATEGORY_META: Record<string, { name: string; color: string }> = {
  // Next.js
  page: { name: "Page routes", color: "#3b82f6" },
  api: { name: "API endpoints", color: "#10b981" },
  server_action: { name: "Server actions", color: "#8b5cf6" },
  layout: { name: "Layouts", color: "#6366f1" },
  loading_error: { name: "Loading & error UI", color: "#f59e0b" },
  component: { name: "Components", color: "#06b6d4" },
  hook: { name: "Hooks", color: "#ec4899" },
  middleware: { name: "Middleware", color: "#84cc16" },
  metadata: { name: "Metadata files", color: "#14b8a6" },
  instrumentation: { name: "Instrumentation", color: "#a855f7" },
  config: { name: "Config files", color: "#eab308" },
  test: { name: "Tests", color: "#f43f5e" },
  unclassified: { name: "Unclassified", color: "#64748b" },

  // NestJS
  controller: { name: "Controllers", color: "#3b82f6" },
  service: { name: "Services", color: "#10b981" },
  module: { name: "Modules", color: "#8b5cf6" },
  entity: { name: "Entities", color: "#f59e0b" },
  dto: { name: "DTOs", color: "#06b6d4" },
  guard: { name: "Guards", color: "#6366f1" },
  pipe: { name: "Pipes", color: "#14b8a6" },
  interceptor: { name: "Interceptors", color: "#eab308" },
  filter: { name: "Filters", color: "#d946ef" },

  // Express & Shared
  route: { name: "Routes", color: "#3b82f6" },
  model: { name: "Models", color: "#f59e0b" },
  repository: { name: "Repositories", color: "#8b5cf6" },
  view: { name: "Views", color: "#06b6d4" },

  // Shared & Generic
  context: { name: "Contexts", color: "#f59e0b" },
  utility: { name: "Utilities", color: "#f59e0b" },
  util: { name: "Utilities", color: "#14b8a6" },
  typescript: { name: "TypeScript", color: "#3b82f6" },
  javascript: { name: "JavaScript", color: "#eab308" },
  other: { name: "Other", color: "#64748b" },
};

/**
 * Retrieve the canonical taxonomy list for a given framework.
 */
export function getFrameworkTaxonomy(framework?: string | null): readonly CategoryMeta[] {
  if (!framework) return GENERIC_TAXONOMY;
  const lower = framework.toLowerCase();
  if (lower.includes("nest")) return NESTJS_TAXONOMY;
  if (lower.includes("next")) return NEXTJS_TAXONOMY;
  if (lower.includes("express")) return EXPRESS_TAXONOMY;
  if (lower.includes("react")) return REACT_TAXONOMY;
  return GENERIC_TAXONOMY;
}

/**
 * Determine the category ID for a file.
 * Prioritizes the role assigned by the framework adapter.
 * If file.role is absent, infers from framework conventions and path.
 */
export function categorizeFile(file: ParsedFile, framework?: string | null): string {
  const rel = file.relativePath.toLowerCase();
  const name = file.name.toLowerCase();

  // 1. Config files (concrete filenames: config.*, tsconfig*, components.json, package.json, rc files)
  // Always config files, even inside test fixtures or sample templates
  if (
    name.includes("config.") ||
    name.endsWith("rc") ||
    name.endsWith("rc.json") ||
    name.endsWith("rc.js") ||
    name.endsWith("rc.yml") ||
    name.endsWith("rc.yaml") ||
    name.startsWith("tsconfig") ||
    name === "components.json" ||
    name === "package.json" ||
    name.startsWith(".eslintrc") ||
    name.startsWith("eslint.config") ||
    name.startsWith(".prettier")
  ) {
    return "config";
  }

  const fw = (framework || "next").toLowerCase();

  // NestJS conventions
  if (fw.includes("nest")) {
    if (name.endsWith(".controller.ts") || name.endsWith(".controller.js")) return "controller";
    if (name.endsWith(".service.ts") || name.endsWith(".service.js")) return "service";
    if (name.endsWith(".module.ts") || name.endsWith(".module.js")) return "module";
    if (name.endsWith(".entity.ts") || name.endsWith(".entity.js")) return "entity";
    if (name.endsWith(".dto.ts") || name.endsWith(".dto.js")) return "dto";
    if (name.endsWith(".guard.ts") || name.endsWith(".guard.js")) return "guard";
    if (name.endsWith(".pipe.ts") || name.endsWith(".pipe.js")) return "pipe";
    if (name.endsWith(".interceptor.ts") || name.endsWith(".interceptor.js")) return "interceptor";
    if (name.endsWith(".middleware.ts") || name.endsWith(".middleware.js")) return "middleware";
    if (name.endsWith(".filter.ts") || name.endsWith(".filter.js")) return "filter";
  }

  // Express conventions (singular and plural directory conventions)
  if (fw.includes("express")) {
    const segments = rel.replace(/\\/g, "/").split("/").slice(0, -1);
    const hasDir = (...candidates: string[]) =>
      segments.some((seg) => candidates.includes(seg));

    if (hasDir("routes", "route") || name.endsWith(".route.js") || name.endsWith(".route.ts") || name.endsWith(".routes.js") || name.endsWith(".routes.ts")) return "route";
    if (hasDir("controllers", "controller") || name.endsWith(".controller.js") || name.endsWith(".controller.ts") || name.endsWith(".controllers.js") || name.endsWith(".controllers.ts")) return "controller";
    if (hasDir("services", "service") || name.endsWith(".service.js") || name.endsWith(".service.ts") || name.endsWith(".services.js") || name.endsWith(".services.ts")) return "service";
    if (hasDir("models", "model") || name.endsWith(".model.js") || name.endsWith(".model.ts") || name.endsWith(".models.js") || name.endsWith(".models.ts")) return "model";
    if (hasDir("middlewares", "middleware") || name.endsWith(".middleware.js") || name.endsWith(".middleware.ts") || name.endsWith(".middlewares.js") || name.endsWith(".middlewares.ts")) return "middleware";
    if (hasDir("views", "view")) return "view";
    if (hasDir("utils", "util", "helpers", "helper", "lib", "libs")) return "utility";
  }

  // Next.js conventions (Rules 2–8 apply only to Next.js projects)
  if (fw.includes("next")) {
    // 2. Next.js Layouts (layout.tsx, layout.jsx, layout.js, layout.ts)
    // Always layouts, never components or tests
    if (
      name === "layout.tsx" ||
      name === "layout.jsx" ||
      name === "layout.js" ||
      name === "layout.ts"
    ) {
      return "layout";
    }

    // 3. Next.js Loading & error UI
    if (
      name.startsWith("loading.") ||
      name.startsWith("error.") ||
      name.startsWith("global-error.") ||
      name.startsWith("not-found.") ||
      name.startsWith("template.") ||
      name.startsWith("default.")
    ) {
      return "loading_error";
    }

    // 4. Next.js Page routes
    const appMatch = APP_ROUTER_REGEX.exec(rel);
    const isInsideApp = Boolean(appMatch);
    const isAppPage =
      isInsideApp &&
      (name === "page.tsx" ||
        name === "page.jsx" ||
        name === "page.js" ||
        name === "page.ts");

    const pagesMatch = PAGES_ROUTER_REGEX.exec(rel);
    const isInsidePages = Boolean(pagesMatch);
    const isPagesApi =
      isInsidePages && pagesMatch![1].startsWith("api/");
    const isPagesPage =
      isInsidePages &&
      !isPagesApi &&
      !name.startsWith("_") &&
      !pagesMatch![1].split("/").some((seg) => seg.startsWith("_"));

    if (isAppPage || isPagesPage) {
      return "page";
    }

    // 5. Next.js API endpoints
    const isAppRoute =
      isInsideApp &&
      (name === "route.ts" || name === "route.js");

    if (isAppRoute || isPagesApi) {
      return "api";
    }

    // 6. Middleware
    if (
      name === "middleware.ts" ||
      name === "middleware.js" ||
      rel.endsWith("/middleware.ts") ||
      rel.endsWith("/middleware.js")
    ) {
      return "middleware";
    }

    // 7. Metadata files
    if (
      name.startsWith("sitemap.") ||
      name.startsWith("robots.") ||
      name.startsWith("manifest.") ||
      name.startsWith("icon.") ||
      name.startsWith("apple-icon.") ||
      name.startsWith("opengraph-image.") ||
      name.startsWith("twitter-image.") ||
      name === "favicon.ico"
    ) {
      return "metadata";
    }

    // 8. Instrumentation
    if (
      name === "instrumentation.ts" ||
      name === "instrumentation.js" ||
      rel.endsWith("/instrumentation.ts") ||
      rel.endsWith("/instrumentation.js")
    ) {
      return "instrumentation";
    }
  }

  // 9. Actual Test files (exclude fixtures, samples, templates, mock apps)
  const isFixture =
    rel.includes("/fixtures/") ||
    rel.includes("/fixture/") ||
    rel.includes("/__fixtures__/") ||
    rel.includes("/templates/") ||
    rel.includes("/examples/");

  if (!isFixture) {
    if (
      name.includes(".test.") ||
      name.includes(".spec.") ||
      rel.includes("/__tests__/") ||
      rel.startsWith("test/") ||
      rel.includes("/test/") ||
      rel.includes("/tests/") ||
      rel.includes("/cypress/") ||
      rel.includes("/playwright/")
    ) {
      return "test";
    }
  } else if (name.includes(".test.") || name.includes(".spec.")) {
    return "test";
  }

  // 10. If file.role from DB is specific (not unknown/other/unclassified and not generic component on layout), trust it
  if (
    file.role &&
    file.role !== "unknown" &&
    file.role !== "other" &&
    file.role !== "unclassified" &&
    file.role !== "test" // we handled true tests above
  ) {
    return file.role;
  }


  // Next.js Server actions
  if (
    fw.includes("next") &&
    (name.endsWith(".action.ts") || name.endsWith(".actions.ts") || rel.includes("/actions/"))
  ) {
    return "server_action";
  }

  // Hooks
  if (
    name.startsWith("use-") ||
    (file.name.startsWith("use") &&
      file.name.length > 3 &&
      file.name[3] === file.name[3].toUpperCase()) ||
    rel.includes("/hooks/")
  ) {
    return "hook";
  }

  // Components
  if (
    file.extension === ".tsx" ||
    file.extension === ".jsx" ||
    rel.includes("/components/") ||
    rel.includes("/ui/")
  ) {
    return "component";
  }

  return fw.includes("next") ? "unclassified" : "other";
}

/**
 * Returns the categories present in this file list, ordered strictly
 * in the framework's canonical reading order.
 */
export function getFileCategories(
  files: ParsedFile[],
  framework?: string | null
): FileCategory[] {
  const counts: Record<string, number> = {};

  for (const f of files) {
    const cat = categorizeFile(f, framework);
    counts[cat] = (counts[cat] || 0) + 1;
  }

  const taxonomy = getFrameworkTaxonomy(framework);

  // Return all taxonomy categories for the framework, strictly preserving reading order
  const categories: FileCategory[] = [];
  const handledIds = new Set<string>();

  for (const meta of taxonomy) {
    handledIds.add(meta.id);
    const count = counts[meta.id] ?? 0;
    categories.push({
      id: meta.id,
      name: meta.name,
      color: meta.color,
      count,
    });
  }

  // Append any unexpected roles at the end under their metadata
  for (const [id, count] of Object.entries(counts)) {
    if (!handledIds.has(id) && count > 0) {
      const meta = CATEGORY_META[id] ?? { name: id, color: "#64748b" };
      categories.push({
        id,
        name: meta.name,
        color: meta.color,
        count,
      });
    }
  }

  return categories;
}
