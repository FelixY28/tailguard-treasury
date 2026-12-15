// Records a real snapshot of a wallet (holdings, prices, one-trade cost, top pools, holder data)
// as the base for the labelled stress-test scenario. Usage: node scripts/record-scenario-base.mjs <address> [baseUrl]
import { readFileSync, writeFileSync } from "node:fs";
import { cleanPools } from "../lib/data/coingecko.ts";
const address = process.argv[2];
const base = process.argv[3] || "http://localhost:3005";
const env = Object.fromEntries(readFileSync(new URL("../.env.local", import.meta.url), "utf8").split(/\r?\n/).filter((l) => l.includes("=") && !l.startsWith("#")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const scan = await (await fetch(`${base}/api/scan?address=${address}`)).json();
if (scan.error) throw new Error(scan.error);
const assets = {};
for (const r of scan.rows) {
  const j = await (await fetch(`https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/${r.mint}/pools?page=1`, { headers: { "x-cg-pro-api-key": env.COINGECKO_API_KEY } })).json();
  const pools = cleanPools(j.data.map((p) => ({ name: p.attributes.name, dex: p.relationships.dex.data.id, reserveUsd: Number(p.attributes.reserve_in_usd ?? 0), volume24hUsd: Number(p.attributes.volume_usd?.h24 ?? 0), priceUsd: Number(p.attributes.base_token_price_usd ?? 0) })));
  assets[r.symbol] = { amount: r.amount, priceUsd: r.priceUsd, fullImpactBps: r.dex.fullImpactBps ?? 0, holders: r.flags?.holders ?? null, top10Pct: r.flags?.top10Pct ?? null, pools };
  await new Promise((res) => setTimeout(res, 300));
}
const out = { recordedAt: scan.scannedAt, address, note: "Real data recorded from live APIs. The scenario file lists every change applied on top.", assets };
writeFileSync(new URL("../fixtures/scenario-base.json", import.meta.url), JSON.stringify(out, null, 2) + "\n");
console.log("recorded", Object.keys(assets).join(", "), "at", scan.scannedAt);
