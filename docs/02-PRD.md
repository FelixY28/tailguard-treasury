# 02 PRD：Tailguard Treasury

版本 v0.2（2026-12-13，由 PM 维护；G1 前可以修改）
可视化原型：https://claude.ai/artifact/Mf2i5pSF1wvaXXEtJ4aKpa（4 屏：退出能力 / 巡检 / 退出计划 / 证据）

## 1. 问题
**链上现金今天到底能取出多少、要多久、成本多少？**

金库里的"现金"并不都一样好取：稳定币放在钱包里，可以在 DEX 上卖；放进借贷池的，要等池子里有钱才能取；代币化国债有时卖不动，只能找发行方赎回，而且只有符合资格的持有人才能赎。
现在的做法是看浏览器和表格，加上交易所的价格提醒。这有三个问题：
- 价格提醒只看"价格"，看不到"能不能出去"。比如 USDe 在 Binance 跌到 0.65、SVB 事件时 USDC 跌到 0.86，出事时价格和流动性一起坏掉。
- 借贷池的利用率很少有人盯。例如 2026-12-13 Kamino 上 USDS 的利用率是 94.1%，USDC 是 95.7%。利用率越高，能取出的现金越少。
- 发行方的权限（增发、冻结）和赎回规则写在不同地方，没人把它们和持仓放在一起看。

依据：`docs/research/wealth-managers-and-stories.md`（事件）、`docs/verified-endpoints.md`（Kamino 快照）、`docs/research/tokenized-access-rules.md`（赎回资格）。

## 2. 用户（见 `docs/decisions.md` 2026-12-13）
| 用户 | 场景 | 要完成的事 |
|---|---|---|
| 链上原生金库的管理人（主）：加密原生银行（Sygnum、AMINA）的客户、DAO、创业公司、基金 | 每天早上 | 看到"今天能退出多少"，而不只是"总共有多少" |
| 同上 | 出事时 | 知道哪条退出通道变窄了、影响多少钱、原因是什么 |
| 同上 | 调仓时 | 拿到一份成本在政策内、可以直接签名的退出计划 |
| 外包型私行的风控（次）：Julius Baer、UBS 等 | 审核客户链上资产时 | 拿到一份可审计、每个数字都有来源的简报 |

## 3. 核心概念：退出能力
对每个资产、每条通道，计算四个量：**能退出的数量、成本、到账时间、持有人有没有资格用**。
| 通道 | 什么情况会断 | 数据来源 |
|---|---|---|
| DEX 卖出 | DEX 上没人接（池子浅，价格冲击大） | Jupiter 报价（价格冲击，按全仓和分批分别报价）；CoinGecko 池子数据 |
| 借贷协议取出 | 池子里没钱（利用率高） | Kamino reserves/metrics：可取 = 总供给 − 总借出 |
| 发行方赎回 | 发行方抵赖、跑路、冻结 | CoinGecko token info（mint/freeze authority）；发行方规则（静态表，标注来源） |

## 4. MVP 功能
### F1 退出能力体检
- 输入：Solana 地址或连接钱包，加一份政策（有默认模板）。
- 系统读取 Token 和 Token-2022 账户，以及 Kamino 仓位。
- 输出：
  - 4 个总数：链上现金、政策内今天能退出的金额、需要计划的金额、告警数；
  - 退出能力表：每个资产所在位置、最佳通道、能退出的比例、成本、标记；
  - 政策检查：通过、警告或违规。
- 验收：示例金库 10 秒内出结果；每个数字都带证据编号；回放模式离线可用，并在界面上标明。

### F2 自主巡检（赛道核心，不砍）
- 按时巡检：页面打开时每 15 分钟一次，也可以手动触发。agent 自己调用工具检查 5 类信号：
  1. 锚定和 NAV：稳定币看和 $1 的偏离；生息币（USDY、USYC）看和 30 天 NAV 趋势的偏离（`pegType: usd|nav`）；
  2. DEX 深度：全仓卖出的价格冲击；
  3. 借贷池利用率和可取现金；
  4. 发行方权限：mint/freeze authority 和管理员变更；
  5. 持有人流向：top holders 大额转出、集中度。
- 只有发生变化时才写简报：发生了什么、影响多少钱、原因（来自数据），以及建议动作。
- 验收：简报里每个数字都对应证据面板里的一条，没有证据的数字由校验器拦下。

### F3 退出计划草案 + 钱包签名
- 根据违规项生成计划：
  - Jupiter 全仓报价超过阈值时，改成拆单重新报价；
  - 借贷仓位超上限时，在池子有钱时先取出；
  - 卖不动时，给出发行方赎回指引，并标明资格限制。
