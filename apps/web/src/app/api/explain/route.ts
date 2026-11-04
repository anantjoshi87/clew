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

  // Parse and validate request body
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ detail: "Bad Request: malformed JSON body." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    return new Response(JSON.stringify({ detail: "Bad Request: body must be a JSON object." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  const b = body as Record<string, unknown>;

  // Validate repoUrl and commitSha when present — must be strings
  const repoUrl = b.repoUrl !== undefined ? b.repoUrl : undefined;
  const commitSha = b.commitSha !== undefined ? b.commitSha : undefined;
  if (repoUrl !== undefined && typeof repoUrl !== "string") {
    return new Response(JSON.stringify({ detail: "Bad Request: repoUrl must be a string." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (commitSha !== undefined && typeof commitSha !== "string") {
    return new Response(JSON.stringify({ detail: "Bad Request: commitSha must be a string." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 1. Start staleness check in parallel with the agent fetch
  const stalenessPromise: Promise<{ isStale: boolean; staleReason: string }> =
    repoUrl && commitSha && !b.bypassCache
      ? (async () => {
          try {
            const { owner, repo } = parseGitHubUrl(repoUrl);
            const meta = await fetchRepoMetadata(owner, repo);
            if (meta.commitSha && meta.commitSha !== commitSha) {
              return {
                isStale: true,
                staleReason: `Repository moved past commit [${commitSha.slice(0, 7)}] (HEAD is [${meta.commitSha.slice(0, 7)}]).`,
              };
            }
          } catch {
            // If network fails or rate limited, explanation still proceeds
          }
          return { isStale: false, staleReason: "" };
        })()
      : Promise.resolve({ isStale: false, staleReason: "" });

  // 2. Call apps/agent with forwarded Clerk Supabase JWT
  let agentRes: Response;
  try {
    agentRes = await fetch(`${AGENT_URL}/api/explain`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        analysis_id: b.analysisId,
        repo_name: b.repoName,
        type: b.type,
        file_path: b.type === "file" ? b.targetPath : undefined,
        folder_path: b.type === "folder" ? b.targetPath : undefined,
        content_hash: b.contentHash,
        lines: (b.lines as number) ?? 0,
        role: b.role,
        dependencies: (b.dependencies as string[]) ?? [],
        dependents: (b.dependents as string[]) ?? [],
        files: (b.files as unknown[]) ?? [],
        incoming_dependencies: (b.incomingDependencies as string[]) ?? [],
        outgoing_dependencies: (b.outgoingDependencies as string[]) ?? [],
        file_id: b.fileId,
        bypass_cache: Boolean(b.bypassCache),
      }),
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ detail: `Could not reach agent service: ${err instanceof Error ? err.message : String(err)}` }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!agentRes.ok) {
    const errorText = await agentRes.text();
    return new Response(errorText, {
      status: agentRes.status,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Await staleness check now that agent response is available
  const { isStale, staleReason } = await stalenessPromise;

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

