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
}

/**
 * Remove any leftover stray *, `, or # symbols from plain text fragments,
 * preserving underscores and tildes in file paths and identifiers.
 */
function sanitizeText(raw: string): string {
  return raw.replace(/[*`#]/g, "");
}

/**
 * Render plain text while turning known repository paths into clickable links.
 */
function renderTextWithPaths(
  text: string,
  knownPaths: Set<string>,
  onSelectFile: (path: string) => void,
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
    if (trimmed && knownPaths.has(trimmed)) {
      const leadingPunct = token.slice(0, token.indexOf(trimmed));
      const trailingPunct = token.slice(token.indexOf(trimmed) + trimmed.length);

      if (leadingPunct) {
        elements.push(<span key={`${keyPrefix}-lp-${i}`}>{leadingPunct}</span>);
      }

      elements.push(
        <button
          key={`${keyPrefix}-btn-${i}`}
          type="button"
          onClick={() => onSelectFile(trimmed)}
          className="inline font-mono text-[11px] font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-500 cursor-pointer break-all"
          title={`View ${trimmed} on map`}
        >
          {trimmed}
        </button>
      );

      if (trailingPunct) {
        elements.push(<span key={`${keyPrefix}-tp-${i}`}>{trailingPunct}</span>);
      }
    } else {
      elements.push(<span key={`${keyPrefix}-txt-${i}`}>{token}</span>);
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
        ...renderTextWithPaths(plainText, knownPaths, onSelectFile, `${lineKey}-p-${idx}`)
      );
    }

    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const boldInner = token.slice(2, -2);
      if (boldInner.startsWith("`") && boldInner.endsWith("`")) {
        const codeText = sanitizeText(boldInner.slice(1, -1));
        if (knownPaths.has(codeText)) {
          nodes.push(
            <strong key={`${lineKey}-bld-${idx}`} className="font-semibold text-foreground">
              <button
                type="button"
                onClick={() => onSelectFile(codeText)}
                className="inline-flex items-center rounded bg-muted/80 px-1 py-0.5 font-mono text-[11px] font-medium text-blue-600 dark:text-blue-400 underline hover:text-blue-500 cursor-pointer"
                title={`View ${codeText} on map`}
              >
                {codeText}
              </button>
            </strong>
          );
        } else {
          nodes.push(
            <strong key={`${lineKey}-bld-${idx}`} className="font-semibold text-foreground">
              <code className="rounded bg-muted/70 px-1 py-0.5 font-mono text-[11px] text-foreground">
                {codeText}
              </code>
            </strong>
          );
        }
      } else {
        nodes.push(
          <strong key={`${lineKey}-bld-${idx}`} className="font-semibold text-foreground">
            {renderTextWithPaths(boldInner, knownPaths, onSelectFile, `${lineKey}-b-${idx}`)}
          </strong>
        );
      }
    } else if (token.startsWith("`") && token.endsWith("`")) {
      const codeText = sanitizeText(token.slice(1, -1));
      if (knownPaths.has(codeText)) {
        nodes.push(
          <button
            key={`${lineKey}-code-link-${idx}`}
            type="button"
            onClick={() => onSelectFile(codeText)}
            className="inline-flex items-center rounded bg-muted/80 px-1 py-0.5 font-mono text-[11px] font-medium text-blue-600 dark:text-blue-400 underline hover:text-blue-500 cursor-pointer break-all"
            title={`View ${codeText} on map`}
          >
            {codeText}
          </button>
        );
      } else {
        nodes.push(
          <code
            key={`${lineKey}-code-${idx}`}
            className="rounded bg-muted/70 px-1 py-0.5 font-mono text-[11px] text-foreground break-all"
          >
            {codeText}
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
      ...renderTextWithPaths(trailingText, knownPaths, onSelectFile, `${lineKey}-t-${idx}`)
    );
  }

  return nodes;
}

export function ExplanationRenderer({
  content,
  knownPaths,
  onSelectFile,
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
    <div className="space-y-3 text-xs leading-relaxed text-foreground">
      {blocks.map((block, bIdx) => {
        if (block.type === "bullet_list") {
          return (
            <ul key={`b-${bIdx}`} className="space-y-1.5 pl-3 list-none">
              {block.items.map((item, iIdx) => (
                <li key={`i-${iIdx}`} className="flex items-start gap-2">
                  <span className="text-muted-foreground select-none shrink-0 leading-relaxed font-bold">
                    •
                  </span>
                  <div className="flex-1 min-w-0">
                    {renderInlineContent(
                      item,
                      knownPaths,
                      onSelectFile,
                      `b-${bIdx}-i-${iIdx}`
                    )}
                  </div>
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={`b-${bIdx}`} className="leading-relaxed">
            {renderInlineContent(
              block.items[0],
              knownPaths,
              onSelectFile,
              `p-${bIdx}`
            )}
          </p>
        );
      })}
    </div>
  );
}

