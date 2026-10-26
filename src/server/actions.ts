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
  const { error } = await supabase
    .from("projects")
    .delete()
    .eq("id", projectId);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath("/");
  return { success: true };
}

export async function submitRepositoryAction(
  prevState: SubmitRepoState | null,
  formData: FormData
): Promise<SubmitRepoState> {
  await auth.protect();
  const { orgId } = await auth();

  if (!orgId) {
    return { error: "An organization is required to analyze repositories." };
  }

  const rawUrl = formData.get("repoUrl");
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return { error: "Please enter a GitHub repository URL or owner/repo shorthand." };
  }

  const supabase = await createClient();

  let analysisId: string;
  try {
    const result = await startOrGetAnalysis(rawUrl.trim(), {
      supabase,
      organizationId: orgId,
    });
    analysisId = result.analysisId;
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to initiate repository analysis.",
    };
  }

  redirect(`/analysis/${analysisId}`);
}
