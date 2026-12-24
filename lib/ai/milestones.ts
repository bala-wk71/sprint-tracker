// "Suggest milestones": the coach drafts 3–5 measurable milestones for ONE
// goal. The person edits them and the milestone list saves them; nothing here
// writes to the database.

import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import { generateResponse } from "./gemini";

export const MILESTONE_KINDS = ["number", "steps", "habit"] as const;
export type MilestoneKind = (typeof MILESTONE_KINDS)[number];

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** A milestone as proposed, after repair. The same shape is edited in the review panel. */
export const milestoneDraftSchema = z.object({
  title: z.string().trim().min(1).max(120),
  kind: z.enum(MILESTONE_KINDS),
  target_date: z.string().regex(ISO),
  start_value: z.number().optional(),
  target_value: z.number().optional(),
  unit: z.string().max(20).optional(),
  steps: z.array(z.string().trim().min(1).max(120)).min(1).max(5).optional(),
  times_per_week: z.number().int().min(1).max(14).optional(),
  next_step: z.string().trim().max(200),
  weight: z.number().positive().max(10).default(1),
  why: z.string().max(300).optional(),
});

export type MilestoneDraft = z.infer<typeof milestoneDraftSchema>;

export type MilestoneGoal = {
  title: string;
  why: string;
  startDate: string;
  targetDate: string;
  /** goals.track_type: number, steps, habit or feeling. */
  trackType: string;
  startValue: number | null;
  targetValue: number | null;
  currentValue: number | null;
  unit: string | null;
};

export type ExistingMilestone = { title: string; targetDate: string; trackType: string; status: string };

export type MilestoneContext = { today: string; existing: ExistingMilestone[] };

export type DroppedDraft = { title: string; reason: string };

const MAX_DRAFTS = 5;

// ---------------------------------------------------------------------------
// Prompt

function goalNumbers(g: MilestoneGoal): string {
  const unit = g.unit ? ` ${g.unit}` : "";
  if (g.trackType === "number") {
    const now = g.currentValue ?? g.startValue;
    return `It is a Target: started at ${g.startValue ?? "?"}${unit}, now ${now ?? "?"}${unit}, finish line ${g.targetValue ?? "?"}${unit}.`;
  }
  if (g.trackType === "habit") return "It is a Habit: doing something a set number of times a week.";
  if (g.trackType === "steps") return "It is a list of things to get done.";
  return "It is tracked by how on-track it feels.";
}

export function buildMilestonePrompt(goal: MilestoneGoal, context: MilestoneContext): string {
  const existing = context.existing.length
    ? context.existing.map((m) => `- ${m.title} (by ${m.targetDate}, ${m.trackType}, ${m.status})`).join("\n")
    : "None yet.";

  return `You help a person break ONE goal into milestones they can measure. They will review and edit your list before anything is saved.

Today is ${context.today}. Write every date as YYYY-MM-DD.

The goal:
- Title: ${goal.title}
${goal.why ? `- Why it matters: ${goal.why}\n` : ""}- Runs from ${goal.startDate} to ${goal.targetDate}.
- ${goalNumbers(goal)}

Milestones it already has (don't repeat these or anything that means the same):
${existing}

Rules:
- Suggest 3 to 5 new milestones, spaced across the time from today to ${goal.targetDate}.
- Every milestone has a target_date on or after ${context.today} and on or before ${goal.targetDate}.
- The last milestone is the goal's own finish line, due on ${goal.targetDate}.
- Every milestone has exactly one measure, given by kind:
  - "number": a number to reach, with start_value, target_value and unit (e.g. "months", "kg", "inr").
  - "steps": a "done when" list in steps, 1 to 5 short items.
  - "habit": something done times_per_week times a week (1 to 14).
- next_step is one concrete action that takes a few hours at most and starts with a verb ("Open a separate savings account").
- weight is 1 for an ordinary milestone and 2 for one that matters twice as much.
- why is one short line on why this milestone comes here, or leave it out.
- Plain words, short titles (under 80 characters), no jargon. Never invent numbers the goal doesn't support.

Return JSON only, no prose and no code fence, in this shape:
{"milestones":[{"title":"","kind":"number","target_date":"YYYY-MM-DD","start_value":0,"target_value":0,"unit":"","steps":null,"times_per_week":null,"next_step":"","weight":1,"why":""}]}`;
}

