# Goals review: why it goes unused, and a simpler flow

**Date:** 2026-12-24 · **Status:** phases 1 and 2 built on `feat/goal-milestones` (migration `20261224000002_goal_milestones.sql`); phases 3–5 to come

## The problem in one line

Goals are meant to turn a big goal into small measurable pieces you work on each week, with progress tracking itself. Today the app can *store* a breakdown, but it doesn't *help you make one*, doesn't *add it up*, and doesn't *bring it into the week*.

## What's there today

The goals feature is about 13,000 lines across `app/(app)/goals`, `components/goals`, `lib/goals` and `lib/planning`, spread over 11 tables: `goals`, `goal_steps`, `goal_reviews`, `streams`, `goal_measures`, `measure_checkpoints`, `measure_readings`, `goal_levers`, `lever_ticks`, `plan_reports` and `plan_phases`.

| Concept | Where it shows up |
|---|---|
| Goal with a type (Target, Habit, Milestones; "feeling" for old goals) | `/goals`, `/goals/[id]` |
| Smaller goals (`parent_id`) | "Add a smaller goal" at the bottom of a goal, which opens the full form |
| Steps (`goal_steps`) | Milestones-type goals only |
| Levels (destination / year / quarter) | Set by the planner and the importer |
| Streams (fronts of life, hours per week, weight) | `/goals/streams` |
| Phases | `/goals/phases` |
| Measures, checkpoints, readings | Target goals and the plan screen |
| Levers and lever ticks | Habit goals, and the evening wrap-up |
| Check-ins and goal reviews | The goal page |
| Reports (month, quarter, year) | `/goals/reports` |
| Plan with the coach, import a roadmap | `/goals/plan` |

## Why it doesn't do its job

**1. Too many ways to break a goal down, and none of them is guided.**
Smaller goals, steps, quarter goals, phases and checkpoints all mean "the smaller pieces of this goal", and each works differently. The only hand-made route, "Add a smaller goal", sends you to a separate page with the full form (type, area, horizon, dates, check-in rhythm, privacy, stream), one piece at a time. The AI routes ("Plan with the coach", "Import roadmap") work at the level of a whole roadmap, which is too heavy when you just want to split one goal.

**2. Progress doesn't add up.**
A goal's progress comes only from its own type: its steps, its measure or its habit. Finishing a smaller goal doesn't move its parent (`lib/goals/progress.ts` and `typed.ts` never look at children). A big goal broken into five smaller goals shows no progress even when four are done. Breaking things down gives you nothing back, so you stop doing it.

**3. Goals don't feed the week, and the week only reports back to goals.**
Sprint setup (`CreateSprintForm.tsx`) asks for every task: "Say which goal each task serves, or pick Not for a goal." That's a chore at the moment you're planning, and it runs the wrong way. Nothing offers "here is the next step of each goal you're working on, add it to this week". So linking happens after the fact, if at all.

**4. "Measurable" isn't enforced where it matters.**
A smaller goal can be a vague Milestones list with no number and no date that means anything. The design doc's rule, "every piece has a number or a definition of done, and a date", lives only inside the planner.

**5. The screens show the machinery, not the next move.**
`/goals` leads with tabs, Reports, Import roadmap, Plan with the coach, streams and phases. The question you open it with, "what do I do next for each goal, and am I on track?", has no direct answer on screen.

I couldn't check actual usage, such as how many goals have smaller goals or what share of sprint tasks are linked, because reading the database with the admin key was blocked. The queries to run are in [How to tell it worked](#how-to-tell-it-worked).

## The proposal: Goal → Milestones → This week

One way to break a goal down, two levels deep, with progress that adds itself up.

```
Goal         "Emergency fund of 3 months" · by Jun 2027
 ├─ Milestone  1.5 months cover     by Feb 2027   ← a number, read automatically
 ├─ Milestone  Pause gold/silver SIPs   by 31 Dec 2026  ← done / not done
 ├─ Milestone  2.5 months cover     by Apr 2027
 └─ Milestone  3 months cover       by Jun 2027
      └─ Next step  "Move ₹10k to savings on the 1st"   → shows in sprint setup
```

### Rules
- **A goal is the destination:** a title, why it matters and an end date. Its progress is the weighted average of its milestones.
- **A milestone is measurable, always.** Every milestone has a date and one of three measures:
  - **Number** from → to. Readings come from Health or another automatic source, or are typed in.
  - **Done / not done**, with a definition of done.
  - **Count**, for example "10 quotes sent".

  The form won't save a milestone without a measure.
