import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { getWeekStartDay, nowLocal } from "@/lib/dates";
import { loadGoalsGlance } from "@/lib/goals/glance";
import { addDaysIso } from "@/lib/pace";
import { createClient, getUser } from "@/lib/supabase/server";
import { weekStartIsoOf } from "@/lib/week";
import { dateArg, dayOrToday, fail, ok } from "../shared";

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
      description: "The user's active goals with progress, pinned first, then soonest to end.",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true },
    },
    async () => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const { todayIso } = await nowLocal();
      const { goals, total } = await loadGoalsGlance(supabase, user.id, todayIso, 50);
      return ok(`${total} active goal(s):`, goals.map((g) => ({
        title: g.title,
        progress_pct: g.progress == null ? null : Math.round(g.progress * 100),
        status: g.label,
        checkin_due: g.checkinDue,
      })));
    }
  );
}
