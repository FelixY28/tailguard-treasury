import type { ScanResult } from "./scan";

// Quote outputs are in USDC units, not marked USD. An estimate is a sum of
// independent, point-in-time quotes, never a promise of settlement.
export function payment(scan: ScanResult, target: number | null) {
  let held = 0, quoted = 0, usdg = 0, remainingUsd = 0;
  const unknown: string[] = [];
  for (const r of scan.rows) {
    const { usdcOut, status } = r.dex;
    const base = status === "base";
    const valid = usdcOut != null && Number.isFinite(usdcOut) && usdcOut > 0;
    const counted = valid && (base || (status === "ok" && r.priceSource === "coingecko"));
    if (r.priceSource !== "coingecko" || status === "unavailable" || r.dex.incomplete ||
        (r.dex.exitableAmount > 0 && !valid)) unknown.push(r.symbol);
    if (counted) {
      if (base) held += usdcOut;
      else quoted += usdcOut;
      if (r.symbol === "USDG") usdg += usdcOut;
    }
    remainingUsd += Math.max(0, r.valueUsd - (counted ? r.dex.exitableUsd : 0));
  }
  const total = held + quoted;
  const usable = target != null && Number.isFinite(target) && target >= 0;
  // Compare at USDC precision so 0.1 + 0.2 cannot manufacture a tiny surplus.
  const difference = usable ? Math.round((target - total) * 1e6) / 1e6 : null;
  return {
    held, quoted, total, unknown, remainingUsd, withoutUSDG: total - usdg,
    gap: difference == null ? null : Math.max(0, difference),
    headroom: difference == null ? null : Math.max(0, -difference),
  };
}
