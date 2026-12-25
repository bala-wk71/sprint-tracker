// A milestone is a child goal that is always measurable: a date on or before
// its goal's end, and one of the three measures. The same check runs in the
// inline form and in the server action. Pure and client-safe.

import { format } from "date-fns";
import { z } from "zod";
import { LEVER_SOURCE_VALUES, MEASURE_SOURCES } from "@/lib/planning/constants";
import { GOAL_TYPE_VALUES, TRACK_TYPE_VALUES } from "./constants";

const uuid = z.string().uuid();
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a valid date.");
const finite = z.number().finite();

/** A Target's number: where it comes from, where it is, where it should get to. */
export const targetSchema = z.object({
  source: z.enum(MEASURE_SOURCES.map((s) => s.value) as [string, ...string[]]),
  label: z.string().trim().min(1, "Name the number.").max(80),
  unit: z.string().trim().max(20),
  start: finite.nullable(),
  target: finite,
  loan: z.object({ emi: z.number().positive(), lastEmiOn: isoDate }).nullable(),
});

/** A Habit's week: what counts, how many, and the least that still keeps the week. */
export const habitSchema = z.object({
  source: z.enum(LEVER_SOURCE_VALUES),
  perWeek: z.number().positive("Say how many times a week.").max(168),
  floor: z.number().min(0).max(168),
});

export const NEXT_STEP_MAX = 200;
export const WEIGHT_MAX = 10;

export const nextStepSchema = z
  .string()
  .trim()
  .max(NEXT_STEP_MAX, `Keep the next step under ${NEXT_STEP_MAX} characters.`);

export const milestoneSchema = z.object({
  id: uuid.optional(),
  parentId: uuid,
  title: z.string().trim().min(1, "Give the milestone a name.").max(120, "Keep the name under 120 characters."),
  /** Fixed once made; an edit keeps the milestone's type. */
  trackType: z.enum(TRACK_TYPE_VALUES),
  targetDate: isoDate,
  nextStep: nextStepSchema,
  weight: z.number().positive("The weight needs to be more than 0.").max(WEIGHT_MAX, `Keep the weight at ${WEIGHT_MAX} or less.`),
  /** Only read when creating a Target. */
  target: targetSchema.nullable(),
  habit: habitSchema.nullable(),
  /** "Done when…" lines to add: all of them when creating, new ones when editing. */
  steps: z.array(z.string().trim().max(200, "Keep each line under 200 characters.")).max(30),
});

export type MilestoneInput = z.input<typeof milestoneSchema>;
export type Milestone = z.infer<typeof milestoneSchema>;

export type MilestoneContext = {
  /** The goal it belongs to. */
  parentTargetDate: string;
  todayIso: string;
  /** When editing: the milestone's stored type and how many steps it has. */
  existing?: { trackType: string; startDate: string; stepCount: number } | null;
};

const when = (iso: string) => format(new Date(`${iso}T00:00:00`), "d MMM yyyy");

/** What stops this milestone from being measurable, or null when it is. */
export function milestoneProblem(v: Milestone, ctx: MilestoneContext): string | null {
  const existing = ctx.existing ?? null;
  const start = existing?.startDate ?? ctx.todayIso;
  if (v.targetDate <= start) {
    return existing ? "The date needs to be after the milestone started." : "Pick a date after today.";
  }
  if (v.targetDate > ctx.parentTargetDate) {
    return `A milestone is due by its goal's end date, ${when(ctx.parentTargetDate)}.`;
  }

  const type = existing?.trackType ?? v.trackType;
  if (!existing && !(GOAL_TYPE_VALUES as readonly string[]).includes(type)) {
    return "Pick how this milestone is measured.";
  }
  if (type === "number" && !existing) {
    const t = v.target;
    if (!t) return "Give it a number: where it is now and where it should get to.";
    if (t.source === "loan_schedule" ? !t.loan : t.start === null) {
      return t.source === "loan_schedule" ? "Add the EMI and the last EMI date." : "Say where the number is now.";
    }
    if (t.start !== null && t.start === t.target) return "The target needs to be different from where you are now.";
  }
  if (type === "steps") {
    const lines = v.steps.filter(Boolean).length + (existing?.stepCount ?? 0);
    if (lines === 0) return "Say what done looks like: add at least one “Done when…” line.";
  }
  if (type === "habit") {
    if (!v.habit) return "Say what counts and how many times a week.";
    if (v.habit.floor > v.habit.perWeek) return "The minimum can't be more than the weekly target.";
  }
  return null;
}

/** Zod first, then the measurable rule: the parsed milestone or the message to show. */
export function parseMilestone(
  input: unknown,
  ctx: MilestoneContext
): { ok: true; data: Milestone } | { ok: false; error: string } {
  const parsed = milestoneSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the milestone and try again." };
  const problem = milestoneProblem(parsed.data, ctx);
  return problem ? { ok: false, error: problem } : { ok: true, data: parsed.data };
}
