import { DraftError, makeDraft } from "../../../../lib/data/swap";

export async function POST(req: Request) {
  try {
    const input = await req.json().catch(() => null);
    return Response.json(await makeDraft(input), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    if (e instanceof DraftError) return Response.json({ error: e.message }, { status: 400 });
    return Response.json({ error: "Could not verify the balance or Jupiter draft. Retry later." }, { status: 502 });
  }
}
