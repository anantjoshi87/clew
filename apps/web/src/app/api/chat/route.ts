/**
 * Next.js Route Handler for streaming agent conversations.
 *
 * Proves the asker owns the requested analysis, mints a short-lived
 * signed credential naming that single analysis and organization,
 * calls apps/agent, and relays the Server-Sent Events stream back to the client.
 */

import { auth } from "@clerk/nextjs/server";
import { assertAnalysisOwnership, mintAnalysisCredential } from "@/server/agent-auth";

const AGENT_URL = process.env.AGENT_SERVICE_URL || "http://localhost:8000";

export async function POST(req: Request) {
  const { getToken, orgId, userId } = await auth();
  if (!orgId) {
    return new Response(
      JSON.stringify({ detail: "Unauthorized: An organization session is required." }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  const userToken = await getToken({ template: "supabase" });
  if (!userToken) {
    return new Response(
      JSON.stringify({ detail: "Unauthorized: Valid organization session token is required." }),
      { status: 401, headers: { "Content-Type": "application/json" } }
    );
  }

  let body: { analysisId?: string; message?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(
      JSON.stringify({ detail: "Bad Request: JSON body required." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const analysisId = (body.analysisId || "").trim();
  const message = (body.message || "").trim();

  if (!analysisId) {
    return new Response(
      JSON.stringify({ detail: "Bad Request: analysisId is required." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  if (!message) {
    return new Response(
      JSON.stringify({ detail: "Bad Request: message is required." }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  // 1. Prove the asker owns the analysis via RLS query
  try {
    await assertAnalysisOwnership(analysisId, userToken);
  } catch {
    return new Response(
      JSON.stringify({ detail: "Forbidden: Analysis not found or access denied." }),
      { status: 403, headers: { "Content-Type": "application/json" } }
    );
  }

  // 2. Mint short-lived signed credential scoped to this analysis and organization (5 min expiry)
  const signedCredential = mintAnalysisCredential({
    analysisId,
    orgId,
    userId: userId ?? undefined,
    userToken,
    expSeconds: 300,
  });

  // 3. Connect to apps/agent and relay stream
  let agentRes: Response;
  try {
    agentRes = await fetch(`${AGENT_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${userToken}`,
        "X-Analysis-Credential": signedCredential,
        Accept: "text/event-stream",
      },
      // Note: analysis_id is omitted from body; it lives securely inside the signed credential
      body: JSON.stringify({ message }),
    });
  } catch (err) {
    // When the agent is unreachable, the rest of the application keeps working
    return new Response(
      JSON.stringify({
        detail: `Agent service is currently unreachable: ${err instanceof Error ? err.message : String(err)}`,
      }),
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

  // Proxy the SSE stream to the browser
  return new Response(agentRes.body, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

