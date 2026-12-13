// Where tokenized stocks trade: CEX/DEX tickers per venue + onchain pools per chain.
// Usage: K=<key> node stocks.js <dir>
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
const IDS = ["nvidia-bstocks", "nvidia-xstock", "spacex-bstocks-tokenized-stock", "circle-internet-group-bstock", "circle-xstock",
  "nvidia-rstock-2", "nvidia-ondo-tokenized-stock", "nvidia-robinhood-tokenized-stock", "nvidia-coinbase-tokenized-stock"];
(async () => {
  const netMap = require(`${D}/net_map.json`);
  const res = {};
  for (const id of IDS) {
    const coin = await get(`/coins/${id}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`);
    const r = { id, sym: coin.symbol, name: coin.name, mcap: coin.market_data?.market_cap?.usd || 0, vol: coin.market_data?.total_volume?.usd || 0, venues: {}, chains: {} };
    // tickers (paginated, 100 per page)
    for (let p = 1; p < 10; p++) {
      const t = await get(`/coins/${id}/tickers?page=${p}&order=volume_desc`);
      const ts = (t && t.tickers) || [];
      for (const x of ts) {
        const name = x.market?.name || "?";
        const v = x.converted_volume?.usd || 0;
        r.venues[name] = r.venues[name] || { vol: 0, pairs: 0, spreadMax: 0 };
        r.venues[name].vol += v; r.venues[name].pairs++;
        if (x.bid_ask_spread_percentage) r.venues[name].spreadMax = Math.max(r.venues[name].spreadMax, x.bid_ask_spread_percentage);
      }
      if (ts.length < 100) break;
    }
    // onchain pools on each chain the token is deployed on
    for (const [pf, addr] of Object.entries(coin.platforms || {})) {
      const net = netMap[pf]; if (!net || !addr) continue;
      const d = await get(`/onchain/networks/${net}/tokens/${addr}/pools?page=1`);
      const pools = (d && d.data) || [];
      const vol = pools.reduce((t, x) => t + Number(x.attributes.volume_usd?.h24 || 0), 0);
      const res_ = pools.reduce((t, x) => t + Number(x.attributes.reserve_in_usd || 0), 0);
      const dexes = [...new Set(pools.map((x) => x.relationships?.dex?.data?.id))].slice(0, 4).join("/");
      r.chains[net] = { pools: pools.length, vol24: vol, reserve: res_, dexes };
    }
    res[id] = r;
    console.error(id, "venues", Object.keys(r.venues).length, "chains", Object.keys(r.chains).length);
  }
  fs.writeFileSync(`${D}/stocks.json`, JSON.stringify(res));
  fs.writeFileSync(`${D}/meta3.json`, JSON.stringify({ calls, at: new Date().toISOString() }));
  console.error("calls", calls);
})();
