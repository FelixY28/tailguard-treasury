// Relays a transaction the user already signed in their wallet to Solana, so the RPC URL stays server-side.
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const tx = String(b.signedTransaction ?? "");
  if (!/^[A-Za-z0-9+/=]{100,}$/.test(tx)) return Response.json({ error: "Missing signed transaction." }, { status: 400 });
  const url = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "sendTransaction", params: [tx, { encoding: "base64", skipPreflight: false, maxRetries: 3 }] }),
  });
  const j = await res.json();
  if (j.error) return Response.json({ error: j.error.message }, { status: 502 });
  return Response.json({ signature: j.result, explorer: `https://solscan.io/tx/${j.result}` });
}
