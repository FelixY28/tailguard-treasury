// Records today's issuer powers for every listed asset, so later scans can say "unchanged since X".
// Usage: node scripts/record-powers-baseline.mjs   (Node 24+, loads the TypeScript module directly)
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { parseMintAccount } from "../lib/exit/powers.ts";

const src = readFileSync(new URL("../lib/assets.ts", import.meta.url), "utf8");
const mints = [...src.matchAll(/mint: (?:"([1-9A-HJ-NP-Za-km-z]{32,44})"|USDC_MINT)/g)].map((m) => m[1] ?? "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v");

const rpc = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
const res = await fetch(rpc, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [mints, { encoding: "jsonParsed" }] }),
});
const j = await res.json();
if (j.error) throw new Error(j.error.message);

const baseline = { recordedAt: new Date().toISOString(), slot: j.result.context.slot, source: "Solana RPC getMultipleAccounts", mints: {} };
mints.forEach((m, i) => { if (j.result.value[i]) baseline.mints[m] = parseMintAccount(j.result.value[i]); });

mkdirSync(new URL("../fixtures/", import.meta.url), { recursive: true });
writeFileSync(new URL("../fixtures/mint-powers-baseline.json", import.meta.url), JSON.stringify(baseline, null, 2) + "\n");
console.log(`Recorded ${Object.keys(baseline.mints).length} of ${mints.length} mints at slot ${baseline.slot}`);
