// Labelled stress test: a real recorded wallet snapshot with a short, listed set of changes.
// Every evidence row produced here carries simulated: true and the UI shows a banner.
import { ASSETS, type Asset } from "../assets";
import type { EvidenceLog } from "../evidence";
import type { Sources } from "../exit/scan";
import type { PoolInfo } from "../data/coingecko";
import { logPools } from "../data/coingecko";
import base from "../../fixtures/scenario-base.json";
import scenarioFile from "../../fixtures/scenario-usdg-drain.json";
import powersBaseline from "../../fixtures/mint-powers-baseline.json";
import type { MintPowers } from "../exit/powers";

type BaseAsset = { amount: number; priceUsd: number; fullImpactBps: number; holders: number | null; top10Pct: number | null; pools: PoolInfo[] };
type Change = { asset: string; field: string; to?: number; pool?: string; reserveUsd?: number; volume24hUsd?: number; text: string };

export const SCENARIO = { ...scenarioFile, baseRecordedAt: base.recordedAt, baseAddress: base.address };
export const BASELINE = {
  ...SCENARIO, id: "baseline", title: "Recorded baseline · modeled quotes", changes: [],
  disclaimer: "Recorded wallet and prices with modeled quotes. This is a simulation, not live market data.",
};

function scenarioAssets(baseline: boolean): Record<string, BaseAsset> {
  const out: Record<string, BaseAsset> = JSON.parse(JSON.stringify(base.assets));
  if (baseline) return out;
  for (const c of scenarioFile.changes as Change[]) {
    const a = out[c.asset];
    if (!a) continue;
    if (c.field === "price" && c.to != null) { a.priceUsd = c.to; a.pools.forEach((p) => (p.priceUsd = c.to!)); }
    if (c.field === "fullImpactBps" && c.to != null) a.fullImpactBps = c.to;
    if (c.field === "pool") {
      const p = a.pools.find((x) => x.name === c.pool);
      if (p) { p.reserveUsd = c.reserveUsd ?? p.reserveUsd; p.volume24hUsd = c.volume24hUsd ?? p.volume24hUsd; }
      a.pools.sort((x, y) => y.reserveUsd - x.reserveUsd);
    }
  }
  return out;
}

const bySymbol = (s: string) => ASSETS.find((a) => a.symbol === s)!;
const at = () => new Date().toISOString();

export function simulatedSources(baseline = false): Sources & { pools: (asset: Asset, log: EvidenceLog) => { pools: PoolInfo[]; evidenceId: string } } {
  const assets = scenarioAssets(baseline);
  return {
    mode: "simulated",
    async holdings(address, log) {
      const id = log.add({
        source: "solana",
        endpoint: "getTokenAccountsByOwner (recorded)",
        params: { owner: base.address, recorded: base.recordedAt },
        summary: Object.fromEntries(Object.entries(assets).map(([s, a]) => [s, Math.round(a.amount * 100) / 100])),
      }, at());
      return Object.entries(assets).map(([s, a]) => ({ asset: bySymbol(s), amount: a.amount, evidenceId: id }));
    },
    async prices(mints, log) {
      const prices: Record<string, number | null> = {};
      for (const m of mints) prices[m] = assets[ASSETS.find((a) => a.mint === m)!.symbol]?.priceUsd ?? null;
      const evidenceId = log.add({
        source: "coingecko",
        endpoint: "/onchain/simple/networks/solana/token_price/{mints}",
        params: { mints: String(mints.length) },
        summary: Object.fromEntries(mints.map((m) => [ASSETS.find((a) => a.mint === m)!.symbol, prices[m] != null ? Number(prices[m]!.toFixed(4)) : null])),
      }, at());
      return { prices, evidenceId };
    },
    async mintPowers(mints, log) {
      const recorded = powersBaseline.mints as Record<string, MintPowers>;
      const powers: Record<string, MintPowers | null> = {};
      for (const m of mints) powers[m] = recorded[m] ?? null;
      const evidenceId = log.add({ source: "solana", endpoint: "getMultipleAccounts (recorded mint accounts)", params: { mints: String(mints.length), recorded: powersBaseline.recordedAt }, summary: { unchanged: mints.length } }, at());
      return { powers, evidenceId };
    },
    async quote(asset, amount, log) {
      const a = assets[asset.symbol];
      // Simple model for the scenario: cost grows in proportion to trade size.
      const impactBps = a.amount ? a.fullImpactBps * (amount / a.amount) : 0;
      // Convert dollar marks to token units using the recorded USDC price, never par.
      const outUsdc = Math.floor(amount * a.priceUsd / assets.USDC.priceUsd * (1 - impactBps / 10000) * 1e6) / 1e6;
      const evidenceId = log.add({
        source: "jupiter",
        endpoint: "/swap/v1/quote (scenario model)",
        params: { sell: `${amount} ${asset.symbol}`, buy: "USDC" },
        summary: { price_impact_pct: Number((impactBps / 100).toFixed(3)), out_usdc: outUsdc, token_price_usd: a.priceUsd, usdc_price_usd: assets.USDC.priceUsd },
      }, at());
      return { ok: true, impactBps, outUsdc, evidenceId };
    },
    async tokenFlags(asset, log) {
      const a = assets[asset.symbol];
      const evidenceId = log.add({ source: "coingecko", endpoint: "/onchain/networks/solana/tokens/{mint}/info (recorded)", params: { token: asset.symbol }, summary: { holders: a.holders, top10_pct: a.top10Pct } }, at());
      return { mintAuthority: null, freezeAuthority: null, holders: a.holders, top10Pct: a.top10Pct, evidenceId };
    },
    pools(asset, log) {
      const pools = assets[asset.symbol]?.pools ?? [];
      const evidenceId = logPools(log, asset.symbol, pools, at());
      const recorded = (base.assets as Record<string, BaseAsset>)[asset.symbol];
      const row = log.get(evidenceId)!;
      row.params.recorded = base.recordedAt;
      pools.forEach((p, i) => {
        const before = recorded?.pools.find((x) => x.name === p.name && x.dex === p.dex);
        if (before) row.summary[`p${i + 1}_reserve_before_usd`] = Math.round(before.reserveUsd);
      });
      return { pools, evidenceId };
    },
  };
}
