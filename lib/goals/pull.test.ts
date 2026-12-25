import { describe, expect, it } from "vitest";
import { buildPullList, isTaken, type PullGoal } from "./pull";

const g = (over: Partial<PullGoal> & { id: string }): PullGoal => ({
  parent_id: null,
  title: over.id,
  status: "active",
  target_date: "2027-06-30",
  next_step: null,
  ...over,
});

describe("buildPullList", () => {
  it("groups each open milestone's next step under its goal", () => {
    const list = buildPullList([
      g({ id: "fund", title: "Emergency fund" }),
      g({ id: "m2", parent_id: "fund", title: "2.5 months", target_date: "2027-04-30", next_step: "Move ₹10k" }),
      g({ id: "m1", parent_id: "fund", title: "1.5 months", target_date: "2027-02-28", next_step: "Open the account" }),
      g({ id: "m3", parent_id: "fund", title: "3 months", next_step: "  " }),
    ]);
    expect(list).toEqual([
      {
        goalId: "fund",
        title: "Emergency fund",
        items: [
          { goalId: "m1", title: "1.5 months", nextStep: "Open the account", targetDate: "2027-02-28", added: false },
          { goalId: "m2", title: "2.5 months", nextStep: "Move ₹10k", targetDate: "2027-04-30", added: false },
        ],
      },
    ]);
  });

  it("leaves out milestones that aren't active, and goals that are closed", () => {
    const list = buildPullList([
      g({ id: "a" }),
      g({ id: "a1", parent_id: "a", status: "done", next_step: "x" }),
      g({ id: "a2", parent_id: "a", status: "paused", next_step: "y" }),
      g({ id: "a3", parent_id: "a", status: "let_go", next_step: "z" }),
      g({ id: "b", status: "done" }),
      g({ id: "b1", parent_id: "b", next_step: "from a finished goal" }),
    ]);
    // b1's goal is finished, so b1 stands on its own.
    expect(list.map((gr) => gr.goalId)).toEqual(["b1"]);
  });

  it("offers a goal's own next step when it has no open milestones", () => {
    const list = buildPullList([
      g({ id: "solo", title: "Read 12 books", next_step: "Pick the next book", target_date: "2027-01-31" }),
      g({ id: "parent", next_step: "Its own step" }),
      g({ id: "kid", parent_id: "parent", next_step: "Kid step" }),
      g({ id: "paused", status: "paused", next_step: "Not now" }),
    ]);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ goalId: "solo", items: [{ goalId: "solo", nextStep: "Pick the next book" }] });
    // A goal with an open milestone offers the milestone, not itself.
    expect(list[1].items.map((i) => i.goalId)).toEqual(["kid"]);
  });

  it("orders goals by end date", () => {
    const list = buildPullList([
      g({ id: "late", target_date: "2028-01-01", next_step: "a" }),
      g({ id: "soon", target_date: "2027-01-01", next_step: "b" }),
    ]);
    expect(list.map((gr) => gr.goalId)).toEqual(["soon", "late"]);
  });

  it("marks items already planned, ignoring case and spaces", () => {
    const goals = [g({ id: "p" }), g({ id: "m", parent_id: "p", next_step: "Call the bank" })];
    const [group] = buildPullList(goals, [{ goalId: "m", name: " call the bank " }]);
    expect(group.items[0].added).toBe(true);
    // The same words on another goal, or on no goal, aren't the same task.
    const [other] = buildPullList(goals, [
      { goalId: "p", name: "Call the bank" },
      { goalId: null, name: "Call the bank" },
    ]);
    expect(other.items[0].added).toBe(false);
  });

  it("copes with rows from before the next_step column", () => {
    expect(buildPullList([{ id: "x", parent_id: null, title: "x", status: "active", target_date: "2027-01-01" }])).toEqual([]);
  });
});

describe("isTaken", () => {
  it("matches on goal and name", () => {
    expect(isTaken({ goalId: "m", nextStep: "Do it" }, [{ goalId: "m", name: "do it" }])).toBe(true);
    expect(isTaken({ goalId: "m", nextStep: "Do it" }, [{ goalId: "n", name: "do it" }])).toBe(false);
  });
});
