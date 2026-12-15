# Superteam Earn submission text

Paste into the submission form. Replace the three links.

**Project name:** Tailguard Treasury

**Track:** AI Agents

**One-liner:** A patrol agent that tells a Solana treasury how much of its dollar cash it could actually get back today, why that changed, and what to do, with every number traced to its source.

**Links**
- Live demo: <VERCEL_URL>
- Repo: <GITHUB_URL>
- Video (≤3 min): <VIDEO_URL>

**Description**

Treasuries on Solana hold many kinds of dollars: USDC and USDT, plus long-tail stablecoins (PYUSD, USDG, USDS, USDe) and tokenized T-bills (USDY, USYC, BUIDL). A balance is not the same as cash you can get back. Thin pools turn a large sale into a loss, and each issuer holds different on-chain powers over holders' tokens.

Tailguard's agent patrols a treasury wallet. It reads holdings and each token's mint account (including Token-2022 extensions such as a permanent delegate) from Solana. It prices positions and inspects pool depth with CoinGecko on-chain data, and asks Jupiter what a full exit would cost. When an asset can't exit within the treasury's cost limit, it finds the largest amount that can. The LLM agent (DeepSeek, tool calling) decides which checks to run, explains what changed and why, and proposes an exit plan. Code computes every number. A validator blocks any brief item whose numbers don't match the evidence it cites. A person reviews and signs the drafted Jupiter swap in their own wallet.

A labelled stress test (a real wallet snapshot with a hypothetical USDG liquidity drain) shows the agent's behaviour when something breaks. In evaluation, 10/10 stress-test runs and 3/3 live runs passed: every shown number re-validated, and a planted fake number was blocked every time.

**How CoinGecko API is used:** on-chain token prices (batch), token info (holders, top-10 concentration) and token pools (reserves, 24h volume) on Solana. Every response is an evidence row the agent must cite.

**How Solana is used:** Token and Token-2022 balances, mint-account issuer controls, Jupiter quotes and swap transactions, wallet connection and user-signed swaps sent to mainnet.
