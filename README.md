# Tailguard Treasury

**A patrol agent that tells a Solana treasury how much of its dollar cash it could actually get back today, why that changed, and what to do. Every number is traced to its source.**

Built for the CoinGecko API × Superteam "Long Tail" hackathon, **AI Agents** track.

![Stress-test patrol: status, three amounts, why](docs/submission/screenshots/1-brief.png)

## The problem

Treasuries on Solana now hold many kinds of dollar cash: USDC and USDT, plus long-tail stablecoins (PYUSD, USDG, USDS, USDe) and tokenized T-bill funds (USDY, USYC, BUIDL). A balance is not the same as cash you can get back. The price can look fine while the pools behind it are thin, so a large sale loses money to price impact. Each issuer also holds different on-chain powers over holders' tokens.

A treasury manager needs one answer, kept up to date: **if we had to go to USDC today, how much could we get, at what cost, and what changes that?**

## What it does

1. **Exit capacity.** For each cash-like asset in a wallet, the code asks Jupiter what selling the whole position for USDC in one trade would cost. If that breaks the treasury's cost limit (default 0.50%), it searches for the largest amount that stays within the limit, using at most 6 quotes.
2. **Issuer controls.** It reads each token's mint account on Solana, including Token-2022 extensions, and lists in plain words what the issuer can do: freeze, mint, pause, or move tokens out of any wallet (permanent delegate). It also flags any change since a recorded baseline.
3. **Patrol agent.** An LLM agent (DeepSeek, via an OpenAI-compatible API) runs the patrol. It decides which tools to call: scan, compare with the last run, check CoinGecko pool data to find the cause, test a smaller sale, build an exit plan. It then writes a brief with a status: all clear, watch or act.
4. **Validator.** Before anything reaches the user, every number in the brief must match a value in the evidence rows that item cites. Items that fail are blocked, and the blocked items are shown.
5. **Exit plan and signing.** Code builds the plan: sell the part that fits the limit now, and hold or redeem the rest. The agent only drafts; a person reviews a Jupiter swap and signs it in their own wallet (Phantom or any Wallet Standard wallet).
6. **Autonomous patrol.** It can re-run every 5 minutes while the page is open, keeping a history of runs.

## Live wallet vs stress test

| Mode | Data | Why |
|---|---|---|
| **Live wallet** | Real-time Solana, CoinGecko and Jupiter calls for any address | What the product does every day. On calm days the right answer is often "all clear", and the agent says so. |
| **Stress test (simulated)** | A real wallet snapshot recorded from live APIs on 2026-12-15, plus 5 listed changes (a hypothetical USDG liquidity drain) | Shows what the agent does when something breaks. It is labelled SIMULATED on the banner, on every evidence row and in the history. It is not a real event and not a prediction about any issuer. |

## How CoinGecko API is used

CoinGecko on-chain data (GeckoTerminal endpoints, Analyst plan) is the market-data backbone. Every response becomes a numbered evidence row.

| Endpoint | Used for |
|---|---|
| `/onchain/simple/networks/solana/token_price/{addresses}` | Batch prices for every held asset, so the code can value positions and measure distance from the $1 peg |
| `/onchain/networks/solana/tokens/{address}/info` | Holder count and top-10 holder concentration |
| `/onchain/networks/solana/tokens/{address}/pools` | Pool reserves and 24h volume; the agent calls this to explain why exit cost moved. Junk pools (no volume, implausible reserves) are filtered out |

Wherever CoinGecko data appears, the page shows "Powered by CoinGecko API" linking to https://www.coingecko.com/en/api/.

## How Solana is used

- **Read holdings:** `getTokenAccountsByOwner` for both the Token and Token-2022 programs (PYUSD and USDG are Token-2022).
- **Read issuer controls:** `getMultipleAccounts` on mint accounts, parsing mint and freeze authority plus Token-2022 extensions (permanent delegate, pausable, transfer hook, transfer fee, default frozen accounts).
- **Quotes and swaps:** Jupiter Swap API v1 for quotes and for building swap transactions.
- **Wallet and signing:** Wallet Adapter connects the user's wallet; the user signs the drafted swap and the server relays it with `sendTransaction`.

## How the agent stays honest

