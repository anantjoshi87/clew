/**
 * Pipeline runner.
 *
 * Coordinates the full analysis pipeline:
 *   1. fetch: retrieve GitHub repository metadata, commit SHA, and archive
 *   2. select: prepare extracted source workspace
 *   3. parse: run ts-morph parser over repository files
 *   4. store: persist files, dependency edges, insights, and summary stats
 *
 * Includes a top-level catch that marks the analysis as failed with the reason
 * and stage rather than leaving a row stuck mid-parse forever.
 *
 * Database access happens strictly in server code.
 */

import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { parse } from "../../../parser/index";
import {
  parseGitHubUrl,
  fetchRepoMetadata,
  fetchAndExtractRepo,
} from "./github";
import {
  updateAnalysisStage,
  markAnalysisFailed,
  storeAnalysisResult,
} from "./store";
import type { PipelineStage } from "../../lib/types";

export interface RunPipelineOptions {
  supabase: SupabaseClient;
  organizationId: string;
  getAccessToken?: () => Promise<string | null>;
}

export interface StartAnalysisResult {
  analysisId: string;
  isExisting: boolean;
  status: string;
}

/**
 * Normalizes a GitHub repository URL into standard https://github.com/owner/repo format.
 */
export function normalizeRepoUrl(inputUrl: string): {
  normalizedUrl: string;
  owner: string;
  repo: string;
} {
  const { owner, repo } = parseGitHubUrl(inputUrl);
  const lowerOwner = owner.toLowerCase();
  const lowerRepo = repo.toLowerCase();
  return {
    normalizedUrl: `https://github.com/${lowerOwner}/${lowerRepo}`,
    owner: lowerOwner,
    repo: lowerRepo,
  };
}

/**
 * Execute the pipeline stages for a given analysis.
 */
export async function runPipeline(
  analysisId: string,
  repoUrl: string,
  options: RunPipelineOptions
): Promise<void> {
  const { organizationId, getAccessToken } = options;
  let supabase = options.supabase;

  if (getAccessToken) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
    const initialToken = await getAccessToken().catch(() => null);
    supabase = createSupabaseClient(supabaseUrl, supabaseKey, {
      accessToken: async () => {
        try {
          const token = await getAccessToken();
          return token ?? initialToken;
        } catch {
          return initialToken;
        }
      },
    });
  }

  let currentStage: PipelineStage = "fetch";
  let cleanupFn: (() => Promise<void>) | null = null;

  try {
    const { owner, repo } = parseGitHubUrl(repoUrl);

    // ── STAGE 1: fetch ────────────────────────────────────────────────────────
    currentStage = "fetch";
    await updateAnalysisStage(
      supabase,
      analysisId,
      "fetch",
      "Fetching repository archive and commit SHA from GitHub...",
      "parsing"
    );

    const metadata = await fetchRepoMetadata(owner, repo);
    const { extractDir, cleanup } = await fetchAndExtractRepo(
      owner,
      repo,
      metadata.commitSha
    );
    cleanupFn = cleanup;

    // ── STAGE 2: select ───────────────────────────────────────────────────────
    currentStage = "select";
    await updateAnalysisStage(
      supabase,
      analysisId,
      "select",
      "Selecting repository files and discovering TypeScript configuration...",
      "parsing"
    );

    // ── STAGE 3: parse ────────────────────────────────────────────────────────
    currentStage = "parse";
    await updateAnalysisStage(
      supabase,
      analysisId,
      "parse",
      "Parsing TypeScript and JavaScript AST and building dependency graph...",
      "analyzing"
    );

    let lastProgressTime = 0;
    const parseResult = await parse(extractDir, {
      onProgress: async ({ parsedFiles, totalFiles, resolvedEdges }) => {
        const now = Date.now();
        if (now - lastProgressTime > 500 || parsedFiles === totalFiles) {
          lastProgressTime = now;
          await updateAnalysisStage(
            supabase,
            analysisId,
            "parse",
            `Parsing AST: ${parsedFiles.toLocaleString("en-US")} of ${totalFiles.toLocaleString("en-US")} files (${resolvedEdges.toLocaleString("en-US")} edges resolved)...`,
            "analyzing"
          );
        }
      },
    });

    // ── STAGE 4: store ────────────────────────────────────────────────────────
    currentStage = "store";
    await updateAnalysisStage(
      supabase,
      analysisId,
      "store",
      `Storing ${parseResult.files.length.toLocaleString("en-US")} files and ${parseResult.edges.length.toLocaleString("en-US")} edges in database...`,
      "analyzing"
    );

    await storeAnalysisResult({
      supabase,
      analysisId,
      organizationId,
      commitSha: metadata.commitSha,
      summary: metadata.description,
      parseResult,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Pipeline failure during stage "${currentStage}":`, message);

    await markAnalysisFailed(supabase, analysisId, currentStage, message);
    throw error;
  } finally {
    if (cleanupFn) {
      await cleanupFn();
    }
  }
}

/**
 * Start a new analysis or return the existing analysis if the repository
 * has already been analysed.
 *
 * Enforces: One analysis per repository.
 */
export async function startOrGetAnalysis(
  inputUrl: string,
  options: RunPipelineOptions,
  forceNew: boolean = false
): Promise<StartAnalysisResult> {
  const { supabase, organizationId } = options;
  const { normalizedUrl, owner, repo } = normalizeRepoUrl(inputUrl);

  // 1. Check if project already exists for this repository URL
  const { data: projectData, error: projectErr } = await supabase
    .from("projects")
    .select("id, name, repo_url, default_branch")
    .eq("repo_url", normalizedUrl)
    .maybeSingle();

  if (projectErr) {
    throw new Error(`Failed to find project: ${projectErr.message}`);
  }

  let projectId: string;

  if (projectData) {
    projectId = projectData.id;

    // Check for an existing analysis unless caller requested a fresh re-analysis
    if (!forceNew) {
      const { data: existingAnalysis } = await supabase
        .from("analyses")
        .select("id, status, stage, stage_message, created_at")
        .eq("project_id", projectId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingAnalysis) {
        return {
          analysisId: existingAnalysis.id,
          isExisting: true,
          status: existingAnalysis.status,
        };
      }
    }
  } else {
    // Create new project
    const { data: newProject, error: projErr } = await supabase
      .from("projects")
      .insert({
        organization_id: organizationId,
        name: `${owner}/${repo}`,
        repo_url: normalizedUrl,
        default_branch: "main",
      })
      .select("id")
      .single();

    if (projErr || !newProject) {
      throw new Error(`Failed to create project: ${projErr?.message}`);
    }

    projectId = newProject.id;
  }

  // 2. Create a new analysis record in pending state
  const { data: newAnalysis, error: analErr } = await supabase
    .from("analyses")
    .insert({
      project_id: projectId,
      organization_id: organizationId,
      status: "pending",
      stage: "fetch",
      stage_message: "Queued for analysis...",
      stats: {},
    })
    .select("id, status")
    .single();

  if (analErr || !newAnalysis) {
    throw new Error(`Failed to initialize analysis: ${analErr?.message}`);
  }

  // 3. Kick off pipeline run asynchronously
  // Note: We catch errors within runPipeline which marks the analysis as failed in the DB
  void runPipeline(newAnalysis.id, normalizedUrl, options).catch((err) => {
    console.error(`Pipeline background run failed for ${newAnalysis.id}:`, err);
  });

  return {
    analysisId: newAnalysis.id,
    isExisting: false,
    status: newAnalysis.status,
  };
}
