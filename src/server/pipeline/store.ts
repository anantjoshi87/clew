/**
 * Pipeline storage module.
 *
 * Persists parsed files, edges, and insights to Supabase Postgres.
 * Database access happens strictly in server code.
 *
 * Uses batch inserts (chunking) to ensure optimal Postgres performance
 * and prevent payload overflow.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type { ParseResult, ParsedFile, ParsedEdge } from "../../../parser/types";
import { computeInsights } from "../../lib/graph/insights";
import { detectFramework, countRoutes } from "../../lib/framework";
import type { PipelineStage } from "../../lib/types";

const BATCH_SIZE = 500;

/**
 * Split an array into chunks of a given maximum size.
 */
function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

/**
 * Update the current stage and stage message of an analysis.
 * Triggers the database Realtime broadcast to subscribed clients.
 */
export async function updateAnalysisStage(
  supabase: SupabaseClient,
  analysisId: string,
  stage: PipelineStage,
  stageMessage: string,
  status: "pending" | "parsing" | "analyzing" | "completed" | "failed" = "parsing"
): Promise<void> {
  const { error } = await supabase
    .from("analyses")
    .update({
      status,
      stage,
      stage_message: stageMessage,
      updated_at: new Date().toISOString(),
    })
    .eq("id", analysisId);

  if (error) {
    console.error(`Failed to update analysis stage (${stage}):`, error.message);
  }
}

/**
 * Mark an analysis as failed with the reason and the stage it failed in.
 */
