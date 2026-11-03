/**
 * Framework adapter for Express.
 *
 * Implements roles from directory conventions (accepting both singular and
 * plural folder names, e.g. routes/route, controllers/controller).
 *
 * Exact or absent: Express routes are assembled at runtime from routers,
 * variables and middleware chains, and cannot be statically recovered from
 * syntax without inference. Emits an empty route table.
 */

import type { ParsedFile, ParsedRoute } from "../types";
import type { FrameworkAdapter, FrameworkDetectionContext } from "./types";

export const expressAdapter: FrameworkAdapter = {
  name: "Express",

  matches(context: FrameworkDetectionContext): boolean {
    const deps = (context.packageJson?.dependencies || {}) as Record<
      string,
      unknown
    >;
    const devDeps = (context.packageJson?.devDependencies || {}) as Record<
      string,
      unknown
    >;

    if (deps["express"] !== undefined || devDeps["express"] !== undefined) {
      return true;
    }

    let expressDirCount = 0;
    for (const rel of context.relativePaths) {
      const lower = rel.toLowerCase().replace(/\\/g, "/");
      const segments = lower.split("/").slice(0, -1);
      if (
        segments.some((seg) =>
          [
            "routes",
            "route",
            "controllers",
            "controller",
            "middlewares",
            "middleware",
          ].includes(seg)
        )
      ) {
        expressDirCount++;
      }
    }

    return expressDirCount >= 2;
  },

  enrichFile(file: ParsedFile): ParsedFile {
    const rel = file.relativePath.toLowerCase().replace(/\\/g, "/");
    const name = file.name.toLowerCase();

    // 1. Tests (always first)
    if (
      name.includes(".test.") ||
      name.includes(".spec.") ||
      rel.includes("/__tests__/") ||
      rel.startsWith("test/") ||
      rel.includes("/test/") ||
      rel.startsWith("tests/") ||
      rel.includes("/tests/")
    ) {
      return { ...file, role: "test" };
    }

    // 2. Directory convention (both singular and plural)
    const segments = rel.split("/").slice(0, -1);
    const hasDir = (...candidates: string[]) =>
      segments.some((seg) => candidates.includes(seg));

    // Routes (routes / route)
    if (
      hasDir("routes", "route") ||
      name.endsWith(".route.js") ||
      name.endsWith(".route.ts") ||
      name.endsWith(".routes.js") ||
      name.endsWith(".routes.ts")
    ) {
      return { ...file, role: "route" };
    }

    // Controllers (controllers / controller)
    if (
      hasDir("controllers", "controller") ||
      name.endsWith(".controller.js") ||
      name.endsWith(".controller.ts") ||
      name.endsWith(".controllers.js") ||
      name.endsWith(".controllers.ts")
    ) {
      return { ...file, role: "controller" };
    }

    // Middlewares (middlewares / middleware)
    if (
      hasDir("middlewares", "middleware") ||
      name.endsWith(".middleware.js") ||
      name.endsWith(".middleware.ts") ||
      name.endsWith(".middlewares.js") ||
      name.endsWith(".middlewares.ts")
    ) {
      return { ...file, role: "middleware" };
    }

    // Services (services / service)
    if (
      hasDir("services", "service") ||
      name.endsWith(".service.js") ||
      name.endsWith(".service.ts") ||
      name.endsWith(".services.js") ||
      name.endsWith(".services.ts")
    ) {
      return { ...file, role: "service" };
    }

    // Models (models / model)
    if (
      hasDir("models", "model") ||
      name.endsWith(".model.js") ||
      name.endsWith(".model.ts") ||
      name.endsWith(".models.js") ||
      name.endsWith(".models.ts")
    ) {
      return { ...file, role: "model" };
    }

    // Views (views / view)
    if (hasDir("views", "view")) {
      return { ...file, role: "view" };
    }

    // Config (configs / config)
    if (
      hasDir("configs", "config") ||
      name.includes("config.") ||
      name.startsWith("tsconfig") ||
      name.startsWith(".eslintrc") ||
      name === "package.json"
    ) {
      return { ...file, role: "config" };
    }

    // Utilities / Helpers (utils / util / helpers / helper / lib / libs)
    if (hasDir("utils", "util", "helpers", "helper", "lib", "libs")) {
      return { ...file, role: "utility" };
    }

    return { ...file, role: "other" };
  },

  extractRoutes(): ParsedRoute[] {
    // Exact or absent: Express routes are assembled at runtime and cannot
    // be recovered statically without guessing. Return an empty route table.
    return [];
  },
};
