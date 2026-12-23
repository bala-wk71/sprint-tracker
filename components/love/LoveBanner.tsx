import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Heart } from "./Decor";
import { SERIF } from "./format";

/** A way into the Kiss Bank from the landing page, for the two of them. */
export function LoveBanner({ role }: { role: "recipient" | "giver" }) {
  return (
    <Link
      href="/love"
      className="flex min-h-14 items-center gap-3 rounded-2xl bg-[#2A0A16] px-4 py-3 text-[#FFF6EE] ring-1 ring-[#6B2340] transition-colors hover:bg-[#3D1124]"
    >
      <Heart size={30} beat={role === "recipient"} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-bold" style={SERIF}>
          {role === "recipient" ? "Happy birthday, Nikita" : "Nikita's Kiss Bank"}
        </span>
        <span className="text-[13px] text-[#F2C6D2]">
          {role === "recipient"
            ? "Your Kiss Bank and three wishes are waiting"
            : "Her balance, claimed kisses and wishes"}
        </span>
      </span>
      <ChevronRight aria-hidden className="h-5 w-5 shrink-0 text-[#E7B85B]" />
    </Link>
  );
}
