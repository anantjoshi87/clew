/**
 * Workspace analyses dashboard.
 *
 * Requires a signed-in user before reading organization-scoped analyses.
 * Queries analyses without any application-level organization filter:
 * authorization is strictly enforced by Postgres RLS reading the token claim.
 */

import { auth } from "@clerk/nextjs/server";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";
import { AnalysisList } from "@/components/dashboard/analysis-list";
import { EmptyState } from "@/components/dashboard/empty-state";
import { AnalyzeRepoForm } from "@/components/dashboard/analyze-repo-form";
import { Analysis } from "@/lib/types";

export const instant = false;

interface WorkspacePageProps {
  searchParams: Promise<{ repo?: string }>;
}

export default async function WorkspacePage({ searchParams }: WorkspacePageProps) {
  const { orgId, orgSlug, getToken, userId } = await auth();

  if (!userId) {
    await auth.protect();
  }

  const sp = await searchParams;
  const initialRepo = sp.repo ? decodeURIComponent(sp.repo).trim() : "";

  const token = await getToken({ template: "supabase" });
  const supabase = await createClient(token);

  // No where / organization_id filter here: the RLS policy decides what rows may be read.
  const { data, error } = await supabase
    .from("analyses")
    .select(
      "id, project_id, organization_id, commit_sha, status, stage, stage_message, summary, stats, created_at, updated_at, projects(id, name, repo_url, default_branch)"
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to fetch analyses:", error.message);
  }

  const analyses = (data as unknown as Analysis[]) ?? [];

  return (
    <AppShell>
      <div className="flex-1 overflow-auto p-6">
        <div className="mx-auto max-w-5xl space-y-6">
          <div className="flex items-center justify-between border-b border-border pb-4">
            <div>
              <h1 className="text-base font-semibold tracking-tight text-foreground">
                Analyses
              </h1>
              <p className="text-xs text-muted-foreground">
                Workspace:{" "}
                <code className="font-mono text-foreground">
                  {orgSlug ?? orgId ?? "none"}
                </code>
              </p>
            </div>
          </div>

          <div className="rounded-md border border-border bg-card p-4 space-y-3">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground font-mono">
                Map a new repository
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                Paste a public TypeScript or JavaScript repository URL to generate its dependency map.
              </p>
            </div>
            <AnalyzeRepoForm initialRepo={initialRepo} />
          </div>

          {analyses.length > 0 ? (
            <AnalysisList analyses={analyses} />
          ) : (
            <EmptyState />
          )}
        </div>
      </div>
    </AppShell>
  );
}

