import { USDC_MINT } from "../assets";
import type { EvidenceLog } from "../evidence";

export type Quote = { ok: true; impactBps: number; outUsdc: number } | { ok: false; reason: string };

export async function jupiter(path: string, body?: object) {
  const base = process.env.JUPITER_BASE_URL || "https://lite-api.jup.ag/swap/v1";
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (process.env.JUPITER_API_KEY) headers["x-api-key"] = process.env.JUPITER_API_KEY;
  return fetch(base + path, {
    method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, headers,
    cache: "no-store", signal: AbortSignal.timeout(8000), redirect: "error",
  });
}

export async function freshQuote(mint: string, raw: string) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await jupiter(`/quote?inputMint=${mint}&outputMint=${USDC_MINT}&amount=${raw}&slippageBps=50`);
    if (res.status === 429 && !attempt) {
      await new Promise((resolve) => setTimeout(resolve, 1200));
      continue;
    }
    const j = await res.json();
    if ([400, 404].includes(res.status) && ["NO_ROUTES_FOUND","COULD_NOT_FIND_ANY_ROUTE","TOKEN_NOT_TRADABLE","COULD_NOT_FIND_ANY_ROUTE_FOR_THE_GIVEN_INPUT_AMOUNT"].includes(j.errorCode)) return null;
    if (!res.ok || j.inputMint !== mint || j.outputMint !== USDC_MINT || j.inAmount !== raw ||
        j.swapMode !== "ExactIn" || j.slippageBps !== 50 || !/^[1-9]\d{0,19}$/.test(j.outAmount) ||
        typeof j.priceImpactPct !== "string" || !j.priceImpactPct.trim() || !Number.isFinite(Number(j.priceImpactPct))) {
      throw new Error("Quote unavailable");
    }
    return j;
  }
  throw new Error("Quote unavailable");
}

export async function quoteToUsdc(mint: string, symbol: string, decimals: number, amount: number, log: EvidenceLog): Promise<Quote & { evidenceId: string }> {
  const raw = BigInt(Math.floor(amount * 10 ** decimals)).toString();
  let q: Quote;
  try {
    const j = await freshQuote(mint, raw);
    q = j ? { ok: true, impactBps: Math.abs(Number(j.priceImpactPct)) * 10000, outUsdc: Number(j.outAmount) / 1e6 }
      : { ok: false, reason: "no route" };
  } catch {
    q = { ok: false, reason: "unavailable" };
  }
  const evidenceId = log.add({
    source: "jupiter",
    endpoint: "/swap/v1/quote",
    params: { sell: `${Number(raw) / 10 ** decimals} ${symbol}`, raw, buy: "USDC" },
    summary: q.ok ? { price_impact_pct: q.impactBps / 100, out_usdc: q.outUsdc } : { error: q.reason },
  });
  return { ...q, evidenceId };
}
