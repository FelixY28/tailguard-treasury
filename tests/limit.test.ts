import { describe, expect, it } from "vitest";
import { clientKey, Limiter, TtlCache } from "../lib/guard/limit";

describe("Limiter", () => {
  it("allows up to the per-client limit inside the window, then refuses with a retry time", () => {
    let t = Date.parse("2026-12-15T10:00:00Z");
    const l = new Limiter({ windowMs: 600_000, perClient: 2, perDay: 100 }, () => t);
    expect(l.take("a").ok).toBe(true);
    t += 1000;
    expect(l.take("a").ok).toBe(true);
    const r = l.take("a");
    expect(r).toMatchObject({ ok: false, reason: "client" });
    if (!r.ok) expect(r.retryAfterSec).toBe(599);
    expect(l.take("b").ok).toBe(true);
    t += 600_000;
    expect(l.take("a").ok).toBe(true);
  });

  it("stops all clients at the daily cap and resets at UTC midnight", () => {
    let t = Date.parse("2026-12-15T23:59:00Z");
    const l = new Limiter({ windowMs: 600_000, perClient: 10, perDay: 2 }, () => t);
    expect(l.take("a").ok).toBe(true);
    expect(l.take("b").ok).toBe(true);
    const r = l.take("c");
    expect(r).toMatchObject({ ok: false, reason: "day", retryAfterSec: 60 });
    t += 61_000;
    expect(l.take("c").ok).toBe(true);
  });
});

describe("TtlCache", () => {
  it("expires entries after the TTL", () => {
    let t = 0;
    const c = new TtlCache<number>(1000, () => t);
    c.set("k", 1);
    t = 999;
    expect(c.get("k")).toBe(1);
    t = 1000;
    expect(c.get("k")).toBeUndefined();
  });
});

describe("clientKey", () => {
  it("uses the first forwarded address", () => {
    const req = new Request("http://x", { headers: { "x-forwarded-for": "1.2.3.4, 10.0.0.1" } });
    expect(clientKey(req)).toBe("1.2.3.4");
    expect(clientKey(new Request("http://x"))).toBe("unknown");
  });
});

describe("draft route limit", () => {
  it("returns 429 with Retry-After after 4 drafts from one address in 10 minutes", async () => {
    const { POST } = await import("../app/api/swap/draft/route");
    const send = () => POST(new Request("https://example.test", { method: "POST", headers: { "x-forwarded-for": "9.9.9.9" }, body: "{}" }));
    for (let i = 0; i < 4; i++) expect((await send()).status).toBe(400);
    const r = await send();
    expect(r.status).toBe(429);
    expect(Number(r.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect((await r.json()).error).toMatch(/Too many checks/);
  });
});
