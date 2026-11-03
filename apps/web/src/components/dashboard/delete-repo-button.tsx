"use client";

import React, { useState, useTransition } from "react";
import { Trash2, Check, X, Loader2 } from "lucide-react";
import { deleteProjectAction } from "@/server/actions";

interface DeleteRepoButtonProps {
  projectId: string;
  projectName: string;
  onDeleted?: (projectId: string) => void;
}

export function DeleteRepoButton({
  projectId,
  projectName,
  onDeleted,
}: DeleteRepoButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleDelete = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    startTransition(async () => {
      const res = await deleteProjectAction(projectId);
      if (res.success) {
        onDeleted?.(projectId);
      } else {
        alert(res.error || "Failed to delete repository.");
        setConfirming(false);
      }
    });
  };

  const handlePrompt = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setConfirming(true);
  };

  const handleCancel = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setConfirming(false);
  };

  if (confirming) {
    return (
      <div
        className="flex items-center gap-1.5 font-mono text-xs"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
        }}
      >
        <span className="text-destructive font-medium text-[11px]">Delete?</span>
        <button
          type="button"
          disabled={isPending}
          onClick={handleDelete}
          className="inline-flex h-6 items-center gap-1 rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] text-destructive hover:bg-destructive hover:text-white transition-colors disabled:opacity-50"
          title={`Confirm delete ${projectName}`}
        >
          {isPending ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Check className="h-3 w-3" />
          )}
          <span>Confirm</span>
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={handleCancel}
          className="inline-flex h-6 items-center rounded border border-border bg-card px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-muted transition-colors disabled:opacity-50"
          title="Cancel"
        >
          <X className="h-3 w-3" />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handlePrompt}
      className="inline-flex h-7 w-7 items-center justify-center rounded text-muted-foreground/50 hover:bg-destructive/10 hover:text-destructive transition-colors"
      title={`Delete ${projectName}`}
      aria-label={`Delete ${projectName}`}
    >
      <Trash2 className="h-3.5 w-3.5" />
    </button>
  );
}
