import { runPatrol } from "@/lib/agent/patrol";
import { isSnapshot } from "@/lib/agent/snapshot";

export const maxDuration = 120;
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const mode = body.mode === "simulated" ? "simulated" : "live";
  const address = String(body.address ?? "").trim();
  if (mode === "live" && !BASE58.test(address)) return Response.json({ error: "Enter a valid Solana address." }, { status: 400 });
  try {
    const result = await runPatrol({ address, mode, previous: isSnapshot(body.previous) ? body.previous : null });
    return Response.json(result);
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : "Patrol failed" }, { status: 502 });
  }
}
