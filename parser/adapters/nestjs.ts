/**
 * Framework adapter for NestJS.
 *
 * Implements roles from filename suffixes and routes assembled from
 * decorators on the controller and method together.
 *
 * Exact or absent: A route is emitted only when the controller prefix
 * and the method path are both recoverable as string literals with no inference.
 */

import { SyntaxKind, type SourceFile, type StringLiteral, type ObjectLiteralExpression } from "ts-morph";
import type { ParsedFile, ParsedRoute } from "../types";
import type { FrameworkAdapter, FrameworkDetectionContext } from "./types";

const NEST_HTTP_METHODS: Record<string, string> = {
  Get: "GET",
  Post: "POST",
  Put: "PUT",
  Delete: "DELETE",
  Patch: "PATCH",
  Options: "OPTIONS",
  Head: "HEAD",
  All: "ALL",
};

export const nestjsAdapter: FrameworkAdapter = {
  name: "NestJS",

  matches(context: FrameworkDetectionContext): boolean {
    const deps = (context.packageJson?.dependencies || {}) as Record<
      string,
      unknown
    >;
    const devDeps = (context.packageJson?.devDependencies || {}) as Record<
      string,
      unknown
    >;

    if (
      deps["@nestjs/core"] !== undefined ||
      deps["@nestjs/common"] !== undefined ||
      devDeps["@nestjs/core"] !== undefined ||
      devDeps["@nestjs/common"] !== undefined
    ) {
      return true;
    }

    let nestSuffixCount = 0;
    for (const rel of context.relativePaths) {
      const lower = rel.toLowerCase();
      if (
        lower.endsWith(".controller.ts") ||
        lower.endsWith(".service.ts") ||
        lower.endsWith(".module.ts") ||
        lower.endsWith(".entity.ts")
      ) {
        nestSuffixCount++;
      }
    }

    return nestSuffixCount >= 2;
  },

  enrichFile(file: ParsedFile): ParsedFile {
    const name = file.name.toLowerCase();

    // Spec: "roles from filename suffixes"
    if (name.endsWith(".controller.ts") || name.endsWith(".controller.js")) {
      return { ...file, role: "controller" };
    }
    if (name.endsWith(".service.ts") || name.endsWith(".service.js")) {
      return { ...file, role: "service" };
    }
    if (name.endsWith(".module.ts") || name.endsWith(".module.js")) {
      return { ...file, role: "module" };
    }
    if (name.endsWith(".entity.ts") || name.endsWith(".entity.js")) {
      return { ...file, role: "entity" };
    }
    if (name.endsWith(".dto.ts") || name.endsWith(".dto.js")) {
      return { ...file, role: "dto" };
    }
    if (name.endsWith(".guard.ts") || name.endsWith(".guard.js")) {
      return { ...file, role: "guard" };
    }
    if (name.endsWith(".pipe.ts") || name.endsWith(".pipe.js")) {
      return { ...file, role: "pipe" };
    }
    if (name.endsWith(".interceptor.ts") || name.endsWith(".interceptor.js")) {
      return { ...file, role: "interceptor" };
    }
    if (name.endsWith(".middleware.ts") || name.endsWith(".middleware.js")) {
      return { ...file, role: "middleware" };
    }
    if (name.endsWith(".filter.ts") || name.endsWith(".filter.js")) {
      return { ...file, role: "filter" };
    }
    if (name.endsWith(".spec.ts") || name.endsWith(".test.ts")) {
      return { ...file, role: "test" };
    }

    return { ...file, role: "other" };
  },

  extractRoutes(file: ParsedFile, sourceFile?: SourceFile): ParsedRoute[] {
    const routes: ParsedRoute[] = [];
    if (!sourceFile) return routes;

    // Spec: "routes assembled from decorators on the controller and the method together"
    for (const classDecl of sourceFile.getClasses()) {
      const decorators = classDecl.getDecorators();
      const controllerDec = decorators.find((d) => d.getName() === "Controller");
      if (!controllerDec) continue;

      // Extract controller route prefix
      const cArgs = controllerDec.getArguments();
      let classPrefix: string | null = "";

      if (cArgs.length > 0) {
        const firstArg = cArgs[0];
        if (firstArg.getKind() === SyntaxKind.StringLiteral) {
          classPrefix = (firstArg as StringLiteral).getLiteralValue();
        } else if (firstArg.getKind() === SyntaxKind.ObjectLiteralExpression) {
          const obj = firstArg as ObjectLiteralExpression;
          const hasSpread = obj
            .getProperties()
            .some((p) => p.getKind() === SyntaxKind.SpreadAssignment);

          if (hasSpread || obj.getProperty("version")) {
            classPrefix = null;
          } else {
            const pathProp = obj.getProperty("path");
            if (!pathProp) {
              classPrefix = "";
            } else if (pathProp.getKind() === SyntaxKind.PropertyAssignment) {
              const init = pathProp.asKindOrThrow(SyntaxKind.PropertyAssignment).getInitializer();
              if (init && init.getKind() === SyntaxKind.StringLiteral) {
                classPrefix = (init as StringLiteral).getLiteralValue();
              } else {
                // Dynamic path object property: cannot be recovered without inference
                classPrefix = null;
              }
            } else {
              // path property is not a PropertyAssignment (e.g. shorthand { path })
              classPrefix = null;
            }
          }
        } else {
          // Dynamic controller argument: cannot be recovered without inference
          classPrefix = null;
        }
      }

      // If the controller prefix is dynamic or unrecoverable, emit nothing
      if (classPrefix === null) {
        continue;
      }

      // Process methods on the controller
      for (const methodDecl of classDecl.getMethods()) {
        const methodDecs = methodDecl.getDecorators();
        for (const dec of methodDecs) {
          const decName = dec.getName();
          const httpMethod = NEST_HTTP_METHODS[decName];
          if (!httpMethod) continue;

          // Extract method sub-path
          const mArgs = dec.getArguments();
          let subPath: string | null = "";

          if (mArgs.length > 0) {
            const firstArg = mArgs[0];
            if (firstArg.getKind() === SyntaxKind.StringLiteral) {
              subPath = (firstArg as StringLiteral).getLiteralValue();
            } else {
              // Dynamic sub-path: cannot be recovered without inference
              subPath = null;
            }
          }

          if (subPath === null) {
            continue;
          }

          // Assemble full pattern
          const cleanPrefix = classPrefix.replace(/^\/+|\/+$/g, "");
          const cleanSub = subPath.replace(/^\/+|\/+$/g, "");
          const parts = [cleanPrefix, cleanSub].filter(Boolean);
          const fullPath = parts.length === 0 ? "/" : "/" + parts.join("/");

          routes.push({
            sourceFile: file.relativePath,
            path: fullPath,
            method: httpMethod,
          });
        }
      }
    }

    return routes;
  },
};
