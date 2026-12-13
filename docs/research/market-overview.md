# 全市场概览与代币化资产榜单（2026-12-13）

## 方法
- **为什么查：** 出题方说"大部分资产在前 100 名之外"。这里检验两件事：这句话在市值和成交上是否成立；代币化现实资产（RWA）实际有多少人在用，跟链上原生资产比是什么量级。
- **数据源：** CoinGecko Pro API。`/coins/markets` 翻完全部有行情的币；`/coins/list?include_platform=true` 查每个币部署在哪些链上；`/coins/categories` 和按分类的 `/coins/markets` 拿分类量级；`/onchain/networks/{net}/tokens/{addr}/info` 拿每条链上的持有人数和铸币、冻结权限。
- **数据量：** 共 442 次调用。16,951 条行情记录（15,019 个有市值），20,886 个币的部署链信息，13 个分类，约 60 个资产在各条链上的持有人数据。
- **可复现：** `scripts/research/pull.js`（`K=<key> node pull.js <输出目录>`）和 `scripts/research/analyze.js`。
- **局限：**
  1. "持有人"是**地址数，不是人数**。交易所或托管机构的一个地址背后可能有成千上万客户，所以机构型资产的真实用户数会被低估。
  2. 只统计 GeckoTerminal 覆盖的链。自有链的资产（比如 Figure 在 Provenance 链上的 HELOC、DOGE）持有人数显示为"未知"。
  3. 成交量来自 CoinGecko 追踪的交易所和 DEX。场外交易和一级申购赎回不在里面，所以代币化基金的"换手率 0%"表示**没有二级市场交易**，不代表没人申购或赎回。
  4. 一个币可以同时属于多个分类，所以分类市值不能直接相加。
  5. 这是一个时间点的快照，换手率会随行情波动。

## 1. 排名分布 / Distribution by rank
有市值的币：15019；有成交但无市值的币：1162；总记录：16951
| 排名段 | 币数 | 市值占比 | 24h 成交占比 | 去掉稳定币后的成交占比 |
|---|---|---|---|---|
| 1–10 | 10 | 87.3% | 86.7% | 78.2% |
| 11–100 | 90 | 9.7% | 7.3% | 11.0% |
| 101–1000 | 900 | 2.6% | 4.6% | 8.2% |
| 1001–末尾 | 14019 | 0.4% | 1.4% | 2.6% |
总市值 $1851B；24h 总成交 $64B

## 2. 分类量级 / Category magnitudes（CoinGecko 分类，币可重复归类）
| 分类 | 市值 $B | 24h 成交 $B | 换手率（成交/市值） | 币数 |
|---|---|---|---|---|
| Layer 1 (L1) | 1414 | 28 | 2.0% | - |
| Stablecoins | 278 | 31 | 11.0% | 314 |
| Real World Assets (RWA) | 70 | 1.03 | 1.5% | ≥2250（翻页上限，实际更多） |
| Tokenized Assets | 52 | 0.39 | 0.7% | 2,427 |
| Tokenized Private Credit | 30 | 0.01 | 0.0% | 2 |
| Decentralized Finance (DeFi) | 51 | 2.15 | 4.3% | 1469 |
| Meme | 18 | 0.92 | 5.3% | ≥2250（翻页上限，实际更多） |
| Tokenized Treasuries | 8.46 | 0.00 | 0.0% | 15 |
| Tokenized Commodities | 5.31 | 0.08 | 1.5% | 37 |
| Tokenized Gold | 5.12 | 0.08 | 1.5% | 23 |
| Tokenized Money Market Fund (MMFs) | 2.89 | 0.00 | 0.0% | 9 |
| Tokenized Stocks | 2.66 | 0.23 | 8.7% | 1803 |
| Tokenized Exchange-Traded Funds (ETFs) | 0.66 | 0.05 | 7.6% | 398 |
| RWA Protocol | 7.32 | 0.28 | 3.9% | 94 |

