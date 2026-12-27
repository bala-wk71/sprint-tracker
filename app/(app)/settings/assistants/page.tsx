import Link from "next/link";
import { headers } from "next/headers";
import { ArrowLeft } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import { AccessKeys } from "./AccessKeys";

export default async function AssistantsSettingsPage() {
  const supabase = await createClient();
  const user = await getUser();
  if (!user) return null;

  const { data: keys } = await supabase
    .from("mcp_tokens")
    .select("id, name, token_prefix, scopes, last_used_at, revoked_at, created_at")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const endpoint = `${proto}://${host}/api/mcp`;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/settings"
          className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3 w-3" />
          Settings
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-foreground">Assistants</h1>
        <p className="text-sm text-muted-foreground">
          Access keys let an assistant that runs on its own use Sprint Tracker
          over MCP, without a browser sign-in. Each key can do only what you
          allow, and you can revoke it at any time. Claude Code and Claude
          Desktop don&apos;t need a key: they sign in with your account.
        </p>
      </div>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 className="mb-1 text-lg font-semibold text-foreground">Connect</h2>
        <p className="text-sm text-muted-foreground">
          Point the assistant&apos;s MCP client at{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-foreground">{endpoint}</code>{" "}
          and send the key as{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-foreground">Authorization: Bearer st_pat_…</code>.
        </p>
      </section>

      <AccessKeys keys={keys ?? []} />
    </div>
  );
}
