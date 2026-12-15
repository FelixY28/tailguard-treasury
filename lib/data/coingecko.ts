import type { EvidenceLog } from "../evidence";

async function cg(path: string) {
  const base = process.env.COINGECKO_BASE_URL || "https://pro-api.coingecko.com/api/v3";
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("COINGECKO_API_KEY is not set");
  const res = await fetch(base + path, { headers: { "x-cg-pro-api-key": key }, cache: "no-store", signal: AbortSignal.timeout(8000), redirect: "error" });
  if (!res.ok) throw new Error(`CoinGecko ${path}: HTTP ${res.status}`);
  return res.json();
}

// Batch prices. The batch call sometimes returns null for a token it priced a minute earlier,
// so tokens left without a price are asked for once more, one by one. Still missing stays null.
export async function getPrices(mints: string[], log: EvidenceLog) {
  const fetchBatch = async (ms: string[]) => {
    const j = await cg(`/onchain/simple/networks/solana/token_price/${ms.join(",")}`);
    return j.data.attributes.token_prices as Record<string, string | null>;
  };
  const raw = await fetchBatch(mints);
  const prices: Record<string, number | null> = {};
  const price = (v: string | null) => Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null;
  for (const m of mints) prices[m] = price(raw[m]);
  const retried: string[] = [];
  for (const m of mints.filter((x) => prices[x] == null)) {
    const r = await fetchBatch([m]).catch(() => ({} as Record<string, string | null>));
    prices[m] = price(r[m]);
    retried.push(m.slice(0, 6));
  }
  const evidenceId = log.add({
    source: "coingecko",
    endpoint: "/onchain/simple/networks/solana/token_price/{mints}",
    params: { mints: String(mints.length), ...(retried.length ? { retried: retried.join(",") } : {}) },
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

export type PoolInfo = { name: string; dex: string; reserveUsd: number; volume24hUsd: number; priceUsd: number };

// Top DEX pools for a token on Solana, deepest first. Used by the agent to explain why exit cost moved.
export async function getPools(mint: string, symbol: string, log: EvidenceLog) {
  const j = await cg(`/onchain/networks/solana/tokens/${mint}/pools?page=1`);
  const pools = cleanPools((j.data as { attributes: Record<string, unknown>; relationships: { dex: { data: { id: string } } } }[])
    .map((p) => ({
      name: String(p.attributes.name),
      dex: p.relationships.dex.data.id,
      reserveUsd: Number(p.attributes.reserve_in_usd ?? 0),
      volume24hUsd: Number((p.attributes.volume_usd as Record<string, string>)?.h24 ?? 0),
      priceUsd: Number(p.attributes.base_token_price_usd ?? 0),
    })));
  const evidenceId = logPools(log, symbol, pools);
  return { pools, evidenceId };
}

export function logPools(log: EvidenceLog, symbol: string, pools: PoolInfo[], fetchedAt?: string) {
  const total = pools.reduce((s, p) => s + p.reserveUsd, 0);
  const summary: Record<string, number | string> = { pools: pools.length, total_reserve_usd: Math.round(total) };
  pools.forEach((p, i) => {
    summary[`p${i + 1}`] = `${p.name} (${p.dex})`;
    summary[`p${i + 1}_reserve_usd`] = Math.round(p.reserveUsd);
    summary[`p${i + 1}_volume24h_usd`] = Math.round(p.volume24hUsd);
  });
  return log.add({ source: "coingecko", endpoint: "/onchain/networks/solana/tokens/{mint}/pools", params: { token: symbol }, summary }, fetchedAt);
}

// Spam and stale pools report huge reserves with no trading. Keep pools that actually trade:
// 24h volume >= $1K, reserve under $1B, and reserve at most 1,000x daily volume. Deepest 5 first.
export function cleanPools(pools: PoolInfo[]): PoolInfo[] {
  return pools
    .filter((p) => Number.isFinite(p.volume24hUsd) && p.volume24hUsd >= 1000 && p.reserveUsd > 0 && p.reserveUsd < 1e9 && p.reserveUsd <= 1000 * p.volume24hUsd)
    .sort((a, b) => b.reserveUsd - a.reserveUsd)
    .slice(0, 5);
}
