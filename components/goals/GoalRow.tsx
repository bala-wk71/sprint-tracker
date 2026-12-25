import Link from "next/link";
import { format } from "date-fns";
import { Lock, Pin } from "lucide-react";
import { cn } from "@/lib/utils";
import { goalArea, horizonLabel } from "@/lib/goals/constants";
import { isCheckinDue, isPastEnd, nextCheckinLabel, timeLeftLabel } from "@/lib/goals/progress";
import type { TypedProgress } from "@/lib/goals/typed";
import type { Rollup } from "@/lib/goals/rollup";
import { RollupBar } from "./milestones/PaceChip";
import { GoalProgressBar } from "./GoalProgressBar";
import { GoalStatusChip } from "./GoalStatusChip";

export type GoalRowData = {
  id: string;
  title: string;
  area: string;
  horizon: string;
  start_date: string;
  target_date: string;
  track_type: string;
  start_value: number | null;
  target_value: number | null;
  current_value: number | null;
  unit: string | null;
  status: string;
  pinned: boolean;
  is_private: boolean;
  checkin_every_days: number;
  last_checkin_on: string | null;
  completed_at: string | null;
};

type Props = {
  goal: GoalRowData;
  stepsDone: number;
  stepsTotal: number;
  feelings: number[];
  /** A Target's or Habit's read, when the page loaded one. */
  typed?: TypedProgress | null;
  /** Progress added up from the goal's milestones, when it has any. */
  rollup?: Rollup | null;
  parentTitle: string | null;
  todayIso: string;
  /** Where the title links; reviewers read goals under their own route. */
  hrefBase?: string;
  /** Reviewers see where a goal stands, never the check-in button. */
  readOnly?: boolean;
  /** The stream the goal counts towards, shown in place of the bare life area. */
  streamName?: string | null;
};

export function GoalRow({
  goal,
  stepsDone,
  stepsTotal,
  feelings,
  typed = null,
  rollup = null,
  parentTitle,
  todayIso,
  hrefBase = "/goals",
  readOnly = false,
  streamName = null,
}: Props) {
  const href = `${hrefBase}/${goal.id}`;
  const area = goalArea(goal.area);
  const closed = goal.status === "done" || goal.status === "let_go";
  const due = isCheckinDue(goal, todayIso);
  const pastEnd = isPastEnd(goal, todayIso);

  return (
    <li className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:gap-4">
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn("h-2 w-2 shrink-0 rounded-full", area.dot)} aria-hidden />
          <Link
            href={href}
            className="min-w-0 truncate font-medium text-foreground hover:text-primary"
          >
            {goal.title}
          </Link>
          {goal.pinned && <Pin className="h-3 w-3 shrink-0 text-muted-foreground" aria-label="Pinned" />}
          {goal.is_private && (
            <Lock className="h-3 w-3 shrink-0 text-muted-foreground" aria-label="Only you can see this" />
          )}
        </div>
        <p className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          <span>{streamName ?? area.label}</span>
          <span>{horizonLabel(goal.horizon, goal.start_date, goal.target_date)}</span>
          <span>
            {closed && goal.completed_at
              ? `Closed ${format(new Date(goal.completed_at), "d MMM yyyy")}`
              : timeLeftLabel(goal.target_date, todayIso)}
          </span>
          {parentTitle && <span className="min-w-0 truncate">Part of “{parentTitle}”</span>}
        </p>
        {!closed && rollup && <RollupBar rollup={rollup} />}
        {!closed && !rollup && (
          <GoalProgressBar
            trackType={goal.track_type}
            startValue={goal.start_value}
            targetValue={goal.target_value}
            currentValue={goal.current_value}
            unit={goal.unit}
            stepsDone={stepsDone}
            stepsTotal={stepsTotal}
            feelings={feelings}
            typed={typed}
          />
        )}
      </div>

      <div className="shrink-0 text-xs">
        {closed || goal.status === "paused" ? (
          <GoalStatusChip status={goal.status} />
        ) : pastEnd ? (
          <Link
            href={href}
            className="rounded-full bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-700 dark:text-amber-300"
          >
            Past end date
          </Link>
        ) : due && !readOnly ? (
          <Link
            href={`/goals/${goal.id}#check-in`}
            className="inline-block rounded-md bg-primary px-3 py-1.5 font-medium text-primary-foreground hover:bg-primary/90"
          >
            Check in
          </Link>
        ) : (
          <span className="text-muted-foreground">{nextCheckinLabel(goal, todayIso)}</span>
        )}
      </div>
    </li>
  );
}
