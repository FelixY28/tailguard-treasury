# 财富管理机构与真实事故调研：Tailguard Treasury 的现实依据

> 调研日期：2026-12-13 ｜ 用途：产品定位 + 面向 Pictet 的 pitch 素材
> 规则：每条事实都附上我实际打开过的来源 URL；查不到的写「未找到」。只在搜索摘要里看到、没能打开原文核实的内容，不写入本文。

---

## 0. 结论先行（TL;DR）

1. **"现金类"链上资产出事，通常不是资产本身变坏，而是退出通道断了。** SVB 那个周末，USDC 储备里只有 8% 被困，二级市场价格却跌到约 0.86 美元。原因是一级市场赎回在周末停摆（Fed 2025-12 的研究笔记）。USDe 在 2025-10-11 的情况类似：只在 Binance 一个交易所跌到 0.65，mint/redeem 一直正常。
2. **2026 年损失最大的几起事故，根子都在权限和密钥管理，不在合约漏洞**：Step Finance 约 4,000 万美元（Solana，1 月）、Drift 约 2.8 亿美元（Solana，4 月，Security Council 管理权被夺）、StablR 1-of-3 多签被盗后增发（5 月）。PYUSD 也出过事：2025-10 误铸 300 万亿枚，Aave 当即冻结了 PYUSD 市场。
3. **传染是二阶的。** Stream 的外部基金经理亏了 9,300 万美元，xUSD 随即跌约 77%，Elixir 的 deUSD 因为约 65% 储备借给了 Stream，最终下架。持有 deUSD 的人未必知道自己间接暴露在 Stream 上。
4. **Pictet 目前处在"基础设施试点 + 招人"阶段。** 2025-07 与 SIX/SDX 完成债券代币化和碎片化试点，目标是 2026 年底推出第一个可定制组合。没找到 Pictet 自己发行稳定币、代币化 MMF，或参加瑞士 CHF 稳定币沙盒（2026-04）的公开记录。2022 年 Pictet 亚洲财富管理 CEO 公开表示"加密暂时不适合私人银行组合"。
5. **同业已经在把代币化 MMF 直接卖给财富客户。** AMINA 在 2026-12-10 上线了 BlackRock、Franklin、UBS、WisdomTree 的代币化 MMF，可以作为抵押借款，也可以转到白名单自托管钱包。客户手里真的会出现 BUIDL、BENJI 这类许可型"现金"，而它们的退出规则各不相同，这正是我们要监控的东西。
6. **客户最在意托管和合规，不是收益。** Coinbase×EY 2026 年调研：选择托管方时把"安全/签名机制"列为关键因素的比例，从 8% 升到 66%；85% 关注"内部现金管理和资金调拨"这一稳定币用途。

---

## 1. 真实故事与案例

