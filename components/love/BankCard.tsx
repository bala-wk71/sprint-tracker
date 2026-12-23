"use client";

import { useState } from "react";
import { Gift } from "lucide-react";
import type { KissBankState } from "@/lib/love";
import { BIRTHDAY_DEPOSIT_LABEL, SAVED_BEFORE_LABEL, SERIF, fmt } from "./format";
import { Heart } from "./Decor";


export function BankCard({
  state,
  busy,
  onClaim,
}: {
  state: KissBankState;
  busy: boolean;
  onClaim: () => Promise<boolean>;
}) {
  const [claimedNow, setClaimedNow] = useState(false);

  return (
    <section
      aria-labelledby="kiss-bank"
      className="relative flex flex-col gap-3.5 rounded-[22px] bg-[#FFF6EE] px-5 py-[22px] text-[#3A0F20]"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="kiss-bank" className="text-[22px] font-bold" style={SERIF}>
          Kiss Bank
        </h2>
        <span className="rounded-full bg-[#DDEFE4] px-2.5 py-1 text-xs font-bold text-[#1F5A3F]">
          Nikita only
        </span>
      </div>

      <div className="flex items-center gap-3.5">
        <Heart beat />
        <div className="flex flex-col">
          <span className="text-xs font-bold uppercase tracking-[0.13em] text-[#8A4A5E]">
            Balance
          </span>
          <span
            className="text-[44px] font-bold leading-none text-[#B0173F] tabular-nums"
            style={SERIF}
            aria-live="polite"
          >
            {fmt(state.balance)}
          </span>
          <span className="text-[13px] text-[#6E3A4C]">kisses, payable on demand</span>
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-[14px] bg-[#FBE3EA] px-3.5 py-3">
        <Gift aria-hidden className="h-7 w-7 shrink-0 text-[#B0173F]" strokeWidth={1.8} />
        <div className="flex flex-col gap-0.5">
          <span className="text-[15px] font-bold">Birthday deposit · +{BIRTHDAY_DEPOSIT_LABEL}</span>
          <span className="text-[13px] text-[#6E3A4C]">From Bala, credited 24 Dec, 12:00 AM</span>
        </div>
      </div>

      <dl className="flex flex-col gap-2 text-sm">
        <Line label="Saved before today" value={SAVED_BEFORE_LABEL} />
        <Line label="Birthday gift" value={`+${BIRTHDAY_DEPOSIT_LABEL}`} tone="text-[#1F5A3F]" />
        <Line
          label="Claimed so far"
          value={state.claimedTotal ? `-${fmt(state.claimedTotal)}` : "0"}
          tone="text-[#B0173F]"
        />
        <div className="h-px bg-[#EBCFD8]" />
        <Line label="Grand total" value={fmt(state.balance)} bold />
      </dl>

      <button
        type="button"
        disabled={busy || state.balance <= 0}
        onClick={async () => {
          if (await onClaim()) setClaimedNow(true);
        }}
        className="min-h-[50px] rounded-[14px] bg-[#B0173F] text-base font-bold text-[#FFF6EE] transition-transform active:scale-[0.98] disabled:opacity-60"
      >
        Claim a kiss
      </button>
      {claimedNow && (
        <p className="text-center text-[13px] text-[#6E3A4C]">
          Claimed. Bala sees it in his Kiss Bank — time to collect.
        </p>
      )}
    </section>
  );
}

function Line({
  label,
  value,
  tone,
  bold,
}: {
  label: string;
  value: string;
  tone?: string;
  bold?: boolean;
}) {
  return (
    <div className="flex justify-between">
      <dt className={bold ? "font-bold" : "text-[#6E3A4C]"}>{label}</dt>
      <dd className={`font-bold tabular-nums ${tone ?? ""}`}>{value}</dd>
    </div>
  );
}
