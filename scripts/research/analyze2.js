// Chain breakdown tables. Usage: node analyze2.js <dir>
const D = process.argv[2];
const byCat = require(`${D}/by_category2.json`), plat = require(`${D}/platforms.json`), hp = require(`${D}/rwa_protocol_holders.json`), meta = require(`${D}/meta2.json`);
const out = []; const p = (s = "") => out.push(s);
const M = (x) => (x >= 1e9 ? `$${(x / 1e9).toFixed(2)}B` : `$${(x / 1e6).toFixed(0)}M`);
const short = { "binance-smart-chain": "BNB", "arbitrum-one": "Arbitrum", "ethereum": "Ethereum", "solana": "Solana", "base": "Base", "morph-l2": "Morph", "robinhood": "Robinhood Chain", "avalanche": "Avalanche", "polygon-pos": "Polygon", "monad": "Monad", "hyperevm": "HyperEVM", "plume-network": "Plume", "stellar": "Stellar", "ink": "Ink", "mantle": "Mantle", "tron": "Tron", "provenance": "Provenance" };
const nm = (k) => short[k] || k;
function chains(list) {
  const m = {};
  for (const c of list) {
    const ps = plat[c.id] || [];
    const keys = ps.length ? ps : ["(自有链或未知)"];
    for (const k of keys) { m[k] = m[k] || { n: 0, mcap: 0 }; m[k].n++; m[k].mcap += c.mcap; }
  }
  return Object.entries(m).sort((a, b) => b[1].n - a[1].n);
}
const rows = [
  ["按类型 / by type", [["代币化股票 Tokenized stocks", "tokenized-stock"], ["代币化 ETF", "tokenized-exchange-traded-funds-etfs"], ["代币化美债 Treasuries", "tokenized-treasuries"], ["代币化货基 MMFs", "tokenized-money-market-fund-mmfs"], ["代币化黄金 Gold", "tokenized-gold"], ["代币化商品 Commodities", "tokenized-commodities"], ["代币化信贷 Credit", "tokenized-credit"], ["代币化私募信贷 Private credit", "tokenized-private-credit"]]],
  ["按发行方 / by issuer family", [["xStocks（Backed）", "xstocks-ecosystem"], ["bStocks", "bstocks-ecosystem"], ["Ondo Tokenized Assets", "ondo-tokenized-assets"], ["Robinhood Chain Stocks", "robinhood-chain-stocks-ecosystem"], ["Remora rStocks", "remora-markets-tokenized-rstocks"]]],
];
for (const [title, items] of rows) {
  p(`### ${title}`);
  p(`| 类别 | 资产数 | 总市值 | 24h 成交 | 链分布（资产数，前 5） | 市值最大的链 |`);
  p(`|---|---|---|---|---|---|`);
  for (const [label, cat] of items) {
    const l = (byCat[cat] || []);
    const tm = l.reduce((t, c) => t + c.mcap, 0), tv = l.reduce((t, c) => t + c.vol, 0);
    const ch = chains(l);
    const top = ch.slice(0, 5).map(([k, v]) => `${nm(k)} ${v.n}`).join("，");
    const byM = [...ch].sort((a, b) => b[1].mcap - a[1].mcap)[0];
    p(`| ${label} | ${l.length} | ${M(tm)} | ${M(tv)} | ${top} | ${byM ? `${nm(byM[0])}（${M(byM[1].mcap)}）` : "-"} |`);
  }
  p();
}
p(`注："市值最大的链"按"部署在该链上的资产的总市值"计算，多链资产会在每条链上都算一次，所以只表示量级，不是该链上的真实发行量。`);
p();
p(`### RWA 平台代币（治理代币）/ RWA platform tokens`);
p(`| # | 代码 | 名称 | 市值 | 24h 成交 | 换手率 | 链上持有人（已覆盖链合计） | 人均持有 |`);
p(`|---|---|---|---|---|---|---|---|`);
byCat["rwa-protocol"].filter((c) => c.mcap > 0).slice(0, 10).forEach((c, i) => {
  const hs = Object.values(hp[c.id] || {}).reduce((t, x) => t + (x || 0), 0);
  p(`| ${i + 1} | ${c.sym.toUpperCase()} | ${c.name} | ${M(c.mcap)} | ${M(c.vol)} | ${(100 * c.vol / c.mcap).toFixed(1)}% | ${hs ? hs.toLocaleString("en-US") : "未知"} | ${hs ? "$" + Math.round(c.mcap / hs).toLocaleString("en-US") : "-"} |`);
});
p();
p(`_数据：CoinGecko Pro API，${meta.at}，本次 ${meta.calls} 次调用。Powered by CoinGecko API (https://www.coingecko.com/en/api/)_`);
console.log(out.join("\n"));
