// Step 1 check: run a scan through the app, then re-derive its numbers independently.
// Usage: node scripts/verify-step1.mjs <address> [baseUrl]
const address = process.argv[2];
const base = process.argv[3] || "http://localhost:3005";
const JUP = "https://lite-api.jup.ag/swap/v1/quote";
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const DECIMALS = { USDe: 9 };
const MINTS = {
  USDT: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", PYUSD: "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo",
  USDG: "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH", JupUSD: "JuprjznTrTSp2UFa3ZBUFgwdAmtZCq4MQCwysN55USD",
  USDS: "USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA", USDe: "DEkqHyPN7GMRJ5cArtQFAWefqbZb33Hyf6s5iCwjEonT",
  USDY: "A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6", USYC: "7LWanZteUKtvFjv4MHYgKXXdAuCQYFPJysL9pxxdRQGn",
  BUIDL: "GyWgeqpy5GueU2YbkE8xqUeVEokCMMCEeUrfbtMw6phr",
};
let fails = 0;
const check = (ok, msg) => { console.log(`${ok ? "PASS" : "FAIL"}  ${msg}`); if (!ok) fails++; };

const scan = await fetch(`${base}/api/scan?address=${address}`).then((r) => r.json());
if (scan.error) { console.log("scan error:", scan.error); process.exit(1); }
const ids = new Set(scan.evidence.map((e) => e.id));

// 1. Totals add up.
const sum = scan.rows.reduce((s, r) => s + r.valueUsd, 0);
const ex = scan.rows.reduce((s, r) => s + r.dex.exitableUsd, 0);
check(Math.abs(sum - scan.totals.valueUsd) < 0.01, `total value equals sum of rows (${sum.toFixed(0)})`);
check(Math.abs(ex - scan.totals.exitableNowUsd) < 0.01, `exitable total equals sum of rows (${ex.toFixed(0)})`);
check(Math.abs(scan.totals.valueUsd - scan.totals.exitableNowUsd - scan.totals.needsPlanUsd) < 0.01, "needs-plan = total - exitable");

// 2. Every number on a row points to evidence that exists.
for (const r of scan.rows) {
  const refs = [r.holdingEvidence, r.priceEvidence, ...r.dex.evidence, r.flags?.evidenceId, r.powers?.evidenceId].filter(Boolean);
  check(refs.every((id) => ids.has(id)), `${r.symbol}: all ${refs.length} evidence IDs exist`);
}

// 3. Independent Jupiter re-quote of each full position. Quotes move, so allow 5 bps or 30% drift.
for (const r of scan.rows.filter((r) => r.dex.status === "ok")) {
  const dec = DECIMALS[r.symbol] ?? 6;
  const raw = BigInt(Math.floor(r.amount * 10 ** dec)).toString();
  const q = await fetch(`${JUP}?inputMint=${MINTS[r.symbol]}&outputMint=${USDC}&amount=${raw}&slippageBps=50`).then((x) => x.json());
  const bps = Number(q.priceImpactPct) * 10000;
  const drift = Math.abs(bps - r.dex.fullImpactBps);
  check(drift <= Math.max(5, r.dex.fullImpactBps * 0.3), `${r.symbol}: app ${r.dex.fullImpactBps.toFixed(2)} bps vs direct ${bps.toFixed(2)} bps`);
  await new Promise((s) => setTimeout(s, 600));
}

// 4. The reported exitable amount really is under the policy limit.
for (const r of scan.rows.filter((r) => r.dex.status === "ok" && r.dex.exitableAmount < r.amount && r.dex.exitableAmount > 0)) {
  const dec = DECIMALS[r.symbol] ?? 6;
  const raw = BigInt(Math.floor(r.dex.exitableAmount * 10 ** dec)).toString();
  const q = await fetch(`${JUP}?inputMint=${MINTS[r.symbol]}&outputMint=${USDC}&amount=${raw}&slippageBps=50`).then((x) => x.json());
  const bps = Number(q.priceImpactPct) * 10000;
  check(bps <= scan.policy.maxExitCostBps + 1, `${r.symbol}: exitable ${Math.round(r.dex.exitableAmount)} re-quotes at ${bps.toFixed(2)} bps (limit ${scan.policy.maxExitCostBps})`);
}
// 5. Issuer powers: re-read every mint account straight from Solana and compare with what the page shows.
{
  const { parseMintAccount, describePowers } = await import("../lib/exit/powers.ts");
  const { readFileSync } = await import("node:fs");
  const src = readFileSync(new URL("../lib/assets.ts", import.meta.url), "utf8");
  const mintOf = Object.fromEntries([...src.matchAll(/symbol: "(\w+)",[^}]*?mint: (?:"(\w+)"|USDC_MINT)/g)].map((m) => [m[1], m[2] ?? "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"]));
  const rows = scan.rows.filter((r) => r.powers);
  const j = await (await fetch(process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getMultipleAccounts", params: [rows.map((r) => mintOf[r.symbol]), { encoding: "jsonParsed" }] }),
  })).json();
  rows.forEach((r, i) => {
    const fresh = describePowers(parseMintAccount(j.result.value[i])).map((p) => p.label).join("|");
    check(fresh === r.powers.list.map((p) => p.label).join("|"), `${r.symbol}: issuer powers match a fresh chain read`);
  });
}

console.log(fails ? `\n${fails} check(s) failed` : "\nAll checks passed");
process.exit(fails ? 1 : 0);

