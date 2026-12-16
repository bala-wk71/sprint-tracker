import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
  addTimeEntry,
  saveEveningWrapUp,
  saveMorningCheckIn,
  type EveningInput,
} from "@/app/(app)/daily/actions";
import { saveJournalEntry } from "@/app/(app)/journal/actions";
import { createTask, toggleTaskComplete } from "@/app/(app)/todo/actions";
import { EVENING_MOODS, MORNING_MOOD_VALUES } from "@/lib/constants";
import { getWeekStartDay } from "@/lib/dates";
import { createClient, getUser } from "@/lib/supabase/server";
import { weekStartIsoOf } from "@/lib/week";
import { dateArg, dayOrToday, fail, fromAction, matchByName, ok } from "../shared";

// The daily loop: check-in, time, wrap-up, plus journal and todos. The app's
// forms always send every field; these tools merge with what is saved, so
// "set my energy to 7" doesn't wipe the priorities.

const eveningMoodValues = EVENING_MOODS.map((m) => m.value) as [string, ...string[]];

async function loadDay(date: string) {
  const supabase = await createClient();
  const user = await getUser();
  if (!user) return null;
  const { data: log } = await supabase
    .from("daily_logs")
    .select(
      "id, morning_mood, morning_energy, daily_intention, closing_mood, productivity_rating, reflection, reflection_private, improvement, win, gratitude, gratitude_private, priorities(id, position, description, target_hours, status)"
    )
    .eq("owner_id", user.id)
    .eq("log_date", date)
    .maybeSingle();
  return { supabase, user, log };
}

