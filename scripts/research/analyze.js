// Turns the pulled JSON into markdown tables. Usage: node analyze.js <dir>
const D = process.argv[2];
const r = (n) => require(`${D}/${n}.json`);
const all = r("all_markets"), plat = r("platforms"), byCat = r("by_category"), holders = r("holders"), meta = r("meta");
const cats = r("categories");
const B = (x) => (x / 1e9).toFixed(x >= 1e10 ? 0 : 2);
const pct = (x) => (100 * x).toFixed(1) + "%";
const med = (a) => { const s = a.filter((x) => x != null && !isNaN(x)).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };
const out = [];
const p = (s = "") => out.push(s);

// 1. long-tail distribution
const live = all.filter((c) => c.mcap > 0);
const totM = live.reduce((t, c) => t + c.mcap, 0), totV = live.reduce((t, c) => t + c.vol, 0);
const stableIds = new Set((byCat["stablecoins"] || []).map((c) => c.id));
p(`## 1. 排名分布 / Distribution by rank`);
p(`有市值的币：${live.length}；有成交但无市值的币：${all.filter((c) => !c.mcap && c.vol > 0).length}；总记录：${all.length}`);
p(`| 排名段 | 币数 | 市值占比 | 24h 成交占比 | 去掉稳定币后的成交占比 |`);
p(`|---|---|---|---|---|`);
const volNS = live.filter((c) => !stableIds.has(c.id)).reduce((t, c) => t + c.vol, 0);
for (const [lo, hi] of [[1, 10], [11, 100], [101, 1000], [1001, 1e9]]) {
  const g = live.filter((c, i) => i + 1 >= lo && i + 1 <= hi);
  const m = g.reduce((t, c) => t + c.mcap, 0), v = g.reduce((t, c) => t + c.vol, 0);
  const vns = g.filter((c) => !stableIds.has(c.id)).reduce((t, c) => t + c.vol, 0);
  p(`| ${lo}–${hi >= 1e9 ? "末尾" : hi} | ${g.length} | ${pct(m / totM)} | ${pct(v / totV)} | ${pct(vns / volNS)} |`);
}
p(`总市值 $${B(totM)}B；24h 总成交 $${B(totV)}B`);
p();

// 2. category magnitudes
p(`## 2. 分类量级 / Category magnitudes（CoinGecko 分类，币可重复归类）`);
p(`| 分类 | 市值 $B | 24h 成交 $B | 换手率（成交/市值） | 币数 |`);
p(`|---|---|---|---|---|`);
const pickCats = ["layer-1", "stablecoins", "real-world-assets-rwa", "tokenized-products", "tokenized-private-credit", "decentralized-finance-defi", "meme-token", "tokenized-treasuries", "tokenized-commodities", "tokenized-gold", "tokenized-money-market-fund-mmfs", "tokenized-stock", "tokenized-exchange-traded-funds-etfs", "rwa-protocol"];
for (const id of pickCats) {
  const c = cats.find((x) => x.id === id); if (!c) continue;
  const n = (byCat[id] || []).length;
  p(`| ${c.name} | ${B(c.market_cap || 0)} | ${B(c.volume_24h || 0)} | ${c.market_cap ? pct((c.volume_24h || 0) / c.market_cap) : "-"} | ${n || "-"} |`);
}
p();

// 3. chains
const countBy = (ids) => { const m = {}; for (const id of ids) { const ps = plat[id] || []; if (ps.length === 0) m["(自有主链)"] = (m["(自有主链)"] || 0) + 1; for (const x of ps) m[x] = (m[x] || 0) + 1; } return Object.entries(m).sort((a, b) => b[1] - a[1]); };
p(`## 3. 在哪些链上 / Which chains`);
const tok = (byCat["tokenized-products"] || []).filter((c) => c.mcap > 0);
p(`全部有市值的币（${live.length} 个）按链计数 Top 10：` + countBy(live.map((c) => c.id)).slice(0, 10).map(([k, v]) => `${k} ${v}`).join("；"));
p();
p(`代币化资产（${tok.length} 个）按链计数 Top 10：` + countBy(tok.map((c) => c.id)).slice(0, 10).map(([k, v]) => `${k} ${v}`).join("；"));
p();

