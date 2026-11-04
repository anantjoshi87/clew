/**
 * Explanation prose renderer.
 *
 * Implements Phase 10 constraints:
 *   - Exactly three permitted pieces of formatting: inline code, bullets, and bold.
 *   - No headings: stripped cleanly to prevent pane fragmentation.
 *   - No stray backticks, asterisks, or hash symbols anywhere in the rendered output.
 *   - Turn every repository path in the prose into an interactive link that moves the map.
 */

"use client";

import React from "react";

interface ExplanationRendererProps {
  content: string;
  knownPaths: Set<string>;
  onSelectFile: (filePath: string) => void;
  onHoverPath?: (filePath: string | null) => void;
}

/**
 * Remove any leftover stray *, `, or # symbols from plain text fragments,
 * preserving underscores and tildes in file paths and identifiers.
 */
function sanitizeText(raw: string): string {
  return raw.replace(/[*`#]/g, "");
}

/**
 * Render file path with a zero-width break opportunity (<wbr />) after every '/' character,
 * so paths wrap cleanly at directory boundaries before falling back to character wrapping.
 */
export function renderPathWithBreaks(filePath: string): React.ReactNode {
  if (!filePath.includes("/")) {
    return filePath;
  }
  const parts = filePath.split("/");
  return parts.map((part, index) => (
    <React.Fragment key={index}>
      {part}
      {index < parts.length - 1 && (
        <React.Fragment>
          /<wbr />
        </React.Fragment>
      )}
    </React.Fragment>
  ));
}

/**
 * Resolve a token to a known repository path, with fallback checks for common
 * extensions (.ts, .tsx, /index.ts, /index.tsx, .js, .jsx) if the exact token is not found.
 */
function resolvePath(token: string, knownPaths: Set<string>): string | null {
  if (knownPaths.has(token)) {
    return token;
  }
  const clean = token.replace(/^\/+/g, "");
  if (knownPaths.has(clean)) {
    return clean;
  }

  // Extension-tolerant fallback matching
  const candidates = [
    `${token}.tsx`,
    `${token}.ts`,
    `${token}/index.tsx`,
    `${token}/index.ts`,
    `${token}.jsx`,
    `${token}.js`,
    `${token}/index.jsx`,
    `${token}/index.js`,
    `${clean}.tsx`,
    `${clean}.ts`,
    `${clean}/index.tsx`,
    `${clean}/index.ts`,
    `${clean}.jsx`,
    `${clean}.js`,
    `${clean}/index.jsx`,
    `${clean}/index.js`,
  ];

  for (const candidate of candidates) {
    if (knownPaths.has(candidate)) {
      return candidate;
    }
  }

  return null;
}

/**
 * Render plain text while turning known repository paths into clickable links.
 */
function renderTextWithPaths(
  text: string,
  knownPaths: Set<string>,
  onSelectFile: (path: string) => void,
  onHoverPath: ((path: string | null) => void) | undefined,
  keyPrefix: string
): React.ReactNode[] {
  const clean = sanitizeText(text);
  if (!clean) return [];

  const tokens = clean.split(/(\s+)/);
  const elements: React.ReactNode[] = [];

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (!token) continue;

    const trimmed = token.replace(/^[("']+|[)"',;.:]+$/g, "");
    const resolved = trimmed ? resolvePath(trimmed, knownPaths) : null;
    if (resolved) {
      const leadingPunct = token.slice(0, token.indexOf(trimmed));
      const trailingPunct = token.slice(token.indexOf(trimmed) + trimmed.length);

      if (leadingPunct) {
        elements.push(<span key={`${keyPrefix}-lp-${i}`}>{leadingPunct}</span>);
      }

      elements.push(
        <button
          key={`${keyPrefix}-btn-${i}`}
          type="button"
          onClick={() => onSelectFile(resolved)}
          onMouseEnter={() => onHoverPath?.(resolved)}
          onMouseLeave={() => onHoverPath?.(null)}
          className="inline text-left font-mono text-xs px-1 py-0.5 rounded text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-500 hover:bg-blue-500/10 cursor-pointer transition-colors break-all whitespace-normal [overflow-wrap:anywhere]"
          title={`View ${resolved} on map`}
        >
          {renderPathWithBreaks(trimmed)}
        </button>
      );

      if (trailingPunct) {
        elements.push(<span key={`${keyPrefix}-tp-${i}`}>{trailingPunct}</span>);
      }
    } else {
      elements.push(
        <span key={`${keyPrefix}-txt-${i}`} className="break-words [overflow-wrap:anywhere]">
          {token}
        </span>
      );
    }
  }

  return elements;
}

/**
 * Parse inline formatting: bold (**text**), inline code (`code`), and path links.
 */
function renderInlineContent(
  line: string,
  knownPaths: Set<string>,
  onSelectFile: (path: string) => void,
  onHoverPath: ((path: string | null) => void) | undefined,
  lineKey: string
): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];

  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      const plainText = line.substring(lastIndex, match.index);
      nodes.push(
        ...renderTextWithPaths(plainText, knownPaths, onSelectFile, onHoverPath, `${lineKey}-p-${idx}`)
      );
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const boldInner = token.slice(2, -2);
      if (boldInner.startsWith("`") && boldInner.endsWith("`")) {
        const codeText = sanitizeText(boldInner.slice(1, -1));
        const resolved = resolvePath(codeText, knownPaths);
        if (resolved) {
          nodes.push(
            <strong key={`${lineKey}-bld-${idx}`} className="font-semibold text-foreground">
              <button
                type="button"
                onClick={() => onSelectFile(resolved)}
                onMouseEnter={() => onHoverPath?.(resolved)}
                onMouseLeave={() => onHoverPath?.(null)}
                className="inline text-left font-mono text-xs px-1 py-0.5 rounded text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-500 hover:bg-blue-500/10 cursor-pointer transition-colors break-all whitespace-normal [overflow-wrap:anywhere]"
                title={`View ${resolved} on map`}
              >
                {renderPathWithBreaks(codeText)}
              </button>
            </strong>
          );
        } else {
          nodes.push(
            <strong key={`${lineKey}-bld-${idx}`} className="font-semibold text-foreground">
              <code className="inline font-mono text-xs px-1 py-0.5 rounded bg-muted/70 text-foreground break-all whitespace-normal [overflow-wrap:anywhere]">
                {renderPathWithBreaks(codeText)}
              </code>
            </strong>
          );
        }
      } else {
        const trimmedBold = sanitizeText(boldInner.trim());
        const resolved = trimmedBold.includes("/") ? resolvePath(trimmedBold, knownPaths) : null;
        if (resolved) {
          nodes.push(
            <strong key={`${lineKey}-bld-${idx}`} className="font-semibold text-foreground">
              <button
                type="button"
                onClick={() => onSelectFile(resolved)}
                onMouseEnter={() => onHoverPath?.(resolved)}
                onMouseLeave={() => onHoverPath?.(null)}
                className="inline text-left font-mono text-xs px-1 py-0.5 rounded text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-500 hover:bg-blue-500/10 cursor-pointer transition-colors break-all whitespace-normal [overflow-wrap:anywhere]"
                title={`View ${resolved} on map`}
              >
                {renderPathWithBreaks(trimmedBold)}
              </button>
            </strong>
          );
        } else {
          nodes.push(
            <strong key={`${lineKey}-bld-${idx}`} className="font-semibold text-foreground break-words [overflow-wrap:anywhere]">
              {renderTextWithPaths(boldInner, knownPaths, onSelectFile, onHoverPath, `${lineKey}-b-${idx}`)}
            </strong>
          );
        }
      }
    } else if (token.startsWith("`") && token.endsWith("`")) {
      const codeText = sanitizeText(token.slice(1, -1));
      const resolved = resolvePath(codeText, knownPaths);
      if (resolved) {
        nodes.push(
          <button
            key={`${lineKey}-code-link-${idx}`}
            type="button"
            onClick={() => onSelectFile(resolved)}
            onMouseEnter={() => onHoverPath?.(resolved)}
            onMouseLeave={() => onHoverPath?.(null)}
            className="inline text-left font-mono text-xs px-1 py-0.5 rounded text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-500 hover:bg-blue-500/10 cursor-pointer transition-colors break-all whitespace-normal [overflow-wrap:anywhere]"
            title={`View ${resolved} on map`}
          >
            {renderPathWithBreaks(codeText)}
          </button>
        );
      } else {
        nodes.push(
          <code
            key={`${lineKey}-code-${idx}`}
            className="inline font-mono text-xs px-1 py-0.5 rounded bg-muted/70 text-foreground break-all whitespace-normal [overflow-wrap:anywhere]"
          >
            {renderPathWithBreaks(codeText)}
          </code>
        );
      }
    }

    lastIndex = regex.lastIndex;
    idx++;
  }

  if (lastIndex < line.length) {
    const trailingText = line.substring(lastIndex);
    nodes.push(
      ...renderTextWithPaths(trailingText, knownPaths, onSelectFile, onHoverPath, `${lineKey}-t-${idx}`)
    );
  }

  return nodes;
}

export function ExplanationRenderer({
  content,
  knownPaths,
  onSelectFile,
  onHoverPath,
}: ExplanationRendererProps) {
  if (!content || !content.trim()) {
    return null;
  }

  const rawLines = content.split("\n");

  interface Block {
    type: "paragraph" | "bullet_list";
    items: string[];
  }

  const blocks: Block[] = [];
  let currentBullets: string[] = [];

  for (const rawLine of rawLines) {
    // Strip leading heading markers (#+ ) so headings become regular prose without stray #
    const trimmed = rawLine.replace(/^#+\s*/, "").trim();

    if (!trimmed) {
      if (currentBullets.length > 0) {
        blocks.push({ type: "bullet_list", items: currentBullets });
        currentBullets = [];
      }
      continue;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      currentBullets.push(bulletMatch[1]);
    } else {
      if (currentBullets.length > 0) {
        blocks.push({ type: "bullet_list", items: currentBullets });
        currentBullets = [];
      }
      blocks.push({ type: "paragraph", items: [trimmed] });
    }
  }

  if (currentBullets.length > 0) {
    blocks.push({ type: "bullet_list", items: currentBullets });
  }

  return (
    <div className="space-y-3 text-xs leading-relaxed text-foreground min-w-0 w-full max-w-full overflow-x-hidden [overflow-wrap:anywhere]">
      {blocks.map((block, bIdx) => {
        if (block.type === "bullet_list") {
          return (
            <ul key={`b-${bIdx}`} className="list-disc pl-4 space-y-1.5 min-w-0 w-full max-w-full">
              {block.items.map((item, iIdx) => (
                <li key={`i-${iIdx}`} className="leading-relaxed min-w-0 break-words [overflow-wrap:anywhere]">
                  {renderInlineContent(
                    item,
                    knownPaths,
                    onSelectFile,
                    onHoverPath,
                    `b-${bIdx}-i-${iIdx}`
                  )}
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`b-${bIdx}`} className="leading-relaxed min-w-0 break-words [overflow-wrap:anywhere]">
            {renderInlineContent(
              block.items[0],
              knownPaths,
              onSelectFile,
              onHoverPath,
              `p-${bIdx}`
            )}
          </p>
        );
      })}
    </div>
  );
}

