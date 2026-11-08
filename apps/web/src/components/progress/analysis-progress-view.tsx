"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useSession, UserButton } from "@clerk/nextjs";
import { Check, AlertCircle, ChevronLeft, ArrowLeft } from "lucide-react";
import { Analysis, AnalysisStatus, PipelineStage } from "@/lib/types";
import { useSupabaseClient } from "@/lib/supabase/client";
import { DeleteRepoButton } from "@/components/dashboard/delete-repo-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { clerkAppearance } from "@/lib/clerk-appearance";

interface AnalysisProgressViewProps {
  initialAnalysis: Analysis;
  repoName: string;
}

const STAGES: Array<{ key: PipelineStage; name: string; description: string }> = [
  {
    key: "fetch",
    name: "fetch",
    description: "Fetch repository archive and commit SHA",
  },
  {
    key: "select",
    name: "select",
    description: "Select source files and detect project configuration",
  },
  {
    key: "parse",
    name: "parse",
    description: "Parse TypeScript / JavaScript AST and extract dependency edges",
  },
  {
    key: "store",
    name: "store",
    description: "Store dependency graph and compute insights",
  },
];

const STAGE_ORDER: Record<string, number> = {
  fetch: 0,
  select: 1,
  parse: 2,
  store: 3,
  completed: 4,
  failed: -1,
};

