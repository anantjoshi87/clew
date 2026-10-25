/**
 * The adapter interface.
 *
 * An adapter adds framework-specific knowledge on top of what the structural
 * parser already knows. The parser itself never inspects framework conventions;
 * it calls the adapter, which may enrich a file's metadata.
 *
 * This is the only place framework knowledge is allowed to live.
 * An if/else or switch on framework name inside parser code is a bug.
 */

import type { ParsedFile } from "./types";

export interface FrameworkAdapter {
  readonly name: string;

  /**
   * Called once per file after the file object is built but before fan-in/out
   * are computed. Return a mutated copy or the original — the parser uses the
   * returned value.
   *
   * Adapters may not add edges; that knowledge belongs to the parser.
   */
  enrichFile(file: ParsedFile): ParsedFile;
}

/**
 * The fallback adapter. Assumes no framework. Enriches nothing.
 * Always used when no other adapter is supplied.
 */
export const nullAdapter: FrameworkAdapter = {
  name: "none",
  enrichFile(file) {
    return file;
  },
};