- 每一步是一笔独立交易，用户在 Phantom 里逐笔审批。签名时重新报价，并带最小到账保护。
- 验收：在 mainnet 上用小额完整走通一次，并把交易哈希放进 README。

### F4 证据面板
- 每次外部调用记一条：编号、来源、接口、参数、时间、关键返回值。
- 显示 "Powered by CoinGecko API"（官方署名措辞，链接 https://www.coingecko.com/en/api/），同时注明 Jupiter 和 Kamino 的来源。

## 5. 数据依赖（都已在 `docs/verified-endpoints.md` 验证过）
- CoinGecko：
  - `/onchain/simple/networks/solana/token_price`
  - `tokens/{mint}/info`（持有人数和权限）
  - `tokens/{mint}/top_holders?holders=40`（Solana 上限是 40）
  - `tokens/{mint}/pools`
  - `ohlcv`（NAV 趋势）
- Jupiter：`lite-api.jup.ag/swap/v1/quote`（价格冲击）
- Kamino：`kamino-market/{main}/reserves/metrics`
- Solana RPC：token accounts、签名历史

## 6. 默认政策（示例）
```json
{
  "maxSingleAssetPct": 60,
  "maxExitCostBps": 50,
  "maxPerLendingPoolUsd": 1000000,
  "lendingUtilizationWarnPct": 90,
  "depegWarnBps": 30,
  "depegBreachBps": 100,
  "navDeviationWarnBps": 50,
  "largeOutflowUsd": 100000,
  "allowedAssets": ["USDC", "USDT", "PYUSD", "USDG", "USDS", "USYC", "USDY"]
}
```

## 7. 示例场景（原型使用）
- 示例金库仿照公开钱包 9Drv…mpo（界面上隐藏完整地址）：PYUSD $3.03M、USDG $2.27M（放在 Kamino）、USDS $0.14M，另加演示用的 USDY $0.58M。
- 2026-12-13 的真实快照：
  - USDY 50 万一次卖出，价格冲击 0.53%，超过 0.50% 的阈值；拆成 10 万一笔，每笔约 0.37%；
  - USDG 池利用率 91.7%，可取 $2.25M；
  - PYUSD 前 10 大持有人占 83%。

## 8. 之后再做（不进 MVP）
砍的顺序见 AGENTS.md：
1. Squads 多签提案
2. 自然语言问答
3. 扩展更多代币化国债
4. 服务端 cron（改成页面内巡检）

之后可能做：Telegram 推送、多金库、银行视角的客户汇总、Pictet 版（私有链代币化风险）。

## 9. 不做
- 不自动执行任何交易，每一笔都由用户签名。
- 不给投资建议，界面注明"仅供信息参考"。
- 不做 meme 币或长尾投机代币。
- 不伪造实时数据：回放模式必须在界面上标明。

## 10. 风险
- **赛道归属：** FAQ 说资金管理工具属于 Trading 赛道，所以演示必须以 agent 自主巡检为主线。
- **代币化资产的赎回规则不能通过 API 拿到：** 用静态表，标注来源和日期。
- **Jupiter 报价是实时的，会变：** 证据里记录时间，签名时重新报价。
- **CoinGecko 对部分代币的权限字段返回 null：** 按"未标记"处理，不写成"安全"。

## 11. 评审标准对照
| 官方评审标准 | 对应 |
|---|---|
| 对具体用户有用 | 用户来自行业分层研究；"今天能退出多少"是价格提醒回答不了的问题 |
| CoinGecko 数据驱动产品 | 价格、持有人、权限、池子、OHLCV 都来自 CoinGecko onchain 数据 |
| 能从 README 端到端跑通 | 回放模式零配置；实时模式需要两个 key |
| 有意义的 Solana 集成 | Token-2022 持仓、Kamino 仓位、Jupiter 交易、钱包签名 |
| 清晰的设计和 3 分钟 demo | 4 屏，一条故事线：体检 → 巡检 → 计划 → 证据 |
| 赛道视角：可靠地自主行动，并有数据依据 | 自主巡检、确定性规则、证据编号和校验器 |

## 12. 变更记录
- v0.1（2026-12-12）：初版。
- v0.2（2026-12-13）：
  - 问题改为"退出能力"（三条通道）；
  - 用户按 decisions.md 更新；
  - F2 增加借贷利用率、发行方权限和 NAV 信号；
  - F3 增加借贷取出和发行方赎回；
  - 政策改为以退出成本和借贷池上限为主；
  - 加入数据依赖、示例场景、风险和原型链接。
