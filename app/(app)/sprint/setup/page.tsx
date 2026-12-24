import Link from "next/link";
import { format } from "date-fns";
import { ChevronRight } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import { getWeekStartDay, todayIsoLocal } from "@/lib/dates";
import { weekEndIsoOf, weekStartIsoOf } from "@/lib/week";
import { PlanTabs } from "@/components/goals/PlanTabs";
import { CreateSprintForm } from "./CreateSprintForm";
import { UseAsTemplateButton } from "./UseAsTemplateButton";
import { loadStreamOptions } from "@/lib/planning/streams";
import { groupGoalOptions } from "@/lib/planning/goalOptions";
import { buildPullList } from "@/lib/goals/pull";

export default async function SprintSetupPage() {
  const supabase = await createClient();
  const user = await getUser();

  // (app)/layout.tsx already redirects unauthenticated users; this is just for TS.
  if (!user) return null;

  const [{ data: sprints }, { data: goalRows }, streams, todayIso, weekStartDay] = await Promise.all([
    supabase
      .from("sprints")
      .select("id, week_start_date, notes, created_at, tasks(target_hours, goal_id)")
      .eq("owner_id", user.id)
      .order("week_start_date", { ascending: false }),
    supabase
      .from("goals")
      // "*" so the page still loads before the milestones migration adds next_step.
      .select("*")
      .eq("owner_id", user.id)
      .in("status", ["active", "paused"])
      .order("target_date", { ascending: true }),
    loadStreamOptions(supabase, user.id),
    todayIsoLocal(),
    getWeekStartDay(),
  ]);

  const defaultWeekStart = weekStartIsoOf(todayIso, weekStartDay);
  const goals = groupGoalOptions(goalRows ?? [], streams, todayIso);
  const pulls = buildPullList(goalRows ?? []);

  return (
    <div className="space-y-8">
      <PlanTabs />
      <div>
        <h1 className="text-2xl font-bold text-foreground">Plan</h1>
        <p className="text-muted-foreground">
          Plan your week. Set tasks, categories, and hour targets.
        </p>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Create a new sprint
        </h2>
        <CreateSprintForm
          defaultWeekStart={defaultWeekStart}
          weekStartDay={weekStartDay}
          goals={goals}
          pulls={pulls}
        />
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">Your sprints</h2>
        {sprints && sprints.length > 0 ? (
          <ul className="divide-y divide-border">
            {sprints.map((sprint) => {
              const taskCount = sprint.tasks?.length ?? 0;
              const plannedHours = (sprint.tasks ?? []).reduce(
                (sum, t) => sum + Number(t.target_hours || 0),
                0
              );
              const goalHours = (sprint.tasks ?? []).reduce(
                (sum, t) => sum + (t.goal_id ? Number(t.target_hours || 0) : 0),
                0
              );
              return (
                <li key={sprint.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <Link
                      href={`/sprint/${sprint.id}`}
                      className="text-sm font-medium text-foreground hover:text-primary"
                    >
                      {format(
                        new Date(`${sprint.week_start_date}T00:00:00`),
                        "MMM d"
                      )}{" "}
                      –{" "}
                      {format(
                        new Date(`${weekEndIsoOf(sprint.week_start_date)}T00:00:00`),
                        "MMM d, yyyy"
                      )}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {taskCount} {taskCount === 1 ? "task" : "tasks"}
                      {plannedHours > 0 ? ` · ${plannedHours}h planned` : ""}
                      {goalHours > 0 ? ` · ${goalHours}h on goals` : ""}
                      {sprint.notes ? ` · ${sprint.notes}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <UseAsTemplateButton
                      templateSprintId={sprint.id}
                      defaultWeekStart={defaultWeekStart}
                      weekStartDay={weekStartDay}
                    />
                    <Link
                      href={`/sprint/${sprint.id}`}
                      className="inline-flex items-center gap-0.5 text-xs font-medium text-primary hover:underline"
                    >
                      Open
                      <ChevronRight className="h-3 w-3" />
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            No sprints yet. Create your first one above.
          </p>
        )}
      </section>
    </div>
  );
}