- **Each open milestone has a next step:** one concrete action of a few hours at most. That's the bridge into the week.
- **Two levels only:** goal and milestones. Habits stay as their own goal type. Streams and phases become optional and hidden by default.

### What changes on screen
1. **Break it down, on the goal page.** Milestones are edited inline as rows, without a separate page. A **Suggest milestones** button asks the coach for 3–5 milestones, each with a measure and a date. It uses the existing planning-draft machinery, scoped to one goal. You edit the rows and save. The AI still proposes and you commit.
2. **Progress adds up.** Milestone bars sit on the goal card, and the goal's bar is their weighted sum, with "on track / behind" from the dates.
3. **Pull from goals, in sprint setup.** A panel lists the next step of every open milestone. One tap adds it as a task, already linked. The "which goal does each task serve" question becomes optional.
4. **Ticking a step adds the next one.** When a next-step task is done, the app asks: "Milestone done? If not, what's the next step?"
5. **Weekly check, about 2 minutes, on the Sunday plan-week card.** For each goal: are the milestones on track, any readings due, and confirm the next steps for next week.
6. **A calmer `/goals`.** It shows goal cards with milestone bars and next steps. Reports, streams, phases and import move under a "More" menu.

### Data model: little new schema
- **Milestones reuse `goals`** with `parent_id`, which already exists and is already the target of `tasks.goal_id` and `todo_tasks.goal_id`, so existing task links keep working. Add `goals.weight` (default 1) and `goals.next_step` (text), or keep the next step as a linked to-do.
- **The roll-up** is computed in `lib/goals/progress.ts`: parent progress = Σ(weight × child progress) / Σ weight. It's pure and unit-tested.
- **Existing data:**
  - Smaller goals become milestones.
  - Steps (`goal_steps`) under a goal become done/not-done milestones in a one-off migration.
  - A Target's checkpoints can stay as they are, since a Target with checkpoints already reads as dated number milestones.
  - Levels deeper than two are flattened under their top goal.

## Build plan (each phase ships on its own)

| Phase | What | Why first |
|---|---|---|
| **1. Roll-up and inline milestones** | Parent progress from children; inline milestone rows on the goal page; the "measure + date" rule | Breaking a goal down starts paying off right away |
| **2. Pull from goals** | Next step per milestone; sprint setup panel; goal question optional; next-step prompt when a task is ticked | Links goals to the week, the core of the problem |
| **3. Suggest milestones** | Coach drafts 3–5 milestones for one goal, reusing `lib/planning/draft.ts` | Takes the effort out of breaking a goal down |
| **4. Weekly check and calmer `/goals`** | Sunday card; goal cards with bars; More menu | Keeps it alive week to week |
| **5. Clean-up** | Migrate steps; hide streams and phases; drop unused paths once phases 1–4 are in use | Removes confusion |

## How to tell it worked
Run these against the database, now and again 4 weeks after phase 2.

```sql
-- share of active goals with at least one milestone
select avg((exists (select 1 from goals c where c.parent_id = g.id and c.status in ('active','paused','done')))::int)
from goals g where g.parent_id is null and g.status = 'active';

-- share of this month's sprint tasks linked to a goal
select avg((t.goal_id is not null)::int) from tasks t join sprints s on s.id = t.sprint_id
where s.week_start_date >= date_trunc('month', now());

-- milestones finished per month
select date_trunc('month', completed_at) m, count(*) from goals where parent_id is not null and status = 'done' group by 1 order by 1;
```

Targets after 4 weeks: at least 80% of active goals have milestones; at least 50% of sprint tasks come from "Pull from goals"; at least one milestone finished a month for each active goal.

## Related, not part of this change
- **The MCP endpoint is not live.** `app/api/mcp` is on the `mcp-connector-and-speed` branch, which isn't merged into `main`, and production returns 404. Merging and deploying it lets Claude on the PC log the day and read goals, and lets the local finance app's `shareable_summary` feed a finance goal's milestones, such as months of emergency cover. A small `log_goal_reading` MCP tool would be needed for that.
- **Money data:** finance now lives in the local app (`C:\Users\gunze\Finance`). The Money page's synced rows (`money_transactions`, `money_budgets`) should be checked and deleted from Supabase, and the page removed or hidden.
