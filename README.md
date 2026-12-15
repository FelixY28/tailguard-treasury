# Tailguard Treasury

Can a Solana treasury fund today's USDC payment without selling a stressed asset? Tailguard combines balances, market prices and per-position swap quotes, then shows the reasoning behind the estimate.

**Live app:** https://tailguard-treasury.vercel.app (stress test and AI patrol in the browser; live wallet scans are rate-limited per visitor)

[Powered by CoinGecko API](https://www.coingecko.com/en/api/)

![Payment stress test](docs/submission/screenshots/coverage.png)

## Try it in a minute

1. Download [demo/Tailguard.html](demo/Tailguard.html) and open it in Chrome or Edge. No keys, installation, wallet or network needed. The exported demo uses the same React statement and payment engine as the app with recorded inputs, modeled trades and no live controls.
2. Select **Before**, with **13M** due. Switch to **Liquidity shock**. A projected surplus of 617,986 USDC becomes a gap of 261,752 USDC. The example payment is fictional.
3. Select **12.5M**. The balance could cover the payment without selling USDG. Compare the remaining cushion with the full estimate.
4. Inspect the full-size 4.12% impact and smaller qualifying size. **How we know** contains the corresponding sources, mint controls and earlier agent tool choices.

![Risk and options](docs/submission/screenshots/options.png)
![Source record](docs/submission/screenshots/source.png)

## Run the full Next.js app

Tested using Node 24 and npm on Windows. From the directory containing package.json run:

~~~sh
npm ci
npm test
npm run build
npm start -- -p 3005
~~~

Open http://localhost:3005/ . During development use npm run dev -- -p 3005. The production and development scripts use webpack for compatibility with the Windows build environment. Build artifacts, dependencies and secrets are intentionally excluded.

Both simulations work without credentials. For a real model or wallet read, configure server-side variables from .env.example in .env.local or the hosting provider. Never place values in public client variables.

- COINGECKO_API_KEY is required for live prices. Verify plan access and COINGECKO_BASE_URL.
- DEEPSEEK_API_KEY enables the tool-calling agent. Check the available LLM_MODEL and LLM_BASE_URL on the account. Missing or invalid responses return a labeled rule-based report.
- SOLANA_RPC_URL should point to a reliable mainnet endpoint. The default public RPC may throttle requests. JUPITER_BASE_URL must support the V1 quote/swap contract. Check authorization and JUPITER_API_KEY with the provider. A new or unsupported route can be rejected.
- Live scans read public addresses. Aggregate balance and market facts can be processed by the model provider. Recent reports remain in browser storage. Clear site data on shared machines. Protect the API with deployment-level rate limits, concurrency and budget controls before public access.

## How CoinGecko API is used

On-chain token prices drive USD market marks, peg checks and the decision to exclude unpriced non-USDC assets from coverage. Token pool reserves and volume support follow-up investigation. Token info supplies concentration context when available. Endpoints under /onchain use network solana, including /simple/networks/solana/token_price/{mints}, /networks/solana/tokens/{mint}/pools and /networks/solana/tokens/{mint}/info. The stress test overlays five scenario changes on the 15 Dec 2026 14:45 UTC recording. Pool depth and modeled impact are separate assumptions. A single pool cannot explain a whole aggregator quote.

## How Solana is used

The server reads SPL Token and Token-2022 accounts and checks mint permissions against a recorded baseline. Frozen quantities and known paused transfers are excluded. Supported wallet assets only, typically a $1,000 minimum for priced non-USDC assets. No lending, OTC or issuer proceeds. USDC missing its price is marked at par with a warning. Payment math uses token quantities and accepted USDC outputs. USD marks, modeled impact and slippage allowance are separate.

Only the live wallet view can request a fresh, small mainnet Jupiter draft for the connected address it scanned. This is separate from the hypothetical large sale. A 25-unit and 25-quoted-USDC ceiling applies with possible lower configuration. SOL fees are extra. There is no production multisig or guaranteed settlement. The wallet reviews and submits the transaction. Server relay is retired. This revision has not been signed against mainnet. Do not use for production treasury execution.

## How the agent works

The mandatory scan computes policy status. With a configured model, additional tools compare a same-address snapshot, inspect pools, request a smaller quote or build alternatives. A rule supplement can fill an evidence gap. The patrol log identifies rule checks. An unsupported response falls back to a labeled rules result. Validation checks source IDs, displayed precision, units, token and some metric mismatches. It cannot certify arbitrary natural-language reasoning. The payment target is local to the browser. The optional five-minute live patrol only runs while the page is open.

## Verification and recording

- npm test runs the deterministic suites. No real credentials or funds required.
- node scripts/offline.mjs demo/Tailguard.html rebuilds the standalone file with Vite from the lockfile.
- For browser checks install Playwright separately with a Chromium browser and point PLAYWRIGHT_MODULE to that package if needed. Run node scripts/browser-qa.cjs demo/Tailguard.html and node scripts/build-smoke.cjs after a production build. The latter routes compiled files and invokes the compiled handler in process without an HTTP server.
- With a running, funded API account, node scripts/eval-agent.mjs simulated 10 http://localhost:3005 and node scripts/eval-agent.mjs live 3 http://localhost:3005 run new model evaluations. Back up old results first. Those commands replace the archived evaluation JSON.
- Results for this revision (DeepSeek deepseek-flash, 15 Dec 2026, recorded in docs/submission/agent-eval-*.json): stress test 10/10 runs passed, 149 shown numbers re-checked, 5 unsupported items blocked before display, planted fake number blocked 10/10, average 10.8 s; live sample wallet 3/3 passed (all clear that day, so the agent stopped after the scan and comparison), planted number blocked 3/3, average 12.2 s.
- See docs/reviews/Tailguard-Review.md and docs/submission/demo-script.md for scenarios and limitations. Older design and research notes describe earlier plans. This README describes the current build.
