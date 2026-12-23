import { createServiceClient } from "@/lib/supabase/service";

// The birthday gift is for one person. Who she is, and who gave it, come from
// server env vars so no email ends up in this public repo.

export const SAVED_BEFORE = 16_800;
export const BIRTHDAY_DEPOSIT = 10_000;
/** Wishes must be used by the end of her birthday, 24 Dec, in IST. */
export const WISHES_EXPIRE_AT = "2026-12-24T23:59:59+05:30";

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

/** Puts the opening deposits and the three wishes in place, once. */
export async function seedKissBank(recipientId: string) {
  const db = createServiceClient();
  await Promise.all([
    db.from("kiss_ledger").upsert(
      [
        {
          recipient_id: recipientId,
          kind: "deposit",
          amount: SAVED_BEFORE,
          note: "Saved before your birthday",
          dedupe_key: `${recipientId}:saved-before`,
          created_at: "2026-12-23T18:30:00Z",
        },
        {
          recipient_id: recipientId,
          kind: "deposit",
          amount: BIRTHDAY_DEPOSIT,
          note: "Birthday deposit from Bala",
          dedupe_key: `${recipientId}:birthday-2026`,
          created_at: "2026-12-23T18:30:01Z",
        },
      ],
      { onConflict: "dedupe_key", ignoreDuplicates: true }
    ),
    db.from("birthday_wishes").upsert(
      [1, 2, 3].map((slot) => ({
        recipient_id: recipientId,
        slot,
        expires_at: WISHES_EXPIRE_AT,
      })),
      { onConflict: "recipient_id,slot", ignoreDuplicates: true }
    ),
  ]);
}

/** Reads the bank with the service role (the giver can't read it under RLS). */
export async function loadKissBank(recipientId: string): Promise<KissBankState> {
  const db = createServiceClient();
  const [{ data: amounts }, { data: recent }, { data: wishes }] =
    await Promise.all([
      db.from("kiss_ledger").select("amount, kind").eq("recipient_id", recipientId),
      db
        .from("kiss_ledger")
        .select("id, kind, amount, note, created_at")
        .eq("recipient_id", recipientId)
        .order("created_at", { ascending: false })
        .limit(12),
      db
        .from("birthday_wishes")
        .select("slot, wish, used_at, expires_at")
        .eq("recipient_id", recipientId)
        .order("slot"),
    ]);
  const rows = (amounts ?? []) as { amount: number; kind: string }[];
  return {
    balance: rows.reduce((s, r) => s + r.amount, 0),
    claimedTotal: rows
      .filter((r) => r.kind === "claim")
      .reduce((s, r) => s - r.amount, 0),
    recent: (recent ?? []) as LedgerRow[],
    wishes: (wishes ?? []) as WishRow[],
  };
}

/** The recipient's user id, looked up by her email, for the giver's view. */
export async function findRecipientId(): Promise<string | null> {
  const email = norm(process.env.NIKITA_EMAIL);
  if (!email) return null;
  const db = createServiceClient();
  // Her birthday deposit row carries her id once she has opened the app.
  // Before that there is nothing to show the giver.
  const { data: rows } = await db
    .from("kiss_ledger")
    .select("recipient_id")
    .like("dedupe_key", "%:birthday-2026")
    .limit(1);
  return (rows?.[0]?.recipient_id as string | undefined) ?? null;
}
