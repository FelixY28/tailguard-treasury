import { DraftError, makeDraft } from "../../../../lib/data/swap";
import { clientKey, draftLimiter, tooMany } from "../../../../lib/guard/limit";

export async function POST(req: Request) {
  const gate = draftLimiter.take(clientKey(req));
  if (!gate.ok) return tooMany(gate.retryAfterSec, gate.reason);
  try {
    const input = await req.json().catch(() => null);
    return Response.json(await makeDraft(input), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof DraftError) return Response.json({ error: e.message }, { status: 400 });
    return Response.json({ error: "Could not verify the balance or Jupiter draft. Retry later." }, { status: 502 });
  }
}
