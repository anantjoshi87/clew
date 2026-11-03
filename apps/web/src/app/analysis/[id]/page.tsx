import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadStoredAnalysis } from "@/server/pipeline/store";
import { CanvasShell } from "@/components/canvas/canvas-shell";
import { AnalysisProgressView } from "@/components/progress/analysis-progress-view";
import type { Analysis } from "@/lib/types";

export const instant = false;

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params;
  return {
    title: `Analysis ${id.slice(0, 8)} — Clew`,
  };
}

export default async function AnalysisPage({ params }: PageProps) {
  const { userId, getToken } = await auth();
  if (!userId) {
    await auth.protect();
  }
  const { id } = await params;

  const token = await getToken({ template: "supabase" });
  const supabase = await createClient(token);

  // Query analysis. RLS strictly enforces organization policy.
  const { data: analysisData, error } = await supabase
    .from("analyses")
    .select(
      "id, project_id, organization_id, commit_sha, status, stage, stage_message, summary, stats, created_at, updated_at, projects(id, name, repo_url, default_branch)"
    )
    .eq("id", id)
    .single();

  if (error || !analysisData) {
    notFound();
  }

  const analysis = analysisData as unknown as Analysis;
  const repoName = analysis.projects?.name || "repository";

  // If completed, read real stored files, edges, and insights and render explorer
  if (analysis.status === "completed") {
    const { parseResult } = await loadStoredAnalysis(supabase, id, analysis);
    return (
      <div className="h-screen w-screen overflow-hidden">
        <CanvasShell
          analysisId={id}
          data={parseResult}
          repoName={repoName}
          commitSha={analysis.commit_sha}
          projectId={analysis.project_id}
          repoUrl={analysis.projects?.repo_url}
        />
      </div>
    );
  }

  // In flight or failed: render real-time progress view
  return (
    <AnalysisProgressView
      initialAnalysis={analysis}
      repoName={repoName}
    />
  );
}
