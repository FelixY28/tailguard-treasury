import { createHash } from "node:crypto";
import { PublicKey, VersionedTransaction } from "@solana/web3.js";
import { ASSETS, USDC_MINT } from "../assets";
import { freshQuote, jupiter } from "./jupiter";
import { getHoldings } from "./solana";
import { EvidenceLog } from "../evidence";

const JUP = "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4";
const ATA = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");
const SPL = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const EXT = new PublicKey("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
const discriminator = (method: string) => createHash("sha256").update("global:" + method).digest().subarray(0, 8);
const route = discriminator("route"), sharedRoute = discriminator("shared_accounts_route");

// Only accept V1 exact-in routes from the Jupiter V6 IDL. Unknown instruction versions fail closed.
// https://github.com/jup-ag/jupiter-cpi/blob/main/idl.json
export function checkSwap(encoded: string, owner: PublicKey, mint: string, raw: string, out: string) {
  if (typeof encoded !== "string" || encoded.length > 1644) return false;
  const tx = VersionedTransaction.deserialize(Buffer.from(encoded, "base64"));
  const keys = tx.message.staticAccountKeys;
  if (tx.signatures.length !== 1 || tx.signatures[0].some(Boolean) || !keys[0].equals(owner)) return false;
  const ata = (mint: string, program: PublicKey) => PublicKey.findProgramAddressSync(
    [owner.toBuffer(), program.toBuffer(), new PublicKey(mint).toBuffer()], ATA)[0].toBase58();
  const sources = [ata(mint, SPL), ata(mint, EXT)];
  const dest = ata(USDC_MINT, SPL);
  let swaps = 0;
  for (const ix of tx.message.compiledInstructions) {
    const program = keys[ix.programIdIndex]?.toBase58();
    const account = (i: number) => keys[ix.accountKeyIndexes[i]]?.toBase58();
    const data = Buffer.from(ix.data);
    if (program === "ComputeBudget111111111111111111111111111111") {
      if (data[0] === 2 && data.length === 5 && data.readUInt32LE(1) <= 1_400_000) continue;
      if (data[0] === 3 && data.length === 9 && data.readBigUInt64LE(1) <= BigInt(100_000)) continue;
      return false;
    }
    if (program === ATA.toBase58() && account(0) === owner.toBase58() && account(1) === dest &&
        account(2) === owner.toBase58() && (!data.length || (data.length === 1 && data[0] <= 1))) continue;
    if (program !== JUP || ++swaps > 1 || data.length < 31) return false;
    const method = data.subarray(0, 8);
    const shared = method.equals(sharedRoute);
    if (!shared && !method.equals(route)) return false;
    if (account(shared ? 2 : 1) !== owner.toBase58() || !sources.includes(account(shared ? 3 : 2)) ||
        account(shared ? 6 : 3) !== dest || (!shared && ![JUP, dest].includes(account(4)))) return false;
    const args = data.subarray(-19);
    if (args.readBigUInt64LE() !== BigInt(raw) || args.readBigUInt64LE(8) !== BigInt(out) ||
        args.readUInt16LE(16) !== 50 || args[18] !== 0) return false;
  }
  return swaps === 1;
}

export class DraftError extends Error {}

export async function makeDraft(input: Record<string, unknown>) {
  if (input?.mode !== "live") throw new DraftError("Drafts require a live wallet.");
  if (typeof input.owner !== "string" || input.owner !== input.address || !/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(input.owner)) {
    throw new DraftError("Connect the wallet you scanned.");
  }
  let owner: PublicKey;
  try {
    owner = new PublicKey(input.owner);
    if (owner.equals(PublicKey.default) || !PublicKey.isOnCurve(owner)) throw Error();
  } catch { throw new DraftError("A signing wallet address is required."); }
  const asset = ASSETS.find((a) => a.symbol === input.symbol && a.pegType === "usd" && a.mint !== USDC_MINT && a.symbol !== "BUIDL");
  if (!asset) throw new DraftError("Pick a supported stablecoin other than USDC.");
  const amount = String(input.amount);
  const cap = Math.min(25, Number(process.env.DEMO_SIGN_CAP_USD || 25));
  if (!(cap > 0) || !/^\d{1,2}(?:\.\d{1,9})?$/.test(amount) || !(Number(amount) > 0) ||
      Number(amount) > cap || (amount.split(".")[1]?.length ?? 0) > asset.decimals) {
    throw new DraftError("Use a positive amount within the demo cap and token precision.");
  }
  const holding = (await getHoldings(input.owner, new EvidenceLog())).find((h) => h.asset.mint === asset.mint);
  if (!holding || holding.amount - (holding.frozenAmount ?? 0) < Number(amount)) throw new DraftError("Insufficient unfrozen balance.");
  const raw = Math.round(Number(amount) * 10 ** asset.decimals).toString();
  const expiresAt = Date.now() + 30_000;
  const q = await freshQuote(asset.mint, raw);
  if (!q) throw new DraftError("No route for this size.");
  const expectedUsdc = Number(q.outAmount) / 1e6;
  if (expectedUsdc > cap) throw new DraftError("Quoted USDC exceeds the demo cap. Reduce the amount.");
  const minimum = Number(q.otherAmountThreshold);
  const impact = Math.abs(Number(q.priceImpactPct));
  if (impact > 0.005 || !Number.isSafeInteger(minimum) || minimum < 1 || minimum > Number(q.outAmount) ||
      minimum < Math.floor(Number(q.outAmount) * 0.995) || !Array.isArray(q.routePlan) || !q.routePlan.length) {
    throw new DraftError("Quote exceeds policy or has an invalid minimum. Retry later.");
  }
  const res = await jupiter("/swap", {
    quoteResponse: q, userPublicKey: input.owner, dynamicComputeUnitLimit: true,
    dynamicSlippage: false, prioritizationFeeLamports: 0,
  });
  if (!res.ok) throw new Error("Swap service unavailable");
  const swap = await res.json();
  if (swap.simulationError || Date.now() >= expiresAt || !checkSwap(swap.swapTransaction, owner, asset.mint, raw, q.outAmount)) {
    throw new DraftError("Could not verify a fresh, supported route for this wallet. No swap prepared.");
  }
  return {
    owner: input.owner, transaction: swap.swapTransaction, expiresAt,
    summary: {
      sell: amount + " " + asset.symbol, expectedUsdc, receiveAtLeastUsdc: minimum / 1e6,
      priceImpactPct: impact * 100, slippagePct: 0.5,
      route: q.routePlan.map((r: {swapInfo: {label: string}}) => r.swapInfo.label).join(" → "),
    },
  };
}