export function AnalysisProgressView({
  initialAnalysis,
  repoName,
}: AnalysisProgressViewProps) {
  const router = useRouter();
  const supabase = useSupabaseClient();
  const { session, isLoaded } = useSession();

  const [status, setStatus] = useState<AnalysisStatus>(initialAnalysis.status);
  const [currentStage, setCurrentStage] = useState<string>(
    initialAnalysis.stage ?? "fetch"
  );
  const [stageMessage, setStageMessage] = useState<string>(
    initialAnalysis.stage_message ?? "Initializing analysis..."
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(
    (initialAnalysis.stats?.error as string) ?? null
  );

  // Subscribe to live Realtime broadcast channel from the database
  useEffect(() => {
    if (status === "completed" || status === "failed") return;
    if (!isLoaded || !session) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;

    async function setupRealtimeAndSync() {
      try {
        // 1. Ensure Realtime socket carries authenticated Clerk JWT before joining
        const token = await session?.getToken({ template: "supabase" });
        if (cancelled) return;
        if (token) {
          await supabase.realtime.setAuth(token);
        }
        if (cancelled) return;

        // 2. Query current analysis status to catch up if fast pipeline already completed
        const { data: latest } = await supabase
          .from("analyses")
          .select("id, status, stage, stage_message, stats")
          .eq("id", initialAnalysis.id)
          .single();

        if (cancelled) return;

        if (latest) {
          if (latest.status === "completed") {
            router.refresh();
            return;
          }
          if (latest.status === "failed") {
            setStatus("failed");
            setCurrentStage(latest.stage ?? "failed");
            setStageMessage(latest.stage_message ?? "Analysis failed");
            setErrorMessage((latest.stats?.error as string) ?? null);
            return;
          }
          if (latest.stage) setCurrentStage(latest.stage);
          if (latest.stage_message) setStageMessage(latest.stage_message);
          if (latest.status) setStatus(latest.status as AnalysisStatus);
        }

        // 3. Connect to authorized Realtime channel listening to both broadcast and postgres_changes
        channel = supabase
          .channel(`analysis:${initialAnalysis.id}`, {
            config: {
              private: true,
              broadcast: {
                replay: {
                  since: Date.now() - 300_000,
                  limit: 10,
                },
              },
            },
          })
          .on(
            "broadcast",
            { event: "progress" },
            (payload: {
              payload: {
                stage?: string;
                message?: string;
                status?: AnalysisStatus;
              };
            }) => {
              const data = payload.payload;
              if (data.stage) setCurrentStage(data.stage);
              if (data.message) setStageMessage(data.message);
              if (data.status) {
                setStatus(data.status);
                if (data.status === "completed") {
                  router.refresh();
                } else if (data.status === "failed") {
                  setErrorMessage(data.message ?? "Analysis failed");
                }
              }
            }
          )
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "analyses",
              filter: `id=eq.${initialAnalysis.id}`,
            },
            (payload) => {
              const updated = payload.new as Analysis;
              if (updated.stage) setCurrentStage(updated.stage);
              if (updated.stage_message) setStageMessage(updated.stage_message);
              if (updated.status) {
                setStatus(updated.status);
                if (updated.status === "completed") {
                  router.refresh();
                } else if (updated.status === "failed") {
                  setErrorMessage((updated.stats?.error as string) ?? "Analysis failed");
                }
              }
            }
          );

        channel.subscribe((subStatus, err) => {
          if (subStatus === "CHANNEL_ERROR") {
            console.error("Realtime channel authorization error:", err);
          }
        });
      } catch (err) {
        console.error("Failed to connect realtime analysis progress:", err);
      }
    }

    setupRealtimeAndSync();

    // 4. Fallback interval sync to guarantee progress bar moves even if websocket drops
    const pollInterval = setInterval(async () => {
      if (cancelled) return;
      try {
        const { data: latest } = await supabase
          .from("analyses")
          .select("id, status, stage, stage_message, stats")
          .eq("id", initialAnalysis.id)
          .single();

        if (cancelled || !latest) return;
        if (latest.status === "completed") {
          clearInterval(pollInterval);
          router.refresh();
          return;
        }
        if (latest.status === "failed") {
          clearInterval(pollInterval);
          setStatus("failed");
          setCurrentStage(latest.stage ?? "failed");
          setStageMessage(latest.stage_message ?? "Analysis failed");
          setErrorMessage((latest.stats?.error as string) ?? null);
          return;
        }
        if (latest.stage) setCurrentStage(latest.stage);
        if (latest.stage_message) setStageMessage(latest.stage_message);
        if (latest.status) setStatus(latest.status as AnalysisStatus);
      } catch {
        // Ignore transient poll error
      }
    }, 1200);

    return () => {
      cancelled = true;
      clearInterval(pollInterval);
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [initialAnalysis.id, status, isLoaded, session, supabase, router]);

  const progressRatio = React.useMemo(() => {
    const match = stageMessage.match(/([\d,]+)\s*(?:of|\/)\s*([\d,]+)/i);
    if (!match || !match[1] || !match[2]) return null;
    const current = parseInt(match[1].replace(/,/g, ""), 10);
    const total = parseInt(match[2].replace(/,/g, ""), 10);
    if (!isNaN(current) && !isNaN(total) && total > 0) {
      const pct = Math.min(100, Math.max(0, Math.round((current / total) * 100)));
      return { current, total, pct };
    }
    return null;
  }, [stageMessage]);

  const activeIndex = STAGE_ORDER[currentStage] ?? 0;

  return (
    <div className="flex h-screen w-full flex-col bg-zinc-50 dark:bg-zinc-950 text-foreground">
      {/* Top bar */}
      <header className="flex h-12 shrink-0 items-center justify-between border-b border-border bg-card px-4">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="font-semibold text-xs tracking-tight text-foreground hover:text-sky-500 transition-colors"
          >
            Clew
          </Link>
          <span className="text-border">/</span>
          <Link
            href="/workspace"
            className="flex items-center justify-center rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            title="Back to workspace"
            aria-label="Back to workspace"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Link>
          <span className="font-mono text-xs font-semibold text-foreground">
            {repoName}
          </span>
          {initialAnalysis.commit_sha && (
            <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-foreground">
              [{initialAnalysis.commit_sha.slice(0, 7)}]
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
            <span className="inline-block h-2 w-2 rounded-full bg-sky-500 animate-pulse" />
            <span className="uppercase tracking-wider">{status}</span>
          </div>
          <ThemeToggle />
          <UserButton
            userProfileProps={{ appearance: clerkAppearance }}
            appearance={{
              ...clerkAppearance,
              elements: {
                avatarBox: "h-6 w-6",
              },
            }}
          />
        </div>
      </header>

      {/* Main content */}
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-xl rounded-lg border border-border bg-card p-6 shadow-sm space-y-6">
          <div className="space-y-2">
            <div>
              <h1 className="font-mono text-sm font-semibold tracking-tight text-foreground">
                Analyzing {repoName}
              </h1>
              <p className="mt-1 font-mono text-xs text-muted-foreground">
                {stageMessage}
              </p>
            </div>
            {progressRatio && status !== "failed" && status !== "completed" && (
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
                  <span>{progressRatio.pct}%</span>
                  <span>
                    {progressRatio.current.toLocaleString()} / {progressRatio.total.toLocaleString()}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full bg-sky-500 transition-all duration-300 ease-out"
                    style={{ width: `${progressRatio.pct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Named stages timeline */}
          <div className="space-y-3 font-mono text-xs">
            {STAGES.map((s, idx) => {
              const isPast = status === "completed" || activeIndex > idx;
              const isCurrent = status !== "completed" && status !== "failed" && activeIndex === idx;
              const isFailedCurrent = status === "failed" && currentStage === s.key;

              return (
                <div
                  key={s.key}
                  className={`flex items-start gap-3 rounded-md border p-3 transition-colors ${
                    isCurrent
                      ? "border-sky-500/50 bg-sky-500/5 dark:bg-sky-500/10"
                      : isFailedCurrent
                      ? "border-amber-500/50 bg-amber-500/5 dark:bg-amber-500/10"
                      : isPast
                      ? "border-border bg-muted/20"
                      : "border-border/40 opacity-50"
                  }`}
                >
                  <div className="mt-0.5 shrink-0">
                    {isPast ? (
                      <div className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </div>
                    ) : isFailedCurrent ? (
                      <div className="flex h-4 w-4 items-center justify-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
                        <AlertCircle className="h-3 w-3" />
                      </div>
                    ) : isCurrent ? (
                      <div className="flex h-4 w-4 items-center justify-center">
                        <span className="h-2 w-2 rounded-full bg-sky-500" />
                      </div>
                    ) : (
                      <div className="flex h-4 w-4 items-center justify-center">
                        <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40" />
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-semibold uppercase tracking-wider text-[11px] ${
                          isCurrent
                            ? "text-sky-600 dark:text-sky-400"
                            : isFailedCurrent
                            ? "text-amber-600 dark:text-amber-400"
                            : isPast
                            ? "text-foreground"
                            : "text-muted-foreground"
                        }`}
                      >
                        {s.name}
                      </span>
                      {isCurrent && (
                        <span className="rounded bg-sky-500/10 px-1 text-[10px] text-sky-600 dark:text-sky-400">
                          in progress
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {s.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Failure message if failed */}
          {status === "failed" && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-4 space-y-2 font-mono">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-600 dark:text-amber-400">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Analysis Failed in stage: {currentStage}</span>
              </div>
              <p className="text-xs text-foreground/90">
                {errorMessage || stageMessage}
              </p>
              <div className="pt-2 flex items-center justify-between">
                <Link
                  href="/workspace"
                  className="inline-flex items-center gap-1.5 text-xs text-sky-600 hover:text-sky-500 dark:text-sky-400 underline underline-offset-2"
                >
                  <ArrowLeft className="h-3 w-3" />
                  <span>Return to workspace</span>
                </Link>
                <DeleteRepoButton
                  projectId={initialAnalysis.project_id}
                  projectName={repoName}
                  onDeleted={() => router.push("/workspace")}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
