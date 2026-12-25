import { describe, expect, it } from "vitest";
import {
  childProgress,
  expectedByDate,
  milestonePace,
  ownProgress,
  paceOf,
  rollup,
  rollupLine,
  rollupTree,
  weightOf,
  type RollupChild,
} from "./rollup";

const child = (over: Partial<RollupChild> = {}): RollupChild => ({
  id: over.id ?? "c",
  status: "active",
  weight: 1,
  start_date: "2026-01-01",
  target_date: "2026-12-31",
  progress: 0,
  ...over,
});

describe("childProgress", () => {
  it("counts a done milestone in full whatever it measured", () => {
    expect(childProgress({ status: "done", progress: 0.2 })).toBe(1);
    expect(childProgress({ status: "done", progress: null })).toBe(1);
  });
  it("counts nothing measured as not started, and clamps", () => {
    expect(childProgress({ status: "active", progress: null })).toBe(0);
    expect(childProgress({ status: "active", progress: 1.4 })).toBe(1);
    expect(childProgress({ status: "active", progress: -0.2 })).toBe(0);
  });
});

describe("weightOf", () => {
  it("falls back to 1 when the column is missing or bad", () => {
    expect(weightOf(undefined)).toBe(1);
    expect(weightOf(null)).toBe(1);
    expect(weightOf(0)).toBe(1);
    expect(weightOf(-2)).toBe(1);
    expect(weightOf(3)).toBe(3);
  });
});

describe("rollup", () => {
  const today = "2026-07-01";

  it("is null with no milestones, or only ones let go", () => {
    expect(rollup([], today)).toBeNull();
    expect(rollup([child({ status: "let_go" })], today)).toBeNull();
  });

  it("averages equal weights", () => {
    const r = rollup(
      [child({ status: "done" }), child({ progress: 0.5 }), child({ progress: 0 }), child({ progress: null })],
      today
    )!;
    expect(r.progress).toBeCloseTo(1.5 / 4);
    expect(r.done).toBe(1);
    expect(r.total).toBe(4);
    expect(rollupLine(r)).toBe("1 of 4 milestones done");
  });

  it("weights each milestone", () => {
    const r = rollup([child({ status: "done", weight: 3 }), child({ progress: 0, weight: 1 })], today)!;
    expect(r.progress).toBeCloseTo(0.75);
  });

  it("leaves let-go milestones out of both sides", () => {
    const r = rollup([child({ status: "done" }), child({ status: "let_go", progress: 0 })], today)!;
    expect(r.progress).toBe(1);
    expect(r.total).toBe(1);
  });

  it("expects progress from each milestone's own date", () => {
    // One due already (expected 1), one due at year end (about half way).
    const r = rollup(
      [
        child({ start_date: "2026-01-01", target_date: "2026-03-31", progress: 0 }),
        child({ start_date: "2026-01-01", target_date: "2026-12-31", progress: 0 }),
      ],
      today
    )!;
    expect(r.expected).toBeGreaterThan(0.7);
    expect(r.expected).toBeLessThan(0.8);
    expect(r.pace).toBe("behind");
  });

  it("says no data when nothing is measured yet", () => {
    expect(rollup([child({ progress: null }), child({ progress: null })], today)!.pace).toBe("no_data");
  });

  it("reads ahead when done before the dates", () => {
    expect(rollup([child({ status: "done" }), child({ status: "done" })], "2026-02-01")!.pace).toBe("ahead");
  });
});

describe("expectedByDate", () => {
  it("runs linearly from start to target", () => {
    expect(expectedByDate("2026-01-01", "2026-01-11", "2025-12-25")).toBe(0);
    expect(expectedByDate("2026-01-01", "2026-01-11", "2026-01-06")).toBeCloseTo(0.5);
    expect(expectedByDate("2026-01-01", "2026-01-11", "2026-01-11")).toBe(1);
    expect(expectedByDate("2026-01-01", "2026-01-11", "2026-02-01")).toBe(1);
  });
  it("handles a milestone that starts and ends the same day", () => {
    expect(expectedByDate("2026-01-05", "2026-01-05", "2026-01-04")).toBe(0);
  });
});

