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
import { Analysis } from "@/lib/types";

export const instant = false;

export default async function Home() {
  await auth.protect();
  const { orgId, orgSlug } = await auth();

  const supabase = await createClient();

  // No where / organization_id filter here: the RLS policy decides what rows may be read.
  const { data, error } = await supabase
    .from("analyses")
    .select(
      "id, project_id, organization_id, commit_sha, status, summary, stats, created_at, updated_at, projects(id, name, repo_url, default_branch)"
    )
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Failed to fetch analyses:", error.message);
  }

  const analyses = (data as unknown as Analysis[]) ?? [];

  return (
    <AppShell>
      <div className="flex-1 overflow-auto p-6">
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="flex items-center justify-between">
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
