import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";
import { toState } from "@/lib/love";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("claim") }),
  z.object({
    action: z.literal("wish"),
    slot: z.number().int().min(1).max(3),
    text: z.string().trim().min(1).max(500),
  }),
]);

const MESSAGES: Record<string, [number, string]> = {
  not_recipient: [403, "Not your bank"],
  bank_empty: [409, "The bank is empty. Ask Bala for a top-up."],
  bad_wish: [400, "Write your wish first (up to 500 characters)."],
  wish_closed: [409, "That wish is used or has expired."],
};

// The database functions check who the caller is; this route only shapes
// the request and the reply.
export async function POST(req: NextRequest) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Sign in first" }, { status: 401 });

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } =
    parsed.data.action === "claim"
      ? await supabase.rpc("kiss_claim")
      : await supabase.rpc("kiss_use_wish", {
          p_slot: parsed.data.slot,
          p_text: parsed.data.text,
        });

  if (error) {
    const known = Object.keys(MESSAGES).find((k) => error.message.includes(k));
    if (known) {
      const [status, message] = MESSAGES[known];
      return NextResponse.json({ error: message }, { status });
    }
    console.error("love rpc failed", error.message);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }

  return NextResponse.json(toState(data));
}
