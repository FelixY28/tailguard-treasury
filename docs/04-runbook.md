# 04 执行手册（按阶段推进，每个关卡停下来让 AV 确认）

## 阶段 0：准备（12/13 上午前）
- [ ] AV：在 Superteam Earn 报名 Long Tail（请自行确认）；CoinGecko Analyst key 已拿到，2026-12-12 验证可用 ✅。原申请表（截止 12/12 23:59 UTC，即香港时间 12/13 07:59）
- [x] （已建，CoinGecko key 已填；还缺 ANTHROPIC_API_KEY）AV：建好 `.env.local`，装好 Phantom（mainnet 上放约 5 美元的 SOL 和 USDC，留作签名演示）
- [x] 总指挥：`git init`，把本文件包放进仓库，写好 `.gitignore`（包含 `.env*`、`fixtures/raw/`）
- [x] 总指挥：用 `create-next-app` 建立项目骨架（TypeScript、Tailwind、App Router），装 `@anthropic-ai/sdk`、`@solana/web3.js`、Wallet Adapter 和 Vitest

## 阶段 1：调研与 PRD（12/13）→ 关卡 G0、G1
并行派发：
- researcher：回答 `01-research-brief.md` 的待验证问题 1 到 5，产出资产清单和竞品对比
- tooling：查证 `03-tech-spec.md` 里的全部接口，写 `verified-endpoints.md`，并找一个示例金库地址
G0：AV 看资产清单和接口查证结果。
然后：
- pm：根据调研结果更新 PRD（范围、验收标准、风险）
- business-judge：按 `05-business-validation.md` 打分，结果写进 `docs/reviews/judge-G1.md`
- 打回就由 pm 修改，再请 judge 复评（最多两轮）
G1：AV 确认 PRD 定稿。

## 阶段 2：原型（12/14）→ 关卡 G2
- tooling：完成三个适配器和回放模式，把示例金库的真实响应录进 `fixtures/`
- developer：按顺序完成打分引擎（测试先行）、Evidence Log、F1 体检页面、F2 巡检 agent 和 F3 调仓页面（这一阶段只出报价，不签名）
- qa：做 G2 检查（流程能从头点到尾、测试全绿、没有 key 泄露）
G2：AV 在本地用回放模式从头到尾点一遍。

## 阶段 3：完整功能上线（12/15）→ 关卡 G3
- developer：接通实时数据，用 Phantom 签名，在 mainnet 上用约 1 美元走通一次真实交易，部署到 Vercel
- 如果还有时间：Squads 提案（加分项）
- qa：做 G3 检查，按 README 在干净目录里从零跑一遍
- business-judge：打开 demo 链接复评，写进 `judge-G3.md`，需要 ≥ 26 分
G3：AV 打开线上链接自己试一遍。

## 阶段 4：提交（12/16 07:59 HKT 前）
- qa：写视频脚本和提交文案
- AV：录 3 分钟视频，上传到 YouTube（不公开列出）或 Loom
- AV：在 Superteam Earn 提交，内容包括 demo 链接、GitHub 仓库、视频和赛道（AI Agents）

## 提交清单（qa 逐项检查）
- [ ] 公开的 GitHub 仓库；第一次提交在 12/1 之后
- [ ] 在线 demo 能直接打开，回放模式零配置可用
- [ ] 视频不超过 3 分钟，包含钱包签名流程
- [ ] README：安装步骤、`.env.example`、How CoinGecko API is used（列出接口）、How Solana is used、2 到 4 张截图或 GIF、架构图、打分权重公开、"Built from scratch in Dec 2026"
- [ ] 每个界面都有 "Powered by CoinGecko API"（官方署名措辞，链接 https://www.coingecko.com/en/api/） 署名
- [ ] 仓库、git 历史和前端 bundle 里都没有 key
- [ ] 有一笔 mainnet 交易的哈希写在 README 里
- [ ] 界面注明"仅供信息参考，不构成投资建议"

## 3 分钟视频脚本（英文录制，草稿）
| 时间 | 画面 | 旁白要点 |
|---|---|---|
| 0:00–0:25 | Step Finance 被盗新闻截图，再切到一个持有 5 种稳定币和代币化美债的金库 | "Onchain cash is going long-tail. Treasuries hold PYUSD, USDG, tokenized T-bills, but nobody watches the long tail." |
| 0:25–1:05 | F1 体检：持仓表、风险卡、政策违规 | "Deterministic scores. Every number links to its CoinGecko source." |
| 1:05–1:50 | F2 巡检：agent 逐步调用工具，写出简报，点开证据面板 | "The agent investigates on its own, grounded in data, and cites everything." |
| 1:50–2:30 | F3 调仓：Jupiter 报价，价格冲击超阈值就建议拆单，Phantom 签名 | "It drafts, you approve. Nothing moves without your signature." |
| 2:30–2:55 | 架构图，以及"给银行风控用"的一句话 | "Built for treasury managers today, for bank risk desks tomorrow." |

## 往 Pictet 申请时追加（1/7 前）
- 一页问题与方案说明（用银行语言）
- "如果给 Pictet 用"一节：扩展到代币化基金、托管客户汇总视图、合规导出
- 视频的银行版剪辑：开头换成"私人银行客户的链上现金敞口"