| Rule | How it is enforced |
|---|---|
| Code computes numbers; the model explains | Exit capacity, peg distance, plan amounts and comparisons are computed by code and logged as `computed` evidence rows |
| Every number has a source | Every API call and derived value gets an ID (E1, E2, …) with endpoint, inputs, time and key values. Keys are never logged |
| No unsupported numbers reach the user | `lib/agent/validator.ts` checks every number in each brief item against the evidence it cites, at the precision shown. Sums or ratios the model invents are blocked |
| Status cannot be talked down | Rule-based findings (`lib/exit/findings.ts`) set severity; the evaluation checks that the agent's status matches them |
| A person signs | The agent drafts; signing happens in the user's wallet |

**Evaluation** (`scripts/eval-agent.mjs`, results in `docs/submission/`):

| Mode | Runs passed | Numbers shown and re-checked | Planted fake number blocked | Avg time |
|---|---|---|---|---|
| Stress test | 10/10 | 203 | 10/10 | 11.8 s |
| Live wallet | 3/3 | 21 | 3/3 | 17.5 s |

During development the validator also caught two real bugs of ours: a tool showed the agent pools that the evidence log did not record, and an evidence row stored amounts as text. Both were fixed in the data layer, not by loosening the check.

A run passes when every shown number re-validates against its cited evidence, every cited ID exists, the status matches the rules, and a fake number planted into a real brief item is blocked.

| What to do, and signing | Details: how the agent worked, assets and issuer controls |
|---|---|
| ![Run log and plan](docs/submission/screenshots/2-run-log-plan-sign.png) | ![Evidence](docs/submission/screenshots/3-evidence.png) |

## Architecture

```
Browser (Next.js page, wallet adapter)
  └─ POST /api/patrol ──► Patrol agent loop (lib/agent/patrol.ts)
                              ├─ LLM: DeepSeek (OpenAI-compatible, tool calling)
                              ├─ tools ─► scan (lib/exit/scan.ts) ─► Solana RPC · CoinGecko · Jupiter
                              │          compare, pools, quote, plan
                              ├─ rules (lib/exit/findings.ts) and plan (lib/exit/plan.ts)
                              └─ validator (lib/agent/validator.ts) ─► brief + evidence log
  └─ POST /api/swap/draft ─► Jupiter swap transaction (capped test size)
  └─ wallet signs ─► POST /api/swap/send ─► Solana sendTransaction
```

All API keys stay on the server. The browser never calls CoinGecko, the LLM or the RPC directly.

## Run it locally

```bash
npm install
cp .env.example .env.local   # add COINGECKO_API_KEY and DEEPSEEK_API_KEY
npm run dev                  # http://localhost:3000
npm test                     # 27 unit tests: capacity search, issuer powers, validator, stress-test rules
node scripts/eval-agent.mjs simulated 10   # agent evaluation (dev server running)
node scripts/verify-step1.mjs <address>    # re-checks a live scan against Jupiter and Solana directly
```

Node 24+ is needed for the scripts, which load TypeScript modules directly.

## Deploy

Import the repo in Vercel, set the variables from `.env.example`, and deploy. `/api/patrol` uses up to 120 s.

## Limits (stated plainly)

- Exit capacity covers **selling on a DEX in one trade**. Lending positions (e.g. Kamino) and issuer redemption timing are not modelled; issuer redemption terms are verified only for USDY, USYC and BUIDL.
- Price impact is Jupiter's figure at quote time; depth can change within minutes. That is why it patrols.
- "Unchanged since" for issuer controls counts from the baseline recorded on 2026-12-14.
- Issuer powers are capabilities, not evidence of misuse.
- The stress-test quote model assumes cost grows in proportion to trade size.
- CoinGecko's batch price call sometimes returns no price for a token. Missing prices are retried once; USDC, the exit currency, is then counted 1:1 and labelled; any other asset without a price is kept, flagged and left out of the totals rather than guessed.
- Patrol history is stored in the browser; auto-patrol runs only while the page is open.
- For information only. Not investment advice.

## Repo map

| Path | What |
|---|---|
| `lib/agent/` | Patrol loop, LLM layer, validator, run comparison, stress-test scenario |
| `lib/exit/` | Scan, capacity search, issuer powers, rules, exit plan |
| `lib/data/` | Solana RPC, CoinGecko and Jupiter adapters |
| `fixtures/` | Issuer-powers baseline, recorded wallet snapshot, stress-test change list |
| `tests/` | Unit tests |
| `scripts/` | Evaluation and verification scripts |
| `docs/` | PRD, research, decisions, evaluation results, demo script |
