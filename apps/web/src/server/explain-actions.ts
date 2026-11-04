/**
 * Server actions for model explanation and classification.
 *
 * Communicates with apps/agent over authenticated HTTP, forwarding
 * the Clerk Supabase JWT in the Authorization header.
 *
 * Implements Phase 10 requirements:
 *   - Explaining a file with actual neighbours
 *   - Explaining a folded folder
 *   - Classification of files with no adapter match
 *   - Staleness verification against repository HEAD commit
 *   - Tracing visibility reporting
 *   - Strict organization boundary isolation
 */

"use server";

import { auth } from "@clerk/nextjs/server";
import { parseGitHubUrl, fetchRepoMetadata } from "./pipeline/github";
import { createClient } from "@/lib/supabase/server";

const AGENT_URL = process.env.AGENT_SERVICE_URL || "http://localhost:8000";

export interface ExplainParams {
  analysisId: string;
  repoName?: string;
  type: "file" | "folder";
  targetPath: string;
  contentHash: string;
  lines?: number;
  role?: string;
  dependencies?: string[];
  dependents?: string[];
  files?: Array<{ path: string; role?: string }>;
  incomingDependencies?: string[];
  outgoingDependencies?: string[];
  fileId?: string;
  repoUrl?: string | null;
  commitSha?: string | null;
  bypassCache?: boolean;
}

export interface ExplainResult {
  content: string;
  cached: boolean;
  model: string;
  hash: string;
  isStale: boolean;
  staleReason?: string;
  tracingActive: boolean;
}

