-- 20261224000002_goal_milestones.sql
-- Milestones: a goal's smaller goals (goals.parent_id) add up to its progress
-- and each one carries the next concrete action. See docs/GOALS_REVIEW.md.
--
--   goals.weight     how much a milestone counts towards its parent's progress
--   goals.next_step  one concrete action, a few hours at most, that sprint
--                    setup offers to pull into the week
--
-- Both are plain columns on goals, so the existing "goals owner all" and
-- "goals reviewer select" policies already cover them: no RLS change.

alter table public.goals
  add column if not exists weight numeric not null default 1;

alter table public.goals drop constraint if exists goals_weight_positive;
alter table public.goals
  add constraint goals_weight_positive check (weight > 0);

alter table public.goals
  add column if not exists next_step text;

alter table public.goals drop constraint if exists goals_next_step_length;
alter table public.goals
  add constraint goals_next_step_length check (char_length(next_step) <= 200);
