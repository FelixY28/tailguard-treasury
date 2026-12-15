// Deterministic exit plan: what to sell now within policy, and what to do with the rest.
// The agent explains the plan; it never changes the numbers.
import type { EvidenceLog } from "../evidence";
import type { ScanResult } from "./scan";

export type PlanStep = {
  symbol: string;
  mint: string;
  kind: "dex_now" | "dex_later" | "issuer" | "hold";
  amount: number;
  usd: number;
  estCostUsd: number | null;
  text: string;
  signable: boolean; // a DEX swap the signer can review and sign in their wallet
  evidence: string[];
};

const usd = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${n.toFixed(0)}`);

export function buildPlan(scan: ScanResult, log: EvidenceLog) {
  const steps: PlanStep[] = [];
  for (const r of scan.rows) {
    if (r.dex.status === "base") continue;
    const ev = [r.computedEvidence];
    const left = r.amount - r.dex.exitableAmount;
    if (r.dex.status === "ok" && r.dex.exitableAmount > 0 && left > r.amount * 0.001) {
      const cost = r.dex.exitableImpactBps != null ? (r.dex.exitableUsd * r.dex.exitableImpactBps) / 10000 : null;
      steps.push({
        symbol: r.symbol, mint: r.mint, kind: "dex_now", amount: r.dex.exitableAmount, usd: r.dex.exitableUsd, estCostUsd: cost,
        text: `Sell ${Math.round(r.dex.exitableAmount).toLocaleString("en-US")} ${r.symbol} (${usd(r.dex.exitableUsd)}) now via Jupiter, within the cost limit.`,
        signable: true, evidence: [...ev, ...(r.dex.exitableEvidence ? [r.dex.exitableEvidence] : [])],
      });
      const tranches = Math.ceil(left / Math.max(r.dex.exitableAmount, 1));
      const leftUsd = left * (r.priceUsd ?? 0);
      steps.push(
        r.issuer.verified
          ? { symbol: r.symbol, mint: r.mint, kind: "issuer", amount: left, usd: leftUsd, estCostUsd: null, text: `Redeem the other ${usd(leftUsd)} with the issuer if eligible (${r.issuer.who}; ${r.issuer.time}).`, signable: false, evidence: ev }
          : { symbol: r.symbol, mint: r.mint, kind: "dex_later", amount: left, usd: leftUsd, estCostUsd: null, text: `Hold the other ${usd(leftUsd)}; re-quote each hour and sell in up to ${tranches} more slices while the cost stays within the limit. Issuer redemption terms for ${r.symbol} are not verified.`, signable: false, evidence: ev },
      );
    } else if (r.dex.status === "no_route") {
      steps.push({ symbol: r.symbol, mint: r.mint, kind: "issuer", amount: r.amount, usd: r.valueUsd, estCostUsd: null, text: `No DEX route: redeem ${usd(r.valueUsd)} with the issuer (${r.issuer.who}).`, signable: false, evidence: [...ev, ...r.dex.evidence] });
    }
  }
  const sellNowUsd = steps.filter((s) => s.kind === "dex_now").reduce((s, x) => s + x.usd, 0);
  const costNowUsd = steps.filter((s) => s.kind === "dex_now").reduce((s, x) => s + (x.estCostUsd ?? 0), 0);
  const evidenceId = log.add({
    source: "computed",
    endpoint: "exit plan (code)",
    params: { steps: String(steps.length) },
    summary: {
      sell_now_usd: Math.round(sellNowUsd),
      sell_now_est_cost_usd: Math.round(costNowUsd),
      later_usd: Math.round(steps.filter((s) => s.kind !== "dex_now").reduce((s, x) => s + x.usd, 0)),
      ...Object.fromEntries(steps.flatMap((s, i) => [[`step${i + 1}_${s.symbol}_amount`, Math.round(s.amount)], [`step${i + 1}_usd`, Math.round(s.usd)]])),
    },
  });
  return { steps, sellNowUsd, costNowUsd, evidenceId };
}
