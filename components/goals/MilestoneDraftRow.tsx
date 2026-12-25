"use client";

import { cn } from "@/lib/utils";
import { INPUT } from "@/components/goals/GoalFormParts";
import type { MilestoneDraft, MilestoneKind } from "@/lib/ai/milestones";

const SMALL = `${INPUT} h-9 px-2`;

const KINDS: { value: MilestoneKind; label: string }[] = [
  { value: "number", label: "Number" },
  { value: "steps", label: "Done when…" },
  { value: "habit", label: "Times a week" },
];

const toNum = (v: string): number | undefined => (v.trim() === "" || Number.isNaN(Number(v)) ? undefined : Number(v));

/** What stops a draft from being added, or null when it's ready. */
export function draftProblem(d: MilestoneDraft, maxIso?: string): string | null {
  if (!d.title.trim()) return "Needs a title.";
  if (!d.target_date) return "Needs a date.";
  if (maxIso && d.target_date > maxIso) return "Due by the goal's end date.";
  if (d.kind === "number" && d.target_value === undefined) return "Needs a target number.";
  if (d.kind === "steps" && !(d.steps ?? []).some((s) => s.trim())) return "Needs at least one item.";
  if (d.kind === "habit" && !(d.times_per_week && d.times_per_week >= 1 && d.times_per_week <= 14))
    return "Needs 1–14 times a week.";
  return null;
}

/** One proposed milestone in the review panel: tick to keep, every field editable. */
export function MilestoneDraftRow({
  draft,
  include,
  todayIso,
  maxIso,
  onChange,
  onToggle,
}: {
  draft: MilestoneDraft;
  include: boolean;
  todayIso: string;
  /** The goal's end date: a milestone can't be due after it. */
  maxIso?: string;
  onChange: (d: MilestoneDraft) => void;
  onToggle: (include: boolean) => void;
}) {
  const set = (patch: Partial<MilestoneDraft>) => onChange({ ...draft, ...patch });
  const problem = include ? draftProblem(draft, maxIso) : null;

  return (
    <li className={cn("rounded-lg border border-border p-3", !include && "opacity-60")}>
      <div className="flex items-start gap-3">
        <input
          type="checkbox"
          checked={include}
          onChange={(e) => onToggle(e.target.checked)}
          aria-label={`Include ${draft.title || "this milestone"}`}
          className="mt-2.5 h-4 w-4 shrink-0"
        />
        <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[1fr_9.5rem]">
          <input
            value={draft.title}
            maxLength={120}
            onChange={(e) => set({ title: e.target.value })}
            aria-label="Title"
            className={cn(SMALL, "font-medium")}
          />
          <input
            type="date"
            min={todayIso}
            max={maxIso}
            value={draft.target_date}
            onChange={(e) => set({ target_date: e.target.value })}
            aria-label="Due by"
            className={SMALL}
          />

          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <select
              value={draft.kind}
              onChange={(e) => set({ kind: e.target.value as MilestoneKind })}
              aria-label="Measure"
              className={cn(SMALL, "w-auto")}
            >
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>{k.label}</option>
              ))}
            </select>
            {draft.kind === "number" && (
              <>
                <input type="number" inputMode="decimal" placeholder="From" value={draft.start_value ?? ""} onChange={(e) => set({ start_value: toNum(e.target.value) })} aria-label="Start value" className={cn(SMALL, "w-24")} />
                <span className="text-xs text-muted-foreground">to</span>
                <input type="number" inputMode="decimal" placeholder="Target" value={draft.target_value ?? ""} onChange={(e) => set({ target_value: toNum(e.target.value) })} aria-label="Target value" className={cn(SMALL, "w-24")} />
                <input placeholder="unit" maxLength={20} value={draft.unit ?? ""} onChange={(e) => set({ unit: e.target.value || undefined })} aria-label="Unit" className={cn(SMALL, "w-24")} />
              </>
            )}
            {draft.kind === "habit" && (
              <>
                <input type="number" min={1} max={14} value={draft.times_per_week ?? ""} onChange={(e) => set({ times_per_week: toNum(e.target.value) })} aria-label="Times a week" className={cn(SMALL, "w-20")} />
                <span className="text-xs text-muted-foreground">times a week</span>
              </>
            )}
          </div>

          {draft.kind === "steps" && (
            <textarea
              rows={Math.min(5, Math.max(2, draft.steps?.length ?? 2))}
              value={(draft.steps ?? []).join("\n")}
              onChange={(e) => set({ steps: e.target.value.split("\n").slice(0, 5) })}
              placeholder="Done when… (one per line, up to 5)"
              aria-label="Done when"
              className={cn(INPUT, "h-auto px-2 py-1.5 sm:col-span-2")}
            />
          )}

          <label className="text-xs text-muted-foreground sm:col-span-2">
            Next step
            <input value={draft.next_step} maxLength={200} onChange={(e) => set({ next_step: e.target.value })} className={SMALL} />
          </label>
          {draft.why && <p className="text-xs text-muted-foreground sm:col-span-2">{draft.why}</p>}
          {problem && <p className="text-xs text-destructive sm:col-span-2">{problem}</p>}
        </div>
      </div>
    </li>
  );
}
