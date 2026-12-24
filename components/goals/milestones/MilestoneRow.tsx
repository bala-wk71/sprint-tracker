"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Check, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import { setGoalStatus } from "@/app/(app)/goals/actions";
import { setGoalStepDone } from "@/app/(app)/goals/step-actions";
import type { MilestoneRead } from "@/lib/goals/loadMilestones";
import { GoalStatusChip } from "../GoalStatusChip";
import { NextStepEditor } from "./NextStepEditor";
import { PaceChip } from "./PaceChip";

const BTN =
  "inline-flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-medium text-foreground hover:bg-accent disabled:opacity-50";

type Props = {
  milestone: MilestoneRead;
  todayIso: string;
  /** The goal is closed, so its milestones are only shown. */
  readOnly: boolean;
  onEdit: () => void;
};

export function MilestoneRow({ milestone: m, todayIso, readOnly, onEdit }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const open = m.status === "active" || m.status === "paused";
  const pct = Math.round((m.status === "done" ? 1 : m.progress ?? 0) * 100);
  const year = m.targetDate.slice(0, 4) === todayIso.slice(0, 4);
  const due = format(new Date(`${m.targetDate}T00:00:00`), year ? "d MMM" : "d MMM yyyy");

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) return setError(result.error ?? "Something went wrong. Try again.");
      setError(null);
      router.refresh();
    });

  return (
    <li className={cn("space-y-2 py-3", !open && "opacity-70")}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <Link
          href={`/goals/${m.id}`}
          className={cn(
            "min-w-0 flex-1 truncate text-sm font-medium hover:text-primary",
            m.status === "done" ? "text-muted-foreground line-through" : "text-foreground"
          )}
        >
          {m.title}
        </Link>
        {m.weight !== 1 && <span className="text-[11px] tabular-nums text-muted-foreground">×{m.weight}</span>}
        {open ? <PaceChip pace={m.pace} /> : <GoalStatusChip status={m.status} />}
        <span className={cn("text-xs tabular-nums", open && m.targetDate < todayIso ? "text-destructive" : "text-muted-foreground")}>
          {due}
        </span>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-1.5 max-w-xs flex-1 overflow-hidden rounded-full bg-muted" aria-hidden>
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <span className="min-w-0 truncate text-xs tabular-nums text-muted-foreground">{m.label}</span>
      </div>

      {open && m.trackType === "steps" && m.steps.length > 0 && (
        <ul className="space-y-1">
          {m.steps.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                disabled={pending || readOnly}
                onClick={() => act(() => setGoalStepDone(s.id, !s.done))}
                className="flex items-center gap-2 text-left text-xs text-foreground disabled:opacity-60"
                aria-pressed={s.done}
              >
                <span
                  className={cn(
                    "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                    s.done ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/50"
                  )}
                >
                  {s.done && <Check className="h-3 w-3" />}
                </span>
                <span className={cn(s.done && "text-muted-foreground line-through")}>{s.title}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && <NextStepEditor goalId={m.id} value={m.nextStep} readOnly={readOnly} />}

      {!readOnly && (
        <div className="flex flex-wrap gap-1.5">
          {open ? (
            <>
              <button type="button" onClick={onEdit} disabled={pending} className={BTN}>
                <Pencil className="h-3 w-3" />
                Edit
              </button>
              <button type="button" disabled={pending} onClick={() => act(() => setGoalStatus({ id: m.id, status: "done", note: "" }))} className={BTN}>
                <Check className="h-3 w-3" />
                Mark done
              </button>
              <button type="button" disabled={pending} onClick={() => act(() => setGoalStatus({ id: m.id, status: "let_go", note: "" }))} className={cn(BTN, "text-muted-foreground")}>
                Let go
              </button>
            </>
          ) : (
            <button type="button" disabled={pending} onClick={() => act(() => setGoalStatus({ id: m.id, status: "active", note: "" }))} className={BTN}>
              Reopen
            </button>
          )}
        </div>
      )}
      {error && <p className="text-xs text-destructive">{error}</p>}
    </li>
  );
}
