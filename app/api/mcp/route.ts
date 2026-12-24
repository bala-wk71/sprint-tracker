import type { AuthInfo } from "@modelcontextprotocol/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { registerDayTools } from "@/lib/mcp/tools/day";
import { registerHealthTools } from "@/lib/mcp/tools/health";
import { registerReadTools } from "@/lib/mcp/tools/read";
import { runAsBearer } from "@/lib/supabase/requestAuth";
import type { AppUser } from "@/lib/supabase/server";

// Claude (or any MCP client) calls the app here on the user's behalf. Sign-in
// is OAuth 2.1 with Supabase Auth as the authorization server: the client
// registers itself, the user approves it on /oauth/consent, and every call
// carries the user's Supabase access token. Tools run as that user, under
// the same RLS policies as the app.

// MCP calls arrive from Claude's servers, so the caller's IP says nothing
// about the user's day. Until the profile stores a zone, use this one.
const USER_TIME_ZONE = process.env.MCP_USER_TIME_ZONE || "Asia/Kolkata";

const handler = createMcpHandler(
  (server) => {
    registerReadTools(server);
    registerHealthTools(server);
    registerDayTools(server);
  },
  {
    serverInfo: { name: "sprint-tracker", version: "1.0.0" },
    instructions:
      "Sprint Excellence Tracker: the user's daily log, sprint, health and goals. Call get_today before logging to see sprint task and todo section names. Dates default to today in the user's timezone. Confirm what you saved in one short line.",
  }
);

const verifyToken = async (_req: Request, bearerToken?: string): Promise<AuthInfo | undefined> => {
  if (!bearerToken) return undefined;
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
  // Verifies the signature against the project's public keys and checks expiry.
  // A malformed token throws rather than returning an error.
  const { data, error } = await supabase.auth
    .getClaims(bearerToken)
    .catch(() => ({ data: null, error: true }));
  const claims = data?.claims;
  if (error || !claims?.sub || claims.role !== "authenticated") return undefined;

  const user: AppUser = {
    id: claims.sub,
    email: claims.email,
    user_metadata: claims.user_metadata ?? {},
    app_metadata: claims.app_metadata ?? {},
  };
  return {
    token: bearerToken,
    clientId: typeof claims.client_id === "string" ? claims.client_id : "supabase",
    scopes: [],
    expiresAt: claims.exp,
    extra: { user },
  };
};

const authed = withMcpAuth(
  (req: Request) => {
    const auth = (req as Request & { auth?: AuthInfo }).auth;
    const user = auth?.extra?.user as AppUser | undefined;
    if (!auth || !user) return new Response("Unauthorized", { status: 401 });
    return runAsBearer({ token: auth.token, user, timeZone: USER_TIME_ZONE }, () => handler(req));
  },
  verifyToken,
  { required: true, resourceMetadataPath: "/.well-known/oauth-protected-resource" }
);

export { authed as GET, authed as POST, authed as DELETE };
