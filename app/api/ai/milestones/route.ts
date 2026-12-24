import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { suggestMilestones, type SuggestErrorCode } from "@/lib/ai/milestones";
import { todayIsoLocal } from "@/lib/dates";

const bodySchema = z.object({ goalId: z.string().uuid() });

/**
 * A short per-person gap between asks, so a double click or an impatient
 * retry doesn't spend two requests of the free daily allowance. Per warm
 * instance only, which is enough for that.
 */
const GAP_MS = 15_000;
const lastAsk = new Map<string, number>();

const STATUS: Record<SuggestErrorCode, number> = {
  not_found: 404,
  is_milestone: 400,
  goal_ended: 400,
  ai_failed: 503,
  unreadable: 502,
};

/**
 * "Suggest milestones" for one goal. Runs as the signed-in user under RLS and
 * only returns drafts: the milestone list saves what the person keeps.
 */
export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Pick a goal first." }, { status: 400 });

  const now = Date.now();
  if (now - (lastAsk.get(user.id) ?? 0) < GAP_MS) {
    return NextResponse.json({ error: "Give it a few seconds before asking again." }, { status: 429 });
  }
  lastAsk.set(user.id, now);

  const result = await suggestMilestones(supabase, user.id, parsed.data.goalId, await todayIsoLocal());
  if (!result.ok) return NextResponse.json({ error: result.error.message }, { status: STATUS[result.error.code] });
  return NextResponse.json({ drafts: result.drafts });
}
