import { ASSET_BY_MINT, type Asset } from "../assets";
import type { EvidenceLog } from "../evidence";

const PROGRAMS = {
  token: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  token2022: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
};

export type Holding = { asset: Asset; amount: number; evidenceId: string };

type ParsedAccount = { account: { data: { parsed: { info: { mint: string; tokenAmount: { uiAmount: number | null } } } } } };

async function rpc(method: string, params: unknown[]) {
  const url = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      cache: "no-store",
    });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 1000 * (attempt + 1))); continue; }
    const j = await res.json();
    if (j.error) throw new Error(`Solana RPC ${method}: ${j.error.message}`);
    return j.result;
  }
  throw new Error(`Solana RPC ${method}: rate limited`);
}

// Reads both Token and Token-2022 accounts; keeps only recognised cash-like assets.
export async function getHoldings(address: string, log: EvidenceLog): Promise<Holding[]> {
  const totals = new Map<string, { amount: number; evidenceId: string }>();
  for (const [name, programId] of Object.entries(PROGRAMS)) {
    const result = await rpc("getTokenAccountsByOwner", [address, { programId }, { encoding: "jsonParsed" }]);
    const accounts = result.value as ParsedAccount[];
    const found: Record<string, number> = {};
    for (const a of accounts) {
      const info = a.account.data.parsed.info;
      const asset = ASSET_BY_MINT.get(info.mint);
      const amt = info.tokenAmount.uiAmount ?? 0;
      if (asset && amt > 0) found[asset.symbol] = (found[asset.symbol] ?? 0) + amt;
    }
    const id = log.add({
      source: "solana",
      endpoint: "getTokenAccountsByOwner",
      params: { owner: address, program: name },
      summary: { tokenAccounts: accounts.length, ...Object.fromEntries(Object.entries(found).map(([k, v]) => [k, Math.round(v * 100) / 100])) },
    });
    for (const a of accounts) {
      const info = a.account.data.parsed.info;
      const asset = ASSET_BY_MINT.get(info.mint);
      const amt = info.tokenAmount.uiAmount ?? 0;
      if (!asset || amt <= 0) continue;
      const prev = totals.get(info.mint);
      totals.set(info.mint, { amount: (prev?.amount ?? 0) + amt, evidenceId: id });
    }
  }
  return [...totals.entries()].map(([mint, t]) => ({ asset: ASSET_BY_MINT.get(mint)!, ...t }));
}
