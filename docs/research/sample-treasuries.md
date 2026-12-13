# 谁在 Solana 上同时持有多种长尾现金？（2026-12-13 实测）

方法：对 10 个资产各取 CoinGecko `top_holders`（Solana 上最多 40 个），找出同时出现在 ≥2 个长尾资产名单里的地址；再用 Solana RPC 查账户 owner（普通钱包还是程序账户）和最近交易用到的程序。
局限：只看到每个资产前 40 名，中小金库看不到；地址都没有公开标签，下面的身份只是**推断**，不是事实。

## 结论
⚠️ 影响范围：大额长尾现金的主要持有者不是"金库"，而是**协议和发行方/交易所**。真正像"主动管理的金库"的，是几个百万美元级的普通钱包，它们会把 PYUSD、USDG 放进 Kamino 借贷赚收益。所以风险不只来自发行方，还来自**存放的协议**。

| 地址（前 10 位） | 账户类型 | 持仓（长尾部分） | 最近交易用到的程序 | 推断 |
|---|---|---|---|---|
| `7s1da8Dduu…` | 程序账户（owner `jupeiUmn…`） | USDC $121.8M、JupUSD $4.7M、USDG $0.9M、USDS $0.2M | — | Jupiter 的协议资金池（可能是 Jupiter Lend），不是金库 |
| `6GjquP3CKx…` | 程序账户（owner `jup6QF1s…`） | USDe $264.6M、PYUSD $12.8M | — | Jupiter 相关协议账户 |
| `5gUuDFHswK…` | 普通钱包 | PYUSD $385.4M（占 56%）、USDG $10.0M | System、Memo | 交易模式像发行方或交易所的热钱包 |
| `fr6yQkDmWy…` | 普通钱包 | PYUSD $11.1M、USDG $6.4M | System、Memo | 同上，像托管或交易所钱包 |
| `8wM44Ryv9D…` | 普通钱包 | USDT $16.1M、USDG $10.6M、少量 BUIDL | 未解析 | 未知，值得再查 |
| **`9DrvZvyWh1…`** | 普通钱包 | **PYUSD $3.0M、USDG $2.3M、USDS $0.1M** | **Kamino Lend** | **最像"主动管理的链上现金金库"**：三种长尾稳定币，并且在借贷协议里赚收益 |
| `9SLBVnPz8d…` | 普通钱包 | PYUSD $1.3M、USDS $0.1M | Kamino Vault | 小型主动管理者 |

完整地址见 tooling 的录制数据（之后放进 `fixtures/`）。

## 对 demo 的建议
- `9DrvZvyWh1HuAoZxvYWMvkf2XCzryCpGgHqrMjyDWpmo` 可以作为"真实链上现金金库"的样例：它是真实数据，规模（约 $5.4M）和行为（分散在多种稳定币，再存进 Kamino）都很典型。
- 但它没有公开身份。公开 demo 里建议**隐去完整地址**（比如显示为 "Treasury A · 9Drv…mpo"），不要猜测或标注它属于谁。
- 更稳妥的是再找一个**公开身份的 DAO 金库**（Squads 或 Realms 的公开金库），这一步还没做。

## 还没解决的问题
1. 存在 Kamino 里的稳定币，`getTokenAccountsByOwner` 看不到（它变成了 Kamino 的存款凭证）。要不要把"协议敞口"也算进持仓？
2. 发行方和交易所钱包持有大部分 PYUSD，说明 PYUSD 在 Solana 上的流通高度集中（第一名占 56%），这本身就是一个风险信号。
