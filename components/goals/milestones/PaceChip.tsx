import { cn } from "@/lib/utils";
import { PACE_LABEL, rollupLine, type Pace, type Rollup } from "@/lib/goals/rollup";

const STYLES: Record<Pace, string> = {
  ahead: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  on_track: "bg-primary/10 text-primary",
  behind: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  no_data: "bg-muted text-muted-foreground",
};

export function PaceChip({ pace, className }: { pace: Pace; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[11px] font-semibold",
        STYLES[pace],
        className
      )}
    >
      {PACE_LABEL[pace]}
    </span>
  );
}

/** A goal's bar when its milestones add up to its progress. */
export function RollupBar({ rollup, className }: { rollup: Rollup; className?: string }) {
  const pct = Math.round(rollup.progress * 100);
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        className="relative h-1.5 max-w-xs flex-1 overflow-hidden rounded-full bg-muted"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Progress from milestones"
      >
        <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
      </div>
      <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
        {pct}% · {rollupLine(rollup)}
      </span>
      <PaceChip pace={rollup.pace} />
    </div>
  );
}
