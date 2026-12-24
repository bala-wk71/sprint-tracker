"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { setNextStep } from "@/app/(app)/goals/milestone-actions";
import { NEXT_STEP_MAX } from "@/lib/goals/milestones";

/** The milestone's next step, edited where it's shown. Saves on Enter or when you leave the field. */
export function NextStepEditor({ goalId, value, readOnly }: { goalId: string; value: string; readOnly?: boolean }) {
  const router = useRouter();
  const [text, setText] = useState(value);
  const [saved, setSaved] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (readOnly) {
    return value ? (
      <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <ArrowRight className="h-3 w-3 shrink-0" aria-hidden />
        <span className="truncate">{value}</span>
      </p>
    ) : null;
  }

  const save = () => {
    const clean = text.trim();
    if (clean === saved) return;
    startTransition(async () => {
      const result = await setNextStep(goalId, clean);
      if (!result.ok) return setError(result.error);
      setError(null);
      setSaved(clean);
      router.refresh();
    });
  };

  return (
    <div className="min-w-0">
      <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <ArrowRight className="h-3 w-3 shrink-0" aria-hidden />
        <label htmlFor={`next_step_${goalId}`} className="shrink-0">
          Next step
        </label>
        <input
          id={`next_step_${goalId}`}
          value={text}
          maxLength={NEXT_STEP_MAX}
          disabled={pending}
          onChange={(e) => setText(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") setText(saved);
          }}
          placeholder="What's the next thing to do?"
          className="h-7 min-w-0 flex-1 rounded border border-transparent bg-transparent px-1.5 text-base text-foreground placeholder:text-muted-foreground/70 hover:border-border focus:border-border focus:outline-none focus:ring-1 focus:ring-primary sm:text-xs"
        />
      </div>
      {error && <p className="mt-1 text-xs text-destructive">{error}</p>}
    </div>
  );
}
