import { z } from "zod";
import { nowLocal } from "@/lib/dates";

/** What every tool returns: one text block, flagged when it failed. */
export type ToolResult = {
  content: { type: "text"; text: string }[];
  isError?: boolean;
};

export function ok(text: string, data?: unknown): ToolResult {
  return {
    content: [
      { type: "text", text: data === undefined ? text : `${text}\n${JSON.stringify(data, null, 2)}` },
    ],
  };
}

export function fail(text: string): ToolResult {
  return { content: [{ type: "text", text }], isError: true };
}

/** The app's Server Actions answer `{ ok, error }`; turn that into a tool result. */
export function fromAction(
  result: { ok: true; xp?: number } | { ok: false; error: string },
  success: string
): ToolResult {
  if (!result.ok) return fail(result.error);
  const xp = result.xp ? ` (+${result.xp} XP)` : "";
  return ok(`${success}${xp}`);
}

export const dateArg = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Day in YYYY-MM-DD. Leave out for today in the user's timezone.");

/** The given day, or today in the user's timezone. */
export async function dayOrToday(date: string | undefined): Promise<string> {
  return date ?? (await nowLocal()).todayIso;
}

/** Case-insensitive match on a name: exact first, then a single partial match. */
export function matchByName<T>(
  items: T[],
  query: string,
  nameOf: (item: T) => string
): { match: T } | { error: string } {
  const q = query.trim().toLowerCase();
  const exact = items.filter((i) => nameOf(i).toLowerCase() === q);
  if (exact.length === 1) return { match: exact[0] };
  const partial = items.filter((i) => nameOf(i).toLowerCase().includes(q));
  if (partial.length === 1) return { match: partial[0] };
  const names = items.map(nameOf);
  if (partial.length > 1)
    return { error: `"${query}" matches several: ${partial.map(nameOf).join(", ")}. Be more specific.` };
  return {
    error: names.length
      ? `Nothing called "${query}". Options: ${names.join(", ")}.`
      : `Nothing called "${query}", and there is nothing to choose from.`,
  };
}
