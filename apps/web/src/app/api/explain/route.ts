/**
 * Next.js Route Handler for streaming explanations from apps/agent.
 *
 * Authenticates the user via Clerk, runs the staleness check against GitHub HEAD,
 * forwards the Clerk Supabase JWT to apps/agent, and streams the Server-Sent Events
 * directly to the client browser.
 */

import { auth } from "@clerk/nextjs/server";
import { parseGitHubUrl, fetchRepoMetadata } from "@/server/pipeline/github";

const AGENT_URL = process.env.AGENT_SERVICE_URL || "http://localhost:8000";

export async function POST(req: Request) {
  const { getToken, orgId } = await auth();
  if (!orgId) {
    return new Response(
      JSON.stringify({ detail: "Unauthorized: An organization session is required." }),
      {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const token = await getToken({ template: "supabase" });
  if (!token) {
    return new Response(
      JSON.stringify({ detail: "Unauthorized: Valid session token is required." }),
      {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const body = await req.json();

  // 1. Staleness check: check if repository on GitHub has moved past commitSha
  let isStale = false;
  let staleReason = "";

  if (body.repoUrl && body.commitSha && !body.bypassCache) {
    try {
      const { owner, repo } = parseGitHubUrl(body.repoUrl);
      const meta = await fetchRepoMetadata(owner, repo);
      if (meta.commitSha && meta.commitSha !== body.commitSha) {
        isStale = true;
        staleReason = `Repository moved past commit [${body.commitSha.slice(0, 7)}] (HEAD is [${meta.commitSha.slice(0, 7)}]).`;
      }
    } catch {
      // If network fails or rate limited, explanation still proceeds
    }
  }

  // 2. Call apps/agent with forwarded Clerk Supabase JWT
  const agentRes = await fetch(`${AGENT_URL}/api/explain`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      analysis_id: body.analysisId,
      repo_name: body.repoName,
      type: body.type,
      file_path: body.type === "file" ? body.targetPath : undefined,
      folder_path: body.type === "folder" ? body.targetPath : undefined,
      content_hash: body.contentHash,
      lines: body.lines ?? 0,
      role: body.role,
      dependencies: body.dependencies ?? [],
      dependents: body.dependents ?? [],
      files: body.files ?? [],
      incoming_dependencies: body.incomingDependencies ?? [],
      outgoing_dependencies: body.outgoingDependencies ?? [],
      file_id: body.fileId,
      bypass_cache: Boolean(body.bypassCache),
    }),
  });

  if (!agentRes.ok) {
    const errorText = await agentRes.text();
    return new Response(errorText, {
      status: agentRes.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Proxy SSE stream to client
  return new Response(agentRes.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
      "X-Is-Stale": isStale ? "true" : "false",
      "X-Stale-Reason": encodeURIComponent(staleReason),
    },
  });
}