// ---------------------------------------------------------------------------
// Parsing and repair

/** The first JSON value in the text: tolerates code fences and prose around it. */
function extractJson(text: string): unknown {
  const trimmed = text.trim();
  const candidates: string[] = [trimmed];
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence) candidates.push(fence[1].trim());
  for (const [open, close] of [
    ["{", "}"],
    ["[", "]"],
  ] as const) {
    const start = trimmed.indexOf(open);
    const end = trimmed.lastIndexOf(close);
    if (start !== -1 && end > start) candidates.push(trimmed.slice(start, end + 1));
  }
  for (const c of candidates) {
    try {
      return JSON.parse(c);
    } catch {
      // try the next reading
    }
  }
  throw new Error("No JSON found");
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v.replace(/,/g, "")) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : undefined;
};
const str = (v: unknown, max: number): string => (typeof v === "string" ? v.trim().slice(0, max) : "");

const rawItemSchema = z.object({ title: z.unknown(), kind: z.unknown() }).passthrough();

const isRealDate = (iso: string) => ISO.test(iso) && !Number.isNaN(new Date(`${iso}T00:00:00Z`).getTime());

/** Repairs one item, or says why it can't be used. */
function repairItem(
  item: Record<string, unknown>,
  lo: string,
  hi: string
): { draft: MilestoneDraft } | { reason: string } {
  const title = str(item.title, 120);
  if (!title) return { reason: "no title" };

  const kind = typeof item.kind === "string" ? item.kind.trim().toLowerCase() : "";
  if (!(MILESTONE_KINDS as readonly string[]).includes(kind)) return { reason: `unknown kind "${String(item.kind)}"` };

  const rawDate = str(item.target_date, 10);
  if (!isRealDate(rawDate)) return { reason: "no target date" };
  const target_date = rawDate < lo ? lo : rawDate > hi ? hi : rawDate;

  const weightIn = num(item.weight);
  const base = {
    title,
    target_date,
    next_step: str(item.next_step, 200),
    weight: weightIn && weightIn > 0 ? Math.min(weightIn, 10) : 1,
    ...(str(item.why, 300) ? { why: str(item.why, 300) } : {}),
  };

  if (kind === "number") {
    const target_value = num(item.target_value);
    if (target_value === undefined) return { reason: "no target number" };
    const start_value = num(item.start_value);
    const unit = str(item.unit, 20);
    return {
      draft: {
        ...base,
        kind: "number",
        target_value,
        ...(start_value !== undefined ? { start_value } : {}),
        ...(unit ? { unit } : {}),
      },
    };
  }
  if (kind === "steps") {
    const steps = (Array.isArray(item.steps) ? item.steps : [])
      .map((s) => str(s, 120))
      .filter(Boolean)
      .slice(0, 5);
    if (steps.length === 0) return { reason: "no done-when list" };
    return { draft: { ...base, kind: "steps", steps } };
  }
  const times = num(item.times_per_week);
  if (times === undefined || times < 1) return { reason: "no times a week" };
  return { draft: { ...base, kind: "habit", times_per_week: Math.min(14, Math.round(times)) } };
}

/**
 * Reads the model's answer into drafts. Dates are clamped into [today, the
 * goal's end]; items with no measure, an unknown kind or a repeated title are
 * dropped; the rest are sorted by date and capped at five.
 */
