"use client";

import { useState } from "react";
import { Clock } from "lucide-react";
import type { WishRow } from "@/lib/love";
import { SERIF, wishStatus } from "./format";

const NAMES = ["Wish one", "Wish two", "Wish three"];

export function Wishes({
  wishes,
  busy,
  onUse,
}: {
  wishes: WishRow[];
  busy: boolean;
  onUse: (slot: number, text: string) => Promise<boolean>;
}) {
  const left = wishes.filter((w) => wishStatus(w) === "open").length;

  return (
    <section
      aria-labelledby="wishes"
      className="relative flex flex-col gap-3.5 rounded-[22px] bg-[#173D2E] px-5 py-[22px]"
    >
      <div className="flex flex-col gap-1">
        <h2 id="wishes" className="text-[22px] font-bold" style={SERIF}>
          Three birthday wishes
        </h2>
        <p className="text-sm leading-snug text-[#CDE5D7]">
          Anything you ask, granted. Use them by midnight tonight, 24 Dec.
        </p>
      </div>
      <p className="flex items-center gap-2 text-[13px] font-bold text-[#E7B85B]">
        <Clock aria-hidden className="h-4 w-4" />
        {left} of 3 left · ends 11:59 PM IST
      </p>
      {wishes.map((w) => (
        <WishCard key={w.slot} wish={w} busy={busy} onUse={onUse} />
      ))}
    </section>
  );
}

function WishCard({
  wish,
  busy,
  onUse,
}: {
  wish: WishRow;
  busy: boolean;
  onUse: (slot: number, text: string) => Promise<boolean>;
}) {
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const status = wishStatus(wish);
  const id = `wish-${wish.slot}`;

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border border-[#2F6B4F] p-3.5 ${
        status === "used" ? "bg-[#1F4A38]" : "bg-[#122F23]"
      }`}
    >
      <div className="flex items-center gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#E7B85B] text-xl font-bold text-[#3A0F20]"
          style={SERIF}
        >
          {wish.slot}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[15px] font-bold">{NAMES[wish.slot - 1]}</span>
          <span className="text-[13px] text-[#CDE5D7]">
            {status === "used"
              ? "Granted. Bala is on it."
              : status === "expired"
                ? "This one has expired."
                : "Write what you want"}
          </span>
        </div>
        {status === "open" && !writing && (
          <button
            type="button"
            onClick={() => setWriting(true)}
            className="min-h-11 shrink-0 rounded-xl bg-[#E7B85B] px-3.5 text-sm font-bold text-[#3A0F20]"
          >
            Use this wish
          </button>
        )}
      </div>

      {status === "used" && wish.wish && (
        <p className="whitespace-pre-wrap rounded-xl bg-[#122F23] px-3 py-2.5 text-sm italic text-[#FFF6EE]">
          “{wish.wish}”
        </p>
      )}

      {status === "open" && writing && (
        <form
          className="flex flex-col gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!text.trim()) return;
            if (await onUse(wish.slot, text.trim())) setWriting(false);
          }}
        >
          <label htmlFor={id} className="text-[13px] text-[#CDE5D7]">
            Your wish (once sent, it&apos;s locked in)
          </label>
          <textarea
            id={id}
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            rows={3}
            autoFocus
            className="rounded-xl border border-[#2F6B4F] bg-[#0E261C] px-3 py-2 text-[15px] text-[#FFF6EE] placeholder:text-[#8FB8A2] focus:outline-none focus:ring-2 focus:ring-[#E7B85B]"
            placeholder="I wish…"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={busy || !text.trim()}
              className="min-h-11 flex-1 rounded-xl bg-[#E7B85B] text-sm font-bold text-[#3A0F20] disabled:opacity-60"
            >
              Send wish
            </button>
            <button
              type="button"
              onClick={() => setWriting(false)}
              className="min-h-11 rounded-xl border border-[#E7B85B] px-4 text-sm font-bold text-[#E7B85B]"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
