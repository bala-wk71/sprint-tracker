import { describe, expect, it } from "vitest";
import { parseMilestone, type MilestoneInput } from "./milestones";

const PARENT = "11111111-1111-4111-8111-111111111111";
const ID = "22222222-2222-4222-8222-222222222222";
const ctx = { parentTargetDate: "2027-06-30", todayIso: "2026-12-24" };

const base = (over: Partial<MilestoneInput> = {}): MilestoneInput => ({
  parentId: PARENT,
  title: "1.5 months cover",
  trackType: "steps",
  targetDate: "2027-02-28",
  nextStep: "",
  weight: 1,
  target: null,
  habit: null,
  steps: ["Savings at ₹1.5 lakh"],
  ...over,
});

const target = { source: "manual", label: "Months of cover", unit: "", start: 0.5, target: 1.5, loan: null };

describe("parseMilestone", () => {
  it("accepts a dated milestone with a measure", () => {
    expect(parseMilestone(base(), ctx)).toMatchObject({ ok: true });
    expect(parseMilestone(base({ trackType: "number", steps: [], target }), ctx)).toMatchObject({ ok: true });
    expect(
      parseMilestone(base({ trackType: "habit", steps: [], habit: { source: "strength", perWeek: 3, floor: 2 } }), ctx)
    ).toMatchObject({ ok: true });
  });

  it("allows the parent's end date itself", () => {
    expect(parseMilestone(base({ targetDate: "2027-06-30" }), ctx).ok).toBe(true);
  });

  it("rejects a date after the parent's end", () => {
    const r = parseMilestone(base({ targetDate: "2027-07-01" }), ctx);
    expect(r).toEqual({ ok: false, error: "A milestone is due by its goal's end date, 30 Jun 2027." });
  });

  it("rejects a date that isn't after today", () => {
    expect(parseMilestone(base({ targetDate: "2026-12-24" }), ctx)).toEqual({ ok: false, error: "Pick a date after today." });
  });

  it("needs a Done when… line for a steps milestone", () => {
    const r = parseMilestone(base({ steps: ["", ""] }), ctx);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/Done when/);
  });

  it("needs a number for a Target", () => {
    expect(parseMilestone(base({ trackType: "number", steps: [] }), ctx).ok).toBe(false);
    expect(parseMilestone(base({ trackType: "number", steps: [], target: { ...target, start: null } }), ctx).ok).toBe(false);
    expect(parseMilestone(base({ trackType: "number", steps: [], target: { ...target, start: 1.5 } }), ctx).ok).toBe(false);
  });

  it("needs the week for a Habit, with a sane minimum", () => {
    expect(parseMilestone(base({ trackType: "habit", steps: [] }), ctx).ok).toBe(false);
    expect(
      parseMilestone(base({ trackType: "habit", steps: [], habit: { source: "strength", perWeek: 2, floor: 3 } }), ctx).ok
    ).toBe(false);
  });

  it("doesn't offer the old feeling type for new milestones", () => {
    expect(parseMilestone(base({ trackType: "feeling", steps: [] }), ctx).ok).toBe(false);
  });

  it("validates the fields themselves", () => {
    expect(parseMilestone(base({ title: "  " }), ctx).ok).toBe(false);
    expect(parseMilestone(base({ weight: 0 }), ctx).ok).toBe(false);
    expect(parseMilestone(base({ weight: 11 }), ctx).ok).toBe(false);
    expect(parseMilestone(base({ nextStep: "x".repeat(201) }), ctx).ok).toBe(false);
    expect(parseMilestone(base({ parentId: "nope" }), ctx).ok).toBe(false);
    expect(parseMilestone(base({ targetDate: "soon" }), ctx).ok).toBe(false);
  });

  describe("when editing", () => {
    const editing = (trackType: string, stepCount = 0) => ({
      ...ctx,
      existing: { trackType, startDate: "2026-11-01", stepCount },
    });

    it("keeps an existing steps milestone valid through its stored steps", () => {
      expect(parseMilestone(base({ id: ID, steps: [] }), editing("steps", 2)).ok).toBe(true);
      expect(parseMilestone(base({ id: ID, steps: [] }), editing("steps", 0)).ok).toBe(false);
    });

    it("goes by the stored type, not the one sent", () => {
      // A Target's number lives on its measure, so an edit doesn't resend it.
      expect(parseMilestone(base({ id: ID, trackType: "steps", steps: [] }), editing("number")).ok).toBe(true);
    });

    it("measures the date from when the milestone started", () => {
      expect(parseMilestone(base({ id: ID, targetDate: "2026-12-01" }), editing("steps", 1)).ok).toBe(true);
      expect(parseMilestone(base({ id: ID, targetDate: "2026-11-01" }), editing("steps", 1)).ok).toBe(false);
    });

    it("still holds the parent's end date", () => {
      expect(parseMilestone(base({ id: ID, targetDate: "2027-08-01" }), editing("steps", 1)).ok).toBe(false);
    });
  });
});
