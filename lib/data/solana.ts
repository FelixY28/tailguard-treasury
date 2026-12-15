import { ASSET_BY_MINT, type Asset } from "../assets";
import { describePowers, parseMintAccount, type MintPowers } from "../exit/powers";
import type { EvidenceLog } from "../evidence";

const PROGRAMS = {
  token: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
  token2022: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
};

export type Holding = { asset: Asset; amount: number; frozenAmount?: number; evidenceId: string };

type ParsedAccount = { account: { data: { parsed: { info: { mint: string; state: string; tokenAmount: { uiAmount: number | null; uiAmountString?: string } } } } } };

async function rpc(method: string, params: unknown[]) {
  const url = process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      cache: "no-store", signal: AbortSignal.timeout(8000), redirect: "error",
    });
    if (res.status === 429) { await new Promise((r) => setTimeout(r, 1000 * (attempt + 1))); continue; }
    if (!res.ok) throw new Error(`Solana RPC ${method} failed (HTTP ${res.status})`);
    const j = await res.json();
    if (j.error) throw new Error(`Solana RPC ${method} unavailable. Check the address and retry.`);
    return j.result;
  }
  throw new Error(`Solana RPC ${method}: rate limited`);
}

// Reads both Token and Token-2022 accounts; keeps only recognised cash-like assets.
export async function getHoldings(address: string, log: EvidenceLog): Promise<Holding[]> {
  const totals = new Map<string, { amount: number; frozenAmount: number; evidenceId: string }>();
  for (const [name, programId] of Object.entries(PROGRAMS)) {
    const result = await rpc("getTokenAccountsByOwner", [address, { programId }, { encoding: "jsonParsed" }]);
    const accounts = result.value as ParsedAccount[];
    const found: Record<string, number> = {};
    for (const a of accounts) {
      const info = a.account.data.parsed.info;
      const asset = ASSET_BY_MINT.get(info.mint);
      if (!asset) continue;
      const amt = Number(info.tokenAmount.uiAmountString ?? info.tokenAmount.uiAmount ?? NaN);
      if (!Number.isFinite(amt) || amt < 0 || !["initialized", "frozen"].includes(info.state)) {
        throw new Error("Solana returned an incomplete account. Check the wallet and retry.");
      }
      if (amt > 0) {
        found[asset.symbol] = (found[asset.symbol] ?? 0) + amt;
        const key = asset.symbol + "_frozen";
        if (info.state === "frozen") found[key] = (found[key] ?? 0) + amt;
      }
    }
    const id = log.add({
      source: "solana",
      endpoint: "getTokenAccountsByOwner",
      params: { owner: address, program: name },
      summary: { tokenAccounts: accounts.length, ...found },
    });
    for (const a of accounts) {
      const info = a.account.data.parsed.info;
      const asset = ASSET_BY_MINT.get(info.mint);
      const amt = Number(info.tokenAmount.uiAmountString ?? info.tokenAmount.uiAmount);
      if (!asset || amt <= 0) continue;
      const prev = totals.get(info.mint);
      totals.set(info.mint, {
        amount: (prev?.amount ?? 0) + amt,
        frozenAmount: (prev?.frozenAmount ?? 0) + (info.state === "frozen" ? amt : 0),
        evidenceId: id,
      });
    }
  }
  return [...totals.entries()].map(([mint, t]) => ({ asset: ASSET_BY_MINT.get(mint)!, ...t }));
}

// Reads the mint accounts of the given assets in one call: who can mint, freeze, move or pause.
export async function getMintPowers(mints: string[], log: EvidenceLog) {
  const result = await rpc("getMultipleAccounts", [mints, { encoding: "jsonParsed" }]);
  const powers: Record<string, MintPowers | null> = {};
  mints.forEach((m, i) => { powers[m] = result.value[i] ? parseMintAccount(result.value[i]) : null; });
  const evidenceId = log.add({
    source: "solana",
    endpoint: "getMultipleAccounts (mint accounts)",
    params: { mints: String(mints.length), slot: String(result.context.slot) },
    summary: Object.fromEntries(mints.map((m) => [ASSET_BY_MINT.get(m)?.symbol ?? m.slice(0, 6), powers[m] ? describePowers(powers[m]!).filter((p) => p.level !== "info").length + " key powers" : "not found"])),
  });
  return { powers, evidenceId };
}
