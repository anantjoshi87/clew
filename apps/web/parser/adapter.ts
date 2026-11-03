/**
 * Framework adapter interface and registry.
 *
 * An adapter adds framework-specific knowledge on top of what the structural
 * parser already knows. The parser itself never inspects framework conventions;
 * it calls the adapter, which enriches files and extracts routes.
 *
 * This is the only place framework knowledge is allowed to live.
 * An if/else or switch on framework name inside parser code is a bug.
 */

export * from "./adapters/index";
