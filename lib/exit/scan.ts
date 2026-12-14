import { USDC_MINT, type IssuerRoute } from "../assets";
import { EvidenceLog, type Evidence } from "../evidence";
import { getHoldings, getMintPowers } from "../data/solana";
import { compareToBaseline, describePowers, type BaselineCheck, type MintPowers, type Power } from "./powers";
import baseline from "../../fixtures/mint-powers-baseline.json";
import { getPrices, getTokenFlags, type TokenFlags } from "../data/coingecko";
import { quoteToUsdc } from "../data/jupiter";
import { dexCapacity } from "./capacity";

export type Policy = { maxExitCostBps: number; minPositionUsd: number };
export const DEFAULT_POLICY: Policy = { maxExitCostBps: 50, minPositionUsd: 1000 };

export type AssetRow = {
  symbol: string;
  name: string;
  location: "wallet";
  amount: number;
  priceUsd: number | null;
  valueUsd: number;
  dex: { status: "base" | "ok" | "no_route"; fullImpactBps?: number; exitableAmount: number; exitableUsd: number; evidence: string[] };
  issuer: IssuerRoute;
  lending: { status: "not_checked" };
  flags: TokenFlags | null;
  powers: { list: Power[]; check: BaselineCheck; evidenceId: string } | null;
  holdingEvidence: string;
  priceEvidence: string;
};

export type ScanResult = {
  address: string;
  scannedAt: string;
  policy: Policy;
  totals: { valueUsd: number; exitableNowUsd: number; needsPlanUsd: number };
  rows: AssetRow[];
  ignoredSmall: number;
  evidence: Evidence[];
};

export async function scan(address: string, policy: Policy = DEFAULT_POLICY): Promise<ScanResult> {
  const log = new EvidenceLog();
  const holdings = await getHoldings(address, log);
  const { prices, evidenceId: priceEv } = holdings.length
    ? await getPrices(holdings.map((h) => h.asset.mint), log)
    : { prices: {} as Record<string, number | null>, evidenceId: "" };

  const { powers: mintPowers, evidenceId: powersEv } = holdings.length
    ? await getMintPowers(holdings.map((h) => h.asset.mint), log)
    : { powers: {} as Record<string, MintPowers | null>, evidenceId: "" };
  const baseMints = baseline.mints as Record<string, MintPowers>;

  const rows: AssetRow[] = [];
  let ignoredSmall = 0;
  for (const h of holdings) {
    const price = prices[h.asset.mint] ?? null;
    const valueUsd = h.amount * (price ?? 0);
    if (valueUsd < policy.minPositionUsd) { ignoredSmall++; continue; }

    let dex: AssetRow["dex"];
    if (h.asset.mint === USDC_MINT) {
      dex = { status: "base", exitableAmount: h.amount, exitableUsd: valueUsd, evidence: [] };
    } else {
      const ev: string[] = [];
      const cap = await dexCapacity(h.amount, policy.maxExitCostBps, async (amt) => {
        const q = await quoteToUsdc(h.asset.mint, h.asset.symbol, h.asset.decimals, amt, log);
        ev.push(q.evidenceId);
        return q.ok ? { ok: true, impactBps: q.impactBps } : { ok: false };
      });
      dex = cap.status === "no_route"
        ? { status: "no_route", exitableAmount: 0, exitableUsd: 0, evidence: ev }
        : { status: "ok", fullImpactBps: cap.fullImpactBps, exitableAmount: cap.exitableAmount, exitableUsd: cap.exitableAmount * (price ?? 0), evidence: ev };
    }
    const flags = await getTokenFlags(h.asset.mint, h.asset.symbol, log).catch(() => null);
    const mp = mintPowers[h.asset.mint];
    const powers = mp ? { list: describePowers(mp), check: compareToBaseline(mp, baseMints[h.asset.mint], baseline.recordedAt), evidenceId: powersEv } : null;
    rows.push({
      symbol: h.asset.symbol, name: h.asset.name, location: "wallet", amount: h.amount, priceUsd: price, valueUsd,
      dex, issuer: h.asset.issuer, lending: { status: "not_checked" }, flags, powers,
      holdingEvidence: h.evidenceId, priceEvidence: priceEv,
    });
  }
  rows.sort((a, b) => b.valueUsd - a.valueUsd);
  const valueUsd = rows.reduce((s, r) => s + r.valueUsd, 0);
  const exitableNowUsd = rows.reduce((s, r) => s + r.dex.exitableUsd, 0);
  return {
    address, scannedAt: new Date().toISOString(), policy,
    totals: { valueUsd, exitableNowUsd, needsPlanUsd: valueUsd - exitableNowUsd },
    rows, ignoredSmall, evidence: log.items,
  };
}