export async function explainTargetAction(
  params: ExplainParams
): Promise<ExplainResult> {
  const { getToken, orgId } = await auth();
  if (!orgId) {
    throw new Error("Unauthorized: An organization session is required.");
  }

  const token = await getToken({ template: "supabase" });
  if (!token) {
    throw new Error("Unauthorized: Valid organization session token is required.");
  }

  // 1. Staleness check: check if repository on GitHub has moved past commitSha
  let isStale = false;
  let staleReason: string | undefined = undefined;

  if (params.repoUrl && params.commitSha) {
    try {
      const { owner, repo } = parseGitHubUrl(params.repoUrl);
      const meta = await fetchRepoMetadata(owner, repo);
      if (meta.commitSha && meta.commitSha !== params.commitSha) {
        isStale = true;
        staleReason = `Repository moved past commit [${params.commitSha.slice(0, 7)}] (HEAD is [${meta.commitSha.slice(0, 7)}]).`;
      }
    } catch {
      // If network fails or rate limited, explanation still proceeds
    }
  }

  // When re-analysing / bypassing cache, the explanation is fresh for the target
  if (params.bypassCache) {
    isStale = false;
    staleReason = undefined;
  }

  // 2. Call apps/agent with forwarded Clerk Supabase JWT
  const res = await fetch(`${AGENT_URL}/api/explain`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      analysis_id: params.analysisId,
      repo_name: params.repoName,
      type: params.type,
      file_path: params.type === "file" ? params.targetPath : undefined,
      folder_path: params.type === "folder" ? params.targetPath : undefined,
      content_hash: params.contentHash,
      lines: params.lines ?? 0,
      role: params.role,
      dependencies: params.dependencies ?? [],
      dependents: params.dependents ?? [],
      files: params.files ?? [],
      incoming_dependencies: params.incomingDependencies ?? [],
      outgoing_dependencies: params.outgoingDependencies ?? [],
      file_id: params.fileId,
      bypass_cache: Boolean(params.bypassCache),
    }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Agent explain service error: ${res.status} ${errorText}`);
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error("No response body received from agent explain service");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let content = "";
  let cached = false;
  let model = "";
  let hash = params.contentHash;
  let tracingActive = false;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";

    for (const block of blocks) {
      if (!block.trim()) continue;
      let eventName = "message";
      let dataStr = "";

      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) eventName = line.slice(6).trim();
        else if (line.startsWith("data:")) dataStr = line.slice(5).trim();
      }

      if (!dataStr) continue;
      try {
        const raw: unknown = JSON.parse(dataStr);
        if (typeof raw !== "object" || raw === null) continue;
        const parsed = raw as Record<string, unknown>;
        if (eventName === "cached" || parsed.cached === true) {
          cached = true;
          if (typeof parsed.content === "string") content = parsed.content;
          else if (typeof parsed.token === "string") content = parsed.token;
          if (typeof parsed.model === "string") model = parsed.model;
          if (typeof parsed.hash === "string") hash = parsed.hash;
          if (parsed.traced !== undefined) tracingActive = Boolean(parsed.traced);
        } else if (eventName === "token" || typeof parsed.token === "string") {
          if (typeof parsed.token === "string") content += parsed.token;
        } else if (eventName === "meta") {
          if (parsed.cached !== undefined) cached = Boolean(parsed.cached);
          if (typeof parsed.model === "string") model = parsed.model;
          if (typeof parsed.hash === "string") hash = parsed.hash;
          if (parsed.traced !== undefined) tracingActive = Boolean(parsed.traced);
        }
      } catch {
        // Ignore partial parse errors
      }
    }
  }

  return {
    content,
    cached,
    model,
    hash,
    isStale,
    staleReason,
    tracingActive,
  };
}

export async function classifyFileAction(params: {
  filePath: string;
  lines: number;
  imports: string[];
  importedBy: string[];
  fileId?: string;
  analysisId?: string;
}): Promise<{ role: string; model: string; tracingActive: boolean }> {
  const { getToken, orgId } = await auth();
  if (!orgId) {
    throw new Error("Unauthorized: An organization session is required.");
  }

  const token = await getToken({ template: "supabase" });
  if (!token) {
    throw new Error("Unauthorized: Valid organization session token is required.");
  }

  const res = await fetch(`${AGENT_URL}/api/classify`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      file_path: params.filePath,
      lines: params.lines,
      imports: params.imports,
      imported_by: params.importedBy,
    }),
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Agent classify service error: ${res.status} ${errorText}`);
  }

  const data = (await res.json()) as {
    role: string;
    model: string;
    tracing_active: boolean;
  };
  const role = data.role;

  // Persist into file_roles if fileId and analysisId are present
  if (params.fileId && params.analysisId && orgId) {
    try {
      const supabase = await createClient(token);
      await supabase.from("file_roles").insert({
        analysis_id: params.analysisId,
        organization_id: orgId,
        file_id: params.fileId,
        role,
        confidence: 0.95,
      });
    } catch (e) {
      console.error("Failed to persist classified file role:", e);
    }
  }

  return { role, model: data.model, tracingActive: data.tracing_active };
}

export async function getAgentStatusAction(): Promise<{
  tracingActive: boolean;
  model: string;
}> {
  try {
    const res = await fetch(`${AGENT_URL}/api/status`, {
      method: "GET",
      next: { revalidate: 30 },
    });
    if (!res.ok) {
      return { tracingActive: false, model: "unknown" };
    }
    const data = (await res.json()) as {
      tracing_active: boolean;
      model: string;
    };
    return {
      tracingActive: Boolean(data.tracing_active),
      model: data.model || "openai/gpt-oss-120b",
    };
  } catch {
    return { tracingActive: false, model: "unknown" };
  }
}

export async function chatAgentAction(params: {
  analysisId: string;
  message: string;
}): Promise<Response> {
  const { getToken, orgId } = await auth();
  if (!orgId) {
    throw new Error("Unauthorized: An organization session is required.");
  }

  const token = await getToken({ template: "supabase" });
  if (!token) {
    throw new Error("Unauthorized: Valid organization session token is required.");
  }

  return fetch(`${AGENT_URL}/api/chat`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      analysis_id: params.analysisId,
      message: params.message,
    }),
  });
}
