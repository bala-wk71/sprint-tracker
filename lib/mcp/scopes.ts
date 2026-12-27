// What a personal access key may be allowed to do. Client-safe (the Settings
// page renders these), so no node:crypto here; see tokens.ts for the rest.

export const MCP_SCOPES = ["read", "log", "notes:write"] as const;
export type McpScope = (typeof MCP_SCOPES)[number];

export const SCOPE_LABELS: Record<McpScope, { title: string; description: string }> = {
  read: {
    title: "Read",
    description: "See the day, sprint, todos, recent days, goals and notes.",
  },
  log: {
    title: "Log",
    description: "Check in, log time, wrap up, journal, todos, water, food, vitals and weight.",
  },
  "notes:write": {
    title: "Write notes",
    description: "Create notes, add to the end of one, and turn lines into todos. Never deletes, moves or archives.",
  },
};

export function isScope(s: unknown): s is McpScope {
  return typeof s === "string" && (MCP_SCOPES as readonly string[]).includes(s);
}

/** Known scopes only, de-duplicated, in canonical order. */
export function normalizeScopes(input: readonly unknown[]): McpScope[] {
  const set = new Set(input.filter(isScope));
  return MCP_SCOPES.filter((s) => set.has(s));
}
