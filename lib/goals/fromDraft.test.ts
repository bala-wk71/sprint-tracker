import { describe, expect, it } from "vitest";
import type { MilestoneDraft } from "@/lib/ai/milestones";
import { draftToMilestoneInput } from "./fromDraft";
import { milestoneProblem, milestoneSchema } from "./milestones";

const PARENT = "11111111-1111-4111-8111-111111111111";
const ctx = { parentTargetDate: "2027-06-30", todayIso: "2026-12-24" };
const base = { title: "Reach 1.5 months", target_date: "2027-02-28", next_step: "Move ₹10k on the 1st", weight: 1 };

function check(d: MilestoneDraft) {
  const parsed = milestoneSchema.parse(draftToMilestoneInput(d, PARENT));
  return { parsed, problem: milestoneProblem(parsed, ctx) };
}

describe("draftToMilestoneInput", () => {
  it("turns a number draft into a valid manual Target", () => {
    const { parsed, problem } = check({ ...base, kind: "number", start_value: 1.1, target_value: 1.5, unit: "months" });
    expect(problem).toBeNull();
    expect(parsed.trackType).toBe("number");
    expect(parsed.target).toMatchObject({ source: "manual", start: 1.1, target: 1.5, unit: "months" });
  });

  it("turns a steps draft into Done when… lines, dropping blanks", () => {
    const { parsed, problem } = check({ ...base, kind: "steps", steps: ["Open account", " ", "Set transfer"] });
    expect(problem).toBeNull();
    expect(parsed.steps).toEqual(["Open account", "Set transfer"]);
  });

  it("turns a habit draft into a ticked habit with a floor one below", () => {
    const { parsed, problem } = check({ ...base, kind: "habit", times_per_week: 3 });
    expect(problem).toBeNull();
    expect(parsed.habit).toEqual({ source: "tick", perWeek: 3, floor: 2 });
  });

  it("keeps the measurable rule: a date after the goal's end is refused", () => {
    const { problem } = check({ ...base, kind: "steps", steps: ["x"], target_date: "2027-07-15" });
    expect(problem).toMatch(/goal's end date/);
  });
});
