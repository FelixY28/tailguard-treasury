# AGENTS.md：角色、分工与关卡

主会话是**总指挥（Orchestrator）**，由 AV 驱动。它不亲自写大段代码，而是把任务派给下面 6 个子代理（定义在 `.claude/agents/`），收齐交接物后再过关卡。

## 角色一览
| 角色 | 文件 | 负责什么 | 交接物 | 不做什么 |
|---|---|---|---|---|
| 调研员 Researcher | `researcher.md` | 用户、市场、竞品、资产清单的调研与查证 | `docs/research/*.md`，每条结论附来源链接 | 不写代码，不下产品结论 |
| 工具工程师 Tooling | `tooling.md` | 查证并封装 CoinGecko、Jupiter、Solana RPC 和可选的 Squads 接口，录制回放数据 | `lib/data/*`、`fixtures/*`、`docs/verified-endpoints.md` | 不做 UI，不写打分逻辑 |
| 产品经理 PM | `pm.md` | 根据调研写和维护 PRD、用户故事、验收标准 | `docs/02-PRD.md` | 不改代码 |
| 商业裁判 Business Judge | `business-judge.md` | 按 `docs/05-business-validation.md` 给场景打分，拥有否决权 | `docs/reviews/judge-G*.md`：分数、问题、通过或打回 | 不写 PRD，不提新功能，只做裁决 |
| 开发 Developer | `developer.md` | 打分引擎、agent 循环、前端、钱包流程、部署 | 代码、测试、可访问的 demo | 不改 PRD 范围；范围有疑问交给 PM |
| 质检与提交 QA | `qa-reviewer.md` | 对照比赛规则、安全和 README 做检查，写视频脚本 | `docs/reviews/qa-G*.md`、`README` 提交版、视频脚本 | 不加功能 |

## 协作流程
```
Researcher ──► PM ──► Business Judge ──(通过)──► Tooling ──► Developer ──► QA ──► 提交
     ▲            ▲         │打回                     │              │
     └────────────┴─────────┘                         └── 接口验证结果反馈给 PM（范围调整）
```
- Researcher 和 Tooling 可以并行：Tooling 从阶段 0 起就开始查证接口，因为数据能不能拿到会直接决定 PRD 范围。
- Business Judge 只在关卡出场。它的意见写进文件，由 PM 负责修改。
- Developer 遇到数据缺口时，不自己绕路，而是报告给总指挥，由 PM 决定砍掉还是换方案。

## 关卡（每关都要 AV 确认）
| 关卡 | 时间（HKT） | 通过条件 | 谁签字 |
|---|---|---|---|
| G0 调研完成 | 12/13 中午 | 资产清单（每个资产都有 mint、CoinGecko id 或池子地址，并已验证）；用户画像；3 个竞品对比 | Researcher 和 Tooling 交付，AV 确认 |
| G1 PRD 定稿 | 12/13 晚 | Business Judge 打分 ≥ 24/30，且没有一票否决项 | Judge + AV |
| G2 原型可用 | 12/14 晚 | 回放模式下，体检、巡检、调仓三个流程能从头点到尾；打分引擎测试全绿 | QA + AV |
| G3 功能上线 | 12/15 晚 | 实时数据接通；Phantom 能签名；部署到 Vercel；README 能跑通 | QA + AV |
| G4 提交 | 12/16 07:59 前 | QA 清单全部打勾；视频不超过 3 分钟；已在 Superteam Earn 提交 | AV |

## 时间不够时的砍法（按顺序砍）
1. Squads 多签提案 → 改成普通钱包签名
2. 自然语言问答 → 只保留固定简报
3. 代币化美债 → 只保留稳定币（但 USDY 的拆单场景和 USYC/BUIDL 的"不可交易"场景是 demo 亮点，尽量保留）
4. 服务端定时巡检（Vercel cron）→ 改成页面打开期间每 N 分钟自动巡检，并保留"立即巡检"按钮
**绝不砍**：证据编号、确定性打分、钱包签名、CoinGecko 署名、agent 自主巡检（AI Agents 赛道的核心，见 CLAUDE.md"合规核对"）。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
