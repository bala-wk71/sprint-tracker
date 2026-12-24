import { redirect } from "next/navigation";
import { KeyRound, ShieldCheck } from "lucide-react";
import { createClient, getUser } from "@/lib/supabase/server";
import { decideAuthorization } from "./actions";

type SearchParams = Promise<{ authorization_id?: string; error?: string }>;

// Where Supabase Auth sends the user when an MCP client (Claude) asks to act
// for them. Approving lets the client log and read the user's data through
// /api/mcp, with the same access the user has in the app.
export default async function OAuthConsentPage({ searchParams }: { searchParams: SearchParams }) {
  const { authorization_id: authorizationId, error } = await searchParams;
  const here = `/oauth/consent${authorizationId ? `?authorization_id=${encodeURIComponent(authorizationId)}` : ""}`;

  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(here)}`);

  if (!authorizationId) {
    return <Shell><p className="text-sm text-muted-foreground">This link is missing its request. Start connecting again from Claude.</p></Shell>;
  }

  const supabase = await createClient();
  const { data, error: detailsError } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId);
  if (detailsError || !data) {
    return <Shell><p className="text-sm text-muted-foreground">This request has expired or was already answered. Start connecting again from Claude.</p></Shell>;
  }
  // Already approved before: Supabase answers with the redirect straight away.
  if ("redirect_url" in data) redirect(data.redirect_url);

  return (
    <Shell>
      <div className="space-y-2 text-center">
        <h1 className="text-xl font-semibold text-foreground">Connect {data.client.name || "this app"}?</h1>
        <p className="text-sm text-muted-foreground">
          It will be able to read and log your days, sprint time, health, journal and todos as{" "}
          <span className="font-medium text-foreground">{user.email}</span>. Private entries stay yours: it acts with your own access, nothing more.
        </p>
      </div>
      {error && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-400">
          That didn&apos;t go through. Try again.
        </div>
      )}
      <p className="break-all rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">Returns to {data.redirect_uri}</p>
      <form action={decideAuthorization} className="flex gap-3">
        <input type="hidden" name="authorization_id" value={authorizationId} />
        <button name="decision" value="deny" className="flex-1 rounded-lg border border-border bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent">
          Deny
        </button>
        <button name="decision" value="approve" className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90">
          <ShieldCheck className="h-4 w-4" />
          Approve
        </button>
      </form>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background p-4">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-border bg-card p-6 shadow-lg sm:p-8">
        <div className="flex justify-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <KeyRound className="h-6 w-6" />
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}
