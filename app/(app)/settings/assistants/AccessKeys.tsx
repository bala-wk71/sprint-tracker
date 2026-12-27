"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { MCP_SCOPES, SCOPE_LABELS, type McpScope } from "@/lib/mcp/scopes";
import { createAccessKey, revokeAccessKey } from "./actions";

type Key = {
  id: string;
  name: string;
  token_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

const fmt = (iso: string) => format(new Date(iso), "d MMM yyyy, HH:mm");

export function AccessKeys({ keys }: { keys: Key[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [scopes, setScopes] = useState<McpScope[]>(["read"]);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const toggle = (s: McpScope) =>
    setScopes((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  const create = () => {
    setError(null);
    setCreated(null);
    setCopied(false);
    startTransition(async () => {
      const result = await createAccessKey({ name, scopes });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setCreated(result.data.token);
      setName("");
      router.refresh();
    });
  };

  const revoke = (key: Key) => {
    if (!confirm(`Revoke "${key.name}"? Anything using it stops working at once.`)) return;
    setError(null);
    startTransition(async () => {
      const result = await revokeAccessKey(key.id);
      if (!result.ok) setError(result.error);
      router.refresh();
    });
  };

  const copy = async () => {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const live = keys.filter((k) => !k.revoked_at);
  const revoked = keys.filter((k) => k.revoked_at);

  return (
    <>
      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">New access key</h2>
        <div className="space-y-4">
          <label className="block space-y-1">
            <span className="text-sm font-medium text-foreground">Name</span>
            <input
              type="text"
              value={name}
              maxLength={80}
              placeholder="e.g. Home assistant"
              onChange={(e) => setName(e.target.value)}
              disabled={pending}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-50 sm:max-w-sm"
            />
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-foreground">What it may do</legend>
            {MCP_SCOPES.map((s) => (
              <label key={s} className="flex items-start gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={scopes.includes(s)}
                  onChange={() => toggle(s)}
                  disabled={pending}
                  className="mt-0.5"
                />
                <span>
                  <span className="font-medium text-foreground">{SCOPE_LABELS[s].title}</span>{" "}
                  <span className="text-muted-foreground">{SCOPE_LABELS[s].description}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <button
            type="button"
            onClick={create}
            disabled={pending || !name.trim() || scopes.length === 0}
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
          >
            {pending ? "Working…" : "Create key"}
          </button>

          {created && (
            <div className="space-y-2 rounded-md border border-green-500/30 bg-green-500/10 p-3">
              <p className="text-sm text-green-700 dark:text-green-400">
                Copy this key now. It won&apos;t be shown again.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <code className="break-all rounded bg-background px-2 py-1 text-xs text-foreground">{created}</code>
                <button
                  type="button"
                  onClick={copy}
                  className="rounded-md border border-border px-2 py-1 text-xs text-foreground hover:bg-muted"
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          )}

          {error && (
            <p className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          )}
        </div>
      </section>

      <section className="rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 className="mb-4 text-lg font-semibold text-foreground">Your keys</h2>
        {live.length === 0 ? (
          <p className="text-sm text-muted-foreground">No live keys.</p>
        ) : (
          <ul className="divide-y divide-border">
            {live.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">{k.name}</p>
                  <p className="text-xs text-muted-foreground">
                    <code>{k.token_prefix}…</code> ·{" "}
                    {k.scopes.map((s) => SCOPE_LABELS[s as McpScope]?.title ?? s).join(", ")} · made{" "}
                    {fmt(k.created_at)} · {k.last_used_at ? `last used ${fmt(k.last_used_at)}` : "never used"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => revoke(k)}
                  disabled={pending}
                  className="rounded-md border border-destructive/40 px-3 py-1.5 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
                >
                  Revoke
                </button>
              </li>
            ))}
          </ul>
        )}
        {revoked.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-muted-foreground">
              {revoked.length} revoked
            </summary>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              {revoked.map((k) => (
                <li key={k.id}>
                  {k.name} (<code>{k.token_prefix}…</code>), revoked {fmt(k.revoked_at!)}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </>
  );
}
