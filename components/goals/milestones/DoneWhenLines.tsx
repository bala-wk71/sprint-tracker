"use client";

import { Check, Plus, X } from "lucide-react";
import { FIELD_HINT, INPUT } from "../GoalFormParts";

/**
 * What done looks like, one line each. When editing, the lines already saved
 * are listed and new ones are added after them; ticking happens on the row.
 */
export function DoneWhenLines({
  id,
  lines,
  onChange,
  existing,
}: {
  id: string;
  lines: string[];
  onChange: (lines: string[]) => void;
  existing: string[];
}) {
  const update = (i: number, text: string) => onChange(lines.map((l, j) => (j === i ? text : l)));
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-medium text-foreground">Done when…</legend>
      {existing.length > 0 && (
        <ul className="space-y-1 text-sm text-muted-foreground">
          {existing.map((line, i) => (
            <li key={i} className="flex items-center gap-2">
              <Check className="h-3.5 w-3.5 shrink-0" aria-hidden />
              <span className="min-w-0 truncate">{line}</span>
            </li>
          ))}
        </ul>
      )}
      {lines.map((line, i) => (
        <div key={i} className="flex items-center gap-2">
          <label htmlFor={`ms_line_${id}_${i}`} className="sr-only">
            Done when, line {existing.length + i + 1}
          </label>
          <input
            id={`ms_line_${id}_${i}`}
            value={line}
            maxLength={200}
            onChange={(e) => update(i, e.target.value)}
            placeholder={i === 0 && existing.length === 0 ? "₹1.5 lakh sits in savings" : "And…"}
            className={INPUT}
          />
          {(lines.length > 1 || existing.length > 0) && (
            <button
              type="button"
              onClick={() => onChange(lines.filter((_, j) => j !== i))}
              aria-label={`Remove line ${existing.length + i + 1}`}
              className="rounded p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      ))}
      {existing.length + lines.length < 30 && (
        <button
          type="button"
          onClick={() => onChange([...lines, ""])}
          className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
        >
          <Plus className="h-3.5 w-3.5" />
          Add a line
        </button>
      )}
      <p className={FIELD_HINT}>Progress is how many of these are ticked.</p>
    </fieldset>
  );
}
