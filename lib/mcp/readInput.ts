// Inputs and small pure helpers for the read tools, testable on their own.

import { z } from "zod";
import { addDaysIso } from "@/lib/week";

export const getRecentDaysInput = z.object({
  days: z.number().int().min(1).max(31).optional().describe("How many days back, including today. Default 7."),
  end_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .describe("Last day to include, YYYY-MM-DD. Default today."),
});

export const getTodosInput = z.object({
  section: z.string().trim().min(1).max(200).optional().describe("Only this todo section (partial name is fine)"),
  limit: z.number().int().min(1).max(200).optional().describe("Most to return, default 100"),
});

export type DueBucket = "overdue" | "today" | "upcoming" | "no_date";

export function dueBucket(due: string | null, todayIso: string): DueBucket {
  if (!due) return "no_date";
  if (due < todayIso) return "overdue";
  if (due === todayIso) return "today";
  return "upcoming";
}

/** The first and last day of the `days` days ending on `endIso`. */
export function dayRange(endIso: string, days: number): { from: string; to: string } {
  return { from: addDaysIso(endIso, -(Math.max(1, days) - 1)), to: endIso };
}

/** Mean of the numbers given, rounded to one place; null with none. */
export function average(values: (number | null | undefined)[]): number | null {
  const nums = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  if (nums.length === 0) return null;
  return Math.round((nums.reduce((s, n) => s + n, 0) / nums.length) * 10) / 10;
}

/** Days from today to the week's last day, counting today. */
export function daysLeftInWeek(weekStart: string, todayIso: string): number {
  const end = addDaysIso(weekStart, 6);
  if (todayIso > end) return 0;
  if (todayIso < weekStart) return 7;
  return Math.round((Date.parse(end) - Date.parse(todayIso)) / 86_400_000) + 1;
}
