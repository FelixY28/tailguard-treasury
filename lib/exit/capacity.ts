// Pure logic: how much of a position can be sold in ONE trade without exceeding the cost limit.
export type QuoteFn = (amount: number) => Promise<{ ok: boolean; impactBps?: number; unavailable?: boolean }>;

export type DexCapacity =
  | { status: "no_route"; exitableAmount: 0 }
  | { status: "unavailable"; exitableAmount: 0 }
  | { status: "ok"; fullImpactBps?: number; exitableAmount: number; exitableImpactBps: number | null; searched: boolean; incomplete?: boolean };

// Impact often rises with size. First guess assumes impact is proportional to size;
// then bisect inside the bracket that guess gives. `steps` bounds the extra quotes (each is an external call).
// The reported amount is always one that was actually quoted within the limit (or 0).
export async function dexCapacity(position: number, maxBps: number, quote: QuoteFn, steps = 5): Promise<DexCapacity> {
  if (!(position > 0) || !Number.isFinite(position) || !Number.isFinite(maxBps) || maxBps < 0)
    return { status: "unavailable", exitableAmount: 0 };
  const full = await quote(position);
  if (full.unavailable || (full.ok && !Number.isFinite(full.impactBps))) return { status: "unavailable", exitableAmount: 0 };
  const fullImpactBps = full.ok ? full.impactBps : undefined;
  if (fullImpactBps != null && fullImpactBps <= maxBps)
    return { status: "ok", fullImpactBps, exitableAmount: position, exitableImpactBps: fullImpactBps, searched: false };

  let lo = 0;
  let hi = position;
  let loBps: number | null = null;
  // A full-size routing miss says nothing about a smaller size. Never
  // interpret an upstream outage as the absence of a market.
  let incomplete = false;
  for (let i = 0; i < steps; i++) {
    const mid = i === 0 && fullImpactBps != null && maxBps > 0 ? position * (maxBps / fullImpactBps) : (lo + hi) / 2;
    const q = await quote(mid);
    if (q.unavailable || (q.ok && !Number.isFinite(q.impactBps))) { incomplete = true; break; }
    if (q.ok && q.impactBps != null && q.impactBps <= maxBps) { lo = mid; loBps = q.impactBps; } else hi = mid;
  }
  if (fullImpactBps == null && lo === 0) return { status: incomplete ? "unavailable" : "no_route", exitableAmount: 0 };
  return { status: "ok", fullImpactBps, exitableAmount: lo, exitableImpactBps: loBps, searched: true, incomplete };
}
