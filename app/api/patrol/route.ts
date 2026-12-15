import { replayPatrol, runPatrol } from "@/lib/agent/patrol";
import { isSnapshot } from "@/lib/agent/snapshot";
import { clientKey, patrolLimiter, tooMany, TtlCache } from "@/lib/guard/limit";
import type { PatrolResult } from "@/lib/agent/patrol";

export const maxDuration = 120;
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
// The simulated stress test has fixed inputs, so one AI run is reused for 10 minutes instead of paying for a new call per visitor.
const simulated = new TtlCache<PatrolResult>(10 * 60_000);

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || (body.mode !== "live" && body.mode !== "simulated") || (body.replay === true && body.mode !== "simulated")) {
    return Response.json({ error: "Choose a live wallet or a simulation." }, { status: 400 });
  }
  const mode = body.mode;
  const address = String(body.address ?? "").trim();
  if (mode === "live" && !BASE58.test(address)) return Response.json({ error: "Enter a valid Solana address." }, { status: 400 });
  try {
    if (body.replay === true) return Response.json(await replayPatrol(body.baseline === true));
    const previous = isSnapshot(body.previous) ? body.previous : null;
    const cacheable = mode === "simulated" && !previous;
    const hit = cacheable ? simulated.get("stress") : undefined;
    if (hit) return Response.json(hit);
    const gate = patrolLimiter.take(clientKey(req));
    if (!gate.ok) return tooMany(gate.retryAfterSec, gate.reason);
    const result = await runPatrol({ address, mode, previous });
    if (cacheable && result.brief.source === "agent") simulated.set("stress", result);
    return Response.json(result);
  } catch (e) {
    const source = e instanceof Error && e.message.match(/^(CoinGecko|Solana RPC|Jupiter)\b/i)?.[1];
    return Response.json({ error: source ? `${source} unavailable. Check the server configuration and retry.` : "Could not complete the scan. Retry or use a recorded simulation." }, { status: 502 });
  }
}
