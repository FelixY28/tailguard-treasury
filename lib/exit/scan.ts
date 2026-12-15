import { USDC_MINT, type Asset, type IssuerRoute } from "../assets";
import { EvidenceLog, type Evidence } from "../evidence";
import { getHoldings, getMintPowers, type Holding } from "../data/solana";
import { getPrices, getTokenFlags, type TokenFlags } from "../data/coingecko";
import { quoteToUsdc, type Quote } from "../data/jupiter";
import { compareToBaseline, describePowers, type BaselineCheck, type MintPowers, type Power } from "./powers";
import baseline from "../../fixtures/mint-powers-baseline.json";
import { dexCapacity } from "./capacity";
import { payment } from "./payment";

export type Policy = {
  maxExitCostBps: number; // one trade may lose at most this much to price impact
  minPositionUsd: number; // smaller positions are ignored
  depegWatchBps: number; // $1-pegged asset off peg by this much -> watch
  depegActBps: number; // ... -> act
};
export const DEFAULT_POLICY: Policy = { maxExitCostBps: 50, minPositionUsd: 1000, depegWatchBps: 30, depegActBps: 100 };

// Where the scan gets its data. Live = real APIs; the stress test swaps in a labelled scenario.
export type Sources = {
  mode: "live" | "simulated";
  holdings: (address: string, log: EvidenceLog) => Promise<Holding[]>;
  prices: (mints: string[], log: EvidenceLog) => Promise<{ prices: Record<string, number | null>; evidenceId: string }>;
  mintPowers: (mints: string[], log: EvidenceLog) => Promise<{ powers: Record<string, MintPowers | null>; evidenceId: string }>;
  quote: (asset: Asset, amount: number, log: EvidenceLog) => Promise<Quote & { evidenceId: string }>;
  tokenFlags: (asset: Asset, log: EvidenceLog) => Promise<TokenFlags | null>;
};

export const LIVE: Sources = {
  mode: "live",
  holdings: getHoldings,
  prices: getPrices,
  mintPowers: getMintPowers,
  quote: (a, amt, log) => quoteToUsdc(a.mint, a.symbol, a.decimals, amt, log),
  tokenFlags: (a, log) => getTokenFlags(a.mint, a.symbol, log).catch(() => null),
};

export type AssetRow = {
  symbol: string;
  name: string;
  mint: string;
  decimals: number;
  pegType: "usd" | "nav";
  location: "wallet";
  amount: number;
  frozenAmount?: number;
  paused?: boolean;
  priceUsd: number | null;
  priceSource: "coingecko" | "par" | "missing"; // par = USDC counted 1:1 because CoinGecko returned no price
  valueUsd: number;
  depegBps: number | null; // only for $1-pegged assets
  dex: {
    status: "base" | "ok" | "no_route" | "unavailable";
    usdcOut: number | null; // USDC already spendable, or output from the exact accepted quote
    incomplete?: boolean;
    fullImpactBps?: number;
    exitableAmount: number;
    exitableUsd: number;
    exitableImpactBps?: number | null;
    exitableEvidence?: string; // the quote that proved the exitable amount is within the limit
    evidence: string[];
  };
  issuer: IssuerRoute;
  lending: { status: "not_checked" };
  flags: TokenFlags | null;
  powers: { list: Power[]; check: BaselineCheck; evidenceId: string } | null;
  holdingEvidence: string;
  priceEvidence: string;
  computedEvidence: string; // derived numbers for this row (value, exitable %, depeg)
};

export type ScanResult = {
  address: string;
  mode: "live" | "simulated";
  scannedAt: string;
  policy: Policy;
  policyEvidence: string;
  totals: { valueUsd: number; exitableNowUsd: number; needsPlanUsd: number; evidence: string };
  rows: AssetRow[];
  ignoredSmall: number;
  evidence: Evidence[];
};