## 3. 在哪些链上 / Which chains
全部有市值的币（15019 个）按链计数 Top 10：solana 5755；ethereum 3696；binance-smart-chain 2699；base 2186；arbitrum-one 1527；robinhood 1405；morph-l2 615；avalanche 511；polygon-pos 475；(自有主链) 312

代币化资产（2250 个）按链计数 Top 10：arbitrum-one 1104；ethereum 971；binance-smart-chain 761；solana 688；morph-l2 549；base 455；robinhood 299；avalanche 266；monad 89；hyperevm 76

## 4. 代币化资产榜单 Top 30 / Tokenized asset leaderboard
| # | CG 排名 | 代码 | 名称 | 类型 | 价格 $ | 市值 $B | 24h 成交 $M | 换手率 | 链数 | Solana | 链上持有人（已覆盖链合计） | 人均持有 $ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 8 | FIGR_HELOC | Figure Heloc | 私募信贷 | 1.065 | 30 | 5.04 | 0.0% | 1 |  | 未知 | - |
| 2 | 26 | XAUT | Tether Gold | 黄金 | 3709 | 3.00 | 50.22 | 1.7% | 1 |  | 63959 | 46,909 |
| 3 | 31 | USYC | Circle USYC | 美债 | 1.150 | 2.52 | 0.00 | 0.0% | 3 | ✅ | 29 | 86,934,044 |
| 4 | 35 | USDY | Ondo US Dollar Yield | 美债 | 1.150 | 2.36 | 1.84 | 0.1% | 14 | ✅ | 16553 | 142,632 |
| 5 | 37 | EURSAFO | Spiko Amundi Overnight Swap Fund (EUR) | 其他 | 1.099 | 2.25 | 0.00 | 0.0% | 7 |  | 1011 | 2,224,945 |
| 6 | 39 | BUIDL | BlackRock USD Institutional Digital Liquidity Fund | 美债 | 1.000 | 2.08 | 0.00 | 0.0% | 9 | ✅ | 91 | 22,905,465 |
| 7 | 47 | PAXG | PAX Gold | 黄金 | 3706 | 1.62 | 23.00 | 1.4% | 3 | ✅ | 90844 | 17,844 |
| 8 | 74 | USTB | Invesco Short Duration US Government Securities Fund | 美债 | 11.31 | 0.76 | 0.00 | 0.0% | 3 | ✅ | 90 | 8,437,793 |
| 9 | 85 | JAAA | Janus Henderson Anemoy AAA CLO Fund | 其他 | 1.060 | 0.61 | 0.00 | 0.0% | 6 | ✅ | 35 | 17,522,251 |
| 10 | 97 | EUTBL | Spiko EU T-Bills Money Market Fund | 货基 | 1.150 | 0.49 | 0.00 | 0.0% | 7 |  | 1188 | 410,235 |
| 11 | 110 | KAU | Kinesis Gold | 黄金 | 119.7 | 0.32 | 0.00 | 0.0% | 1 |  | 13 | 24,873,733 |
| 12 | 113 | OUSG | Ondo Short-Term U.S. Government Bond Fund | 美债 | 117.6 | 0.31 | 0.00 | 0.0% | 3 | ✅ | 55 | 5,695,342 |
| 13 | 118 | SAFO | Spiko Amundi Overnight Swap Fund | 其他 | 1.032 | 0.28 | 0.00 | 0.0% | 6 |  | 276 | 1,005,695 |
| 14 | 129 | PC0000031 | Tradable NA Rent Financing Platform SSTN | 其他 | 1.000 | 0.23 | 0.00 | 0.0% | 1 |  | 8 | 28,437,500 |
| 15 | 134 | USAT | USAT | 其他 | 0.9987 | 0.21 | 5.85 | 2.7% | 3 |  | 41119 | 5,216 |
| 16 | 146 | NVDAB | NVIDIA (bStocks Tokenized Stock) | 股票 | 128.8 | 0.19 | 6.05 | 3.1% | 1 |  | 165132 | 1,174 |
| 17 | 151 | USTBL | Spiko US T-Bills Money Market Fund | 美债 | 1.110 | 0.18 | 0.00 | 0.0% | 6 |  | 464 | 389,972 |
| 18 | 163 | PC0000033 | Tradable APAC Diversified Finance Provider SSTN | 其他 | 1.000 | 0.16 | 0.00 | 0.0% | 1 |  | 0 | - |
| 19 | 168 | KAG | Kinesis Silver | 商品 | 42.53 | 0.15 | 0.02 | 0.0% | 1 |  | 516 | 298,760 |
| 20 | 187 | PC0000097 | Tradable LatAm Fintech SSTN | 其他 | 1.000 | 0.13 | 0.00 | 0.0% | 1 |  | 0 | - |
| 21 | 190 | NVDAX | NVIDIA xStock | 股票 | 129.0 | 0.13 | 2.28 | 1.8% | 10 | ✅ | 259825 | 496 |
| 22 | 194 | SPCXB | SpaceX (bStocks Tokenized Stock) | 股票 | 145.1 | 0.13 | 4.41 | 3.5% | 1 |  | 289020 | 436 |
| 23 | 205 | THBILL | Theo Short Duration US Treasury Fund | 美债 | 1.020 | 0.12 | 0.00 | 0.0% | 5 |  | 15357 | 7,693 |
| 24 | 207 | CRCLB | Circle Internet Group (bStocks Tokenized Stock) | 股票 | 45.97 | 0.12 | 4.48 | 3.8% | 1 |  | 4488 | 26,041 |
| 25 | 211 | PC0000023 | Tradable Singapore Fintech SSL | 其他 | 1.000 | 0.11 | 0.00 | 0.0% | 1 |  | 0 | - |
| 26 | 212 | ALFW | Alpha Bulgaria Warrants | 其他 | 3.200 | 0.11 | 0.00 | 0.0% | 1 |  | 1 | 114,330,001 |
| 27 | 215 | PC0000085 | Tradable LatAm Middle-Market Lender SSTL | 其他 | 1.000 | 0.11 | 0.00 | 0.0% | 1 |  | 10 | 11,187,420 |
| 28 | 218 | STAC | Securitize Tokenized AAA CLO Fund | 其他 | 1044 | 0.11 | 0.00 | 0.0% | 1 |  | 9 | 11,858,458 |
| 29 | - | XAUT0 | Tether Gold Tokens | 黄金 | 3708 | 0.11 | 0.59 | 0.6% | 14 | ✅ | 133085 | 800 |
| 30 | 220 | PC0000015 | Tradable NA Third Party Online Merchant SSTN | 其他 | 1.000 | 0.11 | 0.00 | 0.0% | 1 |  | 0 | - |

