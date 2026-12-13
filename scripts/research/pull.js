// Pulls market-wide data from CoinGecko for the "long tail" overview + RWA leaderboard.
// Usage: K=<key> node pull.js <outdir>
const fs = require("fs");
const K = process.env.K;
const OUT = process.argv[2];
const B = "https://pro-api.coingecko.com/api/v3";
let calls = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  for (let i = 0; i < 3; i++) {
    calls++;
    const r = await fetch(B + path, { headers: { "x-cg-pro-api-key": K } });
    if (r.status === 429) { await sleep(5000); continue; }
    await sleep(130);
    if (!r.ok) return { __error: r.status };
    return r.json();
  }
  return { __error: 429 };
}
const save = (n, d) => fs.writeFileSync(`${OUT}/${n}.json`, JSON.stringify(d));

(async () => {
  // A. every coin that has market data, ranked by market cap
  const all = [];
  for (let p = 1; p < 200; p++) {
    const d = await get(`/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=250&page=${p}`);
    if (!Array.isArray(d) || d.length === 0) break;
    all.push(...d.map((c) => ({ id: c.id, sym: c.symbol, name: c.name, rank: c.market_cap_rank, px: c.current_price, mcap: c.market_cap || 0, vol: c.total_volume || 0 })));
    if (p % 10 === 0) console.error("markets page", p, all.length);
  }
  save("all_markets", all);
  console.error("A done", all.length, "calls", calls);

  // B. platforms (which chains each coin lives on)
  const list = await get(`/coins/list?include_platform=true`);
  const plat = {};
  for (const c of list) plat[c.id] = Object.keys(c.platforms || {}).filter((k) => k && c.platforms[k]);
  save("platforms", plat);
  console.error("B done", list.length);

  // C. RWA / tokenized categories + comparison categories
  const cats = ["tokenized-treasuries", "tokenized-money-market-fund-mmfs", "tokenized-private-credit", "tokenized-stock", "tokenized-gold", "tokenized-commodities", "tokenized-exchange-traded-funds-etfs", "tokenized-products", "real-world-assets-rwa", "rwa-protocol", "stablecoins", "meme-token", "decentralized-finance-defi"];
  const byCat = {};
  for (const cat of cats) {
    byCat[cat] = [];
    for (let p = 1; p < 10; p++) {
      const d = await get(`/coins/markets?vs_currency=usd&category=${cat}&order=market_cap_desc&per_page=250&page=${p}`);
      if (!Array.isArray(d) || d.length === 0) break;
      byCat[cat].push(...d.map((c) => ({ id: c.id, sym: c.symbol, name: c.name, rank: c.market_cap_rank, px: c.current_price, mcap: c.market_cap || 0, vol: c.total_volume || 0 })));
      if (d.length < 250) break;
    }
  }
  save("by_category", byCat);
  console.error("C done, calls", calls);

  // D. onchain network id <-> coingecko asset platform id
  const netMap = {};
  for (let p = 1; p < 20; p++) {
    const d = await get(`/onchain/networks?page=${p}`);
    if (!d.data || d.data.length === 0) break;
    for (const n of d.data) if (n.attributes.coingecko_asset_platform_id) netMap[n.attributes.coingecko_asset_platform_id] = n.id;
    if (!d.links || !d.links.next) break;
  }
  save("net_map", netMap);

  // E. holder counts per chain for the top tokenized assets + comparison set
  const listRaw = {};
  for (const c of list) listRaw[c.id] = c.platforms || {};
  const pick = (cat, n) => (byCat[cat] || []).filter((c) => c.mcap > 0).slice(0, n).map((c) => c.id);
  const targets = new Set([
    ...pick("tokenized-products", 40),
    ...pick("stablecoins", 6),
    ...pick("meme-token", 8),
    ...pick("decentralized-finance-defi", 6),
  ]);
  const holders = {};
  for (const id of targets) {
    holders[id] = {};
    for (const [platform, addr] of Object.entries(listRaw[id] || {})) {
      const net = netMap[platform];
      if (!net || !addr) continue;
      const d = await get(`/onchain/networks/${net}/tokens/${addr}/info`);
      const a = d && d.data && d.data.attributes;
      if (!a) continue;
      holders[id][net] = {
        count: a.holders ? a.holders.count : null,
        top10: a.holders && a.holders.distribution_percentage ? a.holders.distribution_percentage.top_10 : null,
        mintAuth: a.mint_authority, freezeAuth: a.freeze_authority,
      };
    }
  }
  save("holders", holders);
  console.error("E done, total calls", calls);
  fs.writeFileSync(`${OUT}/meta.json`, JSON.stringify({ calls, at: new Date().toISOString() }));
})();
