// Pure logic: how much of a position can be sold in ONE trade without exceeding the cost limit.
export type QuoteFn = (amount: number) => Promise<{ ok: boolean; impactBps?: number }>;

export type DexCapacity =
  | { status: "no_route"; exitableAmount: 0 }
  | { status: "ok"; fullImpactBps: number; exitableAmount: number; exitableImpactBps: number | null; searched: boolean };

// Impact rises with size. First guess assumes cost is proportional to size (guess = position x limit / full cost);
// then bisect inside the bracket that guess gives. `steps` bounds the extra quotes (each is an external call).
// The reported amount is always one that was actually quoted within the limit (or 0).
export async function dexCapacity(position: number, maxBps: number, quote: QuoteFn, steps = 5): Promise<DexCapacity> {
  const full = await quote(position);
  if (!full.ok || full.impactBps === undefined) return { status: "no_route", exitableAmount: 0 };
  if (full.impactBps <= maxBps) return { status: "ok", fullImpactBps: full.impactBps, exitableAmount: position, exitableImpactBps: full.impactBps, searched: false };

  let lo = 0;
  let hi = position;
  let loBps: number | null = null;
  const within = (q: { ok: boolean; impactBps?: number }) => q.ok && q.impactBps !== undefined && q.impactBps <= maxBps;

  const guess = position * (maxBps / full.impactBps);
  const g = await quote(guess);
  if (within(g)) { lo = guess; loBps = g.impactBps!; }
  else hi = guess;

  for (let i = 1; i < steps; i++) {
    const mid = (lo + hi) / 2;
    const q = await quote(mid);
    if (within(q)) { lo = mid; loBps = q.impactBps!; } else hi = mid;
  }
  return { status: "ok", fullImpactBps: full.impactBps, exitableAmount: lo, exitableImpactBps: loBps, searched: true };
}
