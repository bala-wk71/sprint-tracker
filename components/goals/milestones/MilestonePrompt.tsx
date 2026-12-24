"use client";

import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { setGoalStatus } from "@/app/(app)/goals/actions";
import { setNextStep } from "@/app/(app)/goals/milestone-actions";
import { NEXT_STEP_MAX } from "@/lib/goals/milestones";

const BTN =
  "inline-flex h-7 items-center gap-1 rounded-md border border-border px-2 text-xs font-medium text-foreground hover:bg-accent disabled:opacity-50";

/**
 * After ticking work linked to a goal: is the milestone done, and if not,
 * what's next? Never in the way; close it and nothing changes.
 */
export function MilestonePrompt({
  goalId,
  title,
  milestone,
  onClose,
}: {
  goalId: string;
  title: string;
  /** Only a milestone offers to be marked done from here; a whole goal is closed on its page. */
  milestone: boolean;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const markDone = () =>
    startTransition(async () => {
      const result = await setGoalStatus({ id: goalId, status: "done", note: "" });
      if (!result.ok) return setError(result.error);
      setError(null);
      setNote(`Marked “${title}” done.`);
    });

  const saveStep = () => {
    const clean = text.trim();
    if (!clean) return;
    startTransition(async () => {
      const result = await setNextStep(goalId, clean);
      if (!result.ok) return setError(result.error);
      setError(null);
      setNote("Next step saved. It shows up when you plan the week.");
      setText("");
    });
  };

  return (
    <div className="rounded-lg border border-primary/40 bg-card px-3 py-2 text-xs" role="status">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 space-y-2">
          {note ? (
            <p className="flex items-center gap-1.5 text-foreground">
              <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
              {note}
            </p>
          ) : (
            <>
              {milestone && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-foreground">
                    Milestone done? <span className="text-muted-foreground">{title}</span>
                  </span>
                  <button type="button" onClick={markDone} disabled={pending} className={BTN}>
                    Yes, mark done
                  </button>
                </div>
              )}
              <div className="flex min-w-0 items-center gap-2">
                <label htmlFor={`prompt_next_${goalId}`} className="shrink-0 text-foreground">
                  Next step:
                </label>
                <input
                  id={`prompt_next_${goalId}`}
                  value={text}
                  maxLength={NEXT_STEP_MAX}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") saveStep();
                    if (e.key === "Escape") onClose();
                  }}
                  placeholder={milestone ? "What's next for this milestone?" : `What's next for ${title}?`}
                  className="h-7 min-w-0 flex-1 rounded border border-border bg-background px-2 text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary sm:text-xs"
                />
                <button type="button" onClick={saveStep} disabled={pending || !text.trim()} className={BTN}>
                  Save
                </button>
              </div>
            </>
          )}
          {error && <p className="text-destructive">{error}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss"
          className="rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
