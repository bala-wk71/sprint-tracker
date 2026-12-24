"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { saveMilestone } from "@/app/(app)/goals/milestone-actions";
import { milestoneProblem, NEXT_STEP_MAX, WEIGHT_MAX, type Milestone } from "@/lib/goals/milestones";
import type { GoalType } from "@/lib/goals/constants";
import type { MilestoneRead } from "@/lib/goals/loadMilestones";
import { FIELD_HINT, FIELD_LABEL, INPUT, PillGroup } from "../GoalFormParts";
import {
  EMPTY_HABIT,
  EMPTY_TARGET,
  HabitFields,
  TargetFields,
  readHabitDraft,
  readTargetDraft,
  type HabitDraft,
  type TargetDraft,
} from "../GoalTypeFields";
import { DoneWhenLines } from "./DoneWhenLines";

const MEASURES: { value: GoalType; label: string }[] = [
  { value: "steps", label: "Done when…" },
  { value: "number", label: "A number" },
  { value: "habit", label: "A habit" },
];

type Props = {
  parentId: string;
  parentTargetDate: string;
  todayIso: string;
  /** Present when editing. */
  milestone?: MilestoneRead;
  onClose: () => void;
};

/** Add or edit one milestone in place: a name, a measure, a date and the next step. */
export function MilestoneForm({ parentId, parentTargetDate, todayIso, milestone, onClose }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState(milestone?.title ?? "");
  const [kind, setKind] = useState<GoalType>("steps");
  const [lines, setLines] = useState<string[]>(milestone ? [] : [""]);
  const [target, setTarget] = useState<TargetDraft>({ ...EMPTY_TARGET, source: "manual", unit: "" });
  const [habit, setHabit] = useState<HabitDraft>(
    milestone?.habit
      ? { source: milestone.habit.source, perWeek: String(milestone.habit.perWeek), floor: String(milestone.habit.floor) }
      : EMPTY_HABIT
  );
  const [date, setDate] = useState(milestone?.targetDate ?? "");
  const [nextStep, setNextStep] = useState(milestone?.nextStep ?? "");
  const [weight, setWeight] = useState(String(milestone?.weight ?? 1));
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const type = milestone ? milestone.trackType : kind;
  const id = milestone?.id ?? "new";

  const submit = () => {
    const targetInput = !milestone && type === "number" ? readTargetDraft(target) : null;
    if (typeof targetInput === "string") return setError(targetInput);
    const habitInput = type === "habit" ? readHabitDraft(habit) : null;
    if (typeof habitInput === "string") return setError(habitInput);
    const w = Number(weight);
    const input: Milestone = {
      id: milestone?.id,
      parentId,
      title: title.trim(),
      trackType: type as Milestone["trackType"],
      targetDate: date,
      nextStep: nextStep.trim(),
      weight: Number.isFinite(w) ? w : 0,
      target: targetInput,
      habit: habitInput,
      steps: type === "steps" ? lines.map((l) => l.trim()) : [],
    };
    if (!input.title) return setError("Give the milestone a name.");
    if (!date) return setError("Pick the date it's due.");
    if (!(input.weight > 0 && input.weight <= WEIGHT_MAX)) return setError(`The weight is a number from above 0 to ${WEIGHT_MAX}.`);
    const problem = milestoneProblem(input, {
      parentTargetDate,
      todayIso,
      existing: milestone
        ? { trackType: milestone.trackType, startDate: milestone.startDate, stepCount: milestone.steps.length }
        : null,
    });
    if (problem) return setError(problem);
    setError(null);
    startTransition(async () => {
      const result = await saveMilestone(input);
      if (!result.ok) return setError(result.error);
      onClose();
      router.refresh();
    });
  };

  return (
    <div className="space-y-3 rounded-lg border border-primary/40 bg-background p-3">
      <div>
        <label htmlFor={`ms_title_${id}`} className={FIELD_LABEL}>
          Milestone
        </label>
        <input
          id={`ms_title_${id}`}
          value={title}
          maxLength={120}
          autoFocus
          onChange={(e) => setTitle(e.target.value)}
          placeholder="1.5 months of cover"
          className={INPUT}
        />
      </div>

      {milestone ? null : <PillGroup label="Measured by" value={kind} options={MEASURES} onChange={setKind} />}

      {type === "steps" && (
        <DoneWhenLines id={id} lines={lines} onChange={setLines} existing={milestone?.steps.map((s) => s.title) ?? []} />
      )}
      {type === "number" &&
        (milestone ? (
          <p className={FIELD_HINT}>Change the number and its checkpoints on the milestone&apos;s own page.</p>
        ) : (
          <TargetFields draft={target} onChange={(p) => setTarget((t) => ({ ...t, ...p }))} latest={{}} todayIso={todayIso} />
        ))}
      {type === "habit" && <HabitFields draft={habit} onChange={(p) => setHabit((h) => ({ ...h, ...p }))} />}

      <div className="grid gap-3 sm:grid-cols-[1fr_6rem]">
        <div>
          <label htmlFor={`ms_date_${id}`} className={FIELD_LABEL}>
            Due by
          </label>
          <input
            id={`ms_date_${id}`}
            type="date"
            min={todayIso}
            max={parentTargetDate}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={INPUT}
          />
        </div>
        <div>
          <label htmlFor={`ms_weight_${id}`} className={FIELD_LABEL}>
            Weight
          </label>
          <input
            id={`ms_weight_${id}`}
            inputMode="decimal"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className={INPUT}
          />
        </div>
      </div>
      <p className={cn(FIELD_HINT, "-mt-1")}>A weight of 2 counts twice as much towards the goal.</p>

      <div>
        <label htmlFor={`ms_next_${id}`} className={FIELD_LABEL}>
          Next step <span className="font-normal text-muted-foreground">(optional)</span>
        </label>
        <input
          id={`ms_next_${id}`}
          value={nextStep}
          maxLength={NEXT_STEP_MAX}
          onChange={(e) => setNextStep(e.target.value)}
          placeholder="One action of a few hours at most"
          className={INPUT}
        />
        <p className={FIELD_HINT}>Sprint setup offers it as a task for the week.</p>
      </div>

      {error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={submit}
          disabled={pending}
          className="rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
        >
          {pending ? "Saving…" : milestone ? "Save" : "Add milestone"}
        </button>
        <button type="button" onClick={onClose} className="text-sm text-muted-foreground hover:text-foreground">
          Cancel
        </button>
      </div>
    </div>
  );
}
