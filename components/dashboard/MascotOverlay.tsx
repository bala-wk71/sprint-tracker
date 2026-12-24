"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { settleOnOpen } from "@/app/(app)/dashboard/gamification-actions";
import { ACHIEVEMENTS } from "@/lib/gamification";
import {
  getLastSeenXp,
  getSeenReset,
  setLastSeenXp,
  setSeenReset,
} from "@/lib/xpVisit";
import { pickMascotArt, type MascotMood as Mood } from "@/lib/mascotArt";
import { xpToast, type XpToastKind } from "@/lib/xpToast";

/**
 * Visit greeter: when the app opens it settles XP decay, decidable wagers and
 * newly earned badges (one deferred request, at most every 30 minutes), then
 * reports the verdict — or, with no wager news, the XP gained or lost since
 * the last visit — as an XP popup. Character art rotates randomly from the
 * pools in lib/mascotArt.ts (files live in public/mascot/) and rides along in
 * the popup; a plain icon shows when a pool is empty or a file fails to load.
 */
export function MascotOverlay() {
  const router = useRouter();
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    const show = (
      mood: Mood,
      headline: string,
      detail: string,
      kind: XpToastKind = mood === "happy" ? "gain" : "loss"
    ) =>
      xpToast({ kind, title: headline, detail, art: pickMascotArt(mood) });

    // Decay, wagers and badges only change from day to day, so settling them
    // on every full load is wasted work: a recent run on this device is
    // enough.
    try {
      const last = Number(localStorage.getItem(SETTLED_AT_KEY) ?? 0);
      if (Date.now() - last < SETTLE_EVERY_MS) return;
    } catch {
      // Storage blocked: settle anyway.
    }

    // Wait until the page is idle. A pending Server Action holds up
    // navigation, so firing it during the first render made the first tap
    // after opening the app wait for it.
    const run = () => {
      ran.current = true;
      settleOnOpen()
        .then(({ decay, wagers: { resolutions, totalXp }, newlyUnlocked }) => {
          try {
            localStorage.setItem(SETTLED_AT_KEY, String(Date.now()));
          } catch {
            // Storage blocked: nothing to remember.
          }
          for (const a of ACHIEVEMENTS.filter((d) =>
            newlyUnlocked.includes(d.id)
          ).slice(0, 3)) {
            xpToast({ kind: "badge", detail: `${a.title} — ${a.description}` });
          }

          const lastSeen = getLastSeenXp();
          setLastSeenXp(totalXp);
          if (
            resolutions.length > 0 ||
            decay.applied > 0 ||
            newlyUnlocked.length > 0
          ) {
            router.refresh();
          }

          // A zeroed balance is a reset, not a loss. Without this the mascot
          // greets everyone with "-243 XP since your last visit", which reads
          // as a bug or a punishment rather than the announced fresh start.
          if (decay.resetOn && getSeenReset() !== decay.resetOn) {
            setSeenReset(decay.resetOn);
            show(
              "happy",
              "Everyone's XP is back to zero",
              "Fresh start: XP now comes from tracking your days, and todos only count on a day you logged. Your badges and history are untouched.",
              "info"
            );
            return;
          }

          const lost = resolutions.find((r) => r.outcome === "lost");
          const won = resolutions.find((r) => r.outcome === "won");
          if (lost) {
            show(
              "sad",
              "Wager lost…",
              `Your ${lost.stake} XP stake is gone — the week had a missed day. Win it back next time.`
            );
          } else if (won) {
            show(
              "happy",
              "Wager won!",
              `All 7 days logged — +${won.payout} XP paid out. That's how it's done!`
            );
          } else if (decay.applied > 0) {
            show(
              "sad",
              `-${decay.applied} XP while you were away`,
              `${decay.days} ${decay.days === 1 ? "day" : "days"} went untracked. Log today and it stops.`
            );
          } else if (lastSeen !== null && totalXp > lastSeen) {
            show(
              "happy",
              `+${totalXp - lastSeen} XP since your last visit`,
              "Keep stacking. The streak feeds the level."
            );
          } else if (lastSeen !== null && totalXp < lastSeen) {
            show(
              "sad",
              `${totalXp - lastSeen} XP since your last visit`,
              "Down, not out — log today and climb back."
            );
          }
        })
        .catch(() => {
          // Non-critical: never let the mascot break the dashboard.
        });
    };

    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(run, 1500);
    return () => window.clearTimeout(id);
  }, [router]);

  return null;
}

const SETTLED_AT_KEY = "app-open-settled-at";
const SETTLE_EVERY_MS = 30 * 60 * 1000;
