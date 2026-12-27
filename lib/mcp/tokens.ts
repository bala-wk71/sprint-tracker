// Personal access keys for /api/mcp. Pure helpers (no Supabase, no Next), so
// the route, the Settings action and the tests share one definition.
//
// A key is `st_pat_` + 32 random bytes in base64url. Only its SHA-256 hash is
// stored; the key is shown once.

import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { McpScope } from "./scopes";

export const TOKEN_PREFIX = "st_pat_";
const BODY_LENGTH = 43; // 32 bytes in unpadded base64url
const TOKEN_RE = new RegExp(`^${TOKEN_PREFIX}[A-Za-z0-9_-]{${BODY_LENGTH}}$`);

export { MCP_SCOPES, SCOPE_LABELS, isScope, normalizeScopes, type McpScope } from "./scopes";

export function generateToken(): string {
  return TOKEN_PREFIX + randomBytes(32).toString("base64url");
}

/** True for anything shaped like a personal key; says nothing about whether it is live. */
export function looksLikePersonalToken(bearer: string | undefined | null): bearer is string {
  return typeof bearer === "string" && TOKEN_RE.test(bearer);
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

/** What the Settings list shows, e.g. "st_pat_Ab3x…". */
export function displayPrefix(token: string): string {
  return token.slice(0, TOKEN_PREFIX.length + 4);
}

/**
 * Which scope a tool needs. Anything not listed here needs a scope no key can
 * hold, so a tool added later without a scope is refused to keys by default.
 */
export const TOOL_SCOPES: Record<string, McpScope> = {
  // read
  get_today: "read",
  get_goals: "read",
  get_sprint: "read",
  get_todos: "read",
  get_recent_days: "read",
  search_notes: "read",
  get_note: "read",
  // log: the daily loop and health
  morning_checkin: "log",
  log_time: "log",
  evening_wrapup: "log",
  journal_entry: "log",
  add_todo: "log",
  complete_todo: "log",
  log_vitals: "log",
  log_water: "log",
  log_food: "log",
  log_workout: "log",
  log_weight: "log",
  // notes
  create_note: "notes:write",
  append_to_note: "notes:write",
  add_note_action_items: "notes:write",
};

/**
 * Whether a caller may use a tool. `null` scopes mean a full OAuth session
 * (the user signed in and approved the client): every tool. A personal key
 * may use only tools mapped to one of its scopes.
 */
export function toolAllowed(tool: string, scopes: readonly string[] | null): boolean {
  if (scopes === null) return true;
  const needed = TOOL_SCOPES[tool];
  return needed !== undefined && scopes.includes(needed);
}

// ---------------------------------------------------------------------------
// Minting a user JWT for a key's owner
//
// PostgREST applies RLS from the JWT it is sent. A key carries no JWT, so the
// route signs a short-lived one for the owner (role "authenticated"), exactly
// the claims Supabase Auth would put in a session, with the project's JWT
// secret (HS256). Queries then run as the user, never as the service role.
// ---------------------------------------------------------------------------

export const MINTED_TTL_SECONDS = 300;

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

export function mintUserJwt(
  opts: { sub: string; secret: string; ttlSeconds?: number; nowSeconds?: number; extra?: Record<string, unknown> }
): string {
  if (!opts.secret || opts.secret.length < 32) throw new Error("JWT secret missing or too short");
  const now = opts.nowSeconds ?? Math.floor(Date.now() / 1000);
  const header = { alg: "HS256", typ: "JWT" };
  const payload = {
    ...opts.extra,
    sub: opts.sub,
    role: "authenticated",
    aud: "authenticated",
    iat: now,
    exp: now + (opts.ttlSeconds ?? MINTED_TTL_SECONDS),
  };
  const head = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const sig = createHmac("sha256", opts.secret).update(head).digest("base64url");
  return `${head}.${sig}`;
}

/** Verifies an HS256 token from mintUserJwt. For tests and sanity checks. */
export function verifyMintedJwt(token: string, secret: string, nowSeconds = Math.floor(Date.now() / 1000)) {
  const [h, p, s] = token.split(".");
  if (!h || !p || !s) return null;
  const expected = createHmac("sha256", secret).update(`${h}.${p}`).digest();
  const given = Buffer.from(s, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const payload = JSON.parse(Buffer.from(p, "base64url").toString("utf8")) as { exp?: number; sub?: string };
  if (!payload.exp || payload.exp <= nowSeconds) return null;
  return payload;
}
