/**
 * CommonJS extraction helpers.
 *
 * Implements AST inspection for CommonJS require() calls and exported names.
 *
 * Pure function: no web framework, UI, or database imports anywhere in this file.
 */

import { SyntaxKind, type Node, type SourceFile } from "ts-morph";

/**
 * Checks whether an identifier named 'require' refers to a local declaration
 * in the same file (e.g. a local helper function or parameter) rather than the
 * global CommonJS require.
 *
 * If the local declaration uses 'createRequire', it is treated as a valid require loader.
 */
export function isLocalRequire(expr: Node, sourceFile: SourceFile): boolean {
  const symbol = expr.getSymbol();
  if (symbol) {
    const decls = symbol.getDeclarations();
    if (decls.length > 0) {
      return decls.some((d) => {
        if (d.getSourceFile() !== sourceFile) return false;
        const text = d.getText();
        if (text.includes("createRequire")) return false;
        return true;
      });
    }
  }

  // Fallback: check if the file defines a local top-level function named 'require'
  const fn = sourceFile.getFunction("require");
  if (fn && !fn.getText().includes("createRequire")) {
    return true;
  }

  return false;
}

/**
 * Extracts all exported member names from a CommonJS module.
 *
 * Covers:
 *  - exports.foo = ...
 *  - module.exports.foo = ...
 *  - exports["foo"] = ... / module.exports["foo"] = ...
 *  - module.exports = { a, b, c() {} }
 *  - module.exports = identifier / func
 *  - export = ... (TypeScript CJS syntax)
 */
export function extractCommonJsExports(sourceFile: SourceFile): string[] {
  const names = new Set<string>();

  // 1. TypeScript export = ...
  for (const assign of sourceFile.getExportAssignments()) {
    if (assign.isExportEquals()) {
      const expr = assign.getExpression();
      if (expr && expr.getKind() === SyntaxKind.Identifier) {
        names.add(expr.getText());
      } else {
        names.add("default");
      }
    }
  }

  // 2. Walk AST for assignment expressions to exports / module.exports
  sourceFile.forEachDescendant((node) => {
    if (node.getKind() === SyntaxKind.BinaryExpression) {
      const bin = node.asKindOrThrow(SyntaxKind.BinaryExpression);
      if (bin.getOperatorToken().getText() !== "=") return;

      const left = bin.getLeft();
      const leftText = left.getText();

      // exports.foo = ... or module.exports.foo = ...
      if (
        leftText.startsWith("exports.") ||
        leftText.startsWith("module.exports.")
      ) {
        const parts = leftText.split(".");
        const prop = parts[parts[0] === "module" ? 2 : 1];
        if (prop) names.add(prop);
        return;
      }

      // module.exports = ... or exports = ...
      if (leftText === "module.exports" || leftText === "exports") {
        const right = bin.getRight();
        if (right.getKind() === SyntaxKind.ObjectLiteralExpression) {
          const obj = right.asKindOrThrow(SyntaxKind.ObjectLiteralExpression);
          for (const prop of obj.getProperties()) {
            if ("getName" in prop && typeof prop.getName === "function") {
              const name = prop.getName();
              if (name) names.add(name);
            }
          }
        } else if (right.getKind() === SyntaxKind.Identifier) {
          names.add(right.getText());
        } else if (
          right.getKind() === SyntaxKind.FunctionExpression ||
          right.getKind() === SyntaxKind.ArrowFunction ||
          right.getKind() === SyntaxKind.ClassExpression
        ) {
          names.add("default");
        }
        return;
      }
    }

    // exports["foo"] = ... or module.exports["foo"] = ...
    if (node.getKind() === SyntaxKind.ElementAccessExpression) {
      const elem = node.asKindOrThrow(SyntaxKind.ElementAccessExpression);
      const parent = elem.getParent();
      if (
        parent &&
        parent.getKind() === SyntaxKind.BinaryExpression &&
        parent.asKindOrThrow(SyntaxKind.BinaryExpression).getLeft() === elem &&
        parent.asKindOrThrow(SyntaxKind.BinaryExpression).getOperatorToken().getText() === "="
      ) {
        const objText = elem.getExpression().getText();
        if (objText === "exports" || objText === "module.exports") {
          const arg = elem.getArgumentExpression();
          if (arg && arg.getKind() === SyntaxKind.StringLiteral) {
            names.add((arg as import("ts-morph").StringLiteral).getLiteralValue());
          }
        }
      }
    }
  });

  return Array.from(names).sort();
}

/**
 * Extract all exported names from any module (ES module or CommonJS).
 */
export function extractModuleExports(sourceFile: SourceFile): string[] {
  const names = new Set<string>();

  // ES Functions
  for (const fn of sourceFile.getFunctions()) {
    if (fn.isExported()) {
      names.add(fn.getName() ?? "default");
    }
  }

  // ES Classes
  for (const cls of sourceFile.getClasses()) {
    if (cls.isExported()) {
      names.add(cls.getName() ?? "default");
    }
  }

  // ES Variables
  for (const varStmt of sourceFile.getVariableStatements()) {
    if (varStmt.isExported()) {
      for (const decl of varStmt.getDeclarations()) {
        names.add(decl.getName());
      }
    }
  }

  // ES Named Exports
  for (const exp of sourceFile.getExportDeclarations()) {
    for (const named of exp.getNamedExports()) {
      names.add(named.getAliasNode()?.getText() ?? named.getName());
    }
  }

  // ES Default / Export assignments
  for (const assign of sourceFile.getExportAssignments()) {
    const expr = assign.getExpression();
    if (expr && expr.getKind() === SyntaxKind.Identifier) {
      names.add(expr.getText());
    } else {
      names.add("default");
    }
  }

  // CommonJS Exports
  for (const cjsName of extractCommonJsExports(sourceFile)) {
    names.add(cjsName);
  }

  return Array.from(names).sort();
}
