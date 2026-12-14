// What the issuer can do to a holder's tokens, read from the mint account on Solana.
// Pure module (no imports) so tests and the baseline script can load it directly.

export type MintPowers = {
  program: "token" | "token2022";
  mintAuthority: string | null;
  freezeAuthority: string | null;
  permanentDelegate: string | null;
  transferFeeBps: number | null;
  transferFeeAuthority: string | null;
  transferHookProgram: string | null;
  transferHookAuthority: string | null;
  pausableAuthority: string | null;
  paused: boolean;
  newAccountsFrozen: boolean;
};

const TOKEN_2022 = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

type Ext = { extension: string; state: Record<string, unknown> };
type RawAccount = { owner: string; data: { parsed: { info: { mintAuthority: string | null; freezeAuthority: string | null; extensions?: Ext[] } } } };

export function parseMintAccount(acc: RawAccount): MintPowers {
  const info = acc.data.parsed.info;
  const ext = new Map((info.extensions ?? []).map((e) => [e.extension, e.state]));
  const fee = ext.get("transferFeeConfig") as { newerTransferFee?: { transferFeeBasisPoints?: number }; transferFeeConfigAuthority?: string | null } | undefined;
  const hook = ext.get("transferHook") as { authority?: string | null; programId?: string | null } | undefined;
  const pause = ext.get("pausableConfig") as { authority?: string | null; paused?: boolean } | undefined;
  const das = ext.get("defaultAccountState") as { accountState?: string } | undefined;
  return {
    program: acc.owner === TOKEN_2022 ? "token2022" : "token",
    mintAuthority: info.mintAuthority ?? null,
    freezeAuthority: info.freezeAuthority ?? null,
    permanentDelegate: ((ext.get("permanentDelegate") as { delegate?: string | null } | undefined)?.delegate) ?? null,
    transferFeeBps: fee?.newerTransferFee?.transferFeeBasisPoints ?? null,
    transferFeeAuthority: fee?.transferFeeConfigAuthority ?? null,
    transferHookProgram: hook?.programId ?? null,
    transferHookAuthority: hook?.authority ?? null,
    pausableAuthority: pause?.authority ?? null,
    paused: pause?.paused === true,
    newAccountsFrozen: das?.accountState === "frozen",
  };
}

export type Power = { label: string; level: "high" | "medium" | "info" };

// Plain-language list, most serious first.
export function describePowers(p: MintPowers): Power[] {
  const out: Power[] = [];
  if (p.permanentDelegate) out.push({ label: "Can move or burn tokens from any wallet", level: "high" });
  if (p.paused) out.push({ label: "Transfers are paused now", level: "high" });
  else if (p.pausableAuthority) out.push({ label: "Can pause all transfers", level: "medium" });
  if (p.freezeAuthority) out.push({ label: "Can freeze a wallet's tokens", level: "medium" });
  if (p.transferHookProgram) out.push({ label: "Every transfer runs the issuer's check program", level: "medium" });
  else if (p.transferHookAuthority) out.push({ label: "Can switch on a transfer check program", level: "info" });
  if (p.transferFeeBps) out.push({ label: `Transfer fee ${(p.transferFeeBps / 100).toFixed(2)}%`, level: "high" });
  else if (p.transferFeeAuthority) out.push({ label: "Can switch on a transfer fee", level: "info" });
  if (p.newAccountsFrozen) out.push({ label: "New holders start frozen (allowlist)", level: "info" });
  if (p.mintAuthority) out.push({ label: "Can mint new supply", level: "info" });
  return out;
}

const FIELD_LABEL: Record<keyof MintPowers, string> = {
  program: "token program",
  mintAuthority: "mint authority",
  freezeAuthority: "freeze authority",
  permanentDelegate: "permanent delegate",
  transferFeeBps: "transfer fee",
  transferFeeAuthority: "transfer fee authority",
  transferHookProgram: "transfer check program",
  transferHookAuthority: "transfer check authority",
  pausableAuthority: "pause authority",
  paused: "paused",
  newAccountsFrozen: "new accounts frozen",
};

export type PowerChange = { field: string; before: string; after: string };
export type BaselineCheck =
  | { status: "unchanged"; since: string }
  | { status: "changed"; since: string; changes: PowerChange[] }
  | { status: "no_baseline" };

const show = (v: unknown) => (v === null || v === undefined ? "none" : String(v));

export function compareToBaseline(now: MintPowers, base: MintPowers | undefined, recordedAt: string): BaselineCheck {
  if (!base) return { status: "no_baseline" };
  const changes: PowerChange[] = [];
  for (const k of Object.keys(FIELD_LABEL) as (keyof MintPowers)[]) {
    if (show(now[k]) !== show(base[k])) changes.push({ field: FIELD_LABEL[k], before: show(base[k]), after: show(now[k]) });
  }
  return changes.length ? { status: "changed", since: recordedAt, changes } : { status: "unchanged", since: recordedAt };
}