// 4. leaderboard
const sub = (id) => {
  for (const [cat, label] of [["tokenized-treasuries", "美债"], ["tokenized-money-market-fund-mmfs", "货基"], ["tokenized-private-credit", "私募信贷"], ["tokenized-gold", "黄金"], ["tokenized-commodities", "商品"], ["tokenized-exchange-traded-funds-etfs", "ETF"], ["tokenized-stock", "股票"]])
    if ((byCat[cat] || []).some((c) => c.id === id)) return label;
  return "其他";
};
const hSum = (id) => { const h = holders[id] || {}; const v = Object.values(h).map((x) => x.count).filter((x) => x != null); return v.length ? v.reduce((t, x) => t + x, 0) : null; };
const row = (c, i) => {
  const ps = plat[c.id] || [];
  const hs = hSum(c.id);
  return `| ${i + 1} | ${c.rank ?? "-"} | ${c.sym.toUpperCase()} | ${c.name} | ${sub(c.id)} | ${c.px != null ? (+c.px).toPrecision(4) : "-"} | ${B(c.mcap)} | ${(c.vol / 1e6).toFixed(2)} | ${c.mcap ? pct(c.vol / c.mcap) : "-"} | ${ps.length} | ${ps.includes("solana") ? "✅" : ""} | ${hs ?? "未知"} | ${hs ? Math.round(c.mcap / hs).toLocaleString("en-US") : "-"} |`;
};
p(`## 4. 代币化资产榜单 Top 30 / Tokenized asset leaderboard`);
p(`| # | CG 排名 | 代码 | 名称 | 类型 | 价格 $ | 市值 $B | 24h 成交 $M | 换手率 | 链数 | Solana | 链上持有人（已覆盖链合计） | 人均持有 $ |`);
p(`|---|---|---|---|---|---|---|---|---|---|---|---|---|`);
tok.slice(0, 30).forEach((c, i) => p(row(c, i)));
p();

// 5. comparison
const grp = (cat, n) => (byCat[cat] || []).filter((c) => c.mcap > 0).slice(0, n);
const groups = [["代币化资产 Top 40", tok.slice(0, 40)], ["稳定币 Top 6", grp("stablecoins", 6)], ["Meme Top 8", grp("meme-token", 8)], ["DeFi Top 6", grp("decentralized-finance-defi", 6)]];
p(`## 5. 和链上原生资产对比（中位数）/ Comparison with onchain-native assets (medians)`);
p(`| 组 | 资产数 | 市值中位数 $B | 换手率中位数 | 持有人中位数 | 人均持有中位数 $ |`);
p(`|---|---|---|---|---|---|`);
for (const [name, g] of groups) {
  const hs = g.map((c) => hSum(c.id));
  const per = g.map((c, i) => (hs[i] ? c.mcap / hs[i] : null));
  p(`| ${name} | ${g.length} | ${B(med(g.map((c) => c.mcap)))} | ${pct(med(g.map((c) => (c.mcap ? c.vol / c.mcap : null))))} | ${(med(hs) ?? 0).toLocaleString("en-US")} | ${Math.round(med(per) ?? 0).toLocaleString("en-US")} |`);
}
p();
p(`对比组明细：`);
p(`| # | CG 排名 | 代码 | 名称 | 类型 | 价格 $ | 市值 $B | 24h 成交 $M | 换手率 | 链数 | Solana | 链上持有人 | 人均持有 $ |`);
p(`|---|---|---|---|---|---|---|---|---|---|---|---|---|`);
[...grp("stablecoins", 6), ...grp("meme-token", 8), ...grp("decentralized-finance-defi", 6)].forEach((c, i) => p(row(c, i)));
p();
p(`_数据：CoinGecko Pro API，${meta.at}，共 ${meta.calls} 次调用。Powered by CoinGecko API (https://www.coingecko.com/en/api/)_`);
console.log(out.join("\n"));
