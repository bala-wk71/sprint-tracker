"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveMilestone } from "@/app/(app)/goals/milestone-actions";
import { SuggestMilestonesButton } from "@/components/goals/SuggestMilestonesButton";
import type { MilestoneDraft } from "@/lib/ai/milestones";
import { draftToMilestoneInput } from "@/lib/goals/fromDraft";
import { Plus } from "lucide-react";
import type { MilestoneRead } from "@/lib/goals/loadMilestones";
import type { Rollup } from "@/lib/goals/rollup";
import { MilestoneForm } from "./MilestoneForm";
import { MilestoneRow } from "./MilestoneRow";
import { RollupBar } from "./PaceChip";

type Props = {
  goalId: string;
  goalTargetDate: string;
  todayIso: string;
  milestones: MilestoneRead[];
  rollup: Rollup | null;
  /** The goal is done or let go. */
  readOnly: boolean;
  /** False on a milestone that has old milestones of its own: they show, no new ones. */
  canAdd?: boolean;
  /** Shown when there are no milestones yet. */
  emptyHint: string;
};

/**
 * The goal broken into milestones, edited in place. Each one is a smaller
 * goal with a date, a measure and a next step; together they make the goal's
 * progress.
 */
export function MilestoneList({
  goalId,
  goalTargetDate,
  todayIso,
  milestones,
  rollup,
  readOnly,
  canAdd = true,
  emptyHint,
}: Props) {
  // One editor at a time: "new", a milestone's id, or nothing.
  const [editing, setEditing] = useState<string | null>(null);
  const router = useRouter();
  // Saves the coach's picks one by one; any that fail are named, the rest stay saved.
  const addDrafts = async (drafts: MilestoneDraft[]) => {
    const failed: string[] = [];
    for (const d of drafts) {
      const result = await saveMilestone(draftToMilestoneInput(d, goalId));
      if (!result.ok) failed.push(`${d.title}: ${result.error}`);
    }
    router.refresh();
    if (failed.length) throw new Error(`Some weren't added. ${failed.join(" · ")}`);
  };
  const formProps = { parentId: goalId, parentTargetDate: goalTargetDate, todayIso, onClose: () => setEditing(null) };

  return (
    <section id="milestones" className="scroll-mt-20 rounded-xl border border-border bg-card p-4 sm:p-6">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold text-foreground">Milestones</h2>
        {!readOnly && canAdd && (
          <div className="flex items-center gap-2">
            {editing !== "new" && (
              <button
                type="button"
                onClick={() => setEditing("new")}
                className="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
              >
                <Plus className="h-3.5 w-3.5" />
                Add milestone
              </button>
            )}
          </div>
        )}
      </div>

      {!readOnly && canAdd && editing !== "new" && (
        <div className="mb-3">
          <SuggestMilestonesButton goalId={goalId} maxDate={goalTargetDate} onAccept={addDrafts} />
        </div>
      )}

      {rollup ? (
        <RollupBar rollup={rollup} className="mb-1" />
      ) : (
        <p className="text-sm text-muted-foreground">{emptyHint}</p>
      )}

      {milestones.length > 0 && (
        <ul className="divide-y divide-border">
          {milestones.map((m) =>
            editing === m.id ? (
              <li key={m.id} className="py-3">
                <MilestoneForm {...formProps} milestone={m} />
              </li>
            ) : (
              <MilestoneRow
                key={m.id}
                milestone={m}
                todayIso={todayIso}
                readOnly={readOnly}
                onEdit={() => setEditing(m.id)}
              />
            )
          )}
        </ul>
      )}

      {editing === "new" && (
        <div className="mt-3">
          <MilestoneForm {...formProps} />
        </div>
      )}

      {!readOnly && canAdd && (
        <p className="mt-3 text-xs text-muted-foreground">
          Each milestone needs a date and a way to measure it.{" "}
          <Link href={`/goals/new?parent=${goalId}`} className="text-primary hover:underline">
            Use the full form
          </Link>{" "}
          for more options.
        </p>
      )}
    </section>
  );
}
