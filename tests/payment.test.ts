import { describe, expect, it } from "vitest";
import { simulatedSources } from "../lib/agent/scenario";
import { dexCapacity } from "../lib/exit/capacity";
import { evaluate } from "../lib/exit/findings";
import { payment } from "../lib/exit/payment";
import { buildPlan } from "../lib/exit/plan";
import { EvidenceLog } from "../lib/evidence";
import { scan, DEFAULT_POLICY, type Sources } from "../lib/exit/scan";

function run(overrides: Partial<Sources> = {}) {
  return scan("test", DEFAULT_POLICY, { ...simulatedSources(), ...overrides });
}

describe("coverage uses the actual tested output", () => {
  it("uses USDC units, independent of market marks and price impact", async () => {
    const s = await run({
      quote: async (a, amount, log) => ({ ...await simulatedSources().quote(a, amount, log), ok: true, impactBps: 50, outUsdc: 1999.125 }),
    });
    const held = s.rows.find(r => r.symbol === "USDC")!;
    const cash = payment(s, null);
    expect(cash.held).toBe(held.amount);
    expect(cash.quoted).toBe(1999.125 * (s.rows.length - 1));
    expect(cash.gap).toBeNull();
    expect(cash.headroom).toBeNull();
    expect(cash.withoutUSDG).toBeCloseTo(cash.total - 1999.125, 6);
    expect(payment(s, cash.total + 5)).toMatchObject({ gap: 5, headroom: 0 });
    expect(payment(s, cash.total - 5)).toMatchObject({ gap: 0, headroom: 5 });
    expect(payment(s, 0).headroom).toBeCloseTo(cash.total, 6);
    expect(payment(s, -1).gap).toBeNull();
    expect(payment(s, NaN).gap).toBeNull();
  });
  it("reproduces the payment stress case across three funding decisions", async () => {
    const stress = await run();
    const before = await scan("test", DEFAULT_POLICY, simulatedSources(true));
    expect(payment(before, 13e6).gap).toBe(0);
    expect(payment(stress, 13e6).gap).toBeCloseTo(261751.642552, 5);
    expect(payment(stress, 12.5e6).withoutUSDG).toBeCloseTo(12622556.11165, 5);
    expect(payment(stress, 7e6).held).toBeGreaterThan(7e6);
    expect(payment(stress, 12738248.357448)).toMatchObject({ gap: 0, headroom: 0 });
    expect(payment(stress, 12738248.357449).gap).toBe(0.000001);
  });
  it("credits exactly the winning partial quote and tracks unconverted marks separately", async () => {
    const s = await run();
    const r = s.rows.find(x => x.symbol === "USDG")!;
    expect(r.dex.usdcOut).toBeGreaterThan(0);
    expect(r.dex.usdcOut).toBeLessThan(r.dex.exitableUsd);
    expect(s.evidence.find(e => e.id === r.dex.exitableEvidence)?.summary.out_usdc).toBeCloseTo(r.dex.usdcOut!, 0);
    expect(payment(s, 1).remainingUsd).toBeCloseTo(r.valueUsd - r.dex.exitableUsd, 4);
    expect(payment(s, 1).total - payment(s, 1).withoutUSDG).toBeCloseTo(r.dex.usdcOut!, 5);
  });
  it("keeps USDC units but withholds unpriced swaps and warns on missing marks", async () => {
    const s = await run({ prices: async () => ({ prices: {}, evidenceId: "missing" }) });
    const p = payment(s, null);
    expect(p.quoted).toBe(0);
    expect(p.held).toBeGreaterThan(0);
    expect(p.unknown).toContain("USDC");
    expect(p.unknown).toContain("USDG");
    expect(evaluate(s).some(f => f.symbol === "USDC")).toBe(true);
  });
  it("keeps frozen amounts on the books but out of spendable balances and drafts", async () => {
    const src = simulatedSources();
    const s = await run({ holdings: async (address, log) =>
      (await src.holdings(address, log)).map(h => ({ ...h, frozenAmount: h.asset.symbol === "USDC" ? h.amount - 100 : h.amount })) });
    expect(payment(s, 150)).toMatchObject({ held: 100, quoted: 0, gap: 50 });
    expect(s.totals.valueUsd).toBeGreaterThan(1e6);
    expect(buildPlan(s, new EvidenceLog(true)).steps.every(step => !step.signable)).toBe(true);
    expect(evaluate(s).some(f => f.code === "frozen")).toBe(true);
  });
  it("keeps a small USDC balance and treats an exact upper watch threshold as inclusive", async () => {
    const src = simulatedSources();
    const s = await run({
      holdings: async (address, log) => (await src.holdings(address, log)).filter(h => h.asset.symbol === "USDC").map(h => ({ ...h, amount: 80 })),
      prices: async mints => ({ prices: { [mints[0]]: 1.003 }, evidenceId: "threshold" }),
    });
    expect(payment(s, 70)).toMatchObject({ held: 80, quoted: 0, gap: 0 });
    expect(evaluate(s)).toContainEqual(expect.objectContaining({ code: "depeg", severity: "watch" }));
  });
  it("never suggests automatic liquidation or guaranteed issuer redemption", async () => {
    const s = await run({ quote: async () => ({ ok: false, reason: "no route", evidenceId: "none" }) });
    const plan = buildPlan(s, new EvidenceLog(true));
    expect(plan.steps.length).toBeGreaterThan(0);
    expect(plan.steps.every(step => !step.signable && step.text.includes("Check issuer"))).toBe(true);
    expect(evaluate(s).some(f => f.code === "no_route")).toBe(true);
  });
  it("fails closed on malformed output and distinguishes outages from liquidity", async () => {
    for (const quote of [
      async () => ({ ok: true as const, outUsdc: NaN, impactBps: 2, evidenceId: "broken" }),
      async () => ({ ok: false as const, reason: "unavailable", evidenceId: "timeout" }),
      async () => { throw new Error("sensitive upstream error"); },
    ]) {
      const s = await run({ quote });
      expect(payment(s, null).quoted).toBe(0);
      expect(evaluate(s).some(f => f.code === "quote_unavailable")).toBe(true);
      expect(evaluate(s).some(f => f.code === "no_route")).toBe(false);
      expect(JSON.stringify(s)).not.toContain("sensitive upstream error");
    }
  });
  it("cannot mark an empty treasury all clear", async () => {
    const s = await run({ holdings: async () => [] });
    expect(evaluate(s).some(f => f.severity === "watch")).toBe(true);
  });
  it("checks transfers and detects changes independently of target coverage", async () => {
    const src = simulatedSources();
    const s = await run({ mintPowers: async (mints, log) => {
      const result = structuredClone(await src.mintPowers(mints, log));
      for (const p of Object.values(result.powers)) if (p) p.paused = true;
      return result;
    } });
    expect(payment(s, 200).total).toBe(0);
    expect(evaluate(s).some(f => f.code === "transfers_paused")).toBe(true);
  });
});

describe("size search under missing routes", () => {
  it("tests smaller sizes without pretending a full route was available", async () => {
    const result = await dexCapacity(8000, 50, async size => size <= 2000 ? { ok: true, impactBps: 50 } : { ok: false });
    expect(result).toMatchObject({ status: "ok", exitableAmount: 2000, exitableImpactBps: 50 });
    expect(result).not.toHaveProperty("fullImpactBps", 0);
  });
  it("does not invent a trade when every quote breaches policy", async () => {
    const result = await dexCapacity(8000, 50, async () => ({ ok: true, impactBps: 50.001 }));
    expect(result).toMatchObject({ status: "ok", exitableAmount: 0 });
  });
});
