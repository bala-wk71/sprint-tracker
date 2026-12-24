"use client";

import Link from "next/link";
import { Check, Plus, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { isTaken, type PullGroup, type PullItem } from "@/lib/goals/pull";

type Props = {
  groups: PullGroup[];
  /** The tasks planned so far, so an item is only added once. */
  taken: { goalId: string | null; name: string }[];
  onAdd: (item: PullItem) => void;
};

/** The next step of each open milestone, one tap from becoming a linked task. */
export function PullFromGoals({ groups, taken, onAdd }: Props) {
  return (
    <section className="rounded-md border border-border bg-background p-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
          <Target className="h-4 w-4 text-primary" aria-hidden />
          Pull from goals
        </h3>
        <Link href="/goals" className="text-xs font-medium text-primary hover:underline">
          Goals
        </Link>
      </div>

      {groups.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          No next steps yet. Give each milestone a next step on its goal&apos;s page and it shows up here.
        </p>
      ) : (
        <>
          <p className="mb-2 text-xs text-muted-foreground">The next step of each milestone. Tap one to add it as a task.</p>
          <div className="space-y-3">
            {groups.map((group) => (
              <div key={group.goalId}>
                <p className="mb-1 truncate text-xs font-medium text-muted-foreground">{group.title}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {group.items.map((item) => {
                    const added = isTaken(item, taken);
                    return (
                      <li key={item.goalId} className="min-w-0 max-w-full">
                        <button
                          type="button"
                          disabled={added}
                          onClick={() => onAdd(item)}
                          title={item.goalId === group.goalId ? item.nextStep : `${item.title}: ${item.nextStep}`}
                          className={cn(
                            "flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-left text-xs transition-colors",
                            added
                              ? "border-primary/40 bg-primary/10 text-muted-foreground"
                              : "border-border text-foreground hover:border-primary/50 hover:bg-accent"
                          )}
                        >
                          {added ? (
                            <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                          ) : (
                            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden />
                          )}
                          <span className="min-w-0 truncate">{item.nextStep}</span>
                          {item.goalId !== group.goalId && (
                            <span className="hidden min-w-0 truncate text-muted-foreground sm:inline">· {item.title}</span>
                          )}
                          {added && <span className="sr-only">(added)</span>}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
