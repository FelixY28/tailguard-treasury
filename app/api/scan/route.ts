import { DEFAULT_POLICY, scan } from "@/lib/exit/scan";
import { clientKey, patrolLimiter, tooMany } from "@/lib/guard/limit";

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const address = q.get("address")?.trim() ?? "";
  // Optional policy override for testing: max exit cost in basis points, 1–500.
  const bps = Number(q.get("maxCostBps"));
  const policy = Number.isFinite(bps) && bps >= 1 && bps <= 500 ? { ...DEFAULT_POLICY, maxExitCostBps: bps } : DEFAULT_POLICY;
  if (!BASE58.test(address)) return Response.json({ error: "Enter a valid Solana address." }, { status: 400 });
  const gate = patrolLimiter.take(clientKey(req));
  if (!gate.ok) return tooMany(gate.retryAfterSec, gate.reason);
  try {
    return Response.json(await scan(address, policy));
  } catch {
    return Response.json({ error: "Live scan unavailable. Check the data providers and retry." }, { status: 502 });
  }
}