export function parseMilestoneDrafts(
  text: string,
  goal: Pick<MilestoneGoal, "targetDate">,
  today: string,
  existingTitles: string[] = []
): { drafts: MilestoneDraft[]; dropped: DroppedDraft[] } {
  const json = extractJson(text);
  const list: unknown[] = Array.isArray(json)
    ? json
    : json && typeof json === "object" && Array.isArray((json as { milestones?: unknown }).milestones)
      ? (json as { milestones: unknown[] }).milestones
      : [];

  // A goal already past its end leaves no window; keep the end date then.
  const hi = goal.targetDate;
  const lo = today > hi ? hi : today;
  const seen = new Set(existingTitles.map((t) => t.trim().toLowerCase()));

  const drafts: MilestoneDraft[] = [];
  const dropped: DroppedDraft[] = [];
  for (const raw of list) {
    const parsed = rawItemSchema.safeParse(raw);
    if (!parsed.success) {
      dropped.push({ title: "", reason: "not a milestone" });
      continue;
    }
    const result = repairItem(parsed.data, lo, hi);
    if ("reason" in result) {
      dropped.push({ title: str(parsed.data.title, 120), reason: result.reason });
      continue;
    }
    const key = result.draft.title.toLowerCase();
    if (seen.has(key)) {
      dropped.push({ title: result.draft.title, reason: "already a milestone" });
      continue;
    }
    const checked = milestoneDraftSchema.safeParse(result.draft);
    if (!checked.success) {
      dropped.push({ title: result.draft.title, reason: "didn't pass the checks" });
      continue;
    }
    seen.add(key);
    drafts.push(checked.data);
  }

  // Stable sort keeps the model's order for milestones on the same date.
  drafts.sort((a, b) => (a.target_date < b.target_date ? -1 : a.target_date > b.target_date ? 1 : 0));
  for (const extra of drafts.splice(MAX_DRAFTS)) dropped.push({ title: extra.title, reason: "more than five" });
  return { drafts, dropped };
}

// ---------------------------------------------------------------------------
// Loading and calling the coach

export type SuggestErrorCode = "not_found" | "is_milestone" | "goal_ended" | "ai_failed" | "unreadable";
export type SuggestError = { code: SuggestErrorCode; message: string };
export type SuggestResult =
  | { ok: true; drafts: MilestoneDraft[]; dropped: DroppedDraft[] }
  | { ok: false; error: SuggestError };

const fail = (code: SuggestErrorCode, message: string): SuggestResult => ({ ok: false, error: { code, message } });

/**
 * Loads the goal and its milestones as the signed-in user (RLS applies, so
 * pass the user's client, never the service role) and asks the coach.
 */
export async function suggestMilestones(
  supabase: SupabaseClient<Database>,
  ownerId: string,
  goalId: string,
  today: string = new Date().toISOString().slice(0, 10)
): Promise<SuggestResult> {
  const [{ data: goal }, { data: children }] = await Promise.all([
    supabase
      .from("goals")
      .select("id, parent_id, title, why, start_date, target_date, track_type, start_value, target_value, current_value, unit")
      .eq("id", goalId)
      .eq("owner_id", ownerId)
      .maybeSingle(),
    supabase
      .from("goals")
      .select("title, target_date, track_type, status")
      .eq("parent_id", goalId)
      .eq("owner_id", ownerId)
      .neq("status", "let_go")
      .order("target_date"),
  ]);

  if (!goal) return fail("not_found", "That goal doesn't exist anymore.");
  if (goal.parent_id) return fail("is_milestone", "This is already a milestone. Suggest milestones on its goal instead.");
  if (goal.target_date < today) return fail("goal_ended", "This goal's end date has passed. Move it later first.");

  const g: MilestoneGoal = {
    title: goal.title,
    why: goal.why,
    startDate: goal.start_date,
    targetDate: goal.target_date,
    trackType: goal.track_type,
    startValue: goal.start_value,
    targetValue: goal.target_value,
    currentValue: goal.current_value,
    unit: goal.unit,
  };
  const existing = (children ?? []).map((c) => ({
    title: c.title,
    targetDate: c.target_date,
    trackType: c.track_type,
    status: c.status,
  }));

  let text: string;
  try {
    text = await generateResponse(
      buildMilestonePrompt(g, { today, existing }),
      [{ role: "user", parts: [{ text: "Suggest milestones for this goal." }] }],
      { temperature: 0.4, quality: "good" }
    );
  } catch (err) {
    return fail("ai_failed", err instanceof Error ? err.message : "The coach didn't answer. Try again.");
  }

  try {
    const { drafts, dropped } = parseMilestoneDrafts(text, g, today, existing.map((e) => e.title));
    return { ok: true, drafts, dropped };
  } catch {
    return fail("unreadable", "The coach's answer came back unreadable. Try again.");
  }
}
