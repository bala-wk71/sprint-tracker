import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/types";

// The birthday gift is for one person. The app decides what to show from
// server env vars; the database decides what she may read and write from its
// own love_config row (see the kiss_bank_* functions). No email is in the repo.

export type LoveRole = "recipient" | "giver" | null;

function norm(email: string | undefined | null) {
  return (email ?? "").trim().toLowerCase();
}

export function loveRole(email: string | undefined | null): LoveRole {
  const e = norm(email);
  if (!e) return null;
  if (e === norm(process.env.NIKITA_EMAIL)) return "recipient";
  if (e === norm(process.env.KISS_GIVER_EMAIL)) return "giver";
  return null;
}

export type LedgerRow = {
  id: string;
  kind: "deposit" | "claim";
  amount: number;
  note: string;
  created_at: string;
};

export type WishRow = {
  slot: number;
  wish: string | null;
  used_at: string | null;
  expires_at: string;
};

export type KissBankState = {
  balance: number;
  claimedTotal: number;
  recent: LedgerRow[];
  wishes: WishRow[];
};

type RpcState = (KissBankState & { role: string; ready: boolean }) | null;

/**
 * Reads the bank with the caller's own session. For her this also puts the
 * opening deposits and wishes in place. Null when there is nothing to show
 * (giver before she has signed up). Throws if the database call fails, so a
 * broken bank is never shown as an empty one.
 */
export async function getKissBank(
  supabase: SupabaseClient<Database>
): Promise<KissBankState | null> {
  const { data, error } = await supabase.rpc("kiss_bank_state");
  if (error) throw new Error(`kiss_bank_state: ${error.message}`);
  const state = data as unknown as RpcState;
  if (!state || !state.ready) return null;
  return {
    balance: Number(state.balance),
    claimedTotal: Number(state.claimedTotal),
    recent: state.recent ?? [],
    wishes: state.wishes ?? [],
  };
}

export function toState(data: unknown): KissBankState {
  const s = data as KissBankState;
  return {
    balance: Number(s.balance),
    claimedTotal: Number(s.claimedTotal),
    recent: s.recent ?? [],
    wishes: s.wishes ?? [],
  };
}
