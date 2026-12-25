import { beforeEach, describe, expect, it, vi } from "vitest";

const generateResponse = vi.fn();
vi.mock("./gemini", () => ({ generateResponse: (...args: unknown[]) => generateResponse(...args) }));

import { buildMilestonePrompt, parseMilestoneDrafts, suggestMilestones, type MilestoneGoal } from "./milestones";

const TODAY = "2026-12-24";
const GOAL: MilestoneGoal = {
  title: "Emergency fund of 3 months",
  why: "Sleep well if work stops",
  startDate: "2026-10-01",
  targetDate: "2027-06-30",
  trackType: "number",
  startValue: 0.5,
  targetValue: 3,
  currentValue: 1.1,
  unit: "months",
};

const item = (over: Record<string, unknown> = {}) => ({
  title: "Reach 1.5 months",
  kind: "number",
  target_date: "2027-02-28",
  start_value: 1.1,
  target_value: 1.5,
  unit: "months",
  next_step: "Set up an auto-transfer on payday",
  weight: 1,
  ...over,
});

const parse = (value: unknown, existing: string[] = []) =>
  parseMilestoneDrafts(typeof value === "string" ? value : JSON.stringify(value), GOAL, TODAY, existing);

describe("parseMilestoneDrafts", () => {
  it("reads valid JSON", () => {
    const { drafts, dropped } = parse({
      milestones: [
        item(),
        item({ title: "Fund in its own account", kind: "steps", steps: ["Open account", "Move savings"], target_date: "2027-01-15" }),
        item({ title: "Save every week", kind: "habit", times_per_week: 1, target_date: "2027-03-31" }),
      ],
    });
    expect(dropped).toEqual([]);
    expect(drafts.map((d) => d.kind)).toEqual(["steps", "number", "habit"]);
    expect(drafts[1]).toMatchObject({ start_value: 1.1, target_value: 1.5, unit: "months", weight: 1 });
    expect(drafts[0].steps).toEqual(["Open account", "Move savings"]);
    expect(drafts[0].target_value).toBeUndefined();
    expect(drafts[2].times_per_week).toBe(1);
  });

  it("reads a bare array", () => {
    expect(parse([item()]).drafts).toHaveLength(1);
  });

  it("reads JSON inside a code fence", () => {
    const text = "```json\n" + JSON.stringify({ milestones: [item()] }) + "\n```";
    expect(parse(text).drafts).toHaveLength(1);
  });

  it("reads JSON with prose around it", () => {
    const text = `Here are your milestones:\n${JSON.stringify({ milestones: [item(), item({ title: "Two months" })] })}\nGood luck!`;
    expect(parse(text).drafts.map((d) => d.title)).toEqual(["Reach 1.5 months", "Two months"]);
  });

  it("throws when there is no JSON at all", () => {
    expect(() => parse("Sorry, I can't help with that.")).toThrow();
  });

  it("drops unknown kinds and items with no measure", () => {
    const { drafts, dropped } = parse({
      milestones: [
        item({ title: "Feel richer", kind: "feeling" }),
        item({ title: "No number", target_value: null }),
        item({ title: "No list", kind: "steps", steps: [] }),
        item({ title: "No count", kind: "habit", times_per_week: undefined }),
        item({ title: "Keeper" }),
      ],
    });
    expect(drafts.map((d) => d.title)).toEqual(["Keeper"]);
    expect(dropped.map((d) => d.title)).toEqual(["Feel richer", "No number", "No list", "No count"]);
  });

  it("drops items with no title or date", () => {
    const { drafts, dropped } = parse({ milestones: [item({ title: "  " }), item({ target_date: "soon" }), "text"] });
    expect(drafts).toEqual([]);
    expect(dropped).toHaveLength(3);
  });

  it("clamps dates into today to the goal's end", () => {
    const { drafts } = parse({
      milestones: [item({ title: "Past", target_date: "2026-01-01" }), item({ title: "Late", target_date: "2028-01-01" })],
    });
    expect(drafts.map((d) => [d.title, d.target_date])).toEqual([
      ["Past", TODAY],
      ["Late", "2027-06-30"],
    ]);
  });

  it("caps at five, keeping the earliest", () => {
    const months = ["01", "02", "03", "04", "05", "06", "06"];
    const { drafts, dropped } = parse({
      milestones: months.map((m, i) => item({ title: `M${i}`, target_date: `2027-${m}-${10 + i}` })).reverse(),
    });
    expect(drafts.map((d) => d.title)).toEqual(["M0", "M1", "M2", "M3", "M4"]);
    expect(dropped.map((d) => d.reason)).toEqual(["more than five", "more than five"]);
  });

  it("drops repeats of existing milestones and of each other", () => {
    const { drafts, dropped } = parse({ milestones: [item(), item({ title: "reach 1.5 MONTHS" }), item({ title: "Open account" })] }, [
      "Open account",
    ]);
    expect(drafts).toHaveLength(1);
    expect(dropped.map((d) => d.reason)).toEqual(["already a milestone", "already a milestone"]);
  });

  it("repairs numbers, step lists, habit counts and weights", () => {
    const { drafts } = parse({
      milestones: [
        item({ target_value: "2,000", start_value: null, weight: 0 }),
        item({ title: "List", kind: "Steps", steps: ["a", "", "b", "c", "d", "e", "f"] }),
        item({ title: "Often", kind: "habit", times_per_week: 30 }),
        item({ title: "Long", next_step: "x".repeat(300), weight: 50 }),
      ],
    });
    const byTitle = Object.fromEntries(drafts.map((d) => [d.title, d]));
    expect(byTitle["Reach 1.5 months"]).toMatchObject({ target_value: 2000, weight: 1 });
    expect(byTitle["Reach 1.5 months"].start_value).toBeUndefined();
    expect(byTitle.List.steps).toEqual(["a", "b", "c", "d", "e"]);
    expect(byTitle.Often.times_per_week).toBe(14);
    expect(byTitle.Long.next_step).toHaveLength(200);
    expect(byTitle.Long.weight).toBe(10);
  });
});

