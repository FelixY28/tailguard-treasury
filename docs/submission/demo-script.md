# 3 分钟演示视频脚本 / 3-minute demo video script

录制语言：英文。每段先写**画面操作**，再写**英文旁白**（照读），下面附中文意思帮你理解。
Recording language: English. Each part lists the **screen action** first, then the **English narration** (read aloud), with the Chinese meaning below it.

总时长目标 2:50，留 10 秒余量。语速每分钟约 140 词。
Target length 2:50, leaving 10 seconds of slack. Speak at about 140 words per minute.

## 录制前准备 / Before recording

1. 打开部署好的网址（或本地 http://localhost:3000），浏览器窗口宽约 1400 像素，缩放 100%。
1. Open the deployed URL (or local http://localhost:3000) in a browser window about 1400 pixels wide, at 100% zoom.
2. 先在"Stress test"模式下跑一次 patrol 预热，再刷新页面，这样录制时速度稳定。
2. Run one patrol in "Stress test" mode to warm up, then reload the page so timing is steady while recording.
3. Phantom 钱包里准备约 $2 的 USDT 或 PYUSD，再加约 0.01 SOL 作手续费。先不要连接钱包。
3. Put about $2 of USDT or PYUSD and about 0.01 SOL for fees in Phantom. Don't connect the wallet yet.
4. 打开录屏软件（OBS 或 Loom），只录浏览器窗口。
4. Start the recorder (OBS or Loom) and capture the browser window only.

---

## 0:00–0:20 问题 / The problem

**画面 / Screen:** 页面顶部，标题"Could this treasury get its cash back today?"。
**Screen:** top of the page, with the title "Could this treasury get its cash back today?".

> Treasuries on Solana now hold many kinds of dollars: USDC, but also PYUSD, USDG, USDS and tokenized T-bills. A balance is not cash you can get back. If the pools behind a token are thin, a large sale loses money, even when the price looks fine. Tailguard is an agent that answers one question every few minutes: how much of this treasury could exit to USDC today, within its own policy?

中文意思：金库里的"美元"有很多种，余额不等于能拿回来的现金。池子薄的时候，大额卖出会亏钱，哪怕价格看起来正常。Tailguard 每隔几分钟回答一个问题：今天在政策范围内，能换回多少 USDC？
Meaning: a treasury holds many kinds of "dollars", and a balance isn't cash you can get back. When pools are thin, a large sale loses money even if the price looks normal. Tailguard answers one question every few minutes: within policy, how much USDC can we get back today?

## 0:20–0:45 真实钱包 / Live wallet

**画面 / Screen:** 点 "Live wallet"，保持默认地址，点 "Run patrol now"。等待约 20 秒时讲下面这段。结果出来后指向 ALL CLEAR 和三个数字。
**Screen:** click "Live wallet", keep the default address and click "Run patrol now". Speak the lines below during the roughly 20-second wait. When results appear, point to ALL CLEAR and the three figures.

> Here is a real wallet holding about 14 million dollars of stablecoins. The agent reads holdings from Solana, prices and pool data from the CoinGecko API, and asks Jupiter what a full sale would cost. Today the answer is all clear: everything can exit in one trade, under the half-percent cost limit. On calm days, saying "all clear" honestly is the job.

中文意思：这是一个真实钱包，约 1,400 万美元稳定币。agent 从 Solana 读持仓，从 CoinGecko 读价格和池子，问 Jupiter 全部卖出的成本。今天全部能退出。平静的日子里如实说"没事"，本身就是它的工作。
Meaning: this is a real wallet with about $14M in stablecoins. The agent reads holdings from Solana, prices and pools from CoinGecko, and asks Jupiter the cost of selling everything. Today everything can exit. On calm days, honestly saying "nothing's wrong" is itself the job.

## 0:45–1:00 发行方权限 / Issuer controls

**画面 / Screen:** 点开页面下方的 "See details"，滚到 Assets 表，指向 PYUSD 行红字 "Can move or burn tokens from any wallet"。
**Screen:** open "See details" near the bottom, scroll to the Assets table and point to the red text "Can move or burn tokens from any wallet" on the PYUSD row.

> It also reads each token's mint account on-chain. Not all dollars are equal: PYUSD and USDG issuers can move tokens out of any wallet; USDC can freeze but not move. Tailguard records these powers and flags any change.

中文意思：它还直接读链上的代币设置。PYUSD 和 USDG 的发行方能从任何钱包转走代币，USDC 只能冻结。权限一旦变化就会报警。
Meaning: it also reads token settings directly on-chain. The PYUSD and USDG issuers can move tokens out of any wallet; USDC can only freeze. Any change in these powers raises an alert.

## 1:00–1:50 压力测试 / Stress test

**画面 / Screen:** 滚回顶部，点 "Stress test (simulated)"，点 "Run patrol now"。指向黄色 SIMULATED 横幅（点开展示 5 处改动），然后指向 ACT、三个金额和 "Why"。
**Screen:** scroll back up, click "Stress test (simulated)" and "Run patrol now". Point to the yellow SIMULATED banner (click it to show the 5 changes), then to ACT, the three amounts and "Why".

> Now a stress test. This is clearly labelled as simulated: the same real snapshot, with a hypothetical USDG liquidity drain. Every changed number is listed here.
>
> The agent flags ACT. Selling all USDG would now cost over four percent, and only about twelve percent of it can exit within policy. It is also almost two percent off its peg.

**画面 / Screen:** 点简报底部的 "See how"，页面展开并跳到 "How the agent worked"。
**Screen:** click "See how" at the bottom of the brief; the details open at "How the agent worked".

> The run log shows the agent deciding for itself: it scanned, compared with the last run, pulled CoinGecko pool data for USDG and PYUSD to find the cause, built an exit plan, and even tested a smaller sale before writing the brief.

中文意思：这是明确标注的模拟场景：同一份真实快照，加上假设的 USDG 流动性被抽干，每处改动都列出来了。agent 判定 ACT：USDG 一次卖完要亏 4% 以上，只有约 12% 能在政策内退出，还偏离锚定约 2%。运行记录显示是 agent 自己决定查什么：扫描、对比上次、查池子找原因、做退出计划，还试了一个更小的卖单。
Meaning: this is a clearly labelled simulated scenario: the same real snapshot plus a hypothetical USDG liquidity drain, with every change listed. The agent marks it ACT: selling all USDG loses over 4%, only about 12% can exit within policy, and it's about 2% off its peg. The run log shows the agent deciding what to check by itself: scan, compare with the last run, check pools for the cause, build an exit plan, and even try a smaller sale.

## 1:50–2:15 每个数字都有来源 / Every number has a source

**画面 / Screen:** 滚回简报，点 "Why" 里数字旁的小灰标签（例如 E20），页面跳到证据表并高亮该行。然后指向 "Validator blocked 0 items"。
**Screen:** scroll back to the brief and click a small grey tag next to a number under "Why" (e.g. E20); the page jumps to the evidence table and highlights that row. Then point to "Validator blocked 0 items".

> Every number links to its evidence: the API call, inputs and time, or the code that computed it. Code does the math; the model only explains. Before you see anything, a validator checks every number against the evidence it cites. Across ten test runs it re-checked 203 numbers, and a fake number we planted was blocked every time.

中文意思：每个数字都能点开看来源。计算由代码完成，模型只负责解释。展示前，验证器会核对每个数字。10 次测试一共核对了 203 个数字，故意塞进去的假数字每次都被拦下。
Meaning: every number can be clicked to see its source. Code does the calculations; the model only explains. Before anything is shown, the validator checks every number. Across 10 test runs it checked 203 numbers, and the fake number we planted was blocked every time.

## 2:15–2:45 人来签名 / A person signs

**画面 / Screen:** 滚到 "What to do"，点 "Sign a test slice"。点 "Select Wallet" 连接 Phantom。选 USDT（或你钱包里有的币），金额填 1，点 "Draft swap"，再点 "Review and sign in wallet"，在 Phantom 里确认。出现 "Sent. Signature …" 后点链接，展示 Solscan。
**Screen:** scroll to "What to do" and click "Sign a test slice". Click "Select Wallet" to connect Phantom. Choose USDT (or a token your wallet holds), enter 1, click "Draft swap", then "Review and sign in wallet", and confirm in Phantom. When "Sent. Signature …" appears, click the link to show Solscan.

> The exit plan is built by code: sell what fits the limit now, and hold or redeem the rest. The agent never moves money. It drafts a Jupiter swap, and a person reviews and signs it in their own wallet. Here is a one-dollar test slice, signed and confirmed on Solana mainnet.

中文意思：退出计划由代码生成。agent 从不动钱，只起草交易，由人在自己的钱包里审核、签名。这是一笔 1 美元的测试交易，已在主网确认。
Meaning: the exit plan is generated by code. The agent never moves money; it only drafts the trade, and a person reviews and signs it in their own wallet. This is a $1 test trade, confirmed on mainnet.

## 2:45–2:55 结尾 / Close

**画面 / Screen:** 滚到页脚，指向 "Powered by CoinGecko API"。
**Screen:** scroll to the footer and point to "Powered by CoinGecko API".

> Tailguard: an agent that keeps a treasury's exit capacity honest, with every number traced back to its source. Built on the CoinGecko API and Solana.

---

## 如果签名环节出问题 / If signing fails

- 钱包里没有对应的币：改选你持有的币（USDT、PYUSD、USDG 都可以）。
- The wallet doesn't hold the token: pick one you do hold (USDT, PYUSD or USDG all work).
- 交易失败或超时：先录其他部分，最后单独补录签名这一段，剪进去即可。旁白不用改。
- The transaction fails or times out: record the other parts first, then record the signing part separately and cut it in. The narration stays the same.
- 实在无法签名：旁白改为 "The agent drafts the swap; a person signs it in their wallet"，只展示 Draft swap 的结果。规则要求有签名流程，所以尽量录到真实签名。
- If signing can't be done at all: change the narration to "The agent drafts the swap; a person signs it in their wallet" and show only the Draft swap result. The rules require a signing flow, so try hard to record a real signature.
