// A goal broken into milestones (its child goals) takes its progress from
// them: the weighted share of the milestones done so far. Pure and
// client-safe, so the list, the goal page and the dashboard add up the same.

import { differenceInCalendarDays } from "date-fns";
import { goalProgress, type GoalProgressInput } from "./progress";

export type Pace = "ahead" | "on_track" | "behind" | "no_data";

/** How far either side of the expected progress still reads as on track. */
export const PACE_SLACK = 0.1;

export type RollupChild = {
  id: string;
  status: string;
  /** goals.weight; missing before the milestones migration, so it defaults to 1. */
  weight?: number | null;
  start_date: string;
  target_date: string;
  /** The milestone's own 0–1 progress from its type, or null with nothing measured yet. */
  progress: number | null;
};

export type Rollup = {
  /** 0–1, the weighted share of the milestones that count. */
  progress: number;
  /** Where progress would be by today if every milestone ran evenly to its date. */
  expected: number;
  pace: Pace;
  done: number;
  /** Milestones that count: everything but those let go. */
  total: number;
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const day = (iso: string) => new Date(`${iso}T00:00:00`);

export function weightOf(w: number | null | undefined): number {
  const n = Number(w);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

/** A finished milestone counts in full; one with nothing measured yet counts as not started. */
export function childProgress(c: Pick<RollupChild, "status" | "progress">): number {
  if (c.status === "done") return 1;
  return clamp01(c.progress ?? 0);
}

/** Linear from start to target: 0 before it starts, 1 on and after its date. */
export function expectedByDate(startIso: string, targetIso: string, todayIso: string): number {
  if (todayIso >= targetIso) return 1;
  const length = differenceInCalendarDays(day(targetIso), day(startIso));
  if (length <= 0) return todayIso >= startIso ? 1 : 0;
  return clamp01(differenceInCalendarDays(day(todayIso), day(startIso)) / length);
}

/** Compares where it is with where it should be by now. */
export function paceOf(actual: number | null, expected: number, opts: { overdue?: boolean } = {}): Pace {
  if (actual === null) return "no_data";
  if (opts.overdue && actual < 1) return "behind";
  if (actual >= expected + PACE_SLACK) return "ahead";
  if (actual >= expected - PACE_SLACK) return "on_track";
  return "behind";
}

/** One milestone on its own: its progress against a straight line to its date. */
export function milestonePace(c: RollupChild, todayIso: string): Pace {
  if (c.status === "done") return "on_track";
  if (c.status === "let_go") return "no_data";
  return paceOf(c.progress, expectedByDate(c.start_date, c.target_date, todayIso), {
    overdue: c.target_date < todayIso,
  });
}

/**
 * Σ(weight × child progress) / Σ weight over the milestones not let go. The
 * expected figure runs each milestone evenly to its own date, so a goal whose
 * early milestones are due soon expects more by now than a straight line would.
 * Null when there are no milestones to count.
 */
export function rollup(children: RollupChild[], todayIso: string): Rollup | null {
  const counted = children.filter((c) => c.status !== "let_go");
  if (counted.length === 0) return null;
  let weights = 0;
  let actual = 0;
  let expected = 0;
  for (const c of counted) {
    const w = weightOf(c.weight);
    weights += w;
    actual += w * childProgress(c);
    expected += w * expectedByDate(c.start_date, c.target_date, todayIso);
  }
  const progress = actual / weights;
  const exp = expected / weights;
  const measured = counted.some((c) => c.status === "done" || c.progress !== null);
  return {
    progress,
    expected: exp,
    pace: measured ? paceOf(progress, exp) : "no_data",
    done: counted.filter((c) => c.status === "done").length,
    total: counted.length,
  };
}

export type OwnProgressExtra = {
  stepsDone?: number;
  stepsTotal?: number;
  lastFeeling?: number | null;
  /** A Target's or Habit's read from loadTypedProgress, when there is one. */
  typedPct?: number | null;
};

/** A goal's progress from its own type, the way every list already shows it. */
export function ownProgress(goal: GoalProgressInput, extra: OwnProgressExtra = {}): number | null {
  if (extra.typedPct !== undefined && extra.typedPct !== null) return clamp01(extra.typedPct);
  if (goal.track_type === "habit") return null;
  return goalProgress(goal, extra);
}

export type TreeGoal = {
  id: string;
  parent_id: string | null;
  status: string;
  weight?: number | null;
  start_date: string;
  target_date: string;
};

/**
 * Roll-ups for every goal that has milestones, keyed by goal id. A milestone
 * that has milestones of its own counts with its own roll-up.
 */
export function rollupTree(
  goals: TreeGoal[],
  own: (id: string) => number | null,
  todayIso: string
): Map<string, Rollup> {
  const kids = new Map<string, TreeGoal[]>();
  for (const g of goals) {
    if (!g.parent_id) continue;
    const list = kids.get(g.parent_id) ?? [];
    list.push(g);
    kids.set(g.parent_id, list);
  }
  const out = new Map<string, Rollup>();
  const seen = new Set<string>();
  const visit = (id: string, depth: number): Rollup | null => {
    if (out.has(id)) return out.get(id)!;
    const children = kids.get(id);
    if (!children || depth > 10 || seen.has(id)) return null;
    seen.add(id);
    const r = rollup(
      children.map((c) => {
        const sub = visit(c.id, depth + 1);
        return { ...c, progress: sub ? sub.progress : own(c.id) };
      }),
      todayIso
    );
    if (r) out.set(id, r);
    return r;
  };
  for (const id of kids.keys()) visit(id, 0);
  return out;
}

export const PACE_LABEL: Record<Pace, string> = {
  ahead: "Ahead",
  on_track: "On track",
  behind: "Behind",
  no_data: "No data yet",
};

/** "2 of 4 milestones done". */
export function rollupLine(r: Rollup): string {
  return `${r.done} of ${r.total} ${r.total === 1 ? "milestone" : "milestones"} done`;
}
