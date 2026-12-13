# CLAUDE.md：项目规则

## 项目一句话
Tailguard Treasury 是一个 AI agent，监控 Solana 金库里"长尾链上现金"的风险，包括 PYUSD、USDG、JupUSD 等小稳定币，以及 USYC、USDY 等代币化美债和生息现金代币。它按金库政策打分，写出每个数字都能溯源的风险简报，再起草调仓交易，由人审批签名。
参赛：CoinGecko API × Superteam "Long Tail" 黑客松，AI Agents 赛道。截止 2026-12-15 23:59 UTC。

## 硬性规则（违反任何一条都会失去获奖资格）
1. CoinGecko 数据必须是核心；凡是展示 CoinGecko 数据的地方都写 "Powered by CoinGecko API"（官方署名措辞，链接 https://www.coingecko.com/en/api/），并链接到 CoinGecko。
2. 必须真正用到 Solana：读链上持仓，连接钱包，签名交易。
3. 所有代码都在 2026-12-01 之后写，不复用旧项目。
4. 任何 key 都不进 git，也不进前端 bundle。CoinGecko 和 Anthropic 只能在服务端调用。提供 `.env.example`。
5. 不用 mock 数据冒充实时数据。回放模式必须在 UI 上明确标出"回放数据，录制于 X"。
6. 不能只是换皮的 Builder Kit recipe。
7. 一个项目只投一个赛道（AI Agents）。

## 合规核对结果（2026-12-12，对照官方参赛说明）
- ✅ CoinGecko 是核心：价格、池子深度、OHLCV、top_holders、holders_chart 全部来自 CoinGecko，其中 top_holders 和 holders_chart 是 Analyst 专属接口（见 `docs/verified-endpoints.md`）。
- ✅ Solana：读 Token 和 Token-2022 持仓、Phantom 签名、Jupiter 交易，满足"onchain data + wallet + sign"。
- ✅ 提交物：在线 demo、公开仓库、≤3 分钟视频、README（setup、`.env.example`、"How CoinGecko API is used"、"How Solana is used"、2 到 4 张截图）都已列进 `docs/04-runbook.md` 的提交清单。
- ⚠️ 署名措辞：官方指南里没有 "Data by CoinGecko API"，统一用 **"Powered by CoinGecko API"**，链接 `https://www.coingecko.com/en/api/`，放在数据的正上方或正下方；不能写"合作伙伴""官方推荐"。来源：https://brand.coingecko.com/resources/attribution-guide
- ⚠️ 赛道归属：官方 FAQ 写的是"管理资金的工具投 Trading，主要做的是 agent 投 AI Agents"。要守住 AI Agents，**自主巡检必须是产品主角**：agent 自己决定调哪些工具、自己判断是否触发简报。所以"定时巡检"不放在砍单第一位（见 `AGENTS.md`）。
- ⚠️ 赛道视角是"能否可靠地自主行动，答案是否有数据依据"。证据编号 + 校验器回答后半句；前半句要靠自主巡检（定时或页面内自动轮询）加一份"巡检运行记录"。
- ⚠️ 生息资产（USDY 约 $1.16、USYC 约 $1.15）不锚定 $1，不能用 |价格−1| 算偏离，详见 `docs/03-tech-spec.md`。
- ⚠️ USYC 和 BUIDL 在 Jupiter 上返回 `not tradable`。调仓草案要输出"无 DEX 路由，需走发行方赎回"，不能报错。
- 🔑 本机的 CoinGecko key 只放在 `.env.local`（已加入 `.gitignore`）。线上 demo 的 key 只配在 Vercel 环境变量里。key 只供本项目使用，不分享、不转售。

## 工作方式
- 按 `AGENTS.md` 的角色分工和 `docs/04-runbook.md` 的阶段推进。每个关卡结束后停下来，给 AV 看结果，等确认后再继续。
- 先读 `docs/` 再动手。规格有冲突时，以 `docs/02-PRD.md` 为准，并把冲突告诉 AV。
- 外部接口（CoinGecko、Jupiter、Solana RPC、Squads）的路径、参数、返回字段，一律先查官方文档或实际请求一次再写，不凭记忆。查证结果记进 `docs/verified-endpoints.md`。
- 写 Claude API 代码前，先加载 `/claude-api` skill，按它的当前写法来。

## 技术栈
- Next.js（App Router）+ TypeScript + Tailwind，部署到 Vercel
- Claude：`@anthropic-ai/sdk`，模型 `claude-opus-5-5`，`thinking: {type: "adaptive"}`，显式设 `output_config.effort`（默认 `medium`，简报生成用 `high`）。不用强制 `tool_choice`（会 400），用 `auto`，工具设 `strict: true`。开启服务端 fallbacks（`server-side-fallback-2026-07-01` + `fallbacks: "default"`），并处理 `stop_reason: "refusal"`。
- Agent 循环：Messages API 手写循环，在服务端运行。原因是调仓需要人工审批，手写循环最容易插入审批点。
- Solana：`@solana/web3.js`（或 `@solana/kit`）加 Wallet Adapter（Phantom）。同时读 Token Program 和 Token-2022 的账户，因为 PYUSD 等资产用的是 Token-2022。
- 测试：Vitest 测打分引擎（纯函数，必须 100% 确定性）。

## 不变的设计原则
- **数字由代码算，模型只负责解释。** 风险分、占比、偏离度、价格冲击全部由确定性代码计算。模型只能引用工具返回的数字，不能自己编数。
- **每个数字都有证据编号。** 每次外部调用都写进 Evidence Log（接口、参数、时间戳、响应摘要），简报里用 `[E3]` 这样的编号引用。
- **agent 只起草，不执行。** 任何交易都要用户在钱包里亲手签名。

## 代码规范
- 目录：`app/`（页面和 API 路由）、`lib/data/`（数据适配器）、`lib/risk/`（打分引擎）、`lib/agent/`（循环和工具）、`lib/evidence/`、`fixtures/`（回放数据）
- 每个数据适配器都要有：类型定义、超时、错误处理、回放开关（`DATA_MODE=live|replay`）。
- 提交信息用英文，小步提交。
