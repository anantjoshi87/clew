/**
 * Agent security context and credential management.
 *
 * Mints and verifies short-lived signed credentials scoped to a single analysis
 * and organization. Ensures row-level security remains enforced and prevents
 * prompt-injection attacks from redirecting queries to unauthorized analyses.
 */

import crypto from "crypto";
import { createClient } from "@supabase/supabase-js";

export interface AnalysisCredentialPayload {
  analysisId: string;
  orgId: string;
  userId?: string;
  userToken?: string;
  expSeconds?: number;
}

export interface VerifiedAnalysisClaims {
  analysis_id: string;
  org_id: string;
  sub?: string;
  user_token?: string;
  role: string;
  iat: number;
  exp: number;
}

function getJwtSecretKey(): Buffer | string {
  const secret = process.env.SUPABASE_JWT_SECRET;
  if (!secret) {
    throw new Error("SUPABASE_JWT_SECRET is not configured in environment.");
  }
  try {
    const buf = Buffer.from(secret, "base64");
    if (buf.length === 32 || buf.length === 64) {
      return buf;
    }
  } catch {
    // fallback to string
  }
  return secret;
}

/**
 * Mint a short-lived signed credential naming exactly one analysis and organization.
 *
 * Signed with HS256 using SUPABASE_JWT_SECRET so Supabase Postgrest validates it,
 * enforces organization RLS, and binds the agent tools strictly to this analysis.
 */
export function mintAnalysisCredential({
  analysisId,
  orgId,
  userId,
  userToken,
  expSeconds = 300,
}: AnalysisCredentialPayload): string {
  if (!analysisId || !orgId) {
    throw new Error("Both analysisId and orgId are required to mint credential.");
  }

  const key = getJwtSecretKey();
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const exp = now + expSeconds;

  const claims: VerifiedAnalysisClaims = {
    sub: userId,
    org_id: orgId,
    analysis_id: analysisId,
    user_token: userToken,
    role: "authenticated",
    iat: now,
    exp,
  };

  const b64Header = Buffer.from(JSON.stringify(header)).toString("base64url");
  const b64Payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const data = `${b64Header}.${b64Payload}`;
  const signature = crypto.createHmac("sha256", key).update(data).digest("base64url");

  return `${data}.${signature}`;
}

/**
 * Verify a signed analysis credential and extract its claims.
 */
export function verifyAnalysisCredential(token: string): VerifiedAnalysisClaims {
  const parts = token.trim().split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid JWT token structure.");
  }

  const [b64Header, b64Payload, signature] = parts;
  const data = `${b64Header}.${b64Payload}`;
  const key = getJwtSecretKey();

  const expectedSig = crypto.createHmac("sha256", key).update(data).digest("base64url");
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSig);

  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new Error("Invalid token signature.");
  }

  const payload = JSON.parse(Buffer.from(b64Payload, "base64url").toString("utf-8")) as VerifiedAnalysisClaims;
  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < now) {
    throw new Error("Analysis credential has expired.");
  }

  if (!payload.analysis_id || !payload.org_id) {
    throw new Error("Token is missing analysis_id or org_id claim.");
  }

  return payload;
}

/**
 * Prove that the authenticated asker owns the requested analysis.
 *
 * Uses the user's RLS-scoped Supabase client to query the analyses table.
 * If the analysis does not exist or belongs to another organization,
 * RLS returns zero rows and access is rejected.
 */
export async function assertAnalysisOwnership(
  analysisId: string,
  userToken: string
): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error("Supabase environment configuration missing.");
  }

  const client = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: `Bearer ${userToken}` } },
    auth: { persistSession: false },
  });

  const { data, error } = await client
    .from("analyses")
    .select("id, organization_id")
    .eq("id", analysisId)
    .maybeSingle();

  if (error || !data) {
    throw new Error("Analysis not found or access denied.");
  }
}

