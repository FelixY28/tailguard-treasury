// The browser now sends only via the connected user's wallet. No RPC relay.
export async function POST() {
  return Response.json({ error: "Relay disabled. Review fresh drafts in your wallet." }, { status: 410 });
}
