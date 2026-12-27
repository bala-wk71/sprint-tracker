import { describe, expect, it } from "vitest";
import {
  APPEND_MAX,
  BODY_MAX,
  addNoteActionItemsInput,
  appendToNoteInput,
  appendedBody,
  createNoteInput,
  getNoteInput,
  isUuid,
  parseActionLines,
  searchNotesInput,
  snippetOf,
} from "./notesInput";
import { average, dayRange, daysLeftInWeek, dueBucket, getRecentDaysInput, getTodosInput } from "./readInput";

describe("notes inputs", () => {
  it("search_notes: everything optional, limit 1-50", () => {
    expect(searchNotesInput.safeParse({}).success).toBe(true);
    expect(searchNotesInput.safeParse({ query: "standup", limit: 50, include_archived: true }).success).toBe(true);
    expect(searchNotesInput.safeParse({ limit: 0 }).success).toBe(false);
    expect(searchNotesInput.safeParse({ limit: 51 }).success).toBe(false);
    expect(searchNotesInput.safeParse({ kind: "folder" }).success).toBe(false);
  });
  it("get_note needs a page reference", () => {
    expect(getNoteInput.safeParse({ page: "Roadmap" }).success).toBe(true);
    expect(getNoteInput.safeParse({ page: "   " }).success).toBe(false);
    expect(getNoteInput.safeParse({}).success).toBe(false);
  });
  it("create_note: title required, body and dates bounded", () => {
    expect(createNoteInput.safeParse({ title: "Plan" }).success).toBe(true);
    expect(createNoteInput.safeParse({ title: "" }).success).toBe(false);
    expect(createNoteInput.safeParse({ title: "x".repeat(201) }).success).toBe(false);
    expect(createNoteInput.safeParse({ title: "x", body: "y".repeat(BODY_MAX + 1) }).success).toBe(false);
    expect(createNoteInput.safeParse({ title: "x", kind: "meeting", meeting_date: "2026-12-27" }).success).toBe(true);
    expect(createNoteInput.safeParse({ title: "x", kind: "meeting", meeting_date: "27/12/2026" }).success).toBe(false);
    expect(createNoteInput.safeParse({ title: "x", kind: "folder" }).success).toBe(false);
  });
  it("create_note has no way to write enhanced_body", () => {
    const parsed = createNoteInput.parse({ title: "x", enhanced_body: "AI text" } as never);
    expect(parsed).not.toHaveProperty("enhanced_body");
  });
  it("append_to_note: non-empty text, bounded", () => {
    expect(appendToNoteInput.safeParse({ page: "p", text: "more" }).success).toBe(true);
    expect(appendToNoteInput.safeParse({ page: "p", text: "" }).success).toBe(false);
    expect(appendToNoteInput.safeParse({ page: "p", text: "a".repeat(APPEND_MAX + 1) }).success).toBe(false);
  });
  it("add_note_action_items needs items or lines", () => {
    expect(addNoteActionItemsInput.safeParse({ page: "p" }).success).toBe(false);
    expect(addNoteActionItemsInput.safeParse({ page: "p", lines: "  \n " }).success).toBe(false);
    expect(addNoteActionItemsInput.safeParse({ page: "p", lines: "- call Ravi" }).success).toBe(true);
    expect(addNoteActionItemsInput.safeParse({ page: "p", items: [{ title: "Ship", due_date: "2026-12-30" }] }).success).toBe(true);
    expect(addNoteActionItemsInput.safeParse({ page: "p", items: [{ title: "Ship", due_date: "soon" }] }).success).toBe(false);
    expect(
      addNoteActionItemsInput.safeParse({ page: "p", items: Array.from({ length: 51 }, (_, i) => ({ title: `t${i}` })) }).success
    ).toBe(false);
  });
  it("isUuid", () => {
    expect(isUuid("3f1e0d2c-1b2a-4c3d-8e9f-0a1b2c3d4e5f")).toBe(true);
    expect(isUuid("Roadmap")).toBe(false);
  });
});

describe("appendedBody", () => {
  it("adds after a blank line without touching what is there", () => {
    expect(appendedBody("# Notes\n- one", "- two")).toBe("# Notes\n- one\n\n- two");
    expect(appendedBody("# Notes\n\n\n", "two\n")).toBe("# Notes\n\ntwo");
    expect(appendedBody("", "first")).toBe("first");
  });
});

describe("parseActionLines", () => {
  it("strips bullets and boxes, drops blanks and repeats", () => {
    expect(parseActionLines("- [ ] Call Ravi\n* Send deck\n\n1. Book room\n- [x] call ravi\n[ ] Plain")).toEqual([
      "Call Ravi",
      "Send deck",
      "Book room",
      "Plain",
    ]);
  });
});

describe("snippetOf", () => {
  const body = `${"intro ".repeat(60)}the budget review moved to Friday ${"outro ".repeat(60)}`;
  it("centres on the first query word found", () => {
    const s = snippetOf(body, "budget");
    expect(s).toContain("budget review");
    expect(s.startsWith("…")).toBe(true);
    expect(s.length).toBeLessThanOrEqual(163);
  });
  it("falls back to the start, and returns short bodies whole", () => {
    expect(snippetOf(body, "nothing").startsWith("intro")).toBe(true);
    expect(snippetOf("short  note\nhere", undefined)).toBe("short note here");
  });
});

describe("read inputs", () => {
  it("get_recent_days: 1-31 days", () => {
    expect(getRecentDaysInput.safeParse({}).success).toBe(true);
    expect(getRecentDaysInput.safeParse({ days: 31 }).success).toBe(true);
    expect(getRecentDaysInput.safeParse({ days: 0 }).success).toBe(false);
    expect(getRecentDaysInput.safeParse({ days: 32 }).success).toBe(false);
    expect(getRecentDaysInput.safeParse({ end_date: "yesterday" }).success).toBe(false);
  });
  it("get_todos: limit 1-200", () => {
    expect(getTodosInput.safeParse({ limit: 200 }).success).toBe(true);
    expect(getTodosInput.safeParse({ limit: 201 }).success).toBe(false);
  });
  it("dueBucket", () => {
    expect(dueBucket(null, "2026-12-27")).toBe("no_date");
    expect(dueBucket("2026-12-26", "2026-12-27")).toBe("overdue");
    expect(dueBucket("2026-12-27", "2026-12-27")).toBe("today");
    expect(dueBucket("2027-01-02", "2026-12-27")).toBe("upcoming");
  });
  it("dayRange counts the end day", () => {
    expect(dayRange("2026-12-27", 7)).toEqual({ from: "2026-12-21", to: "2026-12-27" });
    expect(dayRange("2026-12-27", 1)).toEqual({ from: "2026-12-27", to: "2026-12-27" });
    expect(dayRange("2027-01-02", 5)).toEqual({ from: "2026-12-29", to: "2027-01-02" });
  });
  it("average ignores gaps", () => {
    expect(average([7, null, 8, undefined])).toBe(7.5);
    expect(average([])).toBeNull();
  });
  it("daysLeftInWeek counts today", () => {
    expect(daysLeftInWeek("2026-12-21", "2026-12-21")).toBe(7);
    expect(daysLeftInWeek("2026-12-21", "2026-12-27")).toBe(1);
    expect(daysLeftInWeek("2026-12-21", "2026-12-28")).toBe(0);
  });
});
