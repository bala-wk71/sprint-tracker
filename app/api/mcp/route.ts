import type { AuthInfo } from "@modelcontextprotocol/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { scopedServer } from "@/lib/mcp/scoped";
import {
  MINTED_TTL_SECONDS,
  hashToken,
  looksLikePersonalToken,
  mintUserJwt,
  normalizeScopes,
} from "@/lib/mcp/tokens";
import { registerDayTools } from "@/lib/mcp/tools/day";
import { registerHealthTools } from "@/lib/mcp/tools/health";
import { registerNotesTools } from "@/lib/mcp/tools/notes";
import { registerReadTools } from "@/lib/mcp/tools/read";
import { bearerContext, runAsBearer } from "@/lib/supabase/requestAuth";
import type { AppUser } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

// Claude (or any MCP client) calls the app here on the user's behalf. Two
// ways in, and both end up as the same thing: a Supabase user JWT, so every
// tool runs as that user under the app's RLS policies.
//
// 1. OAuth 2.1 with Supabase Auth as the authorization server, for standard
//    clients (Claude Code, Claude Desktop): the client registers itself, the
//    user approves it on /oauth/consent, and every call carries the user's
//    Supabase access token. Every tool is available.
// 2. A personal access key (`st_pat_…`, made in Settings → Assistants) for an
//    assistant running on its own. The key's hash is looked up through the
//    mcp_token_owner() SQL function, which answers only for a live key, and
//    the route then signs a five-minute JWT for the key's owner with the
//    project's JWT secret. No query runs as the service role. Only the tools
//    in the key's scopes are listed or callable.

// MCP calls arrive from Claude's servers, so the caller's IP says nothing
// about the user's day. Until the profile stores a zone, use this one.
const USER_TIME_ZONE = process.env.MCP_USER_TIME_ZONE || "Asia/Kolkata";

const handler = createMcpHandler(
  (server) => {
    // The server is built per request, inside runAsBearer, so the caller's
    // scopes decide which tools exist for it.
    const scoped = scopedServer(server, bearerContext()?.scopes ?? []);
    registerReadTools(scoped);
    registerHealthTools(scoped);
    registerDayTools(scoped);
    registerNotesTools(scoped);
  },
  {
    serverInfo: { name: "sprint-tracker", version: "1.1.0" },
    instructions:
      "Sprint Excellence Tracker: the user's daily log, sprint, health, goals and notes. Call get_today before logging to see sprint task and todo section names. Dates default to today in the user's timezone. Confirm what you saved in one short line.",
  }
);

const supabaseAs = (jwt?: string) =>
  createSupabaseClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    global: jwt ? { headers: { Authorization: `Bearer ${jwt}` } } : undefined,
    auth: { persistSession: false, autoRefreshToken: false },
  });

type Caller = { user: AppUser; kind: "oauth" } | { user: AppUser; kind: "personal"; scopes: string[] };

async function verifyOAuthToken(bearerToken: string): Promise<AuthInfo | undefined> {
  // Verifies the signature against the project's public keys and checks expiry.
  // A malformed token throws rather than returning an error.
  const { data, error } = await supabaseAs()
    .auth.getClaims(bearerToken)
    .catch(() => ({ data: null, error: true }));
  const claims = data?.claims;
  if (error || !claims?.sub || claims.role !== "authenticated") return undefined;

  const caller: Caller = {
    kind: "oauth",
    user: {
      id: claims.sub,
      email: claims.email,
      user_metadata: claims.user_metadata ?? {},
      app_metadata: claims.app_metadata ?? {},
    },
  };
  return {
    token: bearerToken,
    clientId: typeof claims.client_id === "string" ? claims.client_id : "supabase",
    scopes: [],
    expiresAt: claims.exp,
    extra: { caller },
  };
}

async function verifyPersonalToken(key: string): Promise<AuthInfo | undefined> {
  // Without the secret there is no way to act as the user under RLS, and the
  // service role is not an acceptable stand-in: refuse every key.
  const secret = process.env.SUPABASE_JWT_SECRET;
  if (!secret || secret.length < 32) {
    console.error("[mcp] SUPABASE_JWT_SECRET is not set; personal access keys are refused.");
    return undefined;
  }

  const { data, error } = await supabaseAs().rpc("mcp_token_owner", { p_token_hash: hashToken(key) });
  const row = Array.isArray(data) ? data[0] : undefined;
  if (error || !row) return undefined;
  const scopes = normalizeScopes(row.scopes ?? []);
  if (scopes.length === 0) return undefined;

  const nowSeconds = Math.floor(Date.now() / 1000);
  const jwt = mintUserJwt({ sub: row.owner_id, secret, nowSeconds, extra: { mcp_token_id: row.token_id } });

  // The profile row, read as the user, for the email some actions use.
  const { data: profile } = await supabaseAs(jwt).from("users").select("email").eq("id", row.owner_id).maybeSingle();

  const caller: Caller = {
    kind: "personal",
    scopes,
    user: { id: row.owner_id, email: profile?.email ?? undefined, user_metadata: {}, app_metadata: {} },
  };
  return {
    token: jwt,
    clientId: `personal-key:${row.token_id}`,
    scopes,
    expiresAt: nowSeconds + MINTED_TTL_SECONDS,
    extra: { caller },
  };
}

const verifyToken = async (_req: Request, bearerToken?: string): Promise<AuthInfo | undefined> => {
  if (!bearerToken) return undefined;
  if (looksLikePersonalToken(bearerToken)) return verifyPersonalToken(bearerToken);
  return verifyOAuthToken(bearerToken);
};

const authed = withMcpAuth(
  (req: Request) => {
    const auth = (req as Request & { auth?: AuthInfo }).auth;
    const caller = auth?.extra?.caller as Caller | undefined;
    if (!auth || !caller) return new Response("Unauthorized", { status: 401 });
    const scopes = caller.kind === "oauth" ? null : caller.scopes;
    return runAsBearer({ token: auth.token, user: caller.user, timeZone: USER_TIME_ZONE, scopes }, () => handler(req));
  },
  verifyToken,
  { required: true, resourceMetadataPath: "/.well-known/oauth-protected-resource" }
);

export { authed as GET, authed as POST, authed as DELETE };
