# Tailguard Treasury：长尾链上现金风险 agent（Long Tail 黑客松项目包）

本文件包是交给本地 Claude Code 的完整说明书。把整个文件夹复制到新的项目根目录，然后在该目录启动 `claude`。

## 时间线（香港时间）
| 时间 | 事项 |
|---|---|
| 12/13 07:59 前 | 在 Superteam Earn 报名，并填 CoinGecko Analyst key 申请表（截止 12/12 23:59 UTC） |
| 12/13 | 阶段 0 到 1：调研收尾，PRD 定稿（关卡 G1） |
| 12/14 | 阶段 2：用回放数据做出可点击的原型（关卡 G2） |
| 12/15 | 阶段 3：接实时数据，钱包签名，部署（关卡 G3） |
| 12/16 07:59 前 | 阶段 4：录视频、写 README、提交（截止 12/15 23:59 UTC） |
| 1/7 | 打磨后申请 Pictet 黑客松 |

## 文件说明
| 文件 | 作用 |
|---|---|
| `CLAUDE.md` | Claude Code 每次都会读的项目规则 |
| `AGENTS.md` | 角色分工、交接物、关卡 |
| `.claude/agents/*.md` | 6 个子代理的定义（Claude Code 会自动加载） |
| `docs/01-research-brief.md` | 背景结论和待验证问题 |
| `docs/02-PRD.md` | 产品需求文档 |
| `docs/03-tech-spec.md` | 架构、接口、数据模型、agent 工具 |
| `docs/04-runbook.md` | 分阶段执行手册、提交清单、视频脚本 |
| `docs/05-business-validation.md` | 商业场景裁决的评分标准 |

## 启动前准备
1. 在项目根目录新建 `.env.local`（不要提交到 git）：
   ```
   COINGECKO_API_KEY=        # Analyst key，请求头 x-cg-pro-api-key
   ANTHROPIC_API_KEY=        # 或者运行 ant auth login
   SOLANA_RPC_URL=           # 可先用公共 RPC，建议用 Helius 等的免费 key
   JUPITER_API_KEY=          # 如果 Jupiter 需要；免费档可留空
   ```
2. 安装 Node 20 或更高版本，并准备 Phantom 钱包（devnet 和 mainnet 都要）。
3. 在 Claude Code 里输入第一句：
   > 读 README、CLAUDE.md、AGENTS.md 和 docs/ 下所有文件，然后按 docs/04-runbook.md 从阶段 0 开始。每过一个关卡先停下来给我看。

## 注意
- 如果 Claude Code 提示它自己的 `/login` 快过期了，先运行 `/login` 再继续。
- CoinGecko 接口、Jupiter 接口和代币 mint 地址在文档里都标了"需验证"。开发代理必须先对照官方文档确认，不能凭记忆写。
