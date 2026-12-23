import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getUser } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { loadKissBank, loveRole, seedKissBank } from "@/lib/love";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("claim") }),
  z.object({
    action: z.literal("wish"),
    slot: z.number().int().min(1).max(3),
    text: z.string().trim().min(1).max(500),
  }),
]);

// Only the recipient can claim kisses or use wishes. The check is on the
// verified session's email; the client never decides who she is.
export async function POST(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (loveRole(user.email) !== "recipient") {
    return NextResponse.json({ error: "Not your bank" }, { status: 403 });
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  await seedKissBank(user.id);
  const db = createServiceClient();

  if (parsed.data.action === "claim") {
    const state = await loadKissBank(user.id);
    if (state.balance <= 0) {
      return NextResponse.json({ error: "The bank is empty. Ask Bala for a top-up." }, { status: 409 });
    }
    const { error } = await db.from("kiss_ledger").insert({
      recipient_id: user.id,
      kind: "claim",
      amount: -1,
      note: "Claimed a kiss",
    });
    if (error) return NextResponse.json({ error: "Could not claim" }, { status: 500 });
  } else {
    const { slot, text } = parsed.data;
    // One statement does the checks: still unused and not yet expired.
    const { data, error } = await db
      .from("birthday_wishes")
      .update({ wish: text, used_at: new Date().toISOString() })
      .eq("recipient_id", user.id)
      .eq("slot", slot)
      .is("used_at", null)
      .gt("expires_at", new Date().toISOString())
      .select("slot");
    if (error) return NextResponse.json({ error: "Could not save the wish" }, { status: 500 });
    if (!data?.length) {
      return NextResponse.json({ error: "That wish is used or has expired" }, { status: 409 });
    }
  }

  return NextResponse.json(await loadKissBank(user.id));
}
