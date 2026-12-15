import { describe, expect, it } from "vitest";
import { simulatedSources } from "../lib/agent/scenario";
import { scan, DEFAULT_POLICY } from "../lib/exit/scan";
import { evaluate } from "../lib/exit/findings";
import { buildPlan } from "../lib/exit/plan";
import { EvidenceLog } from "../lib/evidence";

// The stress test runs entirely on recorded data, so it is deterministic and needs no network.
describe("stress test: USDG liquidity drain", async () => {
  const log = new EvidenceLog(true);
  const s = await scan("ignored", DEFAULT_POLICY, simulatedSources(), log);
  const findings = evaluate(s);

  it("every evidence row is marked simulated", () => {
    expect(s.mode).toBe("simulated");
    expect(s.evidence.every((e) => e.simulated === true)).toBe(true);
  });

  it("rules flag USDG to act on cost and peg, PYUSD to watch", () => {
    expect(findings.filter((f) => f.severity === "act").map((f) => `${f.symbol}:${f.code}`)).toEqual(["USDG:exit_cost_over_limit", "USDG:depeg"]);
    expect(findings.filter((f) => f.severity === "watch").map((f) => f.symbol)).toEqual(["PYUSD", "PYUSD"]);
  });

  it("USDG exitable amount is within policy and about 50/412 of the holding", () => {
    const usdg = s.rows.find((r) => r.symbol === "USDG")!;
    expect(usdg.dex.exitableImpactBps!).toBeLessThanOrEqual(50);
    expect(usdg.dex.exitableAmount / usdg.amount).toBeGreaterThan((50 / 412) * 0.94);
    expect(usdg.dex.exitableAmount / usdg.amount).toBeLessThanOrEqual(50 / 412);
  });

  it("the modeled partial swap and remaining exposure cannot be signed", () => {
    const p = buildPlan(s, log);
    expect(p.steps.map((x) => `${x.symbol}:${x.kind}`)).toEqual(["USDG:dex_now", "USDG:dex_later"]);
    expect(p.steps.every(step => !step.signable)).toBe(true);
    expect(p.costNowUsd).toBeGreaterThan(0);
  });

  it("a missing price never drops a position: USDC counts 1:1, others are kept and flagged", async () => {
    const src = simulatedSources();
    const s2 = await scan("ignored", DEFAULT_POLICY, {
      ...src,
      prices: async (mints, l) => {
        const r = await src.prices(mints, l);
        for (const m of mints) if (m.startsWith("EPjF") || m.startsWith("Es9v")) r.prices[m] = null; // USDC, USDT
        return r;
      },
    }, new EvidenceLog(true));
    const usdc = s2.rows.find((r) => r.symbol === "USDC")!;
    expect(usdc.priceSource).toBe("par");
    expect(usdc.valueUsd).toBeCloseTo(usdc.amount);
    const usdt = s2.rows.find((r) => r.symbol === "USDT")!;
    expect(usdt.priceSource).toBe("missing");
    expect(evaluate(s2).some((f) => f.symbol === "USDT" && f.code === "price_missing")).toBe(true);
  });

  it("other assets keep their recorded, real values", () => {
    const usdt = s.rows.find((r) => r.symbol === "USDT")!;
    expect(usdt.dex.exitableAmount).toBe(usdt.amount);
  });
});