export function registerDayTools(server: McpServer) {
  server.registerTool(
    "morning_checkin",
    {
      title: "Morning check-in",
      description:
        "Save the morning check-in: mood, energy (1-10), the day's intention and up to 3 priorities. Fields left out keep their saved values; giving priorities replaces the list.",
      inputSchema: z.object({
        date: dateArg,
        mood: z.enum(MORNING_MOOD_VALUES).optional(),
        energy: z.number().int().min(1).max(10).optional(),
        intention: z.string().max(280).optional(),
        priorities: z
          .array(z.object({ description: z.string().min(1).max(280), target_hours: z.number().min(0).max(24) }))
          .max(3)
          .optional(),
      }),
    },
    async (a) => {
      const date = await dayOrToday(a.date);
      const day = await loadDay(date);
      if (!day) return fail("Not signed in.");
      const saved = (day.log?.priorities ?? []).slice().sort((x, y) => x.position - y.position);
      const result = await saveMorningCheckIn({
        date,
        morning_mood: a.mood ?? (day.log?.morning_mood as (typeof MORNING_MOOD_VALUES)[number] | null) ?? null,
        morning_energy: a.energy ?? day.log?.morning_energy ?? null,
        daily_intention: a.intention ?? day.log?.daily_intention ?? "",
        priorities: (a.priorities ?? saved.map((p) => ({ description: p.description, target_hours: Number(p.target_hours) }))).map(
          (p, i) => ({ position: i + 1, description: p.description, target_hours: p.target_hours })
        ),
      });
      return fromAction(result, `Saved the morning check-in for ${date}.`);
    }
  );

  server.registerTool(
    "log_time",
    {
      title: "Log time",
      description:
        "Add a time entry: hours spent, optionally on one of this week's sprint tasks (by name; call get_today to see them). Leave the task out for time that isn't on the sprint.",
      inputSchema: z.object({
        date: dateArg,
        hours: z.number().positive().max(24),
        task: z.string().min(1).optional().describe("Sprint task name (partial is fine) or id"),
        start_time: z.string().regex(/^\d{2}:\d{2}$/).optional().describe("HH:MM, 24-hour"),
        energy: z.number().int().min(1).max(5).optional().describe("Energy during the block, 1-5"),
        notes: z.string().max(2000).optional(),
      }),
    },
    async (a) => {
      const date = await dayOrToday(a.date);
      let taskId: string | null = null;
      let taskName = "no task";
      if (a.task) {
        const supabase = await createClient();
        const user = await getUser();
        if (!user) return fail("Not signed in.");
        const weekStart = weekStartIsoOf(date, await getWeekStartDay());
        const { data: sprint } = await supabase
          .from("sprints")
          .select("tasks(id, name)")
          .eq("owner_id", user.id)
          .eq("week_start_date", weekStart)
          .maybeSingle();
        const tasks = sprint?.tasks ?? [];
        const byId = tasks.find((t) => t.id === a.task);
        const found = byId ? { match: byId } : matchByName(tasks, a.task, (t) => t.name);
        if ("error" in found) return fail(found.error);
        taskId = found.match.id;
        taskName = found.match.name;
      }
      const result = await addTimeEntry({
        date,
        task_id: taskId,
        start_time: a.start_time ?? null,
        duration_hours: a.hours,
        energy_during: a.energy ?? null,
        notes: a.notes ?? "",
        is_private: false,
      });
      return fromAction(result, `Logged ${a.hours} h (${taskName}) on ${date}.`);
    }
  );

  server.registerTool(
    "evening_wrapup",
    {
      title: "Evening wrap-up",
      description:
        "Save the evening wrap-up: mood, productivity (1-10), win, what to improve, reflection, gratitude, and how each morning priority went. Fields left out keep their saved values.",
      inputSchema: z.object({
        date: dateArg,
        mood: z.enum(eveningMoodValues).optional(),
        productivity: z.number().int().min(1).max(10).optional(),
        win: z.string().max(2000).optional(),
        improvement: z.string().max(2000).optional(),
        reflection: z.string().max(2000).optional(),
        gratitude: z.string().max(2000).optional(),
        priority_statuses: z
          .array(z.object({ position: z.number().int().min(1).max(3), status: z.enum(["pending", "done", "partial", "missed"]) }))
          .optional()
          .describe("Priority 1-3 by position, as in the morning check-in"),
      }),
    },
    async (a) => {
      const date = await dayOrToday(a.date);
      const day = await loadDay(date);
      if (!day) return fail("Not signed in.");
      const log = day.log;
      const statuses = (log?.priorities ?? []).map((p) => ({
        id: p.id,
        status: (a.priority_statuses?.find((s) => s.position === p.position)?.status ?? p.status) as
          | "pending"
          | "done"
          | "partial"
          | "missed",
      }));
      const result = await saveEveningWrapUp({
        date,
        closing_mood: (a.mood ?? log?.closing_mood ?? null) as EveningInput["closing_mood"],
        productivity_rating: a.productivity ?? log?.productivity_rating ?? null,
        reflection: a.reflection ?? log?.reflection ?? "",
        reflection_private: log?.reflection_private ?? false,
        improvement: a.improvement ?? log?.improvement ?? "",
        win: a.win ?? log?.win ?? "",
        gratitude: a.gratitude ?? log?.gratitude ?? "",
        gratitude_private: log?.gratitude_private ?? false,
        priority_statuses: statuses,
      });
      return fromAction(result, `Saved the evening wrap-up for ${date}.`);
    }
  );

  server.registerTool(
    "journal_entry",
    {
      title: "Write a journal entry",
      description: "Add a journal entry in the user's words. Mark it private if they ask; private entries are hidden from reviewers.",
      inputSchema: z.object({
        body: z.string().min(1).max(20000),
        title: z.string().max(200).optional(),
        private: z.boolean().optional(),
        date: dateArg,
      }),
    },
    async (a) => {
      const entryDate = await dayOrToday(a.date);
      const result = await saveJournalEntry({
        title: a.title ?? "",
        body: a.body,
        mood: null,
        entryDate,
        isPrivate: a.private ?? false,
        hideFromCoach: false,
      });
      return fromAction(result, `Saved the journal entry for ${entryDate}.`);
    }
  );

  server.registerTool(
    "add_todo",
    {
      title: "Add a todo",
      description: "Add a task to the user's todo list, in a section by name (get_today lists them) or the first section if none is given.",
      inputSchema: z.object({
        title: z.string().min(1).max(500),
        section: z.string().optional(),
      }),
    },
    async (a) => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const { data: sections } = await supabase
        .from("todo_sections")
        .select("id, name")
        .eq("owner_id", user.id)
        .is("archived_at", null)
        .order("position");
      if (!sections?.length) return fail("There are no todo sections yet. Create one in the app first.");
      const found = a.section ? matchByName(sections, a.section, (s) => s.name) : { match: sections[0] };
      if ("error" in found) return fail(found.error);
      const result = await createTask({ sectionId: found.match.id, title: a.title });
      return fromAction(result, `Added "${a.title}" to ${found.match.name}.`);
    }
  );

  server.registerTool(
    "complete_todo",
    {
      title: "Complete a todo",
      description: "Tick off an open todo by its title (partial is fine).",
      inputSchema: z.object({ title: z.string().min(1) }),
    },
    async (a) => {
      const supabase = await createClient();
      const user = await getUser();
      if (!user) return fail("Not signed in.");
      const { data: tasks } = await supabase
        .from("todo_tasks")
        .select("id, title")
        .eq("owner_id", user.id)
        .eq("is_completed", false);
      const found = matchByName(tasks ?? [], a.title, (t) => t.title);
      if ("error" in found) return fail(found.error);
      const result = await toggleTaskComplete({ taskId: found.match.id, isCompleted: true });
      return result.ok ? ok(`Completed "${found.match.title}".`) : fail(result.error);
    }
  );
}
