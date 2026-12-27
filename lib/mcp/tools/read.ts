import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { getWeekStartDay, nowLocal } from "@/lib/dates";
import { loadGoalsGlance } from "@/lib/goals/glance";
import { loadMilestones } from "@/lib/goals/loadMilestones";
import { expectedByDate, paceOf } from "@/lib/goals/rollup";
import { addDaysIso, elapsedDaysInWeek, paceStatus } from "@/lib/pace";
import { createClient, getUser } from "@/lib/supabase/server";
import { weekStartIsoOf } from "@/lib/week";
import {
  average,
  dayRange,
  daysLeftInWeek,
  dueBucket,
  getRecentDaysInput,
  getTodosInput,
  type DueBucket,
} from "../readInput";
import { dateArg, dayOrToday, fail, matchByName, ok } from "../shared";

const round = (n: number, dp = 1) => Math.round(n * 10 ** dp) / 10 ** dp;

export function registerReadTools(server: McpServer) {
  server.registerTool(
    "get_today",
    {
      title: "Get the day",
      description:
        "Everything logged for a day: check-in, priorities, time entries, this week's sprint tasks with hours vs target, food totals, water, workouts, weight, watch vitals and open todos. Call this first to see task and section names before logging.",
      inputSchema: z.object({ date: dateArg }),
      annotations: { readOnlyHint: true },
    },
    async (a) => {
      const date = await dayOrToday(a.date);
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const weekStart = weekStartIsoOf(date, await getWeekStartDay());
      const uid = user.id;

      const [log, sprint, weekEntries, water, meals, workouts, weight, vitals, todos, sections] = await Promise.all([
        supabase
          .from("daily_logs")
          .select(
            "morning_mood, morning_energy, daily_intention, closing_mood, productivity_rating, win, improvement, priorities(position, description, target_hours, status), time_entries(start_time, duration_hours, notes, tasks(name))"
          )
          .eq("owner_id", uid)
          .eq("log_date", date)
          .maybeSingle(),
        supabase.from("sprints").select("tasks(id, name, category, target_hours)").eq("owner_id", uid).eq("week_start_date", weekStart).maybeSingle(),
        supabase
          .from("time_entries")
          .select("task_id, duration_hours, daily_logs!inner(log_date)")
          .eq("owner_id", uid)
          .gte("daily_logs.log_date", weekStart)
          .lte("daily_logs.log_date", addDaysIso(weekStart, 6)),
        supabase.from("water_logs").select("amount_ml").eq("owner_id", uid).eq("log_date", date),
        supabase.from("meals").select("meal_type, meal_items(name, kcal, protein_g)").eq("owner_id", uid).eq("log_date", date).eq("is_template", false),
        supabase.from("workouts").select("name, activity, duration_min").eq("owner_id", uid).eq("log_date", date),
        supabase.from("body_metrics").select("measured_on, weight_kg").eq("owner_id", uid).lte("measured_on", date).not("weight_kg", "is", null).order("measured_on", { ascending: false }).limit(1).maybeSingle(),
        supabase.from("daily_vitals").select("steps, resting_hr, avg_hr, max_hr, sleep_minutes, spo2_pct, active_kcal, distance_km, stress").eq("owner_id", uid).eq("log_date", date).maybeSingle(),
        supabase.from("todo_tasks").select("title, due_date, todo_sections!inner(name, archived_at)").eq("owner_id", uid).eq("is_completed", false).is("todo_sections.archived_at", null).limit(40),
        supabase.from("todo_sections").select("name").eq("owner_id", uid).is("archived_at", null).order("position"),
      ]);

      const hoursByTask = new Map<string, number>();
      for (const e of weekEntries.data ?? []) {
        if (e.task_id) hoursByTask.set(e.task_id, (hoursByTask.get(e.task_id) ?? 0) + Number(e.duration_hours));
      }
      const items = (meals.data ?? []).flatMap((m) => m.meal_items ?? []);
      const l = log.data;

      return ok(`Day ${date} (week starting ${weekStart}):`, {
        checkin: l
          ? { mood: l.morning_mood, energy: l.morning_energy, intention: l.daily_intention || null }
          : null,
        priorities: (l?.priorities ?? [])
          .sort((x, y) => x.position - y.position)
          .map((p) => ({ position: p.position, description: p.description, target_hours: Number(p.target_hours), status: p.status })),
        time_entries: (l?.time_entries ?? []).map((t) => {
          const task = Array.isArray(t.tasks) ? t.tasks[0] : t.tasks;
          return { start: t.start_time, hours: Number(t.duration_hours), task: task?.name ?? null, notes: t.notes || null };
        }),
        wrapup: l?.closing_mood || l?.productivity_rating
          ? { mood: l.closing_mood, productivity: l.productivity_rating, win: l.win || null, improvement: l.improvement || null }
          : null,
        sprint_tasks: (sprint.data?.tasks ?? []).map((t) => ({
          name: t.name,
          category: t.category,
          week_hours: round(hoursByTask.get(t.id) ?? 0),
          target_hours: Number(t.target_hours || 0),
        })),
        food: {
          meals: (meals.data ?? []).map((m) => ({ meal: m.meal_type, items: (m.meal_items ?? []).map((i) => i.name) })),
          kcal: Math.round(items.reduce((s, i) => s + Number(i.kcal), 0)),
          protein_g: Math.round(items.reduce((s, i) => s + Number(i.protein_g), 0)),
        },
        water_ml: (water.data ?? []).reduce((s, w) => s + w.amount_ml, 0),
        workouts: workouts.data ?? [],
        latest_weight: weight.data ? { kg: Number(weight.data.weight_kg), on: weight.data.measured_on } : null,
        vitals: vitals.data
          ? {
              ...vitals.data,
              sleep_hours: vitals.data.sleep_minutes == null ? null : round(vitals.data.sleep_minutes / 60),
            }
          : null,
        open_todos: (todos.data ?? []).map((t) => {
          const section = Array.isArray(t.todo_sections) ? t.todo_sections[0] : t.todo_sections;
          return { title: t.title, section: section?.name ?? null, due: t.due_date };
        }),
        todo_sections: (sections.data ?? []).map((s) => s.name),
      });
    }
  );

  server.registerTool(
    "get_goals",
    {
      title: "Get goals",
      description:
        "The user's active goals, pinned first, then soonest to end: progress, pace against the dates (ahead, on track, behind), the next step, and for a goal broken into milestones each milestone with its own progress and pace and the weighted roll-up.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const { todayIso } = await nowLocal();
      const { goals, total } = await loadGoalsGlance(supabase, user.id, todayIso, 50);
      const ids = goals.map((g) => g.id);
      const [{ data: rows }, { milestones, rollups }] = await Promise.all([
        ids.length
          ? supabase.from("goals").select("*").eq("owner_id", user.id).in("id", ids)
          : Promise.resolve({ data: [] as never[] }),
        loadMilestones(supabase, user.id, ids, todayIso, await getWeekStartDay()),
      ]);
      const byId = new Map((rows ?? []).map((r) => [r.id, r]));
      // A milestone that is itself active shows under its goal, not twice.
      const shown = goals.filter((g) => {
        const parent = byId.get(g.id)?.parent_id;
        return !parent || !ids.includes(parent);
      });
      const more = total > goals.length ? ` (showing the first ${goals.length})` : "";
      return ok(`${shown.length} active goal(s)${more}:`, shown.map((g) => {
        const row = byId.get(g.id);
        const rolled = rollups.get(g.id);
        const expected = row ? expectedByDate(row.start_date, row.target_date, todayIso) : null;
        const pace = rolled
          ? rolled.pace
          : expected === null
            ? "no_data"
            : paceOf(g.progress, expected, { overdue: row!.target_date < todayIso });
        return {
          id: g.id,
          title: g.title,
          progress_pct: g.progress == null ? null : Math.round(g.progress * 100),
          expected_pct: rolled ? Math.round(rolled.expected * 100) : expected === null ? null : Math.round(expected * 100),
          pace,
          status: g.label,
          next_step: row?.next_step || null,
          target_date: row?.target_date ?? null,
          checkin_due: g.checkinDue,
          milestones: (milestones.get(g.id) ?? []).map((m) => ({
            title: m.title,
            status: m.status,
            weight: m.weight,
            progress_pct: m.status === "done" ? 100 : m.progress == null ? null : Math.round(m.progress * 100),
            pace: m.pace,
            label: m.status === "done" ? "Done" : m.label,
            next_step: m.nextStep || null,
            target_date: m.targetDate,
          })),
          rollup: rolled
            ? { done: rolled.done, total: rolled.total, progress_pct: Math.round(rolled.progress * 100) }
            : null,
        };
      }));
    }
  );

  server.registerTool(
    "get_sprint",
    {
      title: "Get the sprint",
      description:
        "This week's sprint: each task with hours planned and hours done so far, whether it is on pace, totals, and how many days are left in the week.",
      inputSchema: z.object({ date: dateArg.describe("Any day in the week wanted. Leave out for this week.") }),
      annotations: { readOnlyHint: true },
    },
    async (a) => {
      const date = await dayOrToday(a.date);
      const { todayIso } = await nowLocal();
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const weekStart = weekStartIsoOf(date, await getWeekStartDay());
      const weekEnd = addDaysIso(weekStart, 6);

      const [sprint, entries] = await Promise.all([
        supabase
          .from("sprints")
          .select("id, notes, tasks(id, name, category, target_hours, position)")
          .eq("owner_id", user.id)
          .eq("week_start_date", weekStart)
          .maybeSingle(),
        supabase
          .from("time_entries")
          .select("task_id, duration_hours, daily_logs!inner(log_date)")
          .eq("owner_id", user.id)
          .gte("daily_logs.log_date", weekStart)
          .lte("daily_logs.log_date", weekEnd),
      ]);
      if (!sprint.data) return ok(`No sprint planned for the week starting ${weekStart}.`, { week_start: weekStart, week_end: weekEnd });

      const hoursByTask = new Map<string, number>();
      let offSprint = 0;
      for (const e of entries.data ?? []) {
        const h = Number(e.duration_hours);
        if (e.task_id) hoursByTask.set(e.task_id, (hoursByTask.get(e.task_id) ?? 0) + h);
        else offSprint += h;
      }
      const elapsed = elapsedDaysInWeek(weekStart, todayIso);
      const tasks = [...(sprint.data.tasks ?? [])]
        .sort((x, y) => x.position - y.position)
        .map((t) => {
          const target = Number(t.target_hours || 0);
          const done = hoursByTask.get(t.id) ?? 0;
          return {
            name: t.name,
            category: t.category,
            target_hours: target,
            done_hours: round(done),
            left_hours: round(Math.max(0, target - done)),
            pace: target > 0 ? paceStatus(target, done, elapsed).status : null,
          };
        });
      const planned = tasks.reduce((s, t) => s + t.target_hours, 0);
      const done = tasks.reduce((s, t) => s + t.done_hours, 0);
      return ok(`Sprint for ${weekStart} to ${weekEnd}:`, {
        week_start: weekStart,
        week_end: weekEnd,
        days_left: daysLeftInWeek(weekStart, todayIso),
        planned_hours: round(planned),
        done_hours: round(done),
        expected_by_now_hours: round((planned * elapsed) / 7),
        off_sprint_hours: round(offSprint),
        notes: sprint.data.notes || null,
        tasks,
      });
    }
  );

  server.registerTool(
    "get_todos",
    {
      title: "Get todos",
      description:
        "Open todos from the active sections, grouped as overdue, due today, upcoming and with no date, each with its section.",
      inputSchema: getTodosInput,
      annotations: { readOnlyHint: true },
    },
    async (a) => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const { todayIso } = await nowLocal();

      const { data: sections } = await supabase
        .from("todo_sections")
        .select("id, name, parent_id")
        .eq("owner_id", user.id)
        .is("archived_at", null)
        .order("position");
      const all = sections ?? [];
      const nameOf = new Map(all.map((s) => [s.id, s.name]));
      let sectionIds = all.map((s) => s.id);
      if (a.section) {
        const found = matchByName(all, a.section, (s) => s.name);
        if ("error" in found) return fail(found.error);
        sectionIds = [found.match.id, ...all.filter((s) => s.parent_id === found.match.id).map((s) => s.id)];
      }
      if (sectionIds.length === 0) return ok("No todo sections yet.", []);

      const { data: tasks, error } = await supabase
        .from("todo_tasks")
        .select("title, due_date, section_id")
        .eq("owner_id", user.id)
        .eq("is_completed", false)
        .in("section_id", sectionIds)
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("position")
        .limit(a.limit ?? 100);
      if (error) return fail(error.message);

      const groups: Record<DueBucket, { title: string; section: string | null; due: string | null }[]> = {
        overdue: [],
        today: [],
        upcoming: [],
        no_date: [],
      };
      const parentOf = new Map(all.map((s) => [s.id, s.parent_id]));
      for (const t of tasks ?? []) {
        const parent = parentOf.get(t.section_id);
        const section = nameOf.get(t.section_id) ?? null;
        groups[dueBucket(t.due_date, todayIso)].push({
          title: t.title,
          section: parent && nameOf.get(parent) ? `${nameOf.get(parent)} › ${section}` : section,
          due: t.due_date,
        });
      }
      const n = (tasks ?? []).length;
      return ok(
        `${n} open todo(s): ${groups.overdue.length} overdue, ${groups.today.length} due today.`,
        groups
      );
    }
  );

  server.registerTool(
    "get_recent_days",
    {
      title: "Get recent days",
      description:
        "Check-ins and wrap-ups for the last N days (default 7): morning mood and energy, intention, evening mood, productivity, win and what to improve, hours logged and priorities done, plus averages, to spot trends.",
      inputSchema: getRecentDaysInput,
      annotations: { readOnlyHint: true },
    },
    async (a) => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const end = await dayOrToday(a.end_date);
      const { from, to } = dayRange(end, a.days ?? 7);

      const { data, error } = await supabase
        .from("daily_logs")
        .select(
          "log_date, morning_mood, morning_energy, daily_intention, closing_mood, productivity_rating, win, improvement, priorities(status), time_entries(duration_hours)"
        )
        .eq("owner_id", user.id)
        .gte("log_date", from)
        .lte("log_date", to)
        .order("log_date", { ascending: false });
      if (error) return fail(error.message);

      const days = (data ?? []).map((d) => ({
        date: d.log_date,
        morning_mood: d.morning_mood,
        energy: d.morning_energy,
        intention: d.daily_intention || null,
        evening_mood: d.closing_mood,
        productivity: d.productivity_rating,
        win: d.win || null,
        improvement: d.improvement || null,
        hours_logged: round((d.time_entries ?? []).reduce((s, t) => s + Number(t.duration_hours), 0)),
        priorities_done: `${(d.priorities ?? []).filter((p) => p.status === "done").length}/${(d.priorities ?? []).length}`,
      }));
      return ok(`${days.length} logged day(s) from ${from} to ${to}:`, {
        from,
        to,
        averages: {
          energy: average(days.map((d) => d.energy)),
          productivity: average(days.map((d) => d.productivity)),
          hours_logged: average(days.map((d) => d.hours_logged)),
        },
        checked_in: days.filter((d) => d.morning_mood || d.energy).length,
        wrapped_up: days.filter((d) => d.evening_mood || d.productivity).length,
        days,
      });
    }
  );
}
