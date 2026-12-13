# 资产清单（初版，2026-12-12 由 CoinGecko API + Solana RPC 实测）

⚠️ 影响范围：PYUSD、USDG、BUIDL、USYC 都是 **Token-2022**，读持仓时必须同时查两个 Token Program。USDY 和 USYC 是**生息代币，价格不锚定 $1**（约 $1.15–1.16），所以"偏离锚定"打分要对它们改用"相对 NAV 走势/日波动"，不能用 |价格−1|。

| 符号 | 类型 | CoinGecko id | Solana mint（CoinGecko `platforms.solana` + RPC 双重确认） | Token Program | decimals | 价格 | 市值 |
|---|---|---|---|---|---|---|---|
| USDC | 稳定币（基准） | `usd-coin` | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` | Token | 6 | 0.9999 | $69.7B |
| USDT | 稳定币 | `tether` | `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB` | Token | 6 | 0.9997 | $171.8B |
| PYUSD | 稳定币 | `paypal-usd` | `2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo` | Token-2022 | 6 | 1.000 | $2.49B |
| USDG | 稳定币 | `global-dollar` | `2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH` | Token-2022 | 6 | 1.000 | $2.54B |
| JupUSD | 稳定币 | `jupusd` | `JuprjznTrTSp2UFa3ZBUFgwdAmtZCq4MQCwysN55USD` | Token | 6 | 0.9991 | $39M |
| USDS | 稳定币 | `usds` | `USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA` | Token | 6 | 1.000 | $7.1B |
| USDe | 合成美元 | `ethena-usde` | `DEkqHyPN7GMRJ5cArtQFAWefqbZb33Hyf6s5iCwjEonT` | Token | **9** | 0.9999 | $4.7B |
| USDY | 代币化美债（生息） | `ondo-us-dollar-yield` | `A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6` | Token | 6 | 1.16 | $2.36B |
| USYC | 代币化美债（生息） | `hashnote-usyc` | `7LWanZteUKtvFjv4MHYgKXXdAuCQYFPJysL9pxxdRQGn` | Token-2022 | 6 | 1.15 | $2.52B |
| BUIDL | 代币化货基 | `blackrock-usd-institutional-digital-liquidity-fund` | `GyWgeqpy5GueU2YbkE8xqUeVEokCMMCEeUrfbtMw6phr` | Token-2022 | 6 | 1.00 | $2.08B |

市值是全链数据；Solana 上的份额、池子深度要用 onchain 接口按 mint 查。
Jupiter 实测（1,000 枚 → USDC，2026-12-12）：
| 资产 | 结果 |
|---|---|
| USDY | ✅ impact 0.32%（32bps，Whirlpool），1,000 枚已用掉默认政策 50bps 的六成多，金额再大就会超限 → 适合演示"拆单" |
| USDG | ✅ impact 0.009% |
| JupUSD | ✅ impact 0.02% |
| USYC | ❌ `not tradable`（许可制） |
| BUIDL | ❌ `not tradable`（许可制） |
→ 调仓草案必须处理"无 DEX 路由，只能走发行方赎回"这种情况，这也是长尾现金的真实痛点，可以写进 demo。

## 还没做（researcher）
- 发行方静态表（储备、赎回门槛、监管）→ `lib/risk/issuers.json`
- 一个真实的、持有 3 种以上这些资产的公开金库地址
- 竞品扫描
