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
import type { ParseResult, ParsedFile, ParsedEdge, ParsedRoute } from "../../../parser/types";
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
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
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
      return;
    } catch (err) {
      if (attempt === 2) {
        console.error(
          `Failed to update analysis stage (${stage}):`,
          err instanceof Error ? err.message : String(err)
        );
      } else {
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    }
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
  let filesStored = 0;
  let lastFileUpdate = 0;
  for (let i = 0; i < fileChunks.length; i++) {
    const chunk = fileChunks[i];
    const { error } = await supabase.from("files").insert(chunk);
    if (error) {
      throw new Error(`Failed to insert files batch: ${error.message}`);
    }
    filesStored += chunk.length;
    const now = Date.now();
    if (fileChunks.length > 1 && (now - lastFileUpdate > 600 || i === fileChunks.length - 1)) {
      lastFileUpdate = now;
      await updateAnalysisStage(
        supabase,
        analysisId,
        "store",
        `Storing files: ${filesStored.toLocaleString()} of ${fileRows.length.toLocaleString()}...`,
        "analyzing"
      );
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
  let edgesStored = 0;
  let lastEdgeUpdate = 0;
  for (let i = 0; i < edgeChunks.length; i++) {
    const chunk = edgeChunks[i];
    const { error } = await supabase.from("edges").insert(chunk);
    if (error) {
      throw new Error(`Failed to insert edges batch: ${error.message}`);
    }
    edgesStored += chunk.length;
    const now = Date.now();
    if (edgeChunks.length > 1 && (now - lastEdgeUpdate > 600 || i === edgeChunks.length - 1)) {
      lastEdgeUpdate = now;
      await updateAnalysisStage(
        supabase,
        analysisId,
        "store",
        `Storing edges: ${edgesStored.toLocaleString()} of ${edgeRows.length.toLocaleString()}...`,
        "analyzing"
      );
    }
  }

  // 3. Store file roles
  const roleRows: Array<{
    id: string;
    analysis_id: string;
    organization_id: string;
    file_id: string;
    role: string;
    confidence: number;
  }> = [];

  for (const f of files) {
    if (!f.role) continue;
    const fileId = fileIdByPath.get(f.path) ?? fileIdByPath.get(f.relativePath);
    if (!fileId) continue;
    roleRows.push({
      id: crypto.randomUUID(),
      analysis_id: analysisId,
      organization_id: organizationId,
      file_id: fileId,
      role: f.role,
      confidence: 1.0,
    });
  }

  if (roleRows.length > 0) {
    const roleChunks = chunkArray(roleRows, BATCH_SIZE);
    for (const chunk of roleChunks) {
      const { error: roleErr } = await supabase.from("file_roles").insert(chunk);
      if (roleErr) {
        console.error("Failed to insert file_roles batch:", roleErr.message);
      }
    }
  }

  // 4. Store extracted routes
  const routeRows: Array<{
    id: string;
    analysis_id: string;
    organization_id: string;
    file_id: string;
    path: string;
    method: string;
  }> = [];

  for (const r of parseResult.routes || []) {
    const fileId =
      fileIdByPath.get(r.sourceFile) ??
      fileIdByPath.get(r.sourceFile.replace(/^\/+/g, ""));
    if (!fileId) continue;
    routeRows.push({
      id: crypto.randomUUID(),
      analysis_id: analysisId,
      organization_id: organizationId,
      file_id: fileId,
      path: r.path,
      method: r.method,
    });
  }

  if (routeRows.length > 0) {
    const routeChunks = chunkArray(routeRows, BATCH_SIZE);
    for (const chunk of routeChunks) {
      const { error: routeErr } = await supabase.from("routes").insert(chunk);
      if (routeErr) {
        console.error("Failed to insert routes batch:", routeErr.message);
      }
    }
  }

  // 5. Compute framework, routes count, and insights
  await updateAnalysisStage(
    supabase,
    analysisId,
    "store",
    "Computing graph insights and finalizing analysis...",
    "analyzing"
  );

  const framework = parseResult.framework ?? detectFramework(edges, files);
  const routesCount =
    parseResult.routes !== undefined
      ? parseResult.routes.length
      : countRoutes(framework, files);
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

  // 6. Compute coverage percent based on internal imports
  const internalTotal = coverage.resolved + coverage.unresolved;
  const coveragePercent =
    internalTotal > 0
      ? Math.round((coverage.resolved / internalTotal) * 1000) / 10
      : 100;

  // 7. Finalize analysis record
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
        routes: parseResult.routes ?? [],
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
  // 1. Fetch analysis if not preloaded, along with complete graph data
  const analysisPromise = preloadedAnalysis
    ? Promise.resolve({ data: preloadedAnalysis, error: null })
    : supabase
        .from("analyses")
        .select(
          "id, status, commit_sha, summary, stats, created_at, projects(id, name, repo_url)"
        )
        .eq("id", analysisId)
        .single();

  // 2. Fetch full graph via get_analysis_graph RPC in one single database roundtrip
  const rpcPromise = supabase.rpc("get_analysis_graph", {
    p_analysis_id: analysisId,
  });

  const [{ data: analysis, error: aErr }, { data: graphData, error: gErr }] =
    await Promise.all([analysisPromise, rpcPromise]);

  if (aErr || !analysis) {
    throw new Error(
      `Analysis ${analysisId} not found: ${aErr?.message ?? "unknown"}`
    );
  }

  const project = (analysis as unknown as { projects?: { name?: string; repo_url?: string } | null }).projects;
  const repoName = project?.name || "repository";

  interface DbFileRow {
    id: string;
    path: string;
    name: string;
    extension: string | null;
    lines: number | null;
    fan_in: number | null;
    fan_out: number | null;
  }

  interface DbEdgeRow {
    id: string;
    source_file_id: string;
    target_file_id: string | null;
    import_path: string;
    kind: string;
    is_resolved: boolean;
    unresolved_reason: string | null;
  }

  interface DbRouteRow {
    id: string;
    file_id: string;
    path: string;
    method: string;
  }

  interface DbRoleRow {
    id: string;
    file_id: string;
    role: string;
  }

  let dbFiles: DbFileRow[] = [];
  let dbEdges: DbEdgeRow[] = [];
  let dbRoutes: DbRouteRow[] = [];
  let dbFileRoles: DbRoleRow[] = [];

  if (!gErr && graphData && typeof graphData === "object") {
    const gd = graphData as Record<string, unknown>;
    dbFiles = (gd.files as DbFileRow[]) || [];
    dbEdges = (gd.edges as DbEdgeRow[]) || [];
    dbRoutes = (gd.routes as DbRouteRow[]) || [];
    dbFileRoles = (gd.file_roles as DbRoleRow[]) || [];
  } else {
    // Fallback: paginated range queries if RPC is not present
    async function fetchAllPages<T>(
      fetchPage: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>
    ): Promise<T[]> {
      const PAGE_SIZE = 1000;
      let from = 0;
      const all: T[] = [];
      while (true) {
        const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
        if (error) throw error;
        if (!data || data.length === 0) break;
        all.push(...data);
        if (data.length < PAGE_SIZE) break;
        from += PAGE_SIZE;
      }
      return all;
    }

    const [pFiles, pEdges, pRoutes, pRoles] = await Promise.all([
      fetchAllPages<DbFileRow>((from, to) =>
        supabase
          .from("files")
          .select("id, path, name, extension, lines, fan_in, fan_out")
          .eq("analysis_id", analysisId)
          .order("id", { ascending: true })
          .range(from, to)
      ),
      fetchAllPages<DbEdgeRow>((from, to) =>
        supabase
          .from("edges")
          .select(
            "id, source_file_id, target_file_id, import_path, kind, is_resolved, unresolved_reason"
          )
          .eq("analysis_id", analysisId)
          .order("id", { ascending: true })
          .range(from, to)
      ),
      fetchAllPages<DbRouteRow>((from, to) =>
        supabase
          .from("routes")
          .select("id, file_id, path, method")
          .eq("analysis_id", analysisId)
          .order("id", { ascending: true })
          .range(from, to)
      ),
      fetchAllPages<DbRoleRow>((from, to) =>
        supabase
          .from("file_roles")
          .select("id, file_id, role")
          .eq("analysis_id", analysisId)
          .order("id", { ascending: true })
          .range(from, to)
      ),
    ]);
    dbFiles = pFiles;
    dbEdges = pEdges;
    dbRoutes = pRoutes;
    dbFileRoles = pRoles;
  }

  const roleMapByFileId = new Map<string, string>();
  for (const r of dbFileRoles) {
    roleMapByFileId.set(r.file_id, r.role);
  }

  const fileMapById = new Map<string, ParsedFile>();
  const parsedFiles: ParsedFile[] = dbFiles.map((row) => {
    const folder = row.path.includes("/")
      ? row.path.slice(0, row.path.lastIndexOf("/"))
      : "";

    const file: ParsedFile = {
      id: row.id,
      path: row.path,
      relativePath: row.path,
      folder,
      name: row.name,
      extension: row.extension || "",
      lines: row.lines || 0,
      contentHash: "",
      fanIn: row.fan_in || 0,
      fanOut: row.fan_out || 0,
      role: roleMapByFileId.get(row.id),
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
      kind: row.kind as "import" | "reexport" | "dynamic" | "require",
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

  const parsedRoutes: ParsedRoute[] = [];
  const statsRoutesMap = new Map<string, ParsedRoute>();
  if (Array.isArray(stats.routes)) {
    for (const r of stats.routes as ParsedRoute[]) {
      statsRoutesMap.set(`${r.sourceFile}::${r.method}::${r.path}`, r);
    }
  }

  if (dbRoutes && dbRoutes.length > 0) {
    for (const r of dbRoutes) {
      const file = fileMapById.get(r.file_id);
      const sourceFile = file?.relativePath || "";
      const fileName = (file?.name || "").toLowerCase();
      // Exclude UI page files (page.tsx) so only API routes are displayed
      if (
        fileName.startsWith("page.") ||
        sourceFile.endsWith("page.tsx") ||
        sourceFile.endsWith("page.jsx") ||
        sourceFile.endsWith("page.js")
      ) {
        continue;
      }
      const matched = statsRoutesMap.get(`${sourceFile}::${r.method}::${r.path}`);
      parsedRoutes.push({
        sourceFile,
        path: r.path,
        method: r.method,
        line: matched?.line,
      });
    }
  } else if (Array.isArray(stats.routes)) {
    for (const r of stats.routes as ParsedRoute[]) {
      if (
        r.sourceFile.endsWith("page.tsx") ||
        r.sourceFile.endsWith("page.jsx") ||
        r.sourceFile.endsWith("page.js")
      ) {
        continue;
      }
      parsedRoutes.push(r);
    }
  }

  const parseResult: ParseResult = {
    root: "",
    parsedAt: analysis.created_at,
    framework: (stats.framework as string) || undefined,
    files: parsedFiles,
    edges: parsedEdges,
    routes: parsedRoutes,
    skipped,
    coverage,
  };

  return { parseResult, repoName };
}