export async function markAnalysisFailed(
  supabase: SupabaseClient,
  analysisId: string,
  stage: PipelineStage | string,
  errorMessage: string
): Promise<void> {
  const { error } = await supabase
    .from("analyses")
    .update({
      status: "failed",
      stage,
      stage_message: errorMessage,
      stats: {
        error: errorMessage,
        failed_stage: stage,
        failed_at: new Date().toISOString(),
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", analysisId);

  if (error) {
    console.error("Failed to write failed analysis state:", error.message);
  }
}

export interface StoreAnalysisOptions {
  supabase: SupabaseClient;
  analysisId: string;
  organizationId: string;
  commitSha: string;
  summary: string | null;
  parseResult: ParseResult;
}

/**
 * Store the complete ParseResult into the files, edges, and insights tables.
 */
export async function storeAnalysisResult({
  supabase,
  analysisId,
  organizationId,
  commitSha,
  summary,
  parseResult,
}: StoreAnalysisOptions): Promise<void> {
  const { files, edges, skipped, coverage } = parseResult;

  // 1. Assign stable IDs and insert files
  const fileIdByPath = new Map<string, string>();
  const fileRows = files.map((f) => {
    const id = crypto.randomUUID();
    fileIdByPath.set(f.path, id);
    // Also index relativePath so either absolute or relative lookups succeed
    fileIdByPath.set(f.relativePath, id);

    return {
      id,
      analysis_id: analysisId,
      organization_id: organizationId,
      path: f.relativePath,
      name: f.name,
      extension: f.extension,
      size_bytes: null,
      lines: f.lines,
      fan_in: f.fanIn,
      fan_out: f.fanOut,
    };
  });

  const fileChunks = chunkArray(fileRows, BATCH_SIZE);
  for (const chunk of fileChunks) {
    const { error } = await supabase.from("files").insert(chunk);
    if (error) {
      throw new Error(`Failed to insert files batch: ${error.message}`);
    }
  }

  // 2. Prepare and insert edges
  const edgeRows: Array<{
    id: string;
    analysis_id: string;
    organization_id: string;
    source_file_id: string;
    target_file_id: string | null;
    import_path: string;
    kind: "import" | "reexport" | "dynamic" | "require";
    is_resolved: boolean;
    unresolved_reason: string | null;
  }> = [];

  for (const edge of edges) {
    const sourceId =
      fileIdByPath.get(edge.sourceFile) ??
      fileIdByPath.get(edge.sourceFile.replace(/^\/+/g, ""));

    if (!sourceId) {
      // Source file not in parsed list, skip edge
      continue;
    }

    let targetId: string | null = null;
    if (edge.targetFile) {
      targetId =
        fileIdByPath.get(edge.targetFile) ??
        fileIdByPath.get(edge.targetFile.replace(/^\/+/g, "")) ??
        null;
    }

    edgeRows.push({
      id: crypto.randomUUID(),
      analysis_id: analysisId,
      organization_id: organizationId,
      source_file_id: sourceId,
      target_file_id: targetId,
      import_path: edge.importSpecifier,
      kind: edge.kind,
      is_resolved: edge.isResolved,
      unresolved_reason: edge.unresolvedReason ?? null,
    });
  }

  const edgeChunks = chunkArray(edgeRows, BATCH_SIZE);
  for (const chunk of edgeChunks) {
    const { error } = await supabase.from("edges").insert(chunk);
    if (error) {
      throw new Error(`Failed to insert edges batch: ${error.message}`);
    }
  }

  // 3. Compute framework, routes, and insights
  const framework = detectFramework(edges, files);
  const routesCount = countRoutes(framework, files);
  const insights = computeInsights(edges, files, framework);

  const insightRows = [
    {
      id: crypto.randomUUID(),
      analysis_id: analysisId,
      organization_id: organizationId,
      kind: "unimported",
      title: "Files nothing imports.",
      description: `${insights.unimportedFiles.length} file(s) not imported by other source files.`,
      data: {
        count: insights.unimportedFiles.length,
        files: insights.unimportedFiles.slice(0, 50).map((f) => f.relativePath),
      },
    },
    {
      id: crypto.randomUUID(),
      analysis_id: analysisId,
      organization_id: organizationId,
      kind: "unusual_fan_in",
      title: "Files an unusual number of things import.",
      description: `${insights.unusualFanInFiles.length} central dependency hub(s).`,
      data: {
        count: insights.unusualFanInFiles.length,
        files: insights.unusualFanInFiles.slice(0, 50).map((f) => ({
          path: f.relativePath,
          fanIn: f.fanIn,
        })),
      },
    },
    {
      id: crypto.randomUUID(),
      analysis_id: analysisId,
      organization_id: organizationId,
      kind: "cycles",
      title: "Import cycles (up to 8 files).",
      description: `${insights.cycles.length} circular dependency cycle(s) detected.`,
      data: {
        count: insights.cycles.length,
        cycles: insights.cycles.slice(0, 20).map((c) =>
          c.files.map((f) => f.relativePath)
        ),
      },
    },
    {
      id: crypto.randomUUID(),
      analysis_id: analysisId,
      organization_id: organizationId,
      kind: "oversized",
      title: "Files that are simply too long.",
      description: `${insights.oversizedFiles.length} file(s) exceeding 500 lines.`,
      data: {
        count: insights.oversizedFiles.length,
        files: insights.oversizedFiles.slice(0, 50).map((f) => ({
          path: f.relativePath,
          lines: f.lines,
        })),
      },
    },
  ];

  const { error: insightErr } = await supabase
    .from("insights")
    .insert(insightRows);
  if (insightErr) {
    console.error("Failed to insert insights:", insightErr.message);
  }

  // 4. Compute coverage percent based on internal imports
  const internalTotal = coverage.resolved + coverage.unresolved;
  const coveragePercent =
    internalTotal > 0
      ? Math.round((coverage.resolved / internalTotal) * 1000) / 10
      : 100;

  // 5. Finalize analysis record
  const { error: finalErr } = await supabase
    .from("analyses")
    .update({
      status: "completed",
      stage: "completed",
      stage_message: "Analysis completed successfully",
      commit_sha: commitSha,
      summary: summary,
      stats: {
        files_count: files.length,
        edges_count: edges.length,
        routes_count: routesCount,
        coverage_percent: coveragePercent,
        framework,
        skipped_count: skipped.length,
        skipped,
        coverage,
      },
      updated_at: new Date().toISOString(),
    })
    .eq("id", analysisId);

  if (finalErr) {
    throw new Error(`Failed to complete analysis: ${finalErr.message}`);
  }
}

/**
 * Load stored analysis rows and reconstruct ParseResult in-memory.
 */
export async function loadStoredAnalysis(
  supabase: SupabaseClient,
  analysisId: string,
  preloadedAnalysis?: {
    summary?: unknown;
    stats?: Record<string, unknown>;
    created_at?: string;
    projects?: { name?: string; repo_url?: string } | null;
  }
): Promise<{ parseResult: ParseResult; repoName: string }> {
  // 1. Fetch analysis if not preloaded, along with files and edges concurrently
  const analysisPromise = preloadedAnalysis
    ? Promise.resolve({ data: preloadedAnalysis, error: null })
    : supabase
        .from("analyses")
        .select(
          "id, status, commit_sha, summary, stats, created_at, projects(id, name, repo_url)"
        )
        .eq("id", analysisId)
        .single();

  const filesPromise = supabase
    .from("files")
    .select("id, path, name, extension, lines, fan_in, fan_out")
    .eq("analysis_id", analysisId)
    .limit(10000);

  const edgesPromise = supabase
    .from("edges")
    .select(
      "id, source_file_id, target_file_id, import_path, kind, is_resolved, unresolved_reason"
    )
    .eq("analysis_id", analysisId)
    .limit(25000);

  const [
    { data: analysis, error: aErr },
    { data: dbFiles, error: fErr },
    { data: dbEdges, error: eErr },
  ] = await Promise.all([analysisPromise, filesPromise, edgesPromise]);

  if (aErr || !analysis) {
    throw new Error(
      `Analysis ${analysisId} not found: ${aErr?.message ?? "unknown"}`
    );
  }

  const project = (analysis as unknown as { projects?: { name?: string; repo_url?: string } | null }).projects;
  const repoName = project?.name || "repository";

  if (fErr || !dbFiles) {
    throw new Error(`Failed to load analysis files: ${fErr?.message}`);
  }

  if (eErr || !dbEdges) {
    throw new Error(`Failed to load analysis edges: ${eErr?.message}`);
  }

  const fileMapById = new Map<string, ParsedFile>();
  const parsedFiles: ParsedFile[] = dbFiles.map((row) => {
    const folder = row.path.includes("/")
      ? row.path.slice(0, row.path.lastIndexOf("/"))
      : "";

    const file: ParsedFile = {
      path: row.path,
      relativePath: row.path,
      folder,
      name: row.name,
      extension: row.extension || "",
      lines: row.lines || 0,
      contentHash: "",
      fanIn: row.fan_in || 0,
      fanOut: row.fan_out || 0,
    };

    fileMapById.set(row.id, file);
    return file;
  });

  const parsedEdges: ParsedEdge[] = dbEdges.map((row) => {
    const sourceFile = fileMapById.get(row.source_file_id)?.path || "";
    const targetFile = row.target_file_id
      ? fileMapById.get(row.target_file_id)?.path || null
      : null;

    return {
      sourceFile,
      targetFile,
      importSpecifier: row.import_path,
      kind: row.kind as "import" | "reexport" | "dynamic",
      isResolved: row.is_resolved,
      unresolvedReason: row.unresolved_reason ?? undefined,
    };
  });

  const stats = (analysis.stats as Record<string, unknown>) || {};
  const coverage = (stats.coverage as ParseResult["coverage"]) || {
    totalImportsSeen: parsedEdges.length,
    resolved: parsedEdges.filter((e) => e.isResolved).length,
    external: parsedEdges.filter((e) => !e.isResolved && e.unresolvedReason?.startsWith("external")).length,
    unresolved: parsedEdges.filter((e) => !e.isResolved && !e.unresolvedReason?.startsWith("external")).length,
    unresolvedExamples: [],
  };

  const skipped = Array.isArray(stats.skipped)
    ? (stats.skipped as ParseResult["skipped"])
    : [];

  const parseResult: ParseResult = {
    root: "",
    parsedAt: analysis.created_at,
    files: parsedFiles,
    edges: parsedEdges,
    skipped,
    coverage,
  };

  return { parseResult, repoName };
}