export async function scan(address: string, policy: Policy = DEFAULT_POLICY, src: Sources = LIVE, log = new EvidenceLog(src.mode === "simulated")): Promise<ScanResult> {
  const policyEvidence = log.add({
    source: "computed",
    endpoint: "treasury policy",
    params: { set_by: "treasury (default)" },
    summary: {
      max_exit_cost_pct: policy.maxExitCostBps / 100,
      max_exit_cost_bps: policy.maxExitCostBps,
      depeg_watch_pct: policy.depegWatchBps / 100,
      depeg_act_pct: policy.depegActBps / 100,
      min_position_usd: policy.minPositionUsd,
    },
  });
  const holdings = await src.holdings(address, log);
  const mints = holdings.map((h) => h.asset.mint);
  const { prices, evidenceId: priceEv } = mints.length ? await src.prices(mints, log) : { prices: {}, evidenceId: "" };
  const { powers: mintPowers, evidenceId: powersEv } = mints.length
    ? await src.mintPowers(mints, log)
    : { powers: {} as Record<string, MintPowers | null>, evidenceId: "" };
  const baseMints = baseline.mints as Record<string, MintPowers>;

  const rows: AssetRow[] = [];
  let ignoredSmall = 0;
  for (const h of holdings) {
    const a = h.asset;
    // USDC is the exit currency, so without a market price it is counted 1:1. Any other asset without a
    // price is kept and flagged rather than silently dropped.
    const mark = prices[a.mint];
    const cgPrice = mark != null && Number.isFinite(mark) && mark > 0 ? mark : null;
    const priceSource: AssetRow["priceSource"] = cgPrice != null ? "coingecko" : a.mint === USDC_MINT ? "par" : "missing";
    const price = cgPrice ?? (priceSource === "par" ? 1 : null);
    const valueUsd = h.amount * (price ?? 0);
    if (a.mint !== USDC_MINT && price != null && valueUsd < policy.minPositionUsd) { ignoredSmall++; continue; }

    let dex: AssetRow["dex"];
    const mp = mintPowers[a.mint];
    const frozenAmount = h.frozenAmount ?? 0;
    const spendable = Math.max(0, h.amount - frozenAmount);
    if (mp?.paused || !spendable) {
      dex = { status: "unavailable", exitableAmount: 0, exitableUsd: 0, usdcOut: null, evidence: [h.evidenceId, powersEv] };
    } else if (a.mint === USDC_MINT) {
      dex = { status: "base", exitableAmount: spendable, exitableUsd: spendable * price!, usdcOut: spendable, evidence: [] };
    } else {
      const ev: string[] = [];
      const byAmount = new Map<number, { id: string; output: number }>();
      const cap = await dexCapacity(spendable, policy.maxExitCostBps, async (amt) => {
        let q: Awaited<ReturnType<Sources["quote"]>>;
        try {
          q = await src.quote(a, amt, log);
        } catch {
          const id = log.add({ source: "jupiter", endpoint: "quote unavailable", params: { asset: a.symbol }, summary: { error: "Request failed" } });
          ev.push(id);
          return { ok: false, unavailable: true };
        }
        ev.push(q.evidenceId);
        if (!q.ok) return { ok: false, unavailable: q.reason !== "no route" };
        if (!Number.isFinite(q.outUsdc) || q.outUsdc <= 0 || !Number.isFinite(q.impactBps)) return { ok: false, unavailable: true };
        byAmount.set(amt, { id: q.evidenceId, output: q.outUsdc });
        return { ok: true, impactBps: q.impactBps };
      });
      const selected = byAmount.get(cap.exitableAmount);
      dex = cap.status !== "ok"
        ? { status: cap.status, exitableAmount: 0, exitableUsd: 0, usdcOut: null, evidence: ev }
        : {
          status: "ok", fullImpactBps: cap.fullImpactBps, exitableAmount: cap.exitableAmount,
          exitableUsd: cap.exitableAmount * (price ?? 0), exitableImpactBps: cap.exitableImpactBps,
          exitableEvidence: selected?.id, usdcOut: selected?.output ?? null, evidence: ev, incomplete: cap.incomplete,
        };
    }
    const flags = await src.tokenFlags(a, log);
    const powers = mp ? { list: describePowers(mp), check: compareToBaseline(mp, baseMints[a.mint], baseline.recordedAt), evidenceId: powersEv } : null;
    const depegBps = a.pegType === "usd" && priceSource === "coingecko" ? Number((Math.abs(price! - 1) * 10000).toFixed(8)) : null;

    const computedEvidence = log.add({
      source: "computed",
      endpoint: "exit capacity (code)",
      params: { asset: a.symbol, inputs: [h.evidenceId, priceEv, powersEv, ...dex.evidence].filter(Boolean).join(","), accepted_quote: dex.exitableEvidence ?? "none" },
      summary: {
        usdc_out: dex.usdcOut,
        frozen_amount: frozenAmount,
        spendable_amount: mp?.paused ? 0 : spendable,
        quote_status: dex.status,
        amount: Math.round(h.amount),
        price_usd: price != null ? Number(price.toFixed(4)) : null,
        price_source: priceSource === "par" ? "par: exit currency, counted 1:1 (no CoinGecko price)" : priceSource,
        value_usd: Math.round(valueUsd),
        sell_all_cost_pct: dex.fullImpactBps != null ? Number((dex.fullImpactBps / 100).toFixed(3)) : null,
        sell_all_loss_usd: dex.fullImpactBps != null && price != null ? Math.round((spendable * price * dex.fullImpactBps) / 10000) : null,
        exitable_amount: Math.round(dex.exitableAmount),
        exitable_usd: Math.round(dex.exitableUsd),
        exitable_pct: valueUsd ? Number(((dex.exitableUsd / valueUsd) * 100).toFixed(1)) : 0,
        needs_plan_usd: Math.round(valueUsd - dex.exitableUsd),
        depeg_pct: depegBps != null ? Number((depegBps / 100).toFixed(2)) : null,
        depeg_bps: depegBps != null ? Math.round(depegBps) : null,
      },
    });

    rows.push({
      symbol: a.symbol, name: a.name, mint: a.mint, decimals: a.decimals, pegType: a.pegType, location: "wallet",
      amount: h.amount, frozenAmount, paused: mp?.paused, priceUsd: price, priceSource, valueUsd, depegBps, dex, issuer: a.issuer, lending: { status: "not_checked" },
      flags, powers, holdingEvidence: h.evidenceId, priceEvidence: priceEv, computedEvidence,
    });
  }
  rows.sort((a, b) => b.valueUsd - a.valueUsd);
  const valueUsd = rows.reduce((s, r) => s + r.valueUsd, 0);
  const exitableNowUsd = rows.reduce((s, r) => s + r.dex.exitableUsd, 0);
  const totalsEv = log.add({
    source: "computed",
    endpoint: "treasury totals (code)",
    params: { rows: rows.map((r) => r.computedEvidence).join(",") },
    summary: {
      value_usd: Math.round(valueUsd),
      exitable_now_usd: Math.round(exitableNowUsd),
      exitable_now_pct: valueUsd ? Number(((exitableNowUsd / valueUsd) * 100).toFixed(1)) : 0,
      needs_plan_usd: Math.round(valueUsd - exitableNowUsd),
      assets: rows.length,
      ...Object.fromEntries(rows.map((r) => [`${r.symbol}_share_pct`, valueUsd ? Number(((r.valueUsd / valueUsd) * 100).toFixed(1)) : 0])),
    },
  });
  const result: ScanResult = {
    address, mode: src.mode, scannedAt: new Date().toISOString(), policy, policyEvidence,
    totals: { valueUsd, exitableNowUsd, needsPlanUsd: valueUsd - exitableNowUsd, evidence: totalsEv },
    rows, ignoredSmall, evidence: log.items,
  };
  const cash = payment(result, null);
  Object.assign(log.get(totalsEv)!.summary, {
    held_usdc: cash.held, quoted_usdc: cash.quoted, total_usdc: cash.total,
    without_usdg_usdc: cash.withoutUSDG, remaining_mark_usd: cash.remainingUsd,
    incomplete_assets: cash.unknown.join(", "),
  });
  return result;
}
