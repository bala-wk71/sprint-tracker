// Loads the milestones (child goals) under some goals, each read through its
// own type, and adds them up into each goal's progress. Shared by the goal
// page and the daily glance; the goals list has every row already and uses
// rollupTree directly.

import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";
import type { WeekStartDay } from "@/lib/week";
import { loadLevers } from "@/lib/planning/load";
import type { LeverSource } from "@/lib/planning/constants";
import { formatValue } from "./progress";
import { loadTypedProgress } from "./typed";
import { milestonePace, ownProgress, rollup, weightOf, type Pace, type Rollup } from "./rollup";

type Client = SupabaseClient<Database>;

export type MilestoneRead = {
  id: string;
  parentId: string;
  title: string;
  status: string;
  trackType: string;
  weight: number;
  nextStep: string;
  startDate: string;
  targetDate: string;
  /** 0–1 from its type, or null with nothing measured yet. */
  progress: number | null;
  /** "1 of 3 done", "94 kg now · 88 kg by 31 Mar", "2 of 4 this week…". */
  label: string;
  pace: Pace;
  steps: { id: string; title: string; done: boolean }[];
  habit: { source: LeverSource; perWeek: number; floor: number } | null;
};

export async function loadMilestones(
  supabase: Client,
  ownerId: string,
  parentIds: string[],
  todayIso: string,
  weekStartDay: WeekStartDay
): Promise<{ milestones: Map<string, MilestoneRead[]>; rollups: Map<string, Rollup> }> {
  const milestones = new Map<string, MilestoneRead[]>();
  const rollups = new Map<string, Rollup>();
  if (parentIds.length === 0) return { milestones, rollups };

  // "*" rather than a column list, so the page still loads before the
  // migration that adds weight and next_step has run.
  const { data } = await supabase
    .from("goals")
    .select("*, goal_steps(id, title, done_at, position)")
    .eq("owner_id", ownerId)
    .in("parent_id", parentIds);
  const rows = data ?? [];
  if (rows.length === 0) return { milestones, rollups };

  const open = rows.filter((r) => r.status === "active" || r.status === "paused");
  const habitIds = rows.filter((r) => r.track_type === "habit").map((r) => r.id);
  const [typed, levers] = await Promise.all([
    loadTypedProgress(supabase, ownerId, open, todayIso, weekStartDay),
    loadLevers(supabase, ownerId, habitIds),
  ]);

  for (const r of rows) {
    const steps = [...(r.goal_steps ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((s) => ({ id: s.id, title: s.title, done: Boolean(s.done_at) }));
    const stepsDone = steps.filter((s) => s.done).length;
    const read = typed.get(r.id);
    const progress = ownProgress(r, { stepsDone, stepsTotal: steps.length, typedPct: read?.pct });
    const lever = levers.find((l) => l.goal_id === r.id);
    const label = read
      ? read.label
      : r.track_type === "steps"
        ? steps.length
          ? `${stepsDone} of ${steps.length} done`
          : "Nothing to tick yet"
        : r.track_type === "number"
          ? r.target_value === null
            ? "No number yet"
            : `Now ${formatValue(r.current_value ?? r.start_value, r.unit)} · target ${formatValue(r.target_value, r.unit)}`
          : r.track_type === "habit"
            ? "Weekly habit"
            : "Check-ins";
    const weight = weightOf(r.weight);
    const m: MilestoneRead = {
      id: r.id,
      parentId: r.parent_id!,
      title: r.title,
      status: r.status,
      trackType: r.track_type,
      weight,
      nextStep: r.next_step ?? "",
      startDate: r.start_date,
      targetDate: r.target_date,
      progress,
      label,
      pace: milestonePace(
        { id: r.id, status: r.status, weight, start_date: r.start_date, target_date: r.target_date, progress },
        todayIso
      ),
      steps,
      habit: lever ? { source: lever.source, perWeek: lever.target, floor: lever.floor } : null,
    };
    const list = milestones.get(m.parentId) ?? [];
    list.push(m);
    milestones.set(m.parentId, list);
  }

  for (const [parentId, list] of milestones) {
    list.sort(milestoneOrder);
    const r = rollup(
      list.map((m) => ({
        id: m.id,
        status: m.status,
        weight: m.weight,
        start_date: m.startDate,
        target_date: m.targetDate,
        progress: m.progress,
      })),
      todayIso
    );
    if (r) rollups.set(parentId, r);
  }
  return { milestones, rollups };
}

/** Open ones first, by date; then finished; let go last. */
export function milestoneOrder(a: Pick<MilestoneRead, "status" | "targetDate" | "title">, b: typeof a): number {
  const rank = (s: string) => (s === "active" || s === "paused" ? 0 : s === "done" ? 1 : 2);
  return rank(a.status) - rank(b.status) || a.targetDate.localeCompare(b.targetDate) || a.title.localeCompare(b.title);
}
