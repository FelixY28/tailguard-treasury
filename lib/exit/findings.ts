// Deterministic policy checks. The code decides what breaks policy; the agent only explains and digs further.
import type { ScanResult } from "./scan";

export type Severity = "act" | "watch" | "info";
export type Finding = { code: string; severity: Severity; symbol: string; text: string; evidence: string[] };

const pct = (bps: number) => `${(bps / 100).toFixed(2)}%`;

export function evaluate(scan: ScanResult): Finding[] {
  const out: Finding[] = [];
  const p = scan.policy;
  if (!scan.rows.length)
    out.push({ code: "empty", severity: "watch", symbol: "Treasury", text: "No eligible cash holdings were found. Check the address, supported assets and size filter.", evidence: [scan.policyEvidence, scan.totals.evidence] });
  for (const r of scan.rows) {
    const ev = [r.computedEvidence, scan.policyEvidence];
    if (r.priceSource === "par") {
      out.push({ code: "assumed_par", severity: "watch", symbol: r.symbol, text: "USDC price unavailable. Its USD mark assumes parity. Its token balance is unchanged.", evidence: [r.priceEvidence, r.computedEvidence] });
    }
    if (r.paused)
      out.push({ code: "transfers_paused", severity: "act", symbol: r.symbol, text: `${r.symbol}: transfers are paused. Excluded from payment coverage.`, evidence: [r.computedEvidence, ...r.dex.evidence] });
    if (r.frozenAmount)
      out.push({ code: "frozen", severity: "act", symbol: r.symbol, text: `${r.symbol}: frozen account balances are excluded from payment coverage.`, evidence: [r.holdingEvidence, r.computedEvidence] });
    if (!r.powers || r.powers.check.status === "no_baseline")
      out.push({ code: "unchecked_controls", severity: "watch", symbol: r.symbol, text: `${r.symbol}: issuer controls could not be compared to a baseline.`, evidence: [r.computedEvidence] });
    if (r.dex.incomplete || (r.dex.status === "unavailable" && !r.paused && (r.frozenAmount ?? 0) < r.amount))
      out.push({ code: "quote_unavailable", severity: "watch", symbol: r.symbol, text: `${r.symbol}: quote check incomplete. Retry before relying on the estimate.`, evidence: [...ev, ...r.dex.evidence] });
    if (r.priceSource === "missing") {
      out.push({ code: "price_missing", severity: "watch", symbol: r.symbol, text: `${r.symbol}: CoinGecko returned no price this run, so its value is not counted in the totals.`, evidence: [r.priceEvidence, r.computedEvidence] });
    }
    if (r.dex.status === "no_route") {
      out.push({ code: "no_route", severity: "act", symbol: r.symbol, text: `${r.symbol}: no usable USDC route at the sizes tested. Check other sources of funding.`, evidence: [...ev, ...r.dex.evidence] });
    } else if (r.dex.status === "ok" && r.dex.fullImpactBps == null) {
      out.push({ code: "partial_route", severity: "act", symbol: r.symbol, text: `${r.symbol}: no full-size route. Only a smaller trade was quoted within policy.`, evidence: [...ev, ...r.dex.evidence] });
    } else if (r.dex.status === "ok" && r.dex.fullImpactBps! > p.maxExitCostBps) {
      out.push({
        code: "exit_cost_over_limit", severity: "act", symbol: r.symbol,
        text: `${r.symbol}: full-size price impact of ${pct(r.dex.fullImpactBps!)} exceeds the ${pct(p.maxExitCostBps)} limit.`,
        evidence: [...ev, r.dex.evidence[0]],
      });
    } else if (r.dex.status === "ok" && r.dex.fullImpactBps! > p.maxExitCostBps / 2) {
      out.push({ code: "exit_cost_rising", severity: "watch", symbol: r.symbol, text: `${r.symbol}: price impact ${pct(r.dex.fullImpactBps!)}, more than half the ${pct(p.maxExitCostBps)} limit.`, evidence: [...ev, r.dex.evidence[0]] });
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
