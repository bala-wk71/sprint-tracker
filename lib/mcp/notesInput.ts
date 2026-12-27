// Inputs and text helpers for the notes tools, kept free of Supabase and
// Server Actions so they can be tested on their own. The limits match the
// notes Server Actions (createPage, updatePage, addActionItems), which check
// them again.

import { z } from "zod";

export const TITLE_MAX = 200;
export const BODY_MAX = 200_000;
export const ATTENDEES_MAX = 1000;
export const APPEND_MAX = 20_000;
export const ACTION_TITLE_MAX = 500;
export const ACTION_ITEMS_MAX = 50;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");

const pageRef = z
  .string()
  .trim()
  .min(1)
  .max(TITLE_MAX)
  .describe("The page's id, or its title (partial is fine if only one page matches)");

export const searchNotesInput = z.object({
  query: z
    .string()
    .trim()
    .max(200)
    .optional()
    .describe("Words to search titles and bodies for. Leave out to list the most recently changed pages."),
  kind: z.enum(["page", "meeting", "series"]).optional(),
  include_archived: z.boolean().optional().describe("Also search archived pages. Off by default."),
  limit: z.number().int().min(1).max(50).optional().describe("How many to return, default 10"),
});

export const getNoteInput = z.object({ page: pageRef });

export const createNoteInput = z.object({
  title: z.string().trim().min(1).max(TITLE_MAX),
  body: z.string().max(BODY_MAX).optional().describe("Markdown"),
  parent: pageRef.optional().describe("Page to file it under, by id or title. Leave out for the top level."),
  kind: z
    .enum(["page", "meeting", "series"])
    .optional()
    .describe("page (default), meeting (one sitting, a leaf) or series (holds dated meetings)"),
  meeting_date: isoDate.optional().describe("Meetings only. Defaults to today in the user's timezone."),
  attendees: z.string().trim().max(ATTENDEES_MAX).optional().describe("Meetings only, e.g. \"Asha, Ravi\""),
});

export const appendToNoteInput = z.object({
  page: pageRef,
  text: z.string().min(1).max(APPEND_MAX).describe("Markdown to add to the end of the page's notes"),
});

export const addNoteActionItemsInput = z
  .object({
    page: pageRef,
    items: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(ACTION_TITLE_MAX),
          due_date: isoDate.optional(),
        })
      )
      .max(ACTION_ITEMS_MAX)
      .optional(),
    lines: z
      .string()
      .max(APPEND_MAX)
      .optional()
      .describe("One to-do per line; bullets and [ ] boxes are stripped"),
  })
  .refine((a) => (a.items?.length ?? 0) > 0 || (a.lines ?? "").trim().length > 0, {
    message: "Give items or lines",
  });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (s: string) => UUID_RE.test(s);

/** The page's body with `text` added after a blank line. */
export function appendedBody(existing: string, text: string): string {
  const addition = text.replace(/^\s*\n/, "").replace(/\s+$/, "");
  const base = existing.replace(/\s+$/, "");
  return base ? `${base}\n\n${addition}` : addition;
}

/** "- [ ] Call Ravi" → "Call Ravi". Blank lines and duplicates dropped. */
export function parseActionLines(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw
      .replace(/^\s*(?:[-*+•]|\d+[.)])\s+/, "")
      .replace(/^\[[ xX]?\]\s*/, "")
      .trim()
      .slice(0, ACTION_TITLE_MAX);
    if (!line) continue;
    const key = line.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(line);
  }
  return out;
}

/** About `length` characters of `body` around the first word of `query` found in it. */
export function snippetOf(body: string, query: string | undefined, length = 160): string {
  const flat = body.replace(/\s+/g, " ").trim();
  if (flat.length <= length) return flat;
  const words = (query ?? "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length > 1);
  const lower = flat.toLowerCase();
  let at = -1;
  for (const w of words) {
    const i = lower.indexOf(w);
    if (i !== -1 && (at === -1 || i < at)) at = i;
  }
  if (at === -1) return `${flat.slice(0, length).trimEnd()}…`;
  const start = Math.max(0, at - Math.floor(length / 3));
  const end = Math.min(flat.length, start + length);
  return `${start > 0 ? "…" : ""}${flat.slice(start, end).trim()}${end < flat.length ? "…" : ""}`;
}
