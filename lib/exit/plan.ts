// Alternatives under the current quote, never instructions or an authorization.
// The agent explains the plan; it never changes the numbers.
import type { EvidenceLog } from "../evidence";
import type { ScanResult } from "./scan";

export type PlanStep = {
  symbol: string;
  mint: string;
  kind: "dex_now" | "dex_later" | "issuer" | "hold";
  amount: number;
  usd: number;
  usdcOut?: number;
  estCostUsd: number | null;
  text: string;
  signable: boolean; // A DEX candidate only. The live wallet must obtain a fresh quote.
  evidence: string[];
};

const units = (n: number) => Math.round(n).toLocaleString("en-US");

export function buildPlan(scan: ScanResult, log: EvidenceLog) {
  const steps: PlanStep[] = [];
  for (const r of scan.rows) {
    if (r.dex.status === "base") continue;
    const ev = [r.computedEvidence, scan.policyEvidence];
    const left = r.amount - r.dex.exitableAmount;
    if (r.dex.status === "unavailable" || r.priceSource === "missing" || r.frozenAmount || r.dex.incomplete) {
      steps.push({
        symbol: r.symbol, mint: r.mint, kind: "hold", amount: r.amount, usd: r.valueUsd, estCostUsd: null,
        text: `Review ${r.symbol} transfer restrictions and refresh missing data before requesting a new quote. Exposure remains.`,
        signable: false, evidence: [...ev, ...r.dex.evidence],
      });
    } else if (r.dex.status === "ok" && r.dex.usdcOut != null && r.dex.exitableAmount > 0 && left > 0) {
      const cost = r.dex.exitableImpactBps != null ? (r.dex.exitableUsd * r.dex.exitableImpactBps) / 10000 : null;
      steps.push({
        symbol: r.symbol, mint: r.mint, kind: "dex_now", amount: r.dex.exitableAmount, usd: r.dex.exitableUsd, estCostUsd: cost,
        usdcOut: r.dex.usdcOut,
        text: `${scan.mode === "simulated" ? "Modeled" : "Quoted"} partial swap: about ${units(r.dex.exitableAmount)} ${r.symbol} for ${units(r.dex.usdcOut)} USDC. Refresh before considering a trade.`,
        signable: scan.mode === "live", evidence: [...ev, ...(r.dex.exitableEvidence ? [r.dex.exitableEvidence] : [])],
      });
      const leftUsd = left * (r.priceUsd ?? 0);
      steps.push({
        symbol: r.symbol, mint: r.mint, kind: "dex_later", amount: left, usd: leftUsd, estCostUsd: null,
        text: `Waiting on all or part of ${r.symbol} retains price and liquidity risk. Recheck quotes and controls. Verify issuer access, fees and timing separately.`,
        signable: false, evidence: ev,
      });
    } else if (r.dex.status === "no_route" || !r.dex.exitableAmount) {
      steps.push({
        symbol: r.symbol, mint: r.mint, kind: "issuer", amount: r.amount, usd: r.valueUsd, estCostUsd: null,
        text: `No tested ${r.symbol} size qualified. Check issuer access, fees and timing or wait and reassess. Recovery is uncertain.`,
        signable: false, evidence: [...ev, ...r.dex.evidence],
      });
    }
  }
  const sellNowUsd = steps.filter((s) => s.kind === "dex_now").reduce((s, x) => s + x.usd, 0);
  const costNowUsd = steps.filter((s) => s.kind === "dex_now").reduce((s, x) => s + (x.estCostUsd ?? 0), 0);
  const evidenceId = log.add({
    source: "computed",
    endpoint: "exit plan (code)",
    params: { steps: String(steps.length), inputs: [...new Set(steps.flatMap(s => s.evidence))].join(",") },
    summary: {
      sell_now_usd: Math.round(sellNowUsd),
      sell_now_est_cost_usd: Math.round(costNowUsd),
      impact_basis: "Marked USD times quoted price impact. Excludes slippage and network fees.",
      partial_output_usdc: steps.reduce((sum, s) => sum + (s.usdcOut ?? 0), 0),
      later_usd: Math.round(steps.filter((s) => s.kind !== "dex_now").reduce((s, x) => s + x.usd, 0)),
      ...Object.fromEntries(steps.flatMap((s, i) => [[`step${i + 1}_${s.symbol}_amount`, Math.round(s.amount)], [`step${i + 1}_usd`, Math.round(s.usd)]])),
    },
  });
  return { steps, sellNowUsd, costNowUsd, evidenceId };
}