| # | 事件 | 时间 | 规模 / 经过 | 谁受损 | 事前能看到的信号 | 对我们产品的启示 | 来源 |
|---|---|---|---|---|---|---|---|
| 1 | **USDC 因 SVB 脱锚** | 2023-03-10 至 13 | Circle 有 33 亿美元储备困在 SVB，约占储备 8%。一级赎回在周末停摆，USDC 二级价格最低约 0.86 美元。周一恢复后，Circle 赎回了约 38 亿美元。DAI 的 PSM 单日额度（9.5 亿）被打满，跟着脱锚；USDP 跌到约 0.91，GUSD 约 0.96 | 周末恐慌抛售的持有人；DeFi 里拿 USDC 做抵押的仓位 | 储备银行的分布（Circle 公开过）；赎回窗口只在银行营业时间开放 | **要监控"发行方储备放在哪家银行、赎回窗口什么时候开"，不能只盯价格** | [Fed Notes 2025-12-17](https://www.federalreserve.gov/econres/notes/feds-notes/in-the-shadow-of-bank-run-lessons-from-the-silicon-valley-bank-failure-and-its-impact-on-stablecoins-20251217.html)；[Fortune 2023-03-10](https://fortune.com/crypto/2023/03/10/circle-reveals-3-3-billion-stuck-silicon-valley-bank-usdc-wobbles-against-peg) |
| 2 | **Terra / UST 崩盘** | 2022-05 | 算法稳定币 UST 跌到约 0.12 美元，Time 称之为"600 亿美元内爆"。Anchor 提供 20% 收益，团队自己承认这个收益率不可持续 | 散户（有人赔光毕生积蓄）、VC | 收益率明显高于无风险利率；储备不是现金 | **收益率与美债利率的差就是风险信号**，长尾稳定币要标出"收益从哪来" | [Time 2022-05-17](https://time.com/6177567/terra-ust-crash-crypto/) |
| 3 | **FTX：钱困在交易所** | 2022-11-11 申请破产 | FTX.com 客户缺口约 89 亿美元，FTX US 约 1.66 亿美元（2023-10 和解估计） | 把"现金"放在交易所的个人和机构 | 交易所托管 = 对手方信用风险 | **"链上现金"一旦放进 CEX，就不在链上了**。产品要区分自托管、合格托管和交易所托管 | [The Block 2023-10-17](https://www.theblock.co/post/257847/ftx-settles-customer-property-disputes-to-speed-up-bankruptcy-proceedings) |
| 4 | **USDe 在 Binance 跌到 0.65** | 2025-10-10 至 11 | 关税消息引发超过 190 亿美元的连环清算，Binance 订单簿太薄，USDe 一度跌到约 0.65。其他交易所接近平价，Ethena 的 mint/redeem 全程正常 | 在 Binance 用 USDe 做保证金、被强平的用户 | 抵押品按单一交易所价格估值；订单簿深度 | **同一资产在不同交易所价格不同；"能不能赎回"和"在哪里卖"要分开监控** | [Galaxy Research](https://www.galaxy.com/insights/research/cryptos-flash-crash-liquidation-binance-adl-auto-deleveraging) |
| 5 | **PYUSD 误铸 300 万亿枚** | 2025-10-15 | Paxos 内部转账操作失误，在以太坊上铸出 300 万亿 PYUSD，30 分钟内销毁。PYUSD 短暂脱锚，Aave 预防性冻结了 PYUSD 市场 | 当时在 Aave 上用 PYUSD 的用户（市场冻结） | 链上 mint 事件，超出合理范围 | **发行方的 mint/burn 异常要实时告警**，这是小稳定币最"便宜"的监控信号 | [The Block](https://www.theblock.co/post/374870/paxos-mistakenly-mints-300-trillion) |
| 6 | **Stream xUSD → Elixir deUSD 连锁** | 2025-11-03 | Stream 的外部基金经理亏损约 9,300 万美元，xUSD 24 小时跌约 77%，Stream 暂停存取。贷方敞口约 2.85 亿美元（Euler、Morpho、Silo 等）。Elixir 把约 6,800 万 USDC（约占储备 65%）借给了 Stream | xUSD 和 deUSD 持有人、借贷市场的 curator | 收益依赖链下基金经理；储备集中在单一对手方 | **要画出"资产 → 储备 → 对手方"的依赖图**，二阶暴露才是长尾资产的真正尾部 | [Decrypt 2025-11-04](https://decrypt.co/347285/stream-finance-stablecoin-plunges-77-protocol-fund-manager-loses-93-million) |
| 7 | **Step Finance 金库被盗（Solana）** | 2026-01-31 | 金库和手续费钱包被掏空，约 4,000 万美元。STEP 代币暴跌，公司在 2026-02-24 宣布停止运营 | DAO/项目金库、STEP 持有人 | 根因：未在打开的来源中确认（第三方博客称是高管设备被入侵，未核实） | **Solana 金库本身就是攻击目标**。监控对象应该包括持有方自己的多签配置 | [The Block 2026-02-24](https://www.theblock.co/post/390964/step-finance-shuts-down) |
| 8 | **Drift 被盗约 2.8 亿美元（Solana）** | 2026-04-01 | 攻击者花约 6 个月做社会工程，利用 Solana 的 durable nonce 让多签提前签好交易，几周后执行，夺取 Security Council 管理权，几分钟内掏空协议。Drift 暂停了存取 | Drift 存款人（官网称总存款超过 4 亿美元） | 管理权限变更、预签名交易 | **"放在哪个协议里"也是现金风险**；admin、upgrade 权限变更要告警 | [Fortune 2026-04-02](https://fortune.com/2026/04/02/latest-crypto-hack-sees-thieves-make-off-with-280-million-from-solana-defi-platform-drift/)；[The Block](https://www.theblock.co/post/396361) |
| 9 | **StablR（EURR/USDR）多签被盗后增发** | 2026-05-23 至 24 | 1-of-3 铸币多签中的一把私钥被盗，攻击者增发 835 万 USDR 和 450 万 EURR，USDR 最低跌到约 0.40。The Block 认为 2026 年代价最高的攻击大多源于权限和密钥管理 | 小型受监管稳定币的持有人 | 多签门槛过低（1-of-3） | **把发行方的铸币权限结构（M-of-N）当作评分项** | [The Block](https://theblock.co/post/402429/stablrs-eurr-and-usdr-depeg-after-attacker-mints-13-5-million-in-unbacked-tokens-through-multisig-exploit) |
| — | 行业统计 | 2026-08 | Webacy 统计：2022 年以来有 36 个稳定币"带实际损失"地崩盘，累计约 25 亿美元；2026 年有 6 个（USR、StablR、msUSD、MIM、AZND 等） | — | — | 长尾稳定币崩盘是常态，不是小概率事件 | [Webacy 2026-08-17](https://www.webacy.com/blog/stablecoin-depeg-failure-mechanisms) |

**未找到**：
- 代币化国债或货币基金（BUIDL、USYC、USDY、BENJI、uMINT）发生脱锚或赎回冻结的公开案例。2025–2026 年搜到的赎回冻结都是传统地产和私募信贷基金。
- Silvergate 的事件细节（没有打开原文，所以不写）。

---

## 2. Pictet 在做什么

| 维度 | 事实 | 来源 |
|---|---|---|
| 体量 | 截至 2025-12-31，管理和托管资产 7,570 亿瑞郎，全年净新增资金 190 亿瑞郎；2026-06-30 达到 8,100 亿瑞郎 | [Pictet 2025 年报发布](https://www.pictet.com/corporate-news/release-full-year-2025-figures)；[2026 半年报 PDF](https://www.pictet.com/content/dam/www/documents/publications/annual-review/2026/PictetGroup-2026-half-year-report.pdf.coredownload.pdf) |
| 代币化试点 | 2025-07-10，Banque Pictet 与 SIX 完成试点：把 EUR 和 CHF 公司债在 SDX 上代币化，再按碎片份额分配进 Pictet AM 管理的组合。Pictet AM 多资产与量化 CIO **Olivier Ginguené** 称这是瑞士市场第一次把代币化和碎片化结合起来 | [SIX 新闻稿](https://www.six-group.com/en/newsroom/media-releases/2025/20250710-six-pictet-pilot-project.html) |
| 下一步 | Pictet AM 的 Olivier Monti 表示，目标是代币化"底层持仓"而不只是基金外壳。第二阶段做智能合约自动记账和再平衡，由 AMAS 牵头，**目标 2026 年底推出首个可定制组合** | [finews 2025-08-18](https://www.finews.com/news/english-news/68874-pictet-asset-management-six-group-sdx-tokenization-project-interview-olivier-monti) |
| 对加密的立场 | 2022-08，Pictet 亚洲财富管理 CEO Tee Fong Seng 说加密是"不能忽视的资产类别"，但目前不适合私人银行组合，理由是波动性 | [finews 2022-08](https://www.finews.com/news/english-news/52692-pictet-crypto-has-no-place-in-private-banking) |
| 2026 年新闻 | 2026 年的公开公告集中在 AI 主动 ETF。**没找到** Pictet 2026 年的稳定币、代币化 MMF 或加密托管产品公告。Pictet 不在 2026-04 瑞士 CHF 稳定币沙盒的参与名单里（名单是 UBS、PostFinance、Sygnum、Raiffeisen、ZKB、BCV） | [UBS 2026-04-08](https://www.ubs.com/global/en/media/display-page-ndp/en-20260408-stablecoin.html) |
| 数字资产负责人 | **未找到**公开具名的负责人。搜索结果显示 2025-12 有一则 Pictet Tech "Digital Assets Product Manager"（日内瓦）的招聘，但链接已失效，无法核实 | — |

**Pitch 含义**：Pictet 的切入点是"代币化证券和组合工程"，不是"加密资产"，态度谨慎、重视基础设施。对 Pictet 讲 Tailguard，应该讲成**机构客户把代币化现金带进来时的尽调和监控工具**，而不是"加密收益工具"。

---

## 3. 同业在做什么

| 机构 | 给富裕客户或金库提供什么 | Solana？ | 来源 |
|---|---|---|---|
| UBS | 2024-11-01 推出 uMINT（以太坊上的代币化 MMF），通过授权分销商销售；2026-04 牵头 CHF 稳定币沙盒 | 否 | [UBS 2024-11-01](https://www.ubs.com/global/en/media/display-page-ndp/en-20241101-first-tokenized-investment-fund.html)；[UBS 2026-04-08](https://www.ubs.com/global/en/media/display-page-ndp/en-20260408-stablecoin.html) |
| Julius Baer | 2022 年在试点交易、代币记账和合规，持有 SEBA（今 AMINA）股份，并把客户转介过去。CEO 称当时是加密的"泡沫破裂时刻" | 未找到 | [WealthManagement/Bloomberg 2022-05-19](https://www.wealthmanagement.com/high-net-worth/julius-baer-braves-bubble-burst-moment-crypto-wealth-push) |
| Lombard Odier | 2020 年投资瑞士数字资产基础设施商 Taurus；2017 年做过区块链债券交易。没找到面向客户的加密产品公告 | 未找到 | [LO 2020-04-29](https://www.lombardodier.com/contents/corporate-news/media-releases/2020/april/lombard-odier-invests-in-leading.html) |
| AMINA（原 SEBA） | 2026-12-10 推出 BlackRock、Franklin、UBS、WisdomTree 的代币化 MMF：部分产品周末可交易，可抵押借款，可转到白名单自托管钱包用于 DeFi | 未说明 | [AMINA 新闻稿](https://aminagroup.com/press/amina-brings-tokenised-money-market-funds-from-leading-asset-managers-directly-to-eligible-clients/) |
| Sygnum | CHF 稳定币沙盒参与方（其余详情页面返回 403，无法核实） | 未找到 | [UBS 2026-04-08](https://www.ubs.com/global/en/media/display-page-ndp/en-20260408-stablecoin.html) |
| J.P. Morgan Kinexys | 2025-11 在 Base 上推出 JPMD（JPM Coin）存款代币，只对通过 KYC 的机构客户开放 | 否 | [The Block 2025-11-12](https://www.theblock.co/post/378493/jpmorgan-deposit-token-jpm-coin) |
| BlackRock BUIDL | 2025-03-25 扩展到 Solana（第 7 条链），当时 AUM 超过 17 亿美元 | **是** | [The Block](https://www.theblock.co/post/348048/blackrock-buidl-aptos-arbitrum-avalanche-optimism-polygon) |
| Franklin BENJI / FOBXX | 2025-02-12 上线 Solana，与其他链共用同一个基金池 | **是** | [The Block](https://www.theblock.co/post/340432/franklin-templeton-extends-fobxx-fund-to-solana) |
| Ondo USDY | 由短期美债和银行存款支持；只面向非美国人，申购需 KYC，申购后有 40 天锁定期，之后可自由转让；已在 Solana 上线（第三方资料，Ondo 官方文档打不开） | **是** | [eco.com 2026](https://eco.com/support/en/articles/15254015-usdy-deep-dive-2026-ondo-s-retail-yield-token) |
| Circle USYC | 2025-10-01 上线 Solana。只对非美国合格机构开放，钱包需进白名单。可近实时与 USDC 互换，大额 T+0/T+1；NAV 每个工作日更新一次；"不能像普通代币一样在 DeFi 任意使用" | **是** | [Circle 博客](https://www.circle.com/blog/usyc-now-available-on-solana) |
| PayPal PYUSD | 2024-05-29 上线 Solana，当时市值 3.99 亿美元，之后突破 5 亿 | **是** | [The Block](https://www.theblock.co/post/304200/paypal-stablecoin-market-cap-500-million-usd-solana) |
| Paxos USDG | 2025-02-25 上线 Solana。由 Paxos Digital Singapore 发行（MAS 监管），欧盟版受 MiCA 约束；机构可经 Anchorage、Kraken 获取 | **是** | [Global Dollar 新闻稿](https://globaldollar.com/newsroom/global-dollar-usdg-stablecoin-now-available-on-solana-blockchain) |

**要点**：BUIDL、USYC、USDY、BENJI、PYUSD、USDG 都已经在 Solana 上，但每个的**准入、锁定、NAV 频率、赎回路径都不一样**。客户需要一张统一的"退出能力"视图，目前没有人在做。

---

## 4. 用户是谁

| 客群 | 资产门槛和规模 | 数字资产渗透 | 来源 |
|---|---|---|---|
| HNWI / UHNWI | Capgemini 定义：HNWI 可投资资产 ≥ 100 万美元，UHNW ≥ 3,000 万美元。另类投资（含加密）约占组合 15%，无单独的加密数字 | 88% 的顾问观察到下一代对另类资产兴趣更高 | [Capgemini WWR 2025](https://www.capgemini.com/news/press-releases/north-america-high-net-worth-individual-population-surges-while-europe-and-middle-east-shrink/) |
| 家族办公室 | UBS 2026 年调研了 307 家，平均家族净资产 27 亿美元，平均管理 13 亿美元 | 24% 持有加密或数字资产，通常约 1%；44% 已把加密纳入战略配置 | [UBS GFO 2026](https://www.ubs.com/global/en/media/display-page-ndp/en-20260528-global-family-office-report-2026.html) |
| 机构（含家办、私行、资管） | Coinbase×EY 2026，N=351 | 86% 已使用或有兴趣使用稳定币；用途前列：T+0 结算 88%、**内部现金管理和资金调拨 85%**；美国使用率 47%，欧洲 38% | [EY/Coinbase 2026 PDF](https://www.ey.com/content/dam/ey-unified-site/ey-com/en-us/campaigns/financial-services/documents/ey-volatility-drives-discipline-not-retreat.pdf) |
| 同上（2025 基线） | N > 350 | 45% 在使用稳定币；57% 有意投资代币化资产 | [EY 2025](https://www.ey.com/en_us/insights/financial-services/growing-enthusiasm-and-adoption-of-digital-assets) |
| 加密原生创始人 / DAO / 企业金库 | 未找到可靠的规模统计 | 未找到渗透率数据。Step、Drift 的案例说明 Solana 金库实际持有数千万到数亿美元 | 见第 1 节 |

---

## 5. 行为逻辑：他们为什么这样做

| 驱动因素 | 证据 | 对工具的含义 |
|---|---|---|
| **先保本，再谈收益** | Pictet 2022 年以波动性为由拒绝加密；家办的加密配置约 1% | 卖点是"不亏钱和能退出"，不是 APY |
| **托管和对手方恐惧上升** | EY 2026：资产所有者对托管安全的担忧从 35% 升到 79%，资管从 36% 升到 76%；选托管方时看重"安全/签名机制"的从 8% 升到 66% | 把发行方和协议的密钥、多签结构做成可读的评分，直接回应这一恐惧 |
| **监管清晰度** | EY 2026：监管不确定性是主要担忧之一；欧洲受访者更看重牌照（66%） | 输出要标注发行方的监管身份（MAS、MiCA、NYDFS 等） |
| **代际传承带来客户流动** | Capgemini：81% 的继承人计划在继承后 1–2 年内换财富管理机构；只有 35% 的家办有明确的传承计划（UBS 2026） | 下一代更偏加密原生。私行需要能"看懂"他们链上资产的工具，否则会流失客户 |
| **Lombard 抵押借贷** | AMINA 已允许用代币化 MMF 质押借款 | 抵押品估值要用"可变现价值"，不能用面值。USDe 的案例就是按错误价格计算保证金 |
| **报告和审计** | EY 2026：85% 想用稳定币做内部现金管理 | 需要可导出、带时间戳的风险快照（给 IC、审计、合规） |
| **新钱和老钱的差异** | 老钱：低配置、重托管、看银行；加密原生：已经持有长尾稳定币，自托管、用 Solana 多签，但缺少机构级风控（Step、Drift） | 两类客户都要服务：老钱要"尽调视图"，新钱要"实时告警" |

**会采用的条件**：只读，不碰私钥；来源可审计；能映射到现有风险框架（流动性、对手方、操作风险）；告警准确率高。
**会拒绝的情况**：需要连接钱包签名；黑箱 AI 打分；噪音太多；数据源不可验证；不能落到 PDF 报告。

---

## 6. 值得解决的问题：假设与证伪条件

| # | 假设 | 证据 | 证伪信号（出现即放弃或调整） |
|---|---|---|---|
| H1 | **链上现金的主要风险是"退出路径断裂"**（一级赎回暂停、准入限制、锁定期、单一交易所深度），不是资产价值变化。用户需要按资产列出"今天能以多少价格退出多少钱" | SVB 周末一级赎回停摆导致跌到 0.86；USDe 只在单一交易所跌到 0.65；USYC 需白名单，NAV 每日一次；USDY 有 40 天锁定 | 访谈 5 个以上的金库或家办运营人员，多数说"从来只走发行方一级赎回，且 T+1 内可以完成"，二级深度无关紧要 |
| H2 | **发行方和协议的权限事件（mint 异常、admin/多签变更、预签名交易）是最高性价比的预警信号** | PYUSD 误铸 300 万亿；StablR 1-of-3 多签被盗；Drift 管理权被夺；Step 金库被盗 | 现有安全厂商（Blockaid、Hypernative 等）已经以可接受的价格覆盖长尾稳定币的发行方权限监控，用户没有付费意愿 |
| H3 | **二阶依赖（储备 → 对手方 → 协议）对持有人不可见**，可视化这条依赖链有独特价值 | Stream 亏损导致 Elixir deUSD 下架；SVB 经 USDC 传到 DAI、USDP | 我们样本里的长尾资产（PYUSD、USDG、USDY、BUIDL 等）储备结构简单，没有可识别的二阶 DeFi 暴露 |
| H4 | **私行和家办要的是可审计的尽调和监控报告，不是交易信号**；这是进入 Pictet 类机构的正确形态 | EY 2026 托管和合规担忧大幅上升；85% 关注内部现金管理；Pictet 走的是基础设施和代币化路线 | Pictet 或类似私行明确表示不接受客户的链上长尾资产，或者只依赖托管行（如 AMINA、Sygnum）的报告 |
| H5 | **代际交接中的加密原生客户是私行的增量来源**，帮私行"接得住"他们的链上现金就有商业价值 | 81% 的继承人计划换机构；44% 的家办把加密纳入战略配置 | 私行访谈显示，这类客户的链上资产在开户前会被要求全部换成法币或 ETF，所以没有持续监控的需求 |

---

*未找到或待核实：Pictet 数字资产负责人姓名；Julius Baer、Sygnum 2025–2026 年的产品细节（官网 403）；BUIDL 最低申购额的一手来源；Silvergate；代币化 MMF 的赎回冻结案例；加密原生 DAO 和企业金库的规模统计。*
