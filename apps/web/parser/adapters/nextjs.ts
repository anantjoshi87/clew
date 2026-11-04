/**
 * Framework adapter for Next.js.
 *
 * Implements role identification from path conventions and route extraction
 * from App Router and Pages Router files.
 *
 * Exact or absent: Routes are only emitted when the full pattern and method
 * are statically recoverable from syntax without inference.
 */

import { SyntaxKind, type SourceFile, type StringLiteral } from "ts-morph";
import type { ParsedFile, ParsedRoute } from "../types";
import type { FrameworkAdapter, FrameworkDetectionContext } from "./types";

const HTTP_METHODS = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
  "OPTIONS",
]);

const APP_ROUTER_REGEX =
  /^(?:(?:apps|packages)\/[^/]+\/)?(?:src\/)?app\/(.+)$/i;

const PAGES_ROUTER_REGEX =
  /^(?:(?:apps|packages)\/[^/]+\/)?(?:src\/)?pages\/(.+)$/i;

function normalizeAppRoutePattern(relPath: string, fileName: string): string | null {
  const normalized = relPath.replace(/\\/g, "/").replace(/^\/+/g, "");
  const match = APP_ROUTER_REGEX.exec(normalized);
  if (!match) return null;

  const afterApp = match[1];

  if (
    fileName.startsWith("_") ||
    fileName.startsWith("(.)") ||
    fileName.startsWith("(..)") ||
    fileName.startsWith("(...)")
  ) {
    return null;
  }

  // Directory between 'app/' and the filename
  const dirPortion = afterApp.endsWith(`/${fileName}`)
    ? afterApp.slice(0, -fileName.length - 1)
    : afterApp === fileName
      ? ""
      : afterApp.slice(0, afterApp.lastIndexOf("/"));

  if (!dirPortion) return "/";

  const rawSegments = dirPortion.split("/").filter(Boolean);
  const segments: string[] = [];

  for (const seg of rawSegments) {
    // Private folder: opts out of routing entirely
    if (seg.startsWith("_")) return null;

    // Intercepting route marker: cannot emit an exact route pattern
    if (
      seg.startsWith("(.)") ||
      seg.startsWith("(..)") ||
      seg.startsWith("(...)")
    ) {
      return null;
    }

    // Route groups: (group) -> omitted from URL path
    if (seg.startsWith("(") && seg.endsWith(")")) continue;

    // Parallel route slots: @slot -> omitted from URL path
    if (seg.startsWith("@")) continue;

    segments.push(seg);
  }

  return segments.length === 0 ? "/" : "/" + segments.join("/");
}

function normalizePagesRoutePattern(relPath: string): string | null {
  const normalized = relPath.replace(/\\/g, "/").replace(/^\/+/g, "");
  const match = PAGES_ROUTER_REGEX.exec(normalized);
  if (!match) return null;

  let afterPages = match[1];

  // Remove extension
  const dotIdx = afterPages.lastIndexOf(".");
  if (dotIdx !== -1) {
    afterPages = afterPages.slice(0, dotIdx);
  }

  // Check segments for private folders/files starting with underscore or intercepting markers
  const rawSegments = afterPages.split("/").filter(Boolean);
  for (const seg of rawSegments) {
    if (
      seg.startsWith("_") ||
      seg.startsWith("(.)") ||
      seg.startsWith("(..)") ||
      seg.startsWith("(...)")
    ) {
      return null;
    }
  }

  // Remove /index or index
  if (afterPages === "index") return "/";
  if (afterPages.endsWith("/index")) {
    afterPages = afterPages.slice(0, -6);
  }

  return afterPages.startsWith("/") ? afterPages : "/" + afterPages;
}

