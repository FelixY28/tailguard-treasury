import { describe, expect, it } from "vitest";
import { dexCapacity } from "../lib/exit/capacity";

// Fake market: impact grows linearly, 1 bp per 10,000 tokens.
const linear = async (amt: number) => ({ ok: true, impactBps: amt / 10_000 });

describe("dexCapacity", () => {
  it("returns the full position when one trade is within the limit", async () => {
    const r = await dexCapacity(300_000, 50, linear);
    expect(r).toMatchObject({ status: "ok", exitableAmount: 300_000, searched: false });
  });

  it("finds the largest amount under the limit when the full trade is too costly", async () => {
    const r = await dexCapacity(1_000_000, 50, linear, 8); // true answer: 500,000
    if (r.status !== "ok") throw new Error("expected ok");
    expect(r.fullImpactBps).toBe(100);
    expect(r.exitableAmount).toBeLessThanOrEqual(500_000);
    expect(r.exitableAmount).toBeGreaterThan(495_000);
  });

  it("never reports an amount whose quote broke the limit", async () => {
    const r = await dexCapacity(1_000_000, 50, linear, 5);
    if (r.status !== "ok") throw new Error("expected ok");
    expect((await linear(r.exitableAmount)).impactBps).toBeLessThanOrEqual(50);
  });

  it("reports no_route when the DEX cannot sell the token at all", async () => {
    const r = await dexCapacity(1_000, 50, async () => ({ ok: false }));
    expect(r).toEqual({ status: "no_route", exitableAmount: 0 });
  });

  it("uses at most 1 + steps quotes", async () => {
    let calls = 0;
    await dexCapacity(1_000_000, 50, async (a) => { calls++; return linear(a); }, 5);
    expect(calls).toBe(6);
  });
});