describe("paceOf", () => {
  it("reads ahead, on track and behind around the expected line", () => {
    expect(paceOf(0.7, 0.5)).toBe("ahead");
    expect(paceOf(0.55, 0.5)).toBe("on_track");
    expect(paceOf(0.42, 0.5)).toBe("on_track");
    expect(paceOf(0.3, 0.5)).toBe("behind");
    expect(paceOf(null, 0.5)).toBe("no_data");
  });
  it("is behind once overdue and not finished", () => {
    expect(paceOf(0.95, 1, { overdue: true })).toBe("behind");
    expect(paceOf(1, 1, { overdue: true })).toBe("on_track");
  });
});

describe("milestonePace", () => {
  it("is on track when done and no data when let go", () => {
    expect(milestonePace(child({ status: "done" }), "2026-07-01")).toBe("on_track");
    expect(milestonePace(child({ status: "let_go" }), "2026-07-01")).toBe("no_data");
  });
  it("is behind when its date has passed", () => {
    expect(milestonePace(child({ target_date: "2026-06-01", progress: 0.9 }), "2026-07-01")).toBe("behind");
  });
});

describe("ownProgress", () => {
  const base = { start_value: null, target_value: null, current_value: null };
  it("prefers the typed read of a Target or Habit", () => {
    expect(ownProgress({ ...base, track_type: "number" }, { typedPct: 0.4 })).toBe(0.4);
    expect(ownProgress({ ...base, track_type: "habit" }, { typedPct: 0.25 })).toBe(0.25);
  });
  it("has no progress for a habit without its read", () => {
    expect(ownProgress({ ...base, track_type: "habit" })).toBeNull();
  });
  it("counts steps done of total", () => {
    expect(ownProgress({ ...base, track_type: "steps" }, { stepsDone: 1, stepsTotal: 4 })).toBe(0.25);
  });
  it("reads a number from start to target in either direction", () => {
    expect(ownProgress({ track_type: "number", start_value: 90, target_value: 80, current_value: 85 })).toBeCloseTo(0.5);
  });
});

describe("rollupTree", () => {
  const goals = [
    { id: "g", parent_id: null, status: "active", start_date: "2026-01-01", target_date: "2026-12-31" },
    { id: "a", parent_id: "g", status: "done", start_date: "2026-01-01", target_date: "2026-03-31" },
    { id: "b", parent_id: "g", status: "active", start_date: "2026-01-01", target_date: "2026-12-31" },
    { id: "b1", parent_id: "b", status: "done", start_date: "2026-01-01", target_date: "2026-06-30" },
    { id: "b2", parent_id: "b", status: "active", start_date: "2026-01-01", target_date: "2026-12-31" },
    { id: "solo", parent_id: null, status: "active", start_date: "2026-01-01", target_date: "2026-12-31" },
  ];
  const own = (id: string) => (id === "b" ? 0.9 : id === "b2" ? 0 : null);

  it("rolls up every goal with milestones, nested ones first", () => {
    const tree = rollupTree(goals, own, "2026-07-01");
    expect(tree.get("b")!.progress).toBeCloseTo(0.5);
    // b counts with its roll-up (0.5), not its own 0.9.
    expect(tree.get("g")!.progress).toBeCloseTo(0.75);
    expect(tree.has("solo")).toBe(false);
  });

  it("survives a loop in the data", () => {
    const loop = [
      { id: "x", parent_id: "y", status: "active", start_date: "2026-01-01", target_date: "2026-12-31" },
      { id: "y", parent_id: "x", status: "active", start_date: "2026-01-01", target_date: "2026-12-31" },
    ];
    expect(() => rollupTree(loop, () => 0.5, "2026-07-01")).not.toThrow();
  });
});
