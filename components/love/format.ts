export const fmt = (n: number) => n.toLocaleString("en-IN");

export const SAVED_BEFORE_LABEL = fmt(16_800);
export const BIRTHDAY_DEPOSIT_LABEL = fmt(10_000);

export function wishStatus(w: { used_at: string | null; expires_at: string }) {
  if (w.used_at) return "used" as const;
  if (Date.now() > Date.parse(w.expires_at)) return "expired" as const;
  return "open" as const;
}

export const SERIF = { fontFamily: "var(--font-fraunces), Georgia, serif" };

/** Times are shown in IST whatever timezone the server runs in. */
export function fmtTime(iso: string) {
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}
