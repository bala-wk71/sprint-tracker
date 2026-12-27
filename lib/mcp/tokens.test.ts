import { describe, expect, it } from "vitest";
import {
  MCP_SCOPES,
  TOKEN_PREFIX,
  TOOL_SCOPES,
  displayPrefix,
  generateToken,
  hashToken,
  looksLikePersonalToken,
  mintUserJwt,
  normalizeScopes,
  toolAllowed,
  verifyMintedJwt,
} from "./tokens";

const SECRET = "x".repeat(40);

describe("generateToken / looksLikePersonalToken", () => {
  it("makes st_pat_ keys that parse, and different every time", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a.startsWith(TOKEN_PREFIX)).toBe(true);
    expect(a).not.toBe(b);
    expect(looksLikePersonalToken(a)).toBe(true);
    expect(a.length).toBe(TOKEN_PREFIX.length + 43);
  });
  it("rejects anything else, including Supabase JWTs", () => {
    expect(looksLikePersonalToken(undefined)).toBe(false);
    expect(looksLikePersonalToken("")).toBe(false);
    expect(looksLikePersonalToken("st_pat_short")).toBe(false);
    expect(looksLikePersonalToken(`${generateToken()}x`)).toBe(false);
    expect(looksLikePersonalToken(`st_pat_${"a".repeat(42)}!`)).toBe(false);
    expect(looksLikePersonalToken("eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.sig")).toBe(false);
  });
});

describe("hashToken / displayPrefix", () => {
  it("is a stable sha-256 hex digest", () => {
    expect(hashToken("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    const t = generateToken();
    expect(hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(t)).toBe(hashToken(t));
  });
  it("shows only the first few characters", () => {
    const t = generateToken();
    expect(displayPrefix(t)).toBe(t.slice(0, 11));
    expect(displayPrefix(t).length).toBeLessThan(t.length);
  });
});

describe("normalizeScopes", () => {
  it("keeps known scopes once, in canonical order", () => {
    expect(normalizeScopes(["notes:write", "read", "read", "admin", 3])).toEqual(["read", "notes:write"]);
    expect(normalizeScopes([])).toEqual([]);
  });
});

describe("toolAllowed", () => {
  it("lets an OAuth session use every tool", () => {
    expect(toolAllowed("create_note", null)).toBe(true);
    expect(toolAllowed("anything_new", null)).toBe(true);
  });
  it("limits a key to its scopes", () => {
    expect(toolAllowed("get_today", ["read"])).toBe(true);
    expect(toolAllowed("search_notes", ["read"])).toBe(true);
    expect(toolAllowed("create_note", ["read"])).toBe(false);
    expect(toolAllowed("morning_checkin", ["read"])).toBe(false);
    expect(toolAllowed("morning_checkin", ["log"])).toBe(true);
    expect(toolAllowed("log_water", ["log"])).toBe(true);
    expect(toolAllowed("get_note", ["notes:write"])).toBe(false);
    expect(toolAllowed("append_to_note", ["read", "notes:write"])).toBe(true);
  });
  it("refuses keys a tool that has no scope", () => {
    expect(toolAllowed("delete_everything", [...MCP_SCOPES])).toBe(false);
  });
  it("maps every tool to a known scope", () => {
    for (const s of Object.values(TOOL_SCOPES)) expect(MCP_SCOPES).toContain(s);
  });
});

describe("mintUserJwt", () => {
  it("signs an authenticated user token that verifies and expires", () => {
    const jwt = mintUserJwt({ sub: "user-1", secret: SECRET, nowSeconds: 1000, ttlSeconds: 60 });
    const payload = verifyMintedJwt(jwt, SECRET, 1001) as Record<string, unknown>;
    expect(payload).toMatchObject({ sub: "user-1", role: "authenticated", aud: "authenticated", iat: 1000, exp: 1060 });
    expect(verifyMintedJwt(jwt, SECRET, 1060)).toBeNull();
    expect(verifyMintedJwt(jwt, "y".repeat(40), 1001)).toBeNull();
  });
  it("can't be talked into another role", () => {
    const jwt = mintUserJwt({ sub: "u", secret: SECRET, nowSeconds: 1, extra: { role: "service_role", sub: "other" } });
    expect(verifyMintedJwt(jwt, SECRET, 2)).toMatchObject({ sub: "u", role: "authenticated" });
  });
  it("fails closed without a usable secret", () => {
    expect(() => mintUserJwt({ sub: "u", secret: "" })).toThrow();
    expect(() => mintUserJwt({ sub: "u", secret: "short" })).toThrow();
  });
});