## 5. 和链上原生资产对比（中位数）/ Comparison with onchain-native assets (medians)
| 组 | 资产数 | 市值中位数 $B | 换手率中位数 | 持有人中位数 | 人均持有中位数 $ |
|---|---|---|---|---|---|
| 代币化资产 Top 40 | 40 | 0.13 | 0.0% | 516 | 298,760 |
| 稳定币 Top 6 | 6 | 7.14 | 7.7% | 750,154 | 28,593 |
| Meme Top 8 | 8 | 1.30 | 2.5% | 415,962 | 1,129 |
| DeFi Top 6 | 6 | 6.96 | 1.0% | 750,154 | 72,029 |

对比组明细：
| # | CG 排名 | 代码 | 名称 | 类型 | 价格 $ | 市值 $B | 24h 成交 $M | 换手率 | 链数 | Solana | 链上持有人 | 人均持有 $ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | 3 | USDT | Tether | 其他 | 0.9996 | 172 | 24034.64 | 14.0% | 11 | ✅ | 22726921 | 7,561 |
| 2 | 4 | USDC | USDC | 其他 | 0.9998 | 70 | 5353.88 | 7.7% | 36 | ✅ | 48596623 | 1,435 |
| 3 | 14 | USDS | USDS | 其他 | 0.9998 | 7.14 | 104.60 | 1.5% | 4 | ✅ | 71826 | 99,376 |
| 4 | 18 | USDE | Ethena USDe | 其他 | 0.9997 | 4.71 | 49.19 | 1.0% | 30 | ✅ | 164621 | 28,593 |
| 5 | 21 | DAI | Dai | 其他 | 0.9998 | 4.21 | 10.06 | 0.2% | 1 |  | 750154 | 5,610 |
| 6 | 27 | RLUSD | Ripple USD | 其他 | 0.9998 | 2.93 | 261.83 | 8.9% | 7 |  | 13740 | 213,608 |
| 7 | 13 | DOGE | Dogecoin | 其他 | 0.04878 | 7.66 | 269.66 | 3.5% | 0 |  | 未知 | - |
| 8 | 41 | SHIB | Shiba Inu | 其他 | 0.000003260 | 1.92 | 26.76 | 1.4% | 1 |  | 1699013 | 1,129 |
| 9 | 49 | PEPE | Pepe | 其他 | 0.000003650 | 1.53 | 174.20 | 11.4% | 4 |  | 714123 | 2,147 |
| 10 | 55 | M | MemeCore | 其他 | 0.5623 | 1.30 | 1.47 | 0.1% | 1 |  | 8422 | 154,120 |
| 11 | 98 | 币安人生 | 币安人生 (BinanceLife) | 其他 | 0.4821 | 0.48 | 2.87 | 0.6% | 1 |  | 122146 | 3,948 |
| 12 | 112 | APEPE | Ape and Pepe | 其他 | 0.000001490 | 0.31 | 7.92 | 2.5% | 1 |  | 415962 | 753 |
| 13 | 124 | TRUMP | Official Trump | 其他 | 0.7567 | 0.25 | 47.45 | 19.4% | 1 | ✅ | 694294 | 353 |
| 14 | 130 | SPX | SPX6900 | 其他 | 0.2418 | 0.23 | 2.53 | 1.1% | 4 | ✅ | 242748 | 927 |
| 15 | 10 | HYPE | Hyperliquid | 其他 | 61.72 | 15 | 483.00 | 3.3% | 1 |  | 未知 | - |
| 16 | - | STETH | Lido Staked Ether | 其他 | 1489 | 14 | 7.77 | 0.1% | 1 |  | 未知 | - |
| 17 | - | WSTETH | Wrapped stETH | 其他 | 1864 | 6.96 | 3.93 | 0.1% | 4 |  | 44248 | 157,352 |
| 18 | 17 | LINK | Chainlink | 其他 | 7.250 | 5.56 | 122.53 | 2.2% | 89 | ✅ | 1740351 | 3,193 |
| 19 | 21 | DAI | Dai | 其他 | 0.9998 | 4.21 | 10.06 | 0.2% | 1 |  | 750154 | 5,610 |
| 20 | 24 | BTW | Bitway | 其他 | 4.400 | 3.16 | 30.83 | 1.0% | 2 |  | 43851 | 72,029 |

