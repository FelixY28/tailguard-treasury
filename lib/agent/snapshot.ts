// A compact record of one patrol run, kept by the browser and sent back next time so the agent
// can say what changed. The recorded wallet is only used in the simulated scenario.
import type { EvidenceLog } from "../evidence";
import type { ScanResult } from "../exit/scan";
import base from "../../fixtures/scenario-base.json";

export type Snapshot = {
  address: string;
  at: string;
  mode: "live" | "simulated" | "recorded";
  assets: Record<string, { amount: number; priceUsd: number | null; fullImpactBps: number | null }>;
};

export function toSnapshot(scan: ScanResult): Snapshot {
  return {
    address: scan.address,
    at: scan.scannedAt,
    mode: scan.mode,
    assets: Object.fromEntries(scan.rows.map((r) => [r.symbol, { amount: r.amount, priceUsd: r.priceUsd, fullImpactBps: r.dex.fullImpactBps ?? null }])),
  };
}

export const RECORDED: Snapshot = {
  address: base.address,
  at: base.recordedAt,
  mode: "recorded",
  assets: Object.fromEntries(Object.entries(base.assets).map(([s, a]) => [s, { amount: a.amount, priceUsd: a.priceUsd, fullImpactBps: a.fullImpactBps }])),
};

export function isSnapshot(x: unknown): x is Snapshot {
  const s = x as Snapshot;
  const metric = (v: unknown) => v === null || (typeof v === "number" && Number.isFinite(v));
  return !!s && typeof s.address === "string" && s.mode === "live"
    && typeof s.at === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s.at) && Date.parse(s.at) <= Date.now()
    && typeof s.assets === "object" && s.assets !== null && !Array.isArray(s.assets)
    && Object.values(s.assets).every((r) => r && Number.isFinite(r.amount) && r.amount >= 0 && metric(r.priceUsd) && metric(r.fullImpactBps));
}

// Logs the comparison as one computed evidence row and returns plain lines for the agent.
export function compare(prev: Snapshot, now: ScanResult, log: EvidenceLog) {
  const summary: Record<string, number | string | null> = { previous_run: prev.at, previous_kind: prev.mode };
  const lines: string[] = [];
  for (const r of now.rows) {
    const p = prev.assets[r.symbol];
    if (!p) { lines.push(`${r.symbol}: new position`); continue; }
    const k = r.symbol;
    summary[`${k}_amount_before`] = Math.round(p.amount);
    summary[`${k}_amount_now`] = Math.round(r.amount);
    if (p.priceUsd != null && r.priceUsd != null) {
      summary[`${k}_price_before`] = Number(p.priceUsd.toFixed(4));
      summary[`${k}_price_now`] = Number(r.priceUsd.toFixed(4));
    }
    if (p.fullImpactBps != null && r.dex.fullImpactBps != null) {
      summary[`${k}_cost_pct_before`] = Number((p.fullImpactBps / 100).toFixed(3));
      summary[`${k}_cost_pct_now`] = Number((r.dex.fullImpactBps / 100).toFixed(3));
    }
    const moved: string[] = [];
    if (Math.abs(r.amount - p.amount) / Math.max(p.amount, 1) > 0.01) moved.push(`amount ${Math.round(p.amount)} -> ${Math.round(r.amount)}`);
    if (p.priceUsd != null && r.priceUsd != null && Math.abs(r.priceUsd - p.priceUsd) >= 0.001) moved.push(`price ${p.priceUsd.toFixed(4)} -> ${r.priceUsd.toFixed(4)}`);
    if (p.fullImpactBps != null && r.dex.fullImpactBps != null && Math.abs(r.dex.fullImpactBps - p.fullImpactBps) >= 5) moved.push(`one-trade cost ${(p.fullImpactBps / 100).toFixed(3)}% -> ${(r.dex.fullImpactBps / 100).toFixed(3)}%`);
    lines.push(`${r.symbol}: ${moved.length ? moved.join("; ") : "no material change"}`);
  }
  const evidenceId = log.add({ source: "computed", endpoint: "compare with previous run (code)", params: { previous: prev.at }, summary });
  return { evidenceId, previousAt: prev.at, previousKind: prev.mode, lines };
}
