"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayIsoLocal } from "@/lib/dates";
import { defaultCheckinDays, lengthInDays, type GoalArea, type TrackType } from "@/lib/goals/constants";
import { milestoneProblem, milestoneSchema, nextStepSchema, type MilestoneInput } from "@/lib/goals/milestones";
import { saveGoal, type GoalResult } from "./actions";

const uuid = z.string().uuid();
const SIGNED_OUT = "You're signed out. Sign in and try again.";

async function getUserOrFail() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ? { supabase, user } : null;
}

function revalidateMilestone(parentId: string | null, id: string) {
  revalidatePath("/goals");
  revalidatePath(`/goals/${id}`);
  if (parentId) revalidatePath(`/goals/${parentId}`);
  revalidatePath("/dashboard");
  revalidatePath("/sprint/setup");
}

/**
 * Adds or edits a milestone from the goal page's inline rows. The goal itself
 * is saved through saveGoal, so a milestone is made exactly like any smaller
 * goal; this adds the measurable rule, the weight and the next step.
 */
export async function saveMilestone(input: MilestoneInput): Promise<GoalResult<{ id: string }>> {
  const parsed = milestoneSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the milestone and try again." };
  const v = parsed.data;
  const ctx = await getUserOrFail();
  if (!ctx) return { ok: false, error: SIGNED_OUT };

  const [{ data: parent }, existingRes, todayIso] = await Promise.all([
    ctx.supabase
      .from("goals")
      .select("id, target_date, area, is_private")
      .eq("id", v.parentId)
      .eq("owner_id", ctx.user.id)
      .maybeSingle(),
    v.id
      ? ctx.supabase
          .from("goals")
          .select("id, parent_id, track_type, start_date, why, area, is_private, checkin_every_days, goal_steps(id)")
          .eq("id", v.id)
          .eq("owner_id", ctx.user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    todayIsoLocal(),
  ]);
  if (!parent) return { ok: false, error: "That goal doesn't exist anymore." };
  const existing = existingRes.data;
  if (v.id && (!existing || existing.parent_id !== v.parentId)) {
    return { ok: false, error: "That milestone doesn't exist anymore." };
  }

  const problem = milestoneProblem(v, {
    parentTargetDate: parent.target_date,
    todayIso,
    existing: existing
      ? { trackType: existing.track_type, startDate: existing.start_date, stepCount: existing.goal_steps?.length ?? 0 }
      : null,
  });
  if (problem) return { ok: false, error: problem };

  const steps = v.steps.filter(Boolean);
  const saved = await saveGoal(
    existing
      ? {
          id: existing.id,
          title: v.title,
          why: existing.why,
          area: existing.area as GoalArea,
          horizon: "custom",
          customTargetDate: v.targetDate,
          trackType: existing.track_type as TrackType,
          habit: existing.track_type === "habit" ? v.habit : null,
          steps: [],
          parentId: v.parentId,
          isPrivate: existing.is_private,
          checkinEveryDays: existing.checkin_every_days,
        }
      : {
          title: v.title,
          why: "",
          area: parent.area as GoalArea,
          horizon: "custom",
          customTargetDate: v.targetDate,
          trackType: v.trackType,
          target: v.trackType === "number" ? v.target : null,
          habit: v.trackType === "habit" ? v.habit : null,
          steps: v.trackType === "steps" ? steps : [],
          parentId: v.parentId,
          isPrivate: parent.is_private,
          checkinEveryDays: defaultCheckinDays(lengthInDays(todayIso, v.targetDate)),
        }
  );
  if (!saved.ok) return saved;
  const id = saved.data.id;

  // New "Done when…" lines on a milestone that already has some.
  if (existing && existing.track_type === "steps" && steps.length > 0) {
    const { data: last } = await ctx.supabase
      .from("goal_steps")
      .select("position")
      .eq("goal_id", id)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const from = (last?.position ?? -1) + 1;
    await ctx.supabase
      .from("goal_steps")
      .insert(steps.map((title, i) => ({ goal_id: id, owner_id: ctx.user.id, title, position: from + i })));
  }

  const { error } = await ctx.supabase
    .from("goals")
    .update({ weight: v.weight, next_step: v.nextStep || null })
    .eq("id", id)
    .eq("owner_id", ctx.user.id);
  revalidateMilestone(v.parentId, id);
  if (error) {
    return { ok: false, error: "Saved the milestone, but not its weight and next step. Try again in a moment." };
  }
  return { ok: true, data: { id } };
}

/** The one concrete action that sprint setup offers to pull into the week. */
export async function setNextStep(goalId: string, text: string): Promise<GoalResult> {
  const parsed = nextStepSchema.safeParse(text);
  if (!uuid.safeParse(goalId).success) return { ok: false, error: "That goal doesn't exist." };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the next step." };
  const ctx = await getUserOrFail();
  if (!ctx) return { ok: false, error: SIGNED_OUT };
  const { data, error } = await ctx.supabase
    .from("goals")
    .update({ next_step: parsed.data || null })
    .eq("id", goalId)
    .eq("owner_id", ctx.user.id)
    .select("parent_id")
    .maybeSingle();
  if (error) return { ok: false, error: "Couldn't save the next step. Try again." };
  if (!data) return { ok: false, error: "That goal doesn't exist anymore." };
  revalidateMilestone(data.parent_id, goalId);
  revalidatePath("/todo");
  return { ok: true };
}
