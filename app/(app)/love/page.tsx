import { notFound } from "next/navigation";
import { createClient, getUser } from "@/lib/supabase/server";
import { getKissBank, loveRole } from "@/lib/love";
import { KissBank } from "@/components/love/KissBank";
import { GiverView } from "@/components/love/GiverView";

export const metadata = { title: "Kiss Bank" };

export default async function LovePage() {
  const user = await getUser();
  const role = loveRole(user?.email);
  if (!user || !role) notFound();

  const state = await getKissBank(await createClient());

  if (role === "recipient") {
    // Her bank always exists once the function has run; null means the
    // database doesn't recognise her, which is a setup problem, not "0".
    if (!state) throw new Error("Kiss Bank is not set up for this account");
    return <KissBank initial={state} />;
  }
  return <GiverView state={state} />;
}
