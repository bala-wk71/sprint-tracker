// "Pull from goals" in sprint setup: the next step of every open milestone,
// grouped under its goal, ready to become a task already linked to it. Pure.

export type PullGoal = {
  id: string;
  parent_id: string | null;
  title: string;
  status: string;
  target_date: string;
  /** Missing before the milestones migration runs. */
  next_step?: string | null;
};

export type PullItem = {
  /** The goal the task will serve: the milestone, or the goal itself. */
  goalId: string;
  /** The milestone's title; the goal's own when it has no milestones. */
  title: string;
  nextStep: string;
  targetDate: string;
  /** Already a task in the sprint being planned. */
  added: boolean;
};

export type PullGroup = { goalId: string; title: string; items: PullItem[] };

const OPEN = new Set(["active", "paused"]);
const CLOSED = new Set(["done", "let_go"]);

const key = (goalId: string, name: string) => `${goalId}\u0000${name.trim().toLowerCase()}`;

/**
 * Groups by the milestone's goal, soonest goal first, soonest milestone first.
 * A goal with no open milestones offers its own next step instead. `taken`
 * lists the tasks already planned, so an item is never added twice.
 */
export function buildPullList(goals: PullGoal[], taken: { goalId: string | null; name: string }[] = []): PullGroup[] {
  const takenKeys = new Set(taken.flatMap((t) => (t.goalId ? [key(t.goalId, t.name)] : [])));
  const byId = new Map(goals.map((g) => [g.id, g]));
  const item = (g: PullGoal): PullItem => {
    const nextStep = (g.next_step ?? "").trim();
    return { goalId: g.id, title: g.title, nextStep, targetDate: g.target_date, added: takenKeys.has(key(g.id, nextStep)) };
  };
  const hasStep = (g: PullGoal) => Boolean((g.next_step ?? "").trim());

  const groups = new Map<string, PullGroup & { targetDate: string }>();
  const group = (parent: PullGoal) => {
    let found = groups.get(parent.id);
    if (!found) {
      found = { goalId: parent.id, title: parent.title, items: [], targetDate: parent.target_date };
      groups.set(parent.id, found);
    }
    return found;
  };

  const openKids = new Set<string>();
  for (const g of goals) {
    if (!g.parent_id || g.status !== "active") continue;
    const parent = byId.get(g.parent_id);
    if (!parent || CLOSED.has(parent.status)) continue;
    openKids.add(parent.id);
    if (hasStep(g)) group(parent).items.push(item(g));
  }

  // A goal not broken down yet can still bring its own next step.
  for (const g of goals) {
    if (g.status !== "active" || openKids.has(g.id) || !hasStep(g)) continue;
    const parent = g.parent_id ? byId.get(g.parent_id) : undefined;
    // A milestone is listed under its goal above; this is only for the goal itself.
    if (parent && OPEN.has(parent.status)) continue;
    group(g).items.push(item(g));
  }

  return [...groups.values()]
    .filter((gr) => gr.items.length > 0)
    .sort((a, b) => a.targetDate.localeCompare(b.targetDate) || a.title.localeCompare(b.title))
    .map(({ goalId, title, items }) => ({
      goalId,
      title,
      items: [...items].sort((a, b) => a.targetDate.localeCompare(b.targetDate) || a.title.localeCompare(b.title)),
    }));
}

/** Whether a planned task already covers this item. */
export function isTaken(item: Pick<PullItem, "goalId" | "nextStep">, taken: { goalId: string | null; name: string }[]): boolean {
  const k = key(item.goalId, item.nextStep);
  return taken.some((t) => t.goalId !== null && key(t.goalId, t.name) === k);
}
