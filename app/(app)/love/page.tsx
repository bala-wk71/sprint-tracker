import { notFound } from "next/navigation";
import { getUser } from "@/lib/supabase/server";
import {
  findRecipientId,
  loadKissBank,
  loveRole,
  seedKissBank,
} from "@/lib/love";
import { KissBank } from "@/components/love/KissBank";
import { GiverView } from "@/components/love/GiverView";

export const metadata = { title: "Kiss Bank" };

export default async function LovePage() {
  const user = await getUser();
  const role = loveRole(user?.email);
  if (!user || !role) notFound();

  if (role === "recipient") {
    await seedKissBank(user.id);
    const state = await loadKissBank(user.id);
    return <KissBank initial={state} />;
  }

  const recipientId = await findRecipientId();
  const state = recipientId ? await loadKissBank(recipientId) : null;
  return <GiverView state={state} />;
}
