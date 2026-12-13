# 01 调研简报（截至 2026-12-12）

## 已有结论（来自前期调研，附来源）
1. **用的人还少，但兴趣高。** UBS 调研的 307 家单一家族办公室里，只有 24% 持有任何数字资产，持有的一般只占组合约 1%。[来源](https://familyofficeprimer.com/articles/family-office-asset-allocation-2026)
2. **机构看中的是现金和结算功能，不是收益。** 在用或有兴趣用稳定币的机构里，88% 看中 T+0 结算，85% 看中内部现金管理，77% 看中抵押品管理。60% 因此加强了对手方和托管风险管理。[Coinbase × EY 2026](https://ctf-images-01.coinbasecdn.net/k3n74unfin40/1VXexCsHWsStj4GyXXHy1V/8104e825cab674204f34e6a2d4177657/2026_Institutional_Investor_Survey_Coinbase_E_Y.pdf)
3. **顾虑集中在监管和托管。** 66% 的机构把监管不确定列为首要顾虑；资产所有者里担心托管安全的比例从 35% 升到 79%。（同上）
4. **"现金层"正在上链。** 代币化美债超过 68 亿美元，BUIDL 约 26 亿美元，已经被用作衍生品保证金和稳定币储备。[来源](https://financefeeds.com/buidl-ousg-benji-tokenized-treasury-market-2026/)
5. **稳定币高度集中。** 全球约 2,800 亿美元，Tether 和 Circle 占 85% 以上；Solana 上约 133 亿美元，USDC 约占一半。[来源](https://cryptobriefing.com/stablecoin-supply-rebounds-solana-gains/)
6. **金库的真实风险。** 2026 年 1 月，Step Finance 的多签金库因为多位签名人设备被攻破，被盗约 4,000 万美元，只追回 12%。事后教训之一是"实时监控多签活动"。[来源](https://dev.to/ohmygod/lessons-from-the-40m-step-finance-hack-why-your-solana-multisig-is-only-as-strong-as-your-weakest-4o40)
7. **市场上已经有企业在用稳定币当公司账户。** Squads 保管着超过 100 亿美元的资产；它的稳定币公司账户 Altitude 上线后处理了超过 2 亿美元的付款，客户包括出口商、跨国代理和远程团队，Jupiter 也在用。[来源](https://tools.prnewswire.com/en-us/live/20813/release/20260429EN46723)
8. **Pictet 的方向是代币化传统资产。** 2025 年 7 月，它与 SIX/SDX 完成了公司债代币化和碎片化的试点。[来源](https://www.leadersleague.com/es/news/banque-pictet-and-six-conclude-landmark-pilot-to-tokenize-and-fractionalize-corporate-bonds)
9. **瑞士监管还未定型。** 现在按 FINMA 06/2024 指引处理；"支付工具机构"牌照的草案还没送交议会。[来源](https://achivx.org/regulation/switzerland/)

## 用户定义
- **主用户**：加密原生财富的金库管理人，比如创始人家族金库、加密基金财务、DAO 和创业公司的司库。他们手上有几百万到几千万美元的链上现金，分散在多种稳定币和代币化美债里。
- **次用户**（讲给 Pictet 听）：替这些客户托管的银行数字资产部门的风控和合规人员。

## 定位
USDC 和 USDT 谁都在盯，**长尾的链上现金**却没人管：小稳定币和代币化美债池子浅、数据散、发行结构各不相同。Tailguard 是这一层的风险监控 agent。

## 待验证问题（交给 researcher 和 tooling）
1. Solana 上有哪些长尾现金资产？逐个确认 mint、Token Program、CoinGecko 覆盖情况和主要池子。
2. CoinGecko 对这些资产的覆盖到什么程度：价格、onchain 池子、OHLCV、top holders？
3. 有没有一个真实的公开金库地址，同时持有 3 种以上这类资产，可以拿来做 demo？比如 DAO 的公开金库。
4. 各发行方的储备和赎回条款，做成一张由人维护的静态表并附来源。
5. 竞品：Long Tail 黑客松 AI Agents 赛道已经公开的项目，有没有人做金库或稳定币风险？
6. Jupiter 的 quote 和 swap API 现在的路径、免费额度，以及是否需要 key。
7. （可选）Squads v4 SDK 能不能在 devnet 上创建一笔 vault transaction 提案？
