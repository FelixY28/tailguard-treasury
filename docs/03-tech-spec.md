# 03 技术规格

> 标了"需验证"的内容，tooling 必须先对照官方文档并实际请求一次，再把结果写进 `docs/verified-endpoints.md`。下面的路径来自前期整理，不能保证完全准确。

## 架构
```
浏览器 (Next.js 页面 + Wallet Adapter/Phantom)
   │  只调用自己的 /api/*，不碰任何 key
   ▼
Next.js API 路由（Vercel 服务端）
   ├── /api/scan        → F1 金库体检（确定性流程，不需要 LLM）
   ├── /api/patrol      → F2 巡检 agent（Messages API 工具循环）
   ├── /api/rebalance   → F3 调仓草案（agent 建议 + Jupiter 报价 + 构建交易）
   └── /api/evidence    → F4 证据
        │
        ├── lib/data/coingecko.ts   (x-cg-pro-api-key)
        ├── lib/data/jupiter.ts
        ├── lib/data/solana.ts      (RPC)
        ├── lib/risk/*              (纯函数打分)
        ├── lib/evidence/*          (E1, E2, … 编号)
        └── lib/agent/*             (Claude 循环 + 工具)
```

## 数据接口（需验证）
CoinGecko Pro：基础地址 `https://pro-api.coingecko.com/api/v3`，请求头 `x-cg-pro-api-key`。

| 用途 | 接口 |
|---|---|
| 资产价格 | `GET /simple/price?ids=…&vs_currencies=usd` 或 `GET /onchain/simple/networks/solana/token_price/{addresses}` |
| 历史价格（算偏离） | `GET /coins/{id}/market_chart?vs_currency=usd&days=30` |
| 代币的池子 | `GET /onchain/networks/solana/tokens/{address}/pools` |
| 池子详情（深度和成交） | `GET /onchain/networks/solana/pools/{pool_address}` |
| 池子 K 线 | `GET /onchain/networks/solana/pools/{pool_address}/ohlcv/{timeframe}` |
| 代币信息 | `GET /onchain/networks/solana/tokens/{address}/info` |
| 持有人集中度 | `GET /onchain/networks/solana/tokens/{address}/top_holders`（可能需要 Analyst 套餐） |
| 稳定币板块 | `GET /coins/markets?vs_currency=usd&category=stablecoins` |

Jupiter（需验证，以 dev.jup.ag 文档为准）：
- 报价：`GET https://lite-api.jup.ag/swap/v1/quote?inputMint=…&outputMint=…&amount=…&slippageBps=…`，取 `priceImpactPct` 和 `routePlan`
- 构建交易：`POST …/swap/v1/swap`，返回 base64 编码的交易，在前端签名
- 注意：Jupiter 的 API 路径和是否需要 key 近期有过变化，一定要查最新文档

Solana RPC：
- 持仓：`getParsedTokenAccountsByOwner`，Token Program（`TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA`）和 Token-2022（`TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`）**两个都要查**
- 大额转出：`getSignaturesForAddress` 加 `getParsedTransaction`，只看最近 N 笔

## 资产清单（种子，researcher 必须逐个验证）
| 符号 | 类型 | Solana mint（需验证） | 备注 |
|---|---|---|---|
| USDC | 稳定币 | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` | Circle；做对照基准 |
| USDT | 稳定币 | `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB` | Tether |
| PYUSD | 稳定币 | `2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo` | PayPal/Paxos，Token-2022 |
| USDG | 稳定币 | 待查 | Paxos 的 Global Dollar |
| JupUSD | 稳定币 | 待查 | Jupiter |
| USYC / USDY / BUIDL | 代币化美债 | 待查 | 确认在 Solana 上是否有，以及 CoinGecko 是否覆盖 |
发行方的静态资料（储备构成、赎回门槛和费用、监管状态）存在 `lib/risk/issuers.json`，每条都附来源链接和查证日期。

## 风险打分（lib/risk，纯函数）
每个资产的子分数（0 到 100，越高越危险）：
- `depeg`：稳定币用 |价格 − 1| 的基点数，按政策阈值线性映射。**生息资产（USDY、USYC）不锚 $1**，改用"当前价格相对 30 天 `market_chart` 趋势线的偏离"（基点），或者 24 小时跌幅。资产清单里用 `pegType: "usd" | "nav"` 区分。
- `liquidity`：最大池子的 `reserve_in_usd`，与 `minPoolLiquidityUsd` 和持仓量对比（持仓 / 池深）
- `concentration`：前 10 大持有人占比（拿不到就不计这一项，并在界面上注明）
- `issuer`：静态表里的储备透明度和赎回门槛
金库层面：发行方占比、单一资产占比，与政策对比，得出 `pass`、`warn` 或 `breach`。
总分 = 各资产子分数按持仓价值加权平均。权重写在 `lib/risk/weights.ts`，并在 README 里公开。
测试：每个子分数至少 5 个边界用例。

## Evidence Log（lib/evidence）
```ts
type Evidence = {
  id: string;            // "E1"
  source: "coingecko" | "jupiter" | "solana";
  endpoint: string;      // 不含 key
  params: Record<string, string>;
  fetchedAt: string;     // ISO
  summary: Record<string, number | string>; // 关键字段
  mode: "live" | "replay";
};
```
- 每次适配器调用都返回 `{ data, evidenceId }`。
- 简报校验器：抽出简报里所有数字，每个数字都要在 50 个字符以内跟着一个 `[E…]` 编号，而且数值和该证据的 summary 一致（允许四舍五入）。不通过就要求模型重写一次，还不通过就报错。

## Agent（lib/agent）
- Messages API 手写循环，服务端运行；模型 `claude-opus-5-5`，`thinking: {type:"adaptive"}`，`output_config.effort: "medium"`（巡检）或 `"high"`（写简报）；开启服务端 fallbacks；处理 `refusal`。写代码前先加载 `/claude-api` skill。
- 工具设 `strict: true`，用 `tool_choice: auto`：
  - `get_portfolio(address)` → 持仓和证据编号
  - `get_asset_risk(symbol)` → 子分数和证据编号（内部调 CoinGecko）
  - `check_policy(portfolio, policy)` → 违规列表（纯函数）
  - `get_recent_outflows(address, limit)` → 大额转出
  - `quote_rebalance(fromMint, toMint, amount)` → 价格冲击和证据编号（Jupiter）
  - `write_brief(sections)` → 输出结构化简报（JSON schema），交给校验器
- 系统提示要点：你是金库风控分析师；只引用工具返回的数字，每个数字都带证据编号；不给投资建议；只起草，不执行。
- 循环上限：12 轮工具调用；超过就输出已有结果，并注明"未完成"。

## 前端页面
1. `/` 金库体检：地址输入框或钱包连接，加政策编辑器、持仓表、风险卡和政策检查结果
2. `/patrol` 巡检：一个"立即巡检"按钮、agent 实时进度（每次工具调用一行），以及简报
3. `/rebalance` 调仓草案：方案、价格冲击，再加一个"在钱包中审阅并签名"按钮
- 每页都有证据面板入口和 "Powered by CoinGecko API"（官方署名措辞，链接 https://www.coingecko.com/en/api/） 署名；回放模式在顶部显示横幅。
- 风格：干净的金融终端，深色和浅色都要支持。不用花哨的 meme 风格。

## 部署
- Vercel：配置 `COINGECKO_API_KEY`、`ANTHROPIC_API_KEY`、`SOLANA_RPC_URL`、`DATA_MODE`
- 公开 demo 默认开回放模式，评委零配置就能用；页面提供"切换实时数据"开关（服务端有 key 时才启用）
