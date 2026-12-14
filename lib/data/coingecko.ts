import type { EvidenceLog } from "../evidence";

async function cg(path: string) {
  const base = process.env.COINGECKO_BASE_URL || "https://pro-api.coingecko.com/api/v3";
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("COINGECKO_API_KEY is not set");
  const res = await fetch(base + path, { headers: { "x-cg-pro-api-key": key }, cache: "no-store" });
  if (!res.ok) throw new Error(`CoinGecko ${path}: HTTP ${res.status}`);
  return res.json();
}

export async function getPrices(mints: string[], log: EvidenceLog) {
  const path = `/onchain/simple/networks/solana/token_price/${mints.join(",")}`;
  const j = await cg(path);
  const raw = j.data.attributes.token_prices as Record<string, string | null>;
  const prices: Record<string, number | null> = {};
  for (const m of mints) prices[m] = raw[m] != null ? Number(raw[m]) : null;
  const evidenceId = log.add({
    source: "coingecko",
    endpoint: "/onchain/simple/networks/solana/token_price/{mints}",
    params: { mints: String(mints.length) },
    summary: Object.fromEntries(mints.map((m) => [m.slice(0, 6), prices[m] != null ? Number(prices[m]!.toFixed(4)) : null])),
  });
  return { prices, evidenceId };
}

export type TokenFlags = { mintAuthority: string | null; freezeAuthority: string | null; holders: number | null; top10Pct: number | null; evidenceId: string };

export async function getTokenFlags(mint: string, symbol: string, log: EvidenceLog): Promise<TokenFlags> {
  const j = await cg(`/onchain/networks/solana/tokens/${mint}/info`);
  const a = j.data.attributes;
  const flags = {
    mintAuthority: a.mint_authority ?? null, // CoinGecko returns "yes"/"no" or null (= not reported)
    freezeAuthority: a.freeze_authority ?? null,
    holders: a.holders?.count ?? null,
    top10Pct: a.holders?.distribution_percentage?.top_10 != null ? Number(a.holders.distribution_percentage.top_10) : null,
  };
  const evidenceId = log.add({
    source: "coingecko",
    endpoint: "/onchain/networks/solana/tokens/{mint}/info",
    params: { token: symbol },
    summary: { mint_authority: flags.mintAuthority, freeze_authority: flags.freezeAuthority, holders: flags.holders, top10_pct: flags.top10Pct },
  });
  return { ...flags, evidenceId };
}
