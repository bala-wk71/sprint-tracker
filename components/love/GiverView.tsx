import type { KissBankState } from "@/lib/love";
import { SERIF, fmt, fmtTime, wishStatus } from "./format";

/** What Bala sees: her balance, the kisses she has claimed, her wishes. */
export function GiverView({ state }: { state: KissBankState | null }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5">
      <h1 className="text-2xl font-bold" style={SERIF}>
        Nikita&apos;s Kiss Bank
      </h1>
      {!state ? (
        <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
          She hasn&apos;t opened her Kiss Bank yet. Her balance, claims and
          wishes show up here once she does.
        </p>
      ) : (
        <>
          <section className="rounded-xl border border-border bg-card p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Balance
            </p>
            <p className="text-4xl font-bold tabular-nums" style={SERIF}>
              {fmt(state.balance)}
            </p>
            <p className="text-sm text-muted-foreground">
              {fmt(state.claimedTotal)} claimed so far
            </p>
          </section>

          <section className="rounded-xl border border-border bg-card p-4">
            <h2 className="mb-3 font-bold">Her wishes</h2>
            <ul className="flex flex-col gap-3">
              {state.wishes.map((w) => {
                const s = wishStatus(w);
                return (
                  <li key={w.slot} className="text-sm">
                    <span className="font-bold">Wish {w.slot}: </span>
                    {s === "used" ? (
                      <>
                        <span className="italic">“{w.wish}”</span>
                        <span className="text-muted-foreground">
                          {" "}
                          · {fmtTime(w.used_at!)}
                        </span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">
                        {s === "expired" ? "Not used, expired" : "Not used yet"}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="rounded-xl border border-border bg-card p-4">
            <h2 className="mb-3 font-bold">Latest activity</h2>
            <ul className="flex flex-col gap-2 text-sm">
              {state.recent.map((r) => (
                <li key={r.id} className="flex justify-between gap-3">
                  <span>
                    {r.note}
                    <span className="text-muted-foreground">
                      {" "}
                      · {fmtTime(r.created_at)}
                    </span>
                  </span>
                  <span className="font-bold tabular-nums">
                    {r.amount > 0 ? "+" : ""}
                    {fmt(r.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
