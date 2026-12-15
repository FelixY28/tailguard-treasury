# Tailguard Treasury ｜ 录屏脚本

英文口播约 2 分 15 秒至 2 分 40 秒。画面用英文界面。录前在 Chrome 或 Edge 打开 demo/Tailguard.html，选 Before 和 13M，浏览器缩放到 90%，关掉通知。只需录一次连续操作。留出停顿，最后检查总长小于三分钟。

## 00:00–00:20　先问一个财务问题

画面停在 Before，指一下 13,000,000 和 617,986 USDC to spare。

> Imagine you run finance for a startup on Solana. You owe thirteen million USDC today. Your treasury is worth more than thirteen and a half million dollars. Can you pay?
>
> In this recorded wallet simulation, yes, if the swaps fill. You have roughly six hundred and eighteen thousand USDC to spare.

## 00:20–00:43　点击 Liquidity shock，停两秒

光标依次指向 Holdings at market、缺口、Capacity lost vs. before。

> Now watch what happens when liquidity dries up. Same wallet. Same payment. The market value falls by only about twenty-seven thousand dollars. But the amount we could raise drops by almost eight hundred and eighty thousand USDC.
>
> Suddenly, we’re short by about two hundred and sixty-two thousand. That’s the risk a balance alone can hide.

## 00:43–01:07　为什么会差这么多

滚到 What limits USDG。点 4.12%，停一下，按 Esc 关闭。再点 Partial swap。

> Tailguard reads Solana balances and uses CoinGecko prices and liquidity pools to investigate the exposure. Here, we’ve simulated a shock to one USDG pool. Selling the entire position would have a four point one two percent price impact. Our limit is half a percent.
>
> The smaller trade would return about a hundred and sixteen thousand USDC. That's already in our estimate. We can’t count it twice.

## 01:07–01:32　反转，能否暂时不卖

点击 Wait & recheck，回到顶部点 12.5M。指 238,248 和小字里的 122,556。向下滚一点，确保 Act 还在。

> What if only twelve and a half million is due today? Now the payment could be covered even if we leave USDG untouched. We’d still have about a hundred and twenty-three thousand USDC to spare from the other balances.
>
> The warning stays. Waiting leaves us exposed. Issuer redemption is a separate option, and we count nothing from it until the terms are verified.

## 01:32–02:05　证明 agent 做了什么

点 How we know。先指出 Rules，再展开 How did the AI investigate differently? 对比两条历史工具轨迹。不得将其称为本次实时调用。

> This report is a rules replay. Here are two archived runs from an earlier version of the agent. On the stressed wallet, it chose to investigate liquidity and test another trade size. It requested that extra quote in five out of ten simulated runs.
>
> In the full app, code calculates coverage and sets the alert. The model chooses follow-up checks. We check numbers against their sources and fall back to the rules if the brief fails validation.

## 02:05–02:28　给出可信边界，回到问题

在 Sources 搜索 USDG，展开一条 Quote model。点击 Today，停在 12.5M。若时间不够，略过搜索。

> You can inspect the inputs for each estimate. Live mode asks Jupiter for quotes. This simulation uses modeled trades. Neither guarantees settlement, and the agent can’t move funds. A human must review and sign any real swap.
>
> Now finance can answer two questions before the deadline. Can we pay? And do we actually need to sell the asset under stress?

## 若部署后有真实 AI 结果

仅在完整版实际出现 AI patrol 且 Inspect checks 有可展示的追加检查时，替换 01:32 段。保留屏幕上的 Simulated 标签，真实调用模型不等于真实行情。不要同时念两段。

> I’ve just run the agent on the simulated wallet. The first scan is mandatory. Here’s what the model actually chose to investigate next. I can open the underlying records and verify that finding myself. The model cannot lower the alert, approve a payment, or sign a trade.

若显示 Rules only，仍用原稿。不要用钱包私钥、真实签名、复制 API key 或临时充值作为演示步骤。录完在未登录窗口检查视频可见性。

## 录屏速记

- Before 13M → +617,986 USDC
- Liquidity shock 13M → −261,752 USDC
- 账面市值少约 $26,537，按政策可筹 USDC 少约 879,737
- USDG 整仓冲击 4.12%，限额 0.50%，部分输出约 115,692 USDC，已经计入
- 12.5M → 全部合格兑换后余 238,248，不卖 USDG 余 122,556
- How we know → 历史轨迹 → 证据 → Today

Powered by [CoinGecko API](https://www.coingecko.com/en/api/).
