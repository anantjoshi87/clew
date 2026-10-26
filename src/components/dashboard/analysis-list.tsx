"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@clerk/nextjs";
import { Analysis } from "@/lib/types";
import { AnalysisStatusBadge } from "./analysis-status-badge";
import { useSupabaseClient } from "@/lib/supabase/client";
import { DeleteRepoButton } from "./delete-repo-button";

interface AnalysisListProps {
  analyses: Analysis[];
}

const STALE_THRESHOLD_MS = 3 * 60 * 1000; // 3 minutes

export function AnalysisList({ analyses: initialAnalyses }: AnalysisListProps) {
  const router = useRouter();
  const [liveUpdates, setLiveUpdates] = useState<Record<string, Partial<Analysis>>>({});
  const [deletedProjectIds, setDeletedProjectIds] = useState<Set<string>>(() => new Set());
  const [currentTime, setCurrentTime] = useState<number>(() => Date.now());
  const supabase = useSupabaseClient();

  const { session, isLoaded } = useSession();

  // Periodically refresh current time for stale checks
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Merge server data with live Realtime updates
  const analyses = useMemo(() => {
    return initialAnalyses
      .filter((item) => !deletedProjectIds.has(item.project_id))
      .map((item) => {
        const update = liveUpdates[item.id];
        if (!update) return item;
        return { ...item, ...update };
      });
  }, [initialAnalyses, liveUpdates, deletedProjectIds]);

  // Subscribe to realtime progress broadcasts for any in-flight analyses
  useEffect(() => {
    const activeAnalyses = initialAnalyses.filter(
      (a) => a.status === "pending" || a.status === "parsing" || a.status === "analyzing"
    );

    if (activeAnalyses.length === 0 || !isLoaded || !session) return;

    let cancelled = false;
    const channels: ReturnType<typeof supabase.channel>[] = [];

    async function subscribeToActive() {
      try {
        const token = await session?.getToken({ template: "supabase" });
        if (cancelled) return;
        if (token) {
          await supabase.realtime.setAuth(token);
        }
        if (cancelled) return;

        for (const analysis of activeAnalyses) {
          const channel = supabase
            .channel(`analysis:${analysis.id}`, {
              config: { private: true },
            })
            .on(
              "broadcast",
              { event: "progress" },
              (payload: { payload: { stage?: string; message?: string; status?: Analysis["status"] } }) => {
                const data = payload.payload;
                setLiveUpdates((prev) => {
                  const current = prev[analysis.id] ?? {};
                  return {
                    ...prev,
                    [analysis.id]: {
                      ...current,
                      ...(data.status !== undefined ? { status: data.status } : {}),
                      ...(data.stage !== undefined ? { stage: data.stage } : {}),
                      ...(data.message !== undefined ? { stage_message: data.message } : {}),
                      updated_at: new Date().toISOString(),
                    },
                  };
                });

                if (data.status === "completed" || data.status === "failed") {
                  router.refresh();
                }
              }
            );
          channel.subscribe();
          channels.push(channel);
        }
      } catch (err) {
        console.error("Dashboard realtime error:", err);
      }
    }

    subscribeToActive();

    return () => {
      cancelled = true;
      for (const ch of channels) {
        supabase.removeChannel(ch);
      }
    };
  }, [initialAnalyses, isLoaded, session, supabase, router]);

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <div className="border-b border-border bg-muted/40 px-4 py-2.5">
        <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
          <span>Repository / Analysis</span>
          <span className="font-mono">{analyses.length} total</span>
        </div>
      </div>
      <ul className="divide-y divide-border">
        {analyses.map((analysis) => {
          const project = analysis.projects;
          const stats = analysis.stats || {};
          const updatedAtTime = new Date(analysis.updated_at || analysis.created_at).getTime();
          const isStale =
            (analysis.status === "pending" ||
              analysis.status === "parsing" ||
              analysis.status === "analyzing") &&
            currentTime - updatedAtTime > STALE_THRESHOLD_MS;

          const formattedDate = new Date(analysis.created_at).toLocaleDateString(
            "en-US",
            {
              month: "short",
              day: "numeric",
              year: "numeric",
            }
          );

          return (
            <li
              key={analysis.id}
              className="group relative flex items-center justify-between transition-colors hover:bg-muted/20"
            >
              <Link
                href={`/analysis/${analysis.id}`}
                className="flex min-w-0 flex-1 flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-foreground">
                      {project?.name ?? "Unknown repository"}
                    </span>
                    <AnalysisStatusBadge status={analysis.status} isStale={isStale} />
                    {analysis.stage && analysis.status !== "completed" && analysis.status !== "failed" && (
                      <span className="rounded bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10px] text-sky-600 dark:text-sky-400">
                        {analysis.stage}
                      </span>
                    )}
                    {analysis.commit_sha && (
                      <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
                        [{analysis.commit_sha.slice(0, 7)}]
                      </span>
                    )}
                  </div>

                  {analysis.stage_message && analysis.status !== "completed" && (
                    <p className="font-mono text-xs text-muted-foreground line-clamp-1">
                      {analysis.stage_message}
                    </p>
                  )}

                  {analysis.summary && analysis.status === "completed" && (
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      {analysis.summary}
                    </p>
                  )}

                  {analysis.status === "failed" && stats.error && (
                    <p className="font-mono text-xs text-amber-600 dark:text-amber-400">
                      Error: {String(stats.error)}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-4 text-xs font-mono text-muted-foreground">
                  {analysis.status === "completed" && (
                    <div className="flex items-center gap-3">
                      {typeof stats.files_count === "number" && (
                        <span>{stats.files_count} files</span>
                      )}
                      {typeof stats.edges_count === "number" && (
                        <span>{stats.edges_count} edges</span>
                      )}
                      {typeof stats.coverage_percent === "number" && (
                        <span>{stats.coverage_percent}% coverage</span>
                      )}
                    </div>
                  )}

                  {(analysis.status === "analyzing" || analysis.status === "parsing") && (
                    <span className="text-sky-600 dark:text-sky-400">
                      {analysis.stage ? `stage: ${analysis.stage}` : "analyzing…"}
                    </span>
                  )}

                  {analysis.status === "pending" && <span>queued</span>}

                  <span className="text-[11px] text-muted-foreground/70">
                    {formattedDate}
                  </span>
                </div>
              </Link>

              <div className="pr-4 shrink-0">
                <DeleteRepoButton
                  projectId={analysis.project_id}
                  projectName={project?.name ?? "repository"}
                  onDeleted={(pid) =>
                    setDeletedProjectIds((prev) => new Set(prev).add(pid))
                  }
                />
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
