// Turns a coach-suggested milestone into the input saveMilestone takes. Pure and client-safe.

import type { MilestoneDraft } from "@/lib/ai/milestones";
import type { MilestoneInput } from "./milestones";

export function draftToMilestoneInput(draft: MilestoneDraft, parentId: string): MilestoneInput {
  const base = {
    parentId,
    title: draft.title.trim(),
    targetDate: draft.target_date,
    nextStep: draft.next_step.trim(),
    weight: draft.weight,
    target: null,
    habit: null,
    steps: [] as string[],
  };
  if (draft.kind === "number") {
    return {
      ...base,
      trackType: "number",
      target: {
        source: "manual",
        label: draft.title.trim().slice(0, 80),
        unit: (draft.unit ?? "").trim().slice(0, 20),
        start: draft.start_value ?? null,
        target: draft.target_value ?? 0,
        loan: null,
      },
    };
  }
  if (draft.kind === "habit") {
    const perWeek = draft.times_per_week ?? 1;
    return { ...base, trackType: "habit", habit: { source: "tick", perWeek, floor: Math.max(0, perWeek - 1) } };
  }
  return { ...base, trackType: "steps", steps: (draft.steps ?? []).map((s) => s.trim()).filter(Boolean) };
}
