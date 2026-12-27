import type { McpServer } from "@modelcontextprotocol/server";
import { describe, expect, it } from "vitest";
import { runAsBearer } from "@/lib/supabase/requestAuth";
import { scopedServer } from "./scoped";

function fakeServer() {
  const tools = new Map<string, (...args: unknown[]) => unknown>();
  const server = {
    registerTool: (name: string, _config: unknown, cb: (...args: unknown[]) => unknown) => {
      tools.set(name, cb);
      return { name };
    },
    other: () => "passed through",
  };
  return { server: server as unknown as McpServer, tools };
}

const register = (s: McpServer) => {
  const r = s.registerTool as unknown as (n: string, c: unknown, cb: () => unknown) => unknown;
  for (const name of ["get_today", "create_note", "morning_checkin", "unmapped_tool"]) r(name, {}, () => `ran ${name}`);
};

const ctx = (scopes: string[] | null) => ({
  token: "t",
  user: { id: "u", email: undefined, user_metadata: {}, app_metadata: {} },
  timeZone: "UTC",
  scopes,
});

describe("scopedServer", () => {
  it("registers every tool for an OAuth session", () => {
    const { server, tools } = fakeServer();
    register(scopedServer(server, null));
    expect([...tools.keys()]).toEqual(["get_today", "create_note", "morning_checkin", "unmapped_tool"]);
  });

  it("registers only a read key's tools, so the rest aren't listed", () => {
    const { server, tools } = fakeServer();
    register(scopedServer(server, ["read"]));
    expect([...tools.keys()]).toEqual(["get_today"]);
  });

  it("registers nothing with no scopes", () => {
    const { server, tools } = fakeServer();
    register(scopedServer(server, []));
    expect(tools.size).toBe(0);
  });

  it("checks again at call time against the live caller", async () => {
    const { server, tools } = fakeServer();
    register(scopedServer(server, ["notes:write"]));
    const call = tools.get("create_note")!;
    expect(await runAsBearer(ctx(["notes:write"]), async () => call())).toBe("ran create_note");
    const refused = (await runAsBearer(ctx(["read"]), async () => call())) as { isError?: boolean };
    expect(refused.isError).toBe(true);
  });

  it("leaves the rest of the server alone", () => {
    const { server } = fakeServer();
    expect((scopedServer(server, []) as unknown as { other: () => string }).other()).toBe("passed through");
  });
});