_数据：CoinGecko Pro API，2026-12-13T07:31:01.206Z，共 442 次调用。Powered by CoinGecko API (https://www.coingecko.com/en/api/)_

## 6. 代币化资产在哪些链上（按类型和发行方）

方法：按 CoinGecko 分类翻完全部页（代币化资产实际共 2,427 个），用 `/coins/list?include_platform=true` 查每个资产部署在哪些链上；平台代币的持有人数来自 onchain token info。脚本：`scripts/research/pull2.js`、`analyze2.js`。

### 按类型 / by type
| 类别 | 资产数 | 总市值 | 24h 成交 | 链分布（资产数，前 5） | 市值最大的链 |
|---|---|---|---|---|---|
| 代币化股票 Tokenized stocks | 1803 | $2.75B | $234M | Arbitrum 986，Ethereum 692，BNB 599，Morph 531，Solana 480 | BNB（$2.13B） |
| 代币化 ETF | 398 | $887M | $48M | Ethereum 241，Arbitrum 229，BNB 177，Solana 129，Base 121 | BNB（$767M） |
| 代币化美债 Treasuries | 15 | $8.46B | $2M | Ethereum 13，Solana 8，Arbitrum 7，Plume 5，Base 4 | Ethereum（$8.41B） |
| 代币化货基 MMFs | 9 | $2.89B | $0M | Ethereum 8，Arbitrum 5，Polygon 4，etherlink 3，Base 3 | Ethereum（$2.84B） |
| 代币化黄金 Gold | 23 | $5.30B | $75M | Ethereum 13，Solana 6，Base 5，BNB 4，Polygon 4 | Ethereum（$5.11B） |
| 代币化商品 Commodities | 37 | $5.50B | $81M | Ethereum 20，Base 6，Solana 6，BNB 6，Polygon 4 | Ethereum（$5.28B） |
| 代币化信贷 Credit | 22 | $2.11B | $0M | zksync 18，Ethereum 4，Avalanche 3，Solana 3，Base 2 | zksync（$1.35B） |
| 代币化私募信贷 Private credit | 2 | $29.88B | $5M | Provenance 1，Ethereum 1 | Provenance（$29.88B） |

### 按发行方 / by issuer family
| 类别 | 资产数 | 总市值 | 24h 成交 | 链分布（资产数，前 5） | 市值最大的链 |
|---|---|---|---|---|---|
| xStocks（Backed） | 131 | $1.04B | $23M | Ethereum 108，Solana 107，Arbitrum 87，BNB 77，the-open-network 42 | Ethereum（$1.01B） |
| bStocks | 124 | $1.08B | $74M | BNB 124 | BNB（$1.08B） |
| Ondo Tokenized Assets | 469 | $1.05B | $44M | Ethereum 469，Solana 468，BNB 467，HyperEVM 35，Robinhood Chain 15 | Ethereum（$1.05B） |
| Robinhood Chain Stocks | 210 | $148M | $31M | Robinhood Chain 210 | Robinhood Chain（$148M） |
| Remora rStocks | 597 | $198M | $14M | Arbitrum 596，Morph 491，Solana 1 | Arbitrum（$198M） |

注："市值最大的链"按"部署在该链上的资产的总市值"计算，多链资产会在每条链上都算一次，所以只表示量级，不是该链上的真实发行量。

### RWA 平台代币（治理代币）/ RWA platform tokens
| # | 代码 | 名称 | 市值 | 24h 成交 | 换手率 | 链上持有人（已覆盖链合计） | 人均持有 |
|---|---|---|---|---|---|---|---|
| 1 | LINK | Chainlink | $5.57B | $123M | 2.2% | 1,740,354 | $3,202 |
| 2 | ONDO | Ondo | $1.06B | $42M | 4.0% | 225,849 | $4,688 |
| 3 | ZBCN | Zebec Network | $138M | $7M | 5.3% | 112,326 | $1,230 |
| 4 | CARDS | Collector Crypt | $121M | $2M | 1.4% | 63,829 | $1,896 |
| 5 | SYRUP | Maple Finance | $82M | $3M | 3.9% | 25,708 | $3,196 |
| 6 | PLUME | Plume | $59M | $4M | 6.8% | 26,443 | $2,238 |
| 7 | RNT | Rnt | $52M | $0M | 0.0% | 4,671 | $11,109 |
| 8 | EDEN | OpenEden | $42M | $91M | 219.3% | 12,477 | $3,336 |
| 9 | POLYX | Polymesh | $29M | $0M | 0.9% | 未知 | - |
| 10 | RE | RE | $27M | $4M | 15.8% | 6,070 | $4,411 |

_数据：CoinGecko Pro API，2026-12-13T07:56:46.211Z，本次 120 次调用。Powered by CoinGecko API (https://www.coingecko.com/en/api/)_

## 7. 代币化股票在哪里交易（市值前 5 名，加上 NVIDIA 的各个版本）

- **为什么查：** 同一只股票可以有多个发行方的代币版本，部署在多条链上。这里要看"部署在哪"和"实际在哪交易"是不是一回事，以及流动性分散到了什么程度。
- **数据源：** `/coins/{id}/tickers`，返回每个交易场所（中心化交易所和 DEX）的成交量和买卖价差；`/onchain/networks/{net}/tokens/{addr}/pools`，返回每条链上 DEX 池子的成交量和深度。
- **数据量：** 9 个代币，44 次调用（2026-12-13）。脚本：`scripts/research/stocks.js`。
- **局限：** 只能看到二级市场。发行方的申购和赎回（一级市场）看不到。池子的 `reserve_in_usd` 可能失真，例如 NVDAB 在 BSC 上报出约 $5 亿的深度，远远超过它 $1.9 亿的市值，应该是个别池子定价异常，不能当作真实深度。

| 代币 | 发行方 | 市值 | 24h 成交 | 成交主要在哪里 | 部署的链 → 实际有成交的链 |
|---|---|---|---|---|---|
| NVDAB | bStocks（Binance 关联） | $194M | $6.0M | Binance 66%、LBank 15% | 1 条（BSC）→ BSC |
| NVDAX | xStocks（Backed） | $129M | $2.3M | Solana DEX 约 66%（Raydium、Meteora、Orca），其余是小型中心化交易所 | 10 条 → 基本只有 Solana（$2.06M），其他链接近 0 |
| SPCXB | bStocks | $126M | $4.7M | Binance 47%，BSC DEX 约 25% | 1 → BSC |
| CRCLB | bStocks | $117M | $4.5M | Binance 72%、LBank 18% | 1 → BSC |
| CRCLX | xStocks | $103M | $0.9M | Raydium 38%，其余是小型交易所 | 4 → 只有 Solana |
| RNVDA | Reality（Bitget） | $34M | $2.1M | Bitget 100% | 2 → 链上没有池子 |
| NVDAON | Ondo | $33M | $0.5M | 分散在 MEXC 等小型交易所 | 5 → 以太坊有深度（$5.3M），但成交很少 |
| NVDA（Robinhood） | Robinhood | $19M | $8.3M | Robinhood Chain 上的 DEX 100% | 1 → Robinhood Chain |
| NVDAC | Coinbase | $14M | $24.3M | Base 上的 Aerodrome 一个 DEX 接近 100% | 1 → Base |

**结论**
1. 同一只英伟达股票至少有 8 个代币版本，它们**互不相通**：每个版本代表对不同发行方的债权，流动性被切成了很多块。
2. **"部署在哪条链"不等于"在哪条链交易"**：xStocks 部署在 10 条链上，但链上成交几乎全部发生在 Solana。
3. 成交量跟着**发行方的分销伙伴**走：bStocks 跟着 Binance，Robinhood 和 Coinbase 的版本各自在自己的链上，xStocks 在 Solana DEX 上。
4. 换手率差别很大：NVDAC 市值 $14M，一天成交 $24M（约 175%），集中在一个 DEX 上，很可能有激励或套利机器人；NVDAB 的换手率约 3%。
5. 对产品的含义：持有人能从哪里退出，取决于**他持有的是哪个版本、在哪条链上**。在一条没有池子的链上持有，就只能先跨链或者找发行方赎回。