function hasUseServerDirective(sourceFile?: SourceFile): boolean {
  if (!sourceFile) return false;

  // 1. Check prologue string directives at top of file
  for (const stmt of sourceFile.getStatements().slice(0, 5)) {
    if (stmt.getKind() === SyntaxKind.ExpressionStatement) {
      const expr = stmt.asKind(SyntaxKind.ExpressionStatement)?.getExpression();
      if (expr && expr.getKind() === SyntaxKind.StringLiteral) {
        if ((expr as StringLiteral).getLiteralValue() === "use server") {
          return true;
        }
      }
    }
  }

  // 2. Check source text prefix as fallback for raw directives
  const text = sourceFile.getFullText().slice(0, 200).trim();
  if (text.startsWith('"use server"') || text.startsWith("'use server'")) {
    return true;
  }

  return false;
}

export const nextjsAdapter: FrameworkAdapter = {
  name: "Next.js",

  matches(context: FrameworkDetectionContext): boolean {
    const deps = (context.packageJson?.dependencies || {}) as Record<
      string,
      unknown
    >;
    const devDeps = (context.packageJson?.devDependencies || {}) as Record<
      string,
      unknown
    >;

    if (deps["next"] !== undefined || devDeps["next"] !== undefined) {
      return true;
    }

    const hasPackageJson = Boolean(context.packageJson);

    for (const rel of context.relativePaths) {
      const lower = rel.toLowerCase().replace(/\\/g, "/");
      if (
        lower.startsWith("next.config.") ||
        lower.includes("/next.config.")
      ) {
        return true;
      }

      if (
        !hasPackageJson &&
        (APP_ROUTER_REGEX.test(lower) || PAGES_ROUTER_REGEX.test(lower))
      ) {
        return true;
      }
    }

    return false;
  },

  enrichFile(file: ParsedFile, sourceFile?: SourceFile): ParsedFile {
    const rel = file.relativePath.toLowerCase();
    const name = file.name.toLowerCase();

    // 1. Config files (concrete filenames: config.*, tsconfig*, components.json, package.json, rc files)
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
      return { ...file, role: "config" };
    }

    // 2. Layouts (layout.tsx, layout.jsx, layout.js, layout.ts)
    if (
      name === "layout.tsx" ||
      name === "layout.jsx" ||
      name === "layout.js" ||
      name === "layout.ts"
    ) {
      return { ...file, role: "layout" };
    }

    // 3. Loading & error UI
    if (
      name.startsWith("loading.") ||
      name.startsWith("error.") ||
      name.startsWith("global-error.") ||
      name.startsWith("not-found.") ||
      name.startsWith("template.") ||
      name.startsWith("default.")
    ) {
      return { ...file, role: "loading_error" };
    }

    // 4. Page routes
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
      return { ...file, role: "page" };
    }

    // 5. API endpoints
    const isAppRoute =
      isInsideApp &&
      (name === "route.ts" || name === "route.js");

    if (isAppRoute || isPagesApi) {
      return { ...file, role: "api" };
    }

    // 6. Middleware
    if (
      name === "middleware.ts" ||
      name === "middleware.js" ||
      rel.endsWith("/middleware.ts") ||
      rel.endsWith("/middleware.js")
    ) {
      return { ...file, role: "middleware" };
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
      return { ...file, role: "metadata" };
    }

    // 8. Instrumentation
    if (
      name === "instrumentation.ts" ||
      name === "instrumentation.js" ||
      rel.endsWith("/instrumentation.ts") ||
      rel.endsWith("/instrumentation.js")
    ) {
      return { ...file, role: "instrumentation" };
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
        return { ...file, role: "test" };
      }
    } else if (name.includes(".test.") || name.includes(".spec.")) {
      return { ...file, role: "test" };
    }

    // 10. Server actions
    if (
      hasUseServerDirective(sourceFile) ||
      name.endsWith(".action.ts") ||
      name.endsWith(".actions.ts") ||
      rel.includes("/actions/")
    ) {
      return { ...file, role: "server_action" };
    }

    // 11. Hooks
    if (
      name.startsWith("use-") ||
      (file.name.startsWith("use") &&
        file.name.length > 3 &&
        file.name[3] === file.name[3].toUpperCase()) ||
      rel.includes("/hooks/")
    ) {
      return { ...file, role: "hook" };
    }

    // 12. Components
    if (
      file.extension === ".tsx" ||
      file.extension === ".jsx" ||
      rel.includes("/components/") ||
      rel.includes("/ui/")
    ) {
      return { ...file, role: "component" };
    }

    // 13. Unclassified
    return { ...file, role: "unclassified" };
  },

  extractRoutes(file: ParsedFile, sourceFile?: SourceFile): ParsedRoute[] {
    const routes: ParsedRoute[] = [];
    const rel = file.relativePath.toLowerCase().replace(/\\/g, "/").replace(/^\/+/g, "");
    const name = file.name.toLowerCase();

    // 1. App Router Page routes (page.{tsx,jsx,js,ts})
    const isAppPage =
      APP_ROUTER_REGEX.test(rel) &&
      (name === "page.tsx" ||
        name === "page.jsx" ||
        name === "page.js" ||
        name === "page.ts");

    if (isAppPage) {
      const pattern = normalizeAppRoutePattern(file.relativePath, file.name);
      if (pattern) {
        routes.push({
          sourceFile: file.relativePath,
          path: pattern,
          method: "GET",
          line: 1,
        });
      }
      return routes;
    }

    // 2. App Router Route Handlers: exact exported method names
    const isAppRoute =
      APP_ROUTER_REGEX.test(rel) &&
      (name === "route.ts" || name === "route.js");

    if (isAppRoute) {
      const pattern = normalizeAppRoutePattern(file.relativePath, file.name);
      if (!pattern) return routes;

      if (sourceFile) {
        const emitted = new Map<string, number | undefined>();

        // 1. Exported functions
        for (const fn of sourceFile.getFunctions()) {
          const fnName = fn.getName();
          if (fn.isExported() && fnName && HTTP_METHODS.has(fnName)) {
            if (!emitted.has(fnName)) {
              emitted.set(fnName, fn.getStartLineNumber());
            }
          }
        }

        // 2. Exported variable statements (e.g. export const GET = ...)
        for (const varStmt of sourceFile.getVariableStatements()) {
          if (!varStmt.isExported()) continue;
          for (const decl of varStmt.getDeclarations()) {
            const varName = decl.getName();
            if (HTTP_METHODS.has(varName)) {
              if (!emitted.has(varName)) {
                emitted.set(varName, decl.getStartLineNumber());
              }
            }
          }
        }

        // 3. Export declarations (e.g. export { GET, POST })
        for (const exp of sourceFile.getExportDeclarations()) {
          for (const named of exp.getNamedExports()) {
            const expName = named.getAliasNode()?.getText() ?? named.getName();
            if (HTTP_METHODS.has(expName)) {
              if (!emitted.has(expName)) {
                emitted.set(expName, named.getStartLineNumber());
              }
            }
          }
        }

        for (const [method, line] of emitted.entries()) {
          routes.push({
            sourceFile: file.relativePath,
            path: pattern,
            method,
            line,
          });
        }
      } else {
        routes.push({
          sourceFile: file.relativePath,
          path: pattern,
          method: "ALL",
          line: 1,
        });
      }

      return routes;
    }

    // 3. Pages Router routes (pages/**/*.{ts,tsx,js,jsx})
    const pagesMatch = PAGES_ROUTER_REGEX.exec(rel);
    if (pagesMatch) {
      const afterPages = pagesMatch[1];
      const isPagesApi = afterPages.startsWith("api/");
      const isSpecialFile =
        name.startsWith("_") ||
        afterPages.split("/").some((seg) => seg.startsWith("_"));

      if (!isSpecialFile) {
        const pattern = normalizePagesRoutePattern(file.relativePath);
        if (pattern) {
          routes.push({
            sourceFile: file.relativePath,
            path: pattern,
            method: isPagesApi ? "ALL" : "GET",
            line: 1,
          });
        }
      }
      return routes;
    }

    return routes;
  },
};
