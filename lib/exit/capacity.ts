// Pure logic: how much of a position can be sold in ONE trade without exceeding the cost limit.
export type QuoteFn = (amount: number) => Promise<{ ok: boolean; impactBps?: number }>;

export type DexCapacity =
  | { status: "no_route"; exitableAmount: 0 }
  | { status: "ok"; fullImpactBps: number; exitableAmount: number; searched: boolean };

// Impact rises with size, so we binary-search the largest amount under maxBps.
// `steps` bounds the number of quotes (each is an external call).
export async function dexCapacity(position: number, maxBps: number, quote: QuoteFn, steps = 5): Promise<DexCapacity> {
  const full = await quote(position);
  if (!full.ok || full.impactBps === undefined) return { status: "no_route", exitableAmount: 0 };
  if (full.impactBps <= maxBps) return { status: "ok", fullImpactBps: full.impactBps, exitableAmount: position, searched: false };
  let lo = 0;
  let hi = position;
  for (let i = 0; i < steps; i++) {
    const mid = (lo + hi) / 2;
    const q = await quote(mid);
    if (q.ok && q.impactBps !== undefined && q.impactBps <= maxBps) lo = mid;
    else hi = mid;
  }
  return { status: "ok", fullImpactBps: full.impactBps, exitableAmount: lo, searched: true };
}
