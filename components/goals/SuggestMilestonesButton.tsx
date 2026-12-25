"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Loader2, Sparkles, X } from "lucide-react";
import type { MilestoneDraft } from "@/lib/ai/milestones";
import { MilestoneDraftRow, draftProblem } from "./MilestoneDraftRow";

type Row = { draft: MilestoneDraft; include: boolean };

/** Tidies an edited draft: only its own measure's fields, no blank list items. */
function cleaned(d: MilestoneDraft): MilestoneDraft {
  const base = {
    title: d.title.trim(),
    kind: d.kind,
    target_date: d.target_date,
    next_step: d.next_step.trim(),
    weight: d.weight,
    ...(d.why ? { why: d.why } : {}),
  };
  if (d.kind === "number")
    return { ...base, start_value: d.start_value, target_value: d.target_value, unit: d.unit?.trim() || undefined };
  if (d.kind === "steps") return { ...base, steps: (d.steps ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 5) };
  return { ...base, times_per_week: d.times_per_week };
}

/**
 * Asks the coach for 3–5 milestones and lets the person edit and pick them.
 * It saves nothing itself: `onAccept` gets the kept drafts.
 */
export function SuggestMilestonesButton({
  goalId,
  maxDate,
  onAccept,
}: {
  goalId: string;
  /** The goal's end date (YYYY-MM-DD): edited dates can't go past it. */
  maxDate?: string;
  onAccept: (drafts: MilestoneDraft[]) => Promise<void> | void;
}) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const todayIso = format(new Date(), "yyyy-MM-dd");

  const ask = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/milestones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goalId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "The coach couldn't suggest milestones.");
        return;
      }
      setRows((data.drafts as MilestoneDraft[]).map((draft) => ({ draft, include: true })));
    } catch {
      setError("Could not reach the coach. Try again in a moment.");
    } finally {
      setLoading(false);
    }
  };

  const update = (i: number, patch: Partial<Row>) =>
    setRows((rs) => rs && rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  const selected = (rows ?? []).filter((r) => r.include);
  const blocked = selected.some((r) => draftProblem(r.draft, maxDate));

  const accept = async () => {
    setSaving(true);
    setError(null);
    try {
      await onAccept(selected.map((r) => cleaned(r.draft)));
      setRows(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't add the milestones. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      {!rows && (
        <button
          type="button"
          onClick={ask}
          disabled={loading}
          className="flex items-center gap-2 rounded-md border border-border bg-card px-3 py-1.5 text-sm font-medium text-foreground hover:bg-accent disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-primary" />}
          {loading ? "Thinking…" : "Suggest milestones"}
        </button>
      )}

      {error && (
        <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>
      )}

      {rows && (
        <section className="space-y-3 rounded-xl border border-border bg-card p-3 sm:p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Suggested milestones</h3>
              <p className="text-xs text-muted-foreground">Edit or untick any of them. Nothing is saved until you add them.</p>
            </div>
            <button type="button" onClick={() => setRows(null)} aria-label="Close" className="rounded p-1 text-muted-foreground hover:bg-accent">
              <X className="h-4 w-4" />
            </button>
          </div>

          {rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              The coach had nothing new to suggest. This goal may already be broken down well.
            </p>
          ) : (
            <ul className="space-y-2">
              {rows.map((r, i) => (
                <MilestoneDraftRow
                  key={i}
                  draft={r.draft}
                  include={r.include}
                  todayIso={todayIso}
                  maxIso={maxDate}
                  onChange={(draft) => update(i, { draft })}
                  onToggle={(include) => update(i, { include })}
                />
              ))}
            </ul>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button type="button" onClick={ask} disabled={loading || saving} className="rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-accent disabled:opacity-50">
              {loading ? "Thinking…" : "Try again"}
            </button>
            {rows.length > 0 && (
              <button
                type="button"
                onClick={accept}
                disabled={saving || selected.length === 0 || blocked}
                className="rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                {saving ? "Adding…" : `Add selected (${selected.length})`}
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
