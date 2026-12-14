import { describe, expect, it } from "vitest";
import raw from "./fixtures/mint-accounts-2026-12-14.json";
import { compareToBaseline, describePowers, parseMintAccount, type MintPowers } from "../lib/exit/powers";

const acc = (mint: string) => (raw.accounts as Record<string, unknown>)[mint] as Parameters<typeof parseMintAccount>[0];
const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const PYUSD = "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo";
const USYC = "7LWanZteUKtvFjv4MHYgKXXdAuCQYFPJysL9pxxdRQGn";
const BUIDL = "GyWgeqpy5GueU2YbkE8xqUeVEokCMMCEeUrfbtMw6phr";
const labels = (p: MintPowers) => describePowers(p).map((x) => x.label);

describe("issuer powers from real mint accounts (2026-12-14)", () => {
  it("USDC: freeze and mint only, no power to take tokens", () => {
    const p = parseMintAccount(acc(USDC));
    expect(p.program).toBe("token");
    expect(labels(p)).toEqual(["Can freeze a wallet's tokens", "Can mint new supply"]);
  });

  it("PYUSD: permanent delegate is listed first as high", () => {
    const d = describePowers(parseMintAccount(acc(PYUSD)));
    expect(d[0]).toEqual({ label: "Can move or burn tokens from any wallet", level: "high" });
    expect(d.map((x) => x.label)).toContain("Can switch on a transfer fee");
    expect(d.map((x) => x.label)).not.toContain("Transfers are paused now");
  });

  it("USYC: pausable (not paused) and allowlist", () => {
    const l = labels(parseMintAccount(acc(USYC)));
    expect(l).toContain("Can pause all transfers");
    expect(l).toContain("New holders start frozen (allowlist)");
  });

  it("BUIDL: an active transfer check program", () => {
    expect(labels(parseMintAccount(acc(BUIDL)))).toContain("Every transfer runs the issuer's check program");
  });
});

describe("compare with baseline", () => {
  const base = parseMintAccount(acc(PYUSD));

  it("identical powers are unchanged", () => {
    expect(compareToBaseline({ ...base }, base, "2026-12-14")).toEqual({ status: "unchanged", since: "2026-12-14" });
  });

  it("a new freeze authority and a switched-on fee are both reported", () => {
    const now = { ...base, freezeAuthority: "NewAuthority1111111111111111111111111111111", transferFeeBps: 50 };
    const r = compareToBaseline(now, base, "2026-12-14");
    expect(r.status).toBe("changed");
    if (r.status !== "changed") return;
    expect(r.changes.map((c) => c.field)).toEqual(["freeze authority", "transfer fee"]);
    expect(r.changes[1]).toEqual({ field: "transfer fee", before: "0", after: "50" });
  });

  it("an asset missing from the baseline says so instead of guessing", () => {
    expect(compareToBaseline(base, undefined, "2026-12-14")).toEqual({ status: "no_baseline" });
  });
});
