/**
 * Server actions for repository analysis.
 *
 * All database operations happen strictly in server code.
 */

"use server";

import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { startOrGetAnalysis } from "@/server/pipeline/run";

export interface SubmitRepoState {
  error?: string | null;
}

export async function deleteProjectAction(
  projectId: string
): Promise<{ success: boolean; error?: string }> {
  const { userId, orgId } = await auth();
  if (!userId || !orgId) {
    return { success: false, error: "Unauthorized" };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId)
    .select("id");

  if (error) {
    return { success: false, error: error.message };
  }

  if (!data || data.length === 0) {
    return { success: false, error: "Repository not found or access denied." };
  }

  revalidatePath("/");
  return { success: true };
}

export async function submitRepositoryAction(
  prevState: SubmitRepoState | null,
  formData: FormData
): Promise<SubmitRepoState> {
  await auth.protect();
  const { orgId, getToken } = await auth();

  if (!orgId) {
    return { error: "An organization is required to analyze repositories." };
  }

  const rawUrl = formData.get("repoUrl");
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return { error: "Please enter a GitHub repository URL or owner/repo shorthand." };
  }

  const initialToken = (await getToken({ template: "supabase" })) ?? null;
  const getAccessToken = async () => {
    try {
      const fresh = await getToken({ template: "supabase" });
      return fresh ?? initialToken;
    } catch {
      return initialToken;
    }
  };

  const supabase = await createClient(initialToken);

  let analysisId: string;
  try {
    const result = await startOrGetAnalysis(rawUrl.trim(), {
      supabase,
      organizationId: orgId,
      getAccessToken,
    });
    analysisId = result.analysisId;
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to initiate repository analysis.",
    };
  }

  redirect(`/analysis/${analysisId}`);
}

export async function reanalyseRepositoryAction(
  repoUrl: string
): Promise<{ analysisId: string }> {
  await auth.protect();
  const { orgId, getToken } = await auth();

  if (!orgId) {
    throw new Error("An organization is required to analyze repositories.");
  }

  const initialToken = (await getToken({ template: "supabase" })) ?? null;
  const getAccessToken = async () => {
    try {
      const fresh = await getToken({ template: "supabase" });
      return fresh ?? initialToken;
    } catch {
      return initialToken;
    }
  };

  const supabase = await createClient(initialToken);
  const result = await startOrGetAnalysis(
    repoUrl.trim(),
    {
      supabase,
      organizationId: orgId,
      getAccessToken,
    },
    true
  );

  return { analysisId: result.analysisId };
}
