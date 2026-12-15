// Deterministic policy checks. The code decides what breaks policy; the agent only explains and digs further.
import type { ScanResult } from "./scan";

export type Severity = "act" | "watch" | "info";
export type Finding = { code: string; severity: Severity; symbol: string; text: string; evidence: string[] };

const pct = (bps: number) => `${(bps / 100).toFixed(2)}%`;
const usd = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${(n / 1e3).toFixed(1)}K`);

export function evaluate(scan: ScanResult): Finding[] {
  const out: Finding[] = [];
  const p = scan.policy;
  for (const r of scan.rows) {
    const ev = [r.computedEvidence, scan.policyEvidence];
    if (r.priceSource === "missing") {
      out.push({ code: "price_missing", severity: "watch", symbol: r.symbol, text: `${r.symbol}: CoinGecko returned no price this run, so its value is not counted in the totals.`, evidence: [r.priceEvidence, r.computedEvidence] });
    }
    if (r.dex.status === "no_route") {
      out.push({ code: "no_route", severity: "act", symbol: r.symbol, text: `${r.symbol}: no DEX route to USDC; exit needs the issuer or a plan.`, evidence: [...ev, ...r.dex.evidence] });
    } else if (r.dex.status === "ok" && r.dex.fullImpactBps! > p.maxExitCostBps) {
      out.push({
        code: "exit_cost_over_limit", severity: "act", symbol: r.symbol,
        text: `${r.symbol}: selling all ${usd(r.valueUsd)} in one trade costs ${pct(r.dex.fullImpactBps!)}, over the ${pct(p.maxExitCostBps)} limit. ${usd(r.dex.exitableUsd)} can exit within policy.`,
        evidence: [...ev, r.dex.evidence[0]],
      });
    } else if (r.dex.status === "ok" && r.dex.fullImpactBps! > p.maxExitCostBps / 2) {
      out.push({ code: "exit_cost_rising", severity: "watch", symbol: r.symbol, text: `${r.symbol}: one-trade exit cost ${pct(r.dex.fullImpactBps!)}, more than half the ${pct(p.maxExitCostBps)} limit.`, evidence: [...ev, r.dex.evidence[0]] });
    }
    if (r.depegBps != null && r.depegBps >= p.depegActBps) {
      out.push({ code: "depeg", severity: "act", symbol: r.symbol, text: `${r.symbol}: price $${r.priceUsd!.toFixed(4)}, ${pct(r.depegBps)} off its $1 peg (act level ${pct(p.depegActBps)}).`, evidence: [...ev, r.priceEvidence] });
    } else if (r.depegBps != null && r.depegBps >= p.depegWatchBps) {
      out.push({ code: "depeg", severity: "watch", symbol: r.symbol, text: `${r.symbol}: price $${r.priceUsd!.toFixed(4)}, ${pct(r.depegBps)} off its $1 peg (watch level ${pct(p.depegWatchBps)}).`, evidence: [...ev, r.priceEvidence] });
    }
    if (r.powers?.check.status === "changed") {
      out.push({ code: "issuer_power_changed", severity: "act", symbol: r.symbol, text: `${r.symbol}: issuer controls changed (${r.powers.check.changes.map((c) => c.field).join(", ")}).`, evidence: [r.powers.evidenceId] });
    }
  }
  const order: Record<Severity, number> = { act: 0, watch: 1, info: 2 };
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
}
