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

  it("stays within the limit when cost grows faster than size and the first guess overshoots", async () => {
    // 1M -> 400 bps, quadratic: true answer for 50 bps is 1M * sqrt(50/400) ~ 353,553
    const quad = async (amt: number) => ({ ok: true, impactBps: 400 * (amt / 1_000_000) ** 2 });
    const r = await dexCapacity(1_000_000, 50, quad);
    if (r.status !== "ok") throw new Error("expected ok");
    expect((await quad(r.exitableAmount)).impactBps).toBeLessThanOrEqual(50);
    expect(r.exitableAmount).toBeGreaterThan(300_000);
  });

  it("small exitable share is found to within a few percent (USDG stress case)", async () => {
    const lin = async (amt: number) => ({ ok: true, impactBps: 412 * (amt / 976_769) });
    const r = await dexCapacity(976_769, 50, lin);
    if (r.status !== "ok") throw new Error("expected ok");
    expect(r.exitableAmount / (976_769 * 50 / 412)).toBeGreaterThan(0.97);
  });
});
