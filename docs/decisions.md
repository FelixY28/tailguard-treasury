# 决策记录

## 2026-12-13 目标用户（AV 决定）
- **黑客松版本的目标用户：** 链上原生金库（加密原生银行如 Sygnum、AMINA 的客户群体，以及 DAO、创业公司、基金的 Solana 金库），以及"外包型"传统私行（比如 Julius Baer、UBS）里需要看清客户链上资产风险、自己又看不清的风控人员。
- **Pictet 版本（1/7 前再改造）：** Pictet 目前全面回避加密，只参与了 SIX/SDX 的代币化试点，大概率在私有链或许可链上。切入点是：把加密世界里学到的风险（退出通道、权限和密钥、二阶依赖）用在 Pictet "不信任"的地方，延伸到私有链上的代币化资产风险。
- **依据：** `docs/research/wealth-manager-landscape.md`（行业按加密态度分四档）、`docs/research/market-overview.md`、`docs/research/tokenized-access-rules.md`、`docs/research/sample-treasuries.md`。

## 2026-12-13 核心问题（待 PRD 落实）
"链上现金今天到底能取出多少、要多久、成本多少？"有三个退出通道：DEX 卖出、从借贷协议取出、找发行方赎回。每个通道都要算能取的数量、成本、时间，以及持有人有没有资格用这个通道。
