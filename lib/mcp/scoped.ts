import type { McpServer } from "@modelcontextprotocol/server";
import { bearerContext } from "@/lib/supabase/requestAuth";
import { fail } from "./shared";
import { toolAllowed } from "./tokens";

/**
 * The server as the tool modules see it, limited to what the caller may do.
 * A tool outside the caller's scopes is not registered, so tools/list never
 * shows it and tools/call answers "tool not found". The handler also checks
 * again when it runs, in case a server is ever reused across callers.
 */
export function scopedServer(server: McpServer, scopes: readonly string[] | null): McpServer {
  return new Proxy(server, {
    get(target, prop, receiver) {
      if (prop !== "registerTool") return Reflect.get(target, prop, receiver);
      return (name: string, config: unknown, cb: (...args: unknown[]) => unknown) => {
        if (!toolAllowed(name, scopes)) return undefined;
        const guarded = (...args: unknown[]) => {
          const live = bearerContext()?.scopes ?? null;
          if (!toolAllowed(name, live)) return fail(`This key isn't allowed to use ${name}.`);
          return cb(...args);
        };
        return (target.registerTool as (n: string, c: unknown, h: unknown) => unknown).call(target, name, config, guarded);
      };
    },
  });
}
