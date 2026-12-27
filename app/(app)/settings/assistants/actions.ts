"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient, getUser } from "@/lib/supabase/server";
import { bearerContext } from "@/lib/supabase/requestAuth";
import { MCP_SCOPES, displayPrefix, generateToken, hashToken, normalizeScopes } from "@/lib/mcp/tokens";

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string };

/** Live keys one person can hold at once. */
const MAX_LIVE_KEYS = 10;

const createKeySchema = z.object({
  name: z.string().trim().min(1, "Give the key a name").max(80),
  scopes: z.array(z.enum(MCP_SCOPES)).min(1, "Pick at least one permission"),
});

// Keys are made and revoked only from a signed-in browser session: never by a
// caller of /api/mcp, which acts through a bearer token.
async function sessionOrFail() {
  if (bearerContext()) return null;
  const supabase = await createClient();
  const user = await getUser();
  return user ? { supabase, user } : null;
}

export async function createAccessKey(
  input: z.infer<typeof createKeySchema>
): Promise<ActionResult<{ token: string }>> {
  const parsed = createKeySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid input" };

  const ctx = await sessionOrFail();
  if (!ctx) return { ok: false, error: "Not authenticated" };

  const { count, error: countError } = await ctx.supabase
    .from("mcp_tokens")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", ctx.user.id)
    .is("revoked_at", null);
  if (countError) return { ok: false, error: countError.message };
  if ((count ?? 0) >= MAX_LIVE_KEYS)
    return { ok: false, error: `You have ${MAX_LIVE_KEYS} live keys. Revoke one to make another.` };

  const token = generateToken();
  const { error } = await ctx.supabase.from("mcp_tokens").insert({
    owner_id: ctx.user.id,
    name: parsed.data.name,
    token_hash: hashToken(token),
    token_prefix: displayPrefix(token),
    scopes: normalizeScopes(parsed.data.scopes),
  });
  if (error) return { ok: false, error: error.message };

  revalidatePath("/settings/assistants");
  return { ok: true, data: { token } };
}

export async function revokeAccessKey(id: string): Promise<ActionResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: "Invalid key" };
  const ctx = await sessionOrFail();
  if (!ctx) return { ok: false, error: "Not authenticated" };

  const { data, error } = await ctx.supabase
    .from("mcp_tokens")
    .update({ revoked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("owner_id", ctx.user.id)
    .is("revoked_at", null)
    .select("id");
  if (error) return { ok: false, error: error.message };
  if (!data?.length) return { ok: false, error: "That key is already revoked or gone." };

  revalidatePath("/settings/assistants");
  return { ok: true };
}
