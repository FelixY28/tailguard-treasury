// Chain breakdown of tokenized assets by type and by issuer family, plus RWA protocol tokens.
// Usage: K=<key> node pull2.js <dir>   (needs platforms.json, net_map.json from pull.js)
const fs = require("fs");
const K = process.env.K, D = process.argv[2];
const B = "https://pro-api.coingecko.com/api/v3";
let calls = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(path) {
  for (let i = 0; i < 3; i++) {
    calls++;
    const r = await fetch(B + path, { headers: { "x-cg-pro-api-key": K } });
    if (r.status === 429) { await sleep(5000); continue; }
    await sleep(130);
    return r.ok ? r.json() : { __error: r.status };
  }
}
const cats = [
  // by type
  "tokenized-products", "tokenized-stock", "tokenized-exchange-traded-funds-etfs", "tokenized-treasuries", "tokenized-money-market-fund-mmfs",
  "tokenized-gold", "tokenized-commodities", "tokenized-private-credit", "tokenized-credit",
  // by issuer family / ecosystem
  "xstocks-ecosystem", "bstocks-ecosystem", "ondo-tokenized-assets", "robinhood-chain-stocks-ecosystem", "remora-markets-tokenized-rstocks",
  // platform (governance) tokens
  "rwa-protocol",
];
(async () => {
  const byCat = {};
  for (const cat of cats) {
    byCat[cat] = [];
    for (let p = 1; p < 60; p++) {
      const d = await get(`/coins/markets?vs_currency=usd&category=${cat}&order=market_cap_desc&per_page=250&page=${p}`);
      if (!Array.isArray(d) || d.length === 0) break;
      byCat[cat].push(...d.map((c) => ({ id: c.id, sym: c.symbol, name: c.name, rank: c.market_cap_rank, px: c.current_price, mcap: c.market_cap || 0, vol: c.total_volume || 0 })));
      if (d.length < 250) break;
    }
    console.error(cat, byCat[cat].length);
  }
  fs.writeFileSync(`${D}/by_category2.json`, JSON.stringify(byCat));

  // holders for top RWA protocol (platform/governance) tokens
  const list = await get(`/coins/list?include_platform=true`);
  const raw = {}; for (const c of list) raw[c.id] = c.platforms || {};
  const netMap = require(`${D}/net_map.json`);
  const h = {};
  for (const c of byCat["rwa-protocol"].filter((x) => x.mcap > 0).slice(0, 10)) {
    h[c.id] = {};
    for (const [pf, addr] of Object.entries(raw[c.id] || {})) {
      const net = netMap[pf]; if (!net || !addr) continue;
      const d = await get(`/onchain/networks/${net}/tokens/${addr}/info`);
      const a = d && d.data && d.data.attributes;
      if (a && a.holders) h[c.id][net] = a.holders.count;
    }
  }
  fs.writeFileSync(`${D}/rwa_protocol_holders.json`, JSON.stringify(h));
  fs.writeFileSync(`${D}/meta2.json`, JSON.stringify({ calls, at: new Date().toISOString() }));
  console.error("done calls", calls);
})();
