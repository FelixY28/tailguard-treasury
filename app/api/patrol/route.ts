import { replayPatrol, runPatrol } from "@/lib/agent/patrol";
import { isSnapshot } from "@/lib/agent/snapshot";

export const maxDuration = 120;
const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (!body || (body.mode !== "live" && body.mode !== "simulated") || (body.replay === true && body.mode !== "simulated")) {
    return Response.json({ error: "Choose a live wallet or a simulation." }, { status: 400 });
  }
  const mode = body.mode;
  const address = String(body.address ?? "").trim();
  if (mode === "live" && !BASE58.test(address)) return Response.json({ error: "Enter a valid Solana address." }, { status: 400 });
  try {
    const result = body.replay === true ? await replayPatrol(body.baseline === true)
      : await runPatrol({ address, mode, previous: isSnapshot(body.previous) ? body.previous : null });
    return Response.json(result);
  } catch (e) {
    const source = e instanceof Error && e.message.match(/^(CoinGecko|Solana RPC|Jupiter)\b/i)?.[1];
    return Response.json({ error: source ? `${source} unavailable. Check the server configuration and retry.` : "Could not complete the scan. Retry or use a recorded simulation." }, { status: 502 });
  }
}
