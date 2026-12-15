// Drafts (does not sign or send) a Jupiter swap of a listed asset into USDC for the connected wallet.
// The signer reviews it in their own wallet. Demo cap keeps test trades small.
import { ASSETS, USDC_MINT } from "@/lib/assets";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const CAP_USD = Number(process.env.DEMO_SIGN_CAP_USD || 25);

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const owner = String(b.owner ?? "");
  const asset = ASSETS.find((a) => a.symbol === b.symbol && a.mint !== USDC_MINT);
  const amount = Number(b.amount);
  if (!BASE58.test(owner)) return Response.json({ error: "Connect a wallet first." }, { status: 400 });
  if (!asset) return Response.json({ error: "Pick a listed asset other than USDC." }, { status: 400 });
  if (!(amount > 0) || amount > CAP_USD * 1.2) return Response.json({ error: `Test trades are capped at about $${CAP_USD}.` }, { status: 400 });

  const base = process.env.JUPITER_BASE_URL || "https://lite-api.jup.ag/swap/v1";
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (process.env.JUPITER_API_KEY) headers["x-api-key"] = process.env.JUPITER_API_KEY;
  const raw = BigInt(Math.floor(amount * 10 ** asset.decimals)).toString();
  const quote = await (await fetch(`${base}/quote?inputMint=${asset.mint}&outputMint=${USDC_MINT}&amount=${raw}&slippageBps=50`, { headers, cache: "no-store" })).json();
  if (!quote.outAmount) return Response.json({ error: `No route: ${quote.error ?? "unknown"}` }, { status: 502 });
  const outUsdc = Number(quote.outAmount) / 1e6;
  if (outUsdc > CAP_USD * 1.2) return Response.json({ error: `Test trades are capped at about $${CAP_USD}.` }, { status: 400 });

  const swap = await (await fetch(`${base}/swap`, {
    method: "POST",
    headers,
    cache: "no-store",
    body: JSON.stringify({ quoteResponse: quote, userPublicKey: owner, dynamicComputeUnitLimit: true, prioritizationFeeLamports: "auto" }),
  })).json();
  if (!swap.swapTransaction) return Response.json({ error: `Could not build the transaction: ${swap.error ?? "unknown"}` }, { status: 502 });
  return Response.json({
    transaction: swap.swapTransaction,
    lastValidBlockHeight: swap.lastValidBlockHeight,
    summary: {
      sell: `${amount} ${asset.symbol}`,
      receiveAtLeastUsdc: Number(quote.otherAmountThreshold) / 1e6,
      expectedUsdc: outUsdc,
      priceImpactPct: Number(quote.priceImpactPct) * 100,
      slippagePct: 0.5,
      route: (quote.routePlan ?? []).map((r: { swapInfo: { label: string } }) => r.swapInfo.label).join(" → "),
    },
  });
}
