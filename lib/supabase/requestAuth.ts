import { AsyncLocalStorage } from "node:async_hooks";
import type { AppUser } from "./server";

/**
 * Who a request acts for when it carries a bearer token instead of a session
 * cookie: the MCP endpoint, where Claude calls the app on the user's behalf.
 *
 * While a tool runs inside `runAsBearer`, `createClient()` sends the token to
 * Supabase (so RLS applies exactly as for the signed-in user), `getUser()`
 * returns the token's user, and `nowLocal()` uses the user's timezone rather
 * than the caller's IP (MCP calls come from Claude's servers, not the phone).
 * That lets MCP tools reuse the app's own Server Actions unchanged.
 */
export type BearerContext = {
  token: string;
  user: AppUser;
  timeZone: string;
};

const storage = new AsyncLocalStorage<BearerContext>();

export function runAsBearer<T>(ctx: BearerContext, fn: () => Promise<T>): Promise<T> {
  return storage.run(ctx, fn);
}

export function bearerContext(): BearerContext | undefined {
  return storage.getStore();
}
