import { USDC_MINT } from "../assets";
import type { EvidenceLog } from "../evidence";

export type Quote = { ok: true; impactBps: number; outUsdc: number } | { ok: false; reason: string };

// Quote selling `amount` (ui units) of a token for USDC. One call = one evidence row.
export async function quoteToUsdc(mint: string, symbol: string, decimals: number, amount: number, log: EvidenceLog): Promise<Quote & { evidenceId: string }> {
  const base = process.env.JUPITER_BASE_URL || "https://lite-api.jup.ag/swap/v1";
  const raw = BigInt(Math.floor(amount * 10 ** decimals)).toString();
  const url = `${base}/quote?inputMint=${mint}&outputMint=${USDC_MINT}&amount=${raw}&slippageBps=50`;
  const headers: Record<string, string> = {};
  if (process.env.JUPITER_API_KEY) headers["x-api-key"] = process.env.JUPITER_API_KEY;
  let j: Record<string, unknown> = {};
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, { headers, cache: "no-store" });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 1200 * (attempt + 1))); continue; }
    j = await res.json();
    break;
  }
  let q: Quote;
  if (typeof j.priceImpactPct === "string") {
    // priceImpactPct is a fraction: 0.0053 = 0.53%
    q = { ok: true, impactBps: Number(j.priceImpactPct) * 10000, outUsdc: Number(j.outAmount) / 1e6 };
  } else {
    q = { ok: false, reason: String(j.error ?? j.errorCode ?? "no route") };
  }
  const evidenceId = log.add({
    source: "jupiter",
    endpoint: "/swap/v1/quote",
    params: { sell: `${Math.round(amount).toLocaleString("en-US")} ${symbol}`, buy: "USDC" },
    summary: q.ok ? { price_impact_pct: Number((q.impactBps / 100).toFixed(3)), out_usdc: Math.round(q.outUsdc) } : { error: q.reason },
  });
  return { ...q, evidenceId };
}