describe("buildMilestonePrompt", () => {
  const prompt = buildMilestonePrompt(GOAL, {
    today: TODAY,
    existing: [{ title: "Open a savings account", targetDate: "2027-01-31", trackType: "steps", status: "active" }],
  });

  it("includes the goal, its dates and numbers", () => {
    expect(prompt).toContain("Emergency fund of 3 months");
    expect(prompt).toContain("2026-10-01");
    expect(prompt).toContain("2027-06-30");
    expect(prompt).toContain(`Today is ${TODAY}`);
    expect(prompt).toContain("now 1.1 months");
    expect(prompt).toContain("finish line 3 months");
  });

  it("lists existing milestones and asks for JSON", () => {
    expect(prompt).toContain("Open a savings account (by 2027-01-31");
    expect(prompt).toMatch(/3 to 5/);
    expect(prompt).toMatch(/Return JSON only/);
  });

  it("says when there are none", () => {
    expect(buildMilestonePrompt(GOAL, { today: TODAY, existing: [] })).toContain("None yet.");
  });
});

/** A tiny stand-in for the Supabase query builder: every chain resolves to its table's answer. */
function fakeSupabase(goal: unknown, children: unknown[]) {
  const chain = (result: unknown) => {
    const c: Record<string, unknown> = {};
    for (const m of ["select", "eq", "neq", "order"]) c[m] = () => c;
    c.maybeSingle = () => Promise.resolve({ data: goal });
    c.then = (res: (v: unknown) => unknown) => Promise.resolve(result).then(res);
    return c;
  };
  let calls = 0;
  return { from: () => chain(calls++ === 0 ? { data: goal } : { data: children }) } as never;
}

const ROW = {
  id: "g1",
  parent_id: null,
  title: GOAL.title,
  why: GOAL.why,
  start_date: GOAL.startDate,
  target_date: GOAL.targetDate,
  track_type: "number",
  start_value: 0.5,
  target_value: 3,
  current_value: 1.1,
  unit: "months",
};

describe("suggestMilestones", () => {
  beforeEach(() => generateResponse.mockReset());

  it("returns parsed drafts", async () => {
    generateResponse.mockResolvedValue(JSON.stringify({ milestones: [item(), item({ title: "Existing one" })] }));
    const res = await suggestMilestones(
      fakeSupabase(ROW, [{ title: "Existing one", target_date: "2027-01-31", track_type: "steps", status: "active" }]),
      "u1",
      "g1",
      TODAY
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.drafts.map((d) => d.title)).toEqual(["Reach 1.5 months"]);
      expect(res.dropped).toEqual([{ title: "Existing one", reason: "already a milestone" }]);
    }
    expect(generateResponse.mock.calls[0][0]).toContain("Existing one (by 2027-01-31");
  });

  it("reports a missing goal without calling the AI", async () => {
    const res = await suggestMilestones(fakeSupabase(null, []), "u1", "g1", TODAY);
    expect(res).toMatchObject({ ok: false, error: { code: "not_found" } });
    expect(generateResponse).not.toHaveBeenCalled();
  });

  it("refuses milestones of milestones and ended goals", async () => {
    expect(await suggestMilestones(fakeSupabase({ ...ROW, parent_id: "p" }, []), "u1", "g1", TODAY)).toMatchObject({
      error: { code: "is_milestone" },
    });
    expect(await suggestMilestones(fakeSupabase({ ...ROW, target_date: "2026-12-01" }, []), "u1", "g1", TODAY)).toMatchObject({
      error: { code: "goal_ended" },
    });
  });

  it("turns AI and parse failures into typed errors", async () => {
    generateResponse.mockRejectedValueOnce(new Error("The AI is over its rate limit. Try again in a minute."));
    expect(await suggestMilestones(fakeSupabase(ROW, []), "u1", "g1", TODAY)).toEqual({
      ok: false,
      error: { code: "ai_failed", message: "The AI is over its rate limit. Try again in a minute." },
    });
    generateResponse.mockResolvedValueOnce("not json");
    expect(await suggestMilestones(fakeSupabase(ROW, []), "u1", "g1", TODAY)).toMatchObject({ error: { code: "unreadable" } });
  });
});
