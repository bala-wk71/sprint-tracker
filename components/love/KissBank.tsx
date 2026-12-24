"use client";

import { useState } from "react";
import type { KissBankState } from "@/lib/love";
import { Cake, Heart, Snow, TreeMark } from "./Decor";
import { Wishes } from "./Wishes";
import { BankCard } from "./BankCard";
import { SERIF } from "./format";



export function KissBank({ initial }: { initial: KissBankState }) {
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function send(body: object): Promise<boolean> {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/love", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.error ?? "Something went wrong. Try again.");
        return false;
      }
      setState(json as KissBankState);
      return true;
    } catch {
      setMessage("No connection. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="-m-4 sm:-m-6">
      <div className="relative mx-auto flex max-w-xl flex-col gap-5 overflow-hidden bg-[#2A0A16] px-[18px] pb-10 pt-5 text-[#FFF6EE] sm:my-6 sm:rounded-3xl lg:max-w-5xl lg:gap-8 lg:px-12 lg:pb-14 lg:pt-8">
        <Snow />

        <header className="relative flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <TreeMark />
            <span className="text-lg font-bold" style={SERIF}>
              Nikita&apos;s Tracker
            </span>
          </div>
          <span className="rounded-full border border-[#6B2340] px-3 py-1.5 text-xs text-[#F2C6D2]">
            24 Dec · IST
          </span>
        </header>

        <section className="relative flex flex-col items-center gap-2.5 px-2 pt-4 text-center">
          <Cake />
          <p className="text-[13px] font-bold uppercase tracking-[0.18em] text-[#E7B85B]">
            Merry Birthmas
          </p>
          <h1 className="text-[40px] font-bold leading-[1.05] lg:text-[64px]" style={SERIF}>
            Happy birthday,
            <br className="lg:hidden" />{" "}
            <span className="italic text-[#FF8FAB]">Nikita</span>
          </h1>
          <p className="max-w-[300px] text-[15px] leading-relaxed text-[#F2C6D2] lg:max-w-md lg:text-lg">
            The day Christmas got its best present. Today the whole app is yours.
          </p>
        </section>

        {message && (
          <p role="alert" className="relative rounded-xl bg-[#3D1124] px-4 py-3 text-center text-sm text-[#FFD7E1]">
            {message}
          </p>
        )}

        {/* One column on a phone; bank and wishes side by side on a laptop. */}
        <div className="relative grid gap-5 lg:grid-cols-2 lg:items-start lg:gap-8">
          <BankCard
            state={state}
            busy={busy}
            onClaim={() => send({ action: "claim" })}
          />
          <Wishes
            wishes={state.wishes}
            busy={busy}
            onUse={(slot, text) => send({ action: "wish", slot, text })}
          />
        </div>

        <footer className="relative flex flex-col items-center gap-1.5 pt-1.5 text-center">
          <Heart size={28} />
          <p className="text-lg italic" style={SERIF}>
            Love you more than every sprint.
          </p>
          <p className="text-[13px] text-[#F2C6D2]">— Bala</p>
        </footer>
      </div>
    </div>
  );
}
