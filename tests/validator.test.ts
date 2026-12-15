import { describe, expect, it } from "vitest";
import type { Evidence } from "../lib/evidence";
import { extractNumbers, validateBrief, validateItem } from "../lib/agent/validator";

const ev = (id: string, summary: Evidence["summary"], params: Evidence["params"] = {}): Evidence => ({ id, source: "computed", endpoint: "test", params, fetchedAt: "2026-12-15T00:00:00Z", summary });
const EVIDENCE = [
  ev("E1", { max_exit_cost_pct: 0.5, max_exit_cost_bps: 50 }),
  ev("E2", { value_usd: 958412, exitable_usd: 89911, exitable_pct: 9.4, sell_all_cost_pct: 4.12, price_usd: 0.9812, depeg_bps: 188 }),
  ev("E3", { price_impact_pct: 4.12, out_usdc: 919000 }),
];

describe("numbers in text", () => {
  it("reads money, percent, bps and suffixes; skips tags, dates, small counts and time windows", () => {
    const n = extractNumbers("USDG [E2] fell 1.88% (188 bps) to $0.9812 on 2026-12-15; $89.9K exits, 3 slices, 24h volume $1.2M");
    expect(n.map((x) => x.raw)).toEqual(["1.88%", "188 bps", "$0.9812", "$89.9K", "$1.2M"]);
    expect(n[3].value).toBeCloseTo(89900);
  });
});

describe("validator", () => {
  it("passes numbers that match the cited evidence at the shown precision", () => {
    const r = validateItem({ text: "Only $89.9K of $958.4K (9.4%) can exit; one-trade cost 4.12% vs the 0.50% limit.", evidence_ids: ["E2"] }, EVIDENCE, ["E1"]);
    expect(r.problems).toEqual([]);
    expect(r.ok).toBe(true);
  });

  it("blocks a planted number that is in no evidence", () => {
    const r = validateItem({ text: "Selling all USDG costs 7.70%.", evidence_ids: ["E2", "E3"] }, EVIDENCE);
    expect(r.ok).toBe(false);
    expect(r.problems[0]).toContain("7.70%");
  });

  it("blocks a real number cited to the wrong evidence row", () => {
    expect(validateItem({ text: "Price $0.9812.", evidence_ids: ["E3"] }, EVIDENCE).ok).toBe(false);
  });

  it("blocks a sum the model computed itself", () => {
    // 958,412 + 89,911 = 1,048,323 is not in any evidence row
    expect(validateItem({ text: "Combined $1.05M.", evidence_ids: ["E2"] }, EVIDENCE).ok).toBe(false);
  });

  it("blocks citations of evidence that does not exist, and numbers with no citation", () => {
    expect(validateItem({ text: "Cost 4.12%.", evidence_ids: ["E99"] }, EVIDENCE).problems).toContain("cites E99, which does not exist");
    expect(validateItem({ text: "Cost 4.12%.", evidence_ids: [] }, EVIDENCE).ok).toBe(false);
  });

  it("accepts plain wording with no numbers", () => {
    expect(validateItem({ text: "Keep PYUSD on watch and re-check next run.", evidence_ids: [] }, EVIDENCE).ok).toBe(true);
  });

  it("splits a brief into passed and blocked", () => {
    const v = validateBrief([{ text: "Cost 4.12%.", evidence_ids: ["E3"] }, { text: "Cost 9.99%.", evidence_ids: ["E3"] }], EVIDENCE);
    expect(v.passed).toHaveLength(1);
    expect(v.blocked).toHaveLength(1);
  });
});
