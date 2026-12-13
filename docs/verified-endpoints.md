# 已验证接口

验证日期：2026-12-12（用 Analyst key 实际请求；key 本身不记录在任何文件里）
Key 状态（`GET /key`）：500 RPM，月额度 500,000 次，Analyst 访问到 2026-12-31。

## CoinGecko Pro（`https://pro-api.coingecko.com/api/v3`，请求头 `x-cg-pro-api-key`）

| 用途 | 接口 | 状态 | 关键返回字段 |
|---|---|---|---|
| 连通性 | `GET /ping` | ✅ | `gecko_says` |
| 额度 | `GET /key` | ✅ | `rate_limit_request_per_minute`, `current_remaining_monthly_calls` |
| 搜索 coin id | `GET /search?query=` | ✅ | `coins[].id/symbol/market_cap_rank` |
| 资产详情和 Solana mint | `GET /coins/{id}?tickers=false&...` | ✅ | `platforms.solana`, `market_data.current_price.usd`, `market_data.market_cap.usd` |
| 批量链上价格 | `GET /onchain/simple/networks/solana/token_price/{mint1,mint2}?include_market_cap=true&include_24hr_vol=true&include_total_reserve_in_usd=true` | ✅ | `data.attributes.token_prices[mint]`、`market_cap_usd`、`h24_volume_usd`、`total_reserve_in_usd`（字符串，需 `Number()`） |
| 30 天历史价格（算偏离） | `GET /coins/{id}/market_chart?vs_currency=usd&days=30&interval=daily` | ✅ | `prices[[ts,px]]`，31 个点 |
| 代币的池子 | `GET /onchain/networks/solana/tokens/{mint}/pools?page=1` | ✅ | `data[].attributes`: `address,name,reserve_in_usd,volume_usd.h24,transactions.h24{buys,sells,buyers,sellers,unique_traders},price_change_percentage,base_token_price_usd`；`relationships.dex.data.id` |
| 池子详情 | `GET /onchain/networks/solana/pools/{pool}` | ✅ | 同上 |
| 池子 K 线 | `GET /onchain/networks/solana/pools/{pool}/ohlcv/{day\|hour\|minute}?aggregate=&limit=&currency=usd&token=base` | ✅ | `data.attributes.ohlcv_list[[ts,o,h,l,c,vol]]`（新→旧）；minute 支持 aggregate=1/5/15 |
| 代币信息 | `GET /onchain/networks/solana/tokens/{mint}/info` | ✅ | `name,symbol,decimals,image,websites,...` |
| 代币详情 | `GET /onchain/networks/solana/tokens/{mint}` | ✅ | `coingecko_coin_id,normalized_total_supply,price_usd,total_reserve_in_usd,market_cap_usd` |
| **持有人集中度**（Analyst 专属） | `GET /onchain/networks/solana/tokens/{mint}/top_holders?holders=40` | ✅（Solana 上 `holders` 最多 40，超过会返回误导性的 401） | `data.attributes.holders[]{rank,address,label,amount,percentage,value}`，`last_updated_at` |
| **持有人数量走势**（Analyst 专属） | `GET /onchain/networks/solana/tokens/{mint}/holders_chart?days=7` | ✅ | `token_holders_list[[iso,count]]` |
| 稳定币板块 | `GET /coins/markets?vs_currency=usd&category=stablecoins` | ✅ | 标准 markets 数组 |
| Megafilter（Analyst 专属） | `GET /onchain/pools/megafilter?networks=solana` | ✅ | 池子数组（本项目可选） |

PYUSD 实测样例（2026-12-12）：最大池 Orca PYUSD/USDC `9tXiuRRw7kbejLhZXtxDxYs2REe43uH2e7k1kocgdM9B`，reserve ≈ $15.9M，24h 成交 ≈ $2.17M；第一大持有人占 56.3%。

## Jupiter（Swap API v1）
| 用途 | 接口 | 状态 | 说明 |
|---|---|---|---|
| 报价 | `GET https://lite-api.jup.ag/swap/v1/quote?inputMint&outputMint&amount&slippageBps` | ✅ 200，无需 key | `outAmount, otherAmountThreshold, priceImpactPct, routePlan[].swapInfo.{ammKey,label}` |
| 报价（带 key 主域名） | `GET https://api.jup.ag/swap/v1/quote` | ✅ 目前无 key 也返回 | 如果 lite-api 下线，改这个域名并加 `x-api-key` |
| 构建交易 | `POST …/swap/v1/swap` | ⏳ 待 developer 阶段验证 | body: `{quoteResponse, userPublicKey}` → `swapTransaction`(base64 VersionedTransaction) |

实测：1,000 PYUSD→USDC，priceImpactPct ≈ 0.00025（即 0.025%），路由正好走上面那个 Orca 池。

## Solana RPC
- `getAccountInfo(mint, jsonParsed)` ✅：用 `owner` 判断 Token Program 还是 Token-2022。
- `getParsedTokenAccountsByOwner`：两个 programId 都要查（结果见资产清单）。
- 公共 RPC `api.mainnet-beta.solana.com` 能用，但有速率限制；上线建议换 Helius 免费 key。

## Kamino Lend（非 CoinGecko，第三方协议 API）
| 用途 | 接口 | 状态 | 说明 |
|---|---|---|---|
| 主市场各资产池指标 | `GET https://api.kamino.finance/kamino-market/7u3HeHxYDLhnCoErrtycNokbQYbWGzLs6JSDqGAv5PfF/reserves/metrics` | ✅ 2026-12-13，无需 key | 58 个池子；字段 `liquidityToken, liquidityTokenMint, totalSupply, totalBorrow, totalSupplyUsd, totalBorrowUsd, supplyApy, borrowApy, maxLtv` |

可取余额 = `totalSupply − totalBorrow`；利用率 = `totalBorrow / totalSupply`。
2026-12-13 快照：PYUSD 88.3%（可取约 $3.02M）、USDG 91.7%（约 $2.25M）、USDS 94.1%（约 $0.14M）、USDC 95.7%（约 $3.89M）、USDT 88.0%（约 $0.88M）。
局限：这是 Kamino 自己的 API，不是链上原始数据；只覆盖 Main Market（Kamino 还有其他市场）。要做成"有证据的数字"，可以改为直接用 RPC 读取池子账户并解码。
