"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import type { PatrolResult } from "@/lib/agent/patrol";
import type { ScanResult } from "@/lib/exit/scan";
import type { BaselineCheck } from "@/lib/exit/powers";
import type { Evidence } from "@/lib/evidence";

export const usd = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : n >= 10 ? `$${n.toFixed(0)}` : `$${n.toFixed(2)}`;
export const pct = (bps: number) => `${(bps / 100).toFixed(2)}%`;

const WalletMultiButton = dynamic(() => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton), { ssr: false });

// Details live in a collapsed <details id="details">; open it before following an in-page link into it.
export const openDetails = () => {
  const d = document.getElementById("details") as HTMLDetailsElement | null;
  if (d) d.open = true;
};

export function Ev({ ids }: { ids: string[] }) {
  if (!ids.length) return null;
  return (
    <span className="ml-1 whitespace-nowrap align-super text-[10px] leading-none">
      {ids.map((id) => (
        <a key={id} href={`#ev-${id}`} onClick={openDetails} title="Show the source of this number" className="mr-0.5 font-mono text-zinc-400 hover:text-violet-700 hover:underline">
          {id}
        </a>
      ))}
    </span>
  );
}

const STATUS = {
  all_clear: { label: "ALL CLEAR", cls: "bg-green-700 text-white" },
  watch: { label: "WATCH", cls: "bg-amber-500 text-black" },
  act: { label: "ACT", cls: "bg-red-700 text-white" },
} as const;

export function BriefCard({ r, children }: { r: PatrolResult; children?: React.ReactNode }) {
  const [showBlocked, setShowBlocked] = useState(false);
  const b = r.brief;
  const s = STATUS[b.status];
  const secs = (Date.parse(r.finishedAt) - Date.parse(r.startedAt)) / 1000;
  return (
    <section className="rounded-xl border-2 border-zinc-300 dark:border-zinc-700 p-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className={`rounded-md px-2.5 py-1 text-sm font-bold tracking-wide ${s.cls}`}>{s.label}</span>
        <h2 className="text-lg font-semibold flex-1 min-w-[260px]">{b.headline}</h2>
      </div>
      {children}
      {b.findings.length > 0 && (
        <div>
          <h3 className="text-xs font-semibold uppercase text-zinc-500 mb-1">Why</h3>
          <ul className="flex flex-col gap-1.5 list-disc pl-5">
            {b.findings.map((f, i) => (
              <li key={i}>{f.text}<Ev ids={f.evidence_ids} /></li>
            ))}
          </ul>
        </div>
      )}
      <div className="text-xs text-zinc-500 flex flex-wrap gap-x-4 gap-y-1 border-t border-zinc-200 dark:border-zinc-800 pt-2">
        <span>
          {b.source === "agent" ? `The agent made ${r.run.length} checks in ${secs.toFixed(0)} s and wrote this.` : "Agent did not finish; rule-based findings shown."} Every number was checked against its source.{" "}
          <a href="#run-log" onClick={openDetails} className="underline hover:text-violet-700">See how</a>
        </span>
        {b.blocked.length > 0 ? (
          <button className="underline text-red-700" onClick={() => setShowBlocked((x) => !x)}>
            Validator blocked {b.blocked.length} item{b.blocked.length > 1 ? "s" : ""} {showBlocked ? "▲" : "▼"}
          </button>
        ) : (
          <span className="text-green-700">Validator blocked 0 items</span>
        )}
      </div>
      {showBlocked && (
        <ul className="text-xs flex flex-col gap-1 rounded bg-red-50 dark:bg-red-950 p-2">
          {b.blocked.map((x, i) => (
            <li key={i}>
              <s className="text-zinc-500">{x.text}</s> <strong className="text-red-700">→ {x.problems.join("; ")}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function RunLog({ r }: { r: PatrolResult }) {
  const secs = (Date.parse(r.finishedAt) - Date.parse(r.startedAt)) / 1000;
  return (
    <section id="run-log" className="scroll-mt-6">
      <h2 className="text-lg font-semibold mb-1">How the agent worked</h2>
      <p className="text-xs text-zinc-500 mb-2">
        The agent chose these tool calls itself. {r.run.length} steps · {secs.toFixed(1)} s · {r.tokens.prompt + r.tokens.completion} tokens · started {r.startedAt.slice(11, 19)} UTC
      </p>
      <ol className="flex flex-col gap-1 text-sm">
        {r.run.map((s) => (
          <li key={s.n} className="flex flex-wrap items-baseline gap-2 rounded border border-zinc-200 dark:border-zinc-800 px-3 py-1.5">
            <span className="font-mono text-xs text-zinc-500 w-5">{s.n}</span>
            <code className="font-semibold">{s.tool}</code>
            {s.args && <code className="text-xs text-zinc-500">{s.args}</code>}
            <span className="text-zinc-600 dark:text-zinc-400">→ {s.note}</span>
            <Ev ids={s.evidence.length > 6 ? [...s.evidence.slice(0, 3), "…", s.evidence[s.evidence.length - 1]].filter((x) => x !== "…") : s.evidence} />
            {s.evidence.length > 6 && <span className="text-xs text-zinc-500">({s.evidence.length} rows)</span>}
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Tiles({ scan }: { scan: ScanResult }) {
  const t = scan.totals;
  return (
    <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <Tile label="Cash-like assets" value={usd(t.valueUsd)} note={`${scan.rows.length} assets`} ev={t.evidence} />
      <Tile label="Exitable now within policy" value={usd(t.exitableNowUsd)} note={`${((t.exitableNowUsd / t.valueUsd) * 100).toFixed(1)}% · one trade per asset, cost ≤ ${pct(scan.policy.maxExitCostBps)}`} tone="good" ev={t.evidence} />
      <Tile label="Needs a plan" value={usd(t.needsPlanUsd)} note="Over the cost limit or no DEX route" tone={t.needsPlanUsd > 1 ? "bad" : undefined} ev={t.evidence} />
    </section>
  );
}

function Tile({ label, value, note, tone, ev }: { label: string; value: string; note: string; tone?: "good" | "bad"; ev: string }) {
  const color = tone === "good" ? "text-green-700" : tone === "bad" ? "text-red-700" : "";
  return (
    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4">
      <div className="text-sm text-zinc-600 dark:text-zinc-400">{label}</div>
      <div className={`font-mono text-2xl font-semibold mt-1 ${color}`}>{value}</div>
      <div className="text-xs text-zinc-500 mt-1">{note}<Ev ids={[ev]} /></div>
    </div>
  );
}

// "What to do": the agent's proposed actions, then the code-computed step that is ready to sign.
// If the agent wrote no actions (rules fallback), the code plan steps are listed instead.
export function WhatToDo({ r, onSign }: { r: PatrolResult; onSign: (symbol: string) => void }) {
  const steps = r.plan?.steps ?? [];
  const actions = r.brief.actions;
  if (actions.length === 0 && steps.length === 0) return null;
  const signable = steps.filter((s) => s.signable);
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">What to do</h2>
      <p className="text-xs text-zinc-500">The agent proposes. The amounts come from code. You approve and sign.</p>
      <ol className="flex flex-col gap-1.5 list-decimal pl-5">
        {actions.length > 0
          ? actions.map((a, i) => <li key={i}>{a.text}<Ev ids={a.evidence_ids} /></li>)
          : steps.map((s, i) => <li key={i}>{s.text}<Ev ids={s.evidence} /></li>)}
      </ol>
      {signable.map((s, i) => (
        <div key={i} className="flex flex-wrap items-center gap-3 rounded-lg border border-violet-300 dark:border-violet-800 bg-violet-50 dark:bg-violet-950 px-3 py-2">
          <span className="flex-1 min-w-[260px] text-sm">
            <strong>Ready to sign now:</strong> {s.text}
            {s.estCostUsd != null && <span className="text-zinc-500"> Est. cost {usd(s.estCostUsd)}.</span>}
            <Ev ids={s.evidence} />
          </span>
          <button onClick={() => onSign(s.symbol)} className="rounded-md bg-violet-700 px-3 py-1.5 text-sm font-semibold text-white">
            Sign a test slice
          </button>
        </div>
      ))}
    </section>
  );
}

const b64ToBytes = (b64: string) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const bytesToB64 = (bytes: Uint8Array) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));

type Draft = { transaction: string; summary: { sell: string; receiveAtLeastUsdc: number; expectedUsdc: number; priceImpactPct: number; slippagePct: number; route: string } };

export function SignPanel({ symbol, setSymbol }: { symbol: string; setSymbol: (s: string) => void }) {
  const { publicKey, signTransaction, connected } = useWallet();
  const [amount, setAmount] = useState("1");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [msg, setMsg] = useState("");
  const [sig, setSig] = useState<{ signature: string; explorer: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function makeDraft() {
    setBusy(true); setMsg(""); setDraft(null); setSig(null);
    const res = await fetch("/api/swap/draft", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ owner: publicKey?.toBase58(), symbol, amount: Number(amount) }) });
    const j = await res.json();
    setBusy(false);
    if (!res.ok) setMsg(j.error); else setDraft(j);
  }
  async function signAndSend() {
    if (!draft || !signTransaction) return;
    setBusy(true); setMsg("");
    try {
      const tx = VersionedTransaction.deserialize(b64ToBytes(draft.transaction));
      const signed = await signTransaction(tx);
      const res = await fetch("/api/swap/send", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ signedTransaction: bytesToB64(signed.serialize()) }) });
      const j = await res.json();
      if (!res.ok) setMsg(j.error); else { setSig(j); setDraft(null); }
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Signing was cancelled.");
    }
    setBusy(false);
  }

  return (
    <section id="sign" className="rounded-xl border border-violet-300 dark:border-violet-800 p-4 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Approve and sign</h2>
        <WalletMultiButton />
      </div>
      <p className="text-xs text-zinc-500">
        The agent only drafts. A person reviews the swap and signs it in their own wallet. For this demo the swap runs from the connected wallet and is capped at about $25; in production the treasury multisig would sign the full plan step.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-sm">
          Sell
          <select value={symbol} onChange={(e) => setSymbol(e.target.value)} className="h-10 rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-2">
            {["USDG", "PYUSD", "USDT", "USDS", "USDe", "USDY", "JupUSD"].map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Amount
          <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className="h-10 w-28 rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-2 font-mono" />
        </label>
        <span className="text-sm pb-2">→ USDC via Jupiter</span>
        <button disabled={!connected || busy} onClick={makeDraft} className="h-10 rounded-md border border-violet-700 px-4 text-sm font-semibold text-violet-700 disabled:opacity-50">
          Draft swap
        </button>
      </div>
      {!connected && <p className="text-sm text-zinc-500">Connect a wallet to draft a swap.</p>}
      {draft && (
        <div className="rounded bg-zinc-50 dark:bg-zinc-900 p-3 text-sm flex flex-col gap-1">
          <div>Sell <strong>{draft.summary.sell}</strong> · expect {draft.summary.expectedUsdc.toFixed(4)} USDC · at least {draft.summary.receiveAtLeastUsdc.toFixed(4)} USDC</div>
          <div className="text-xs text-zinc-500">Price impact {draft.summary.priceImpactPct.toFixed(3)}% · slippage limit {draft.summary.slippagePct}% · route {draft.summary.route}</div>
          <button disabled={busy} onClick={signAndSend} className="mt-1 self-start rounded-md bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Review and sign in wallet
          </button>
        </div>
      )}
      {sig && (
        <p className="text-sm text-green-700">
          Sent. Signature <a className="underline font-mono" href={sig.explorer} target="_blank" rel="noreferrer">{sig.signature.slice(0, 16)}…</a>
        </p>
      )}
      {msg && <p role="alert" className="text-sm text-red-700">{msg}</p>}
    </section>
  );
}

function ChangeBadge({ check }: { check: BaselineCheck }) {
  const day = (iso: string) => iso.slice(0, 10);
  if (check.status === "no_baseline") return <span className="text-xs text-zinc-500">No earlier record to compare</span>;
  if (check.status === "unchanged") return <span className="text-xs rounded bg-green-50 dark:bg-green-950 text-green-800 dark:text-green-300 px-1.5 py-0.5">Unchanged since {day(check.since)}</span>;
  return (
    <div className="text-xs rounded bg-red-50 text-red-800 px-1.5 py-0.5">
      <strong>Changed since {day(check.since)}:</strong> {check.changes.map((c) => `${c.field} ${c.before.slice(0, 8)} → ${c.after.slice(0, 8)}`).join("; ")}
    </div>
  );
}

export function AssetTable({ scan }: { scan: ScanResult }) {
  return (
    <section>
      <h2 className="text-lg font-semibold mb-2">Assets</h2>
      <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="w-full min-w-[1000px] text-sm">
          <thead className="bg-zinc-50 dark:bg-zinc-900 text-left text-xs text-zinc-600 dark:text-zinc-400">
            <tr>
              <th className="p-3">Asset</th>
              <th className="p-3">Value · price</th>
              <th className="p-3">Sell all in one trade</th>
              <th className="p-3">Exitable within policy</th>
              <th className="p-3">Issuer redemption</th>
              <th className="p-3">What the issuer can do (on-chain)</th>
            </tr>
          </thead>
          <tbody>
            {scan.rows.map((r) => {
              const over = r.dex.fullImpactBps != null && r.dex.fullImpactBps > scan.policy.maxExitCostBps;
              return (
                <tr key={r.symbol} className="border-t border-zinc-200 dark:border-zinc-800 align-top">
                  <th scope="row" className="p-3 text-left">
                    <div className="font-semibold">{r.symbol}</div>
                    <div className="text-xs font-normal text-zinc-500">{r.name}</div>
                  </th>
                  <td className="p-3 font-mono">
                    {usd(r.valueUsd)}
                    <div className="text-xs text-zinc-500">
                      {Math.round(r.amount).toLocaleString("en-US")} @ {r.priceUsd != null ? `$${r.priceUsd.toFixed(4)}` : "no price"}
                      {r.priceSource === "par" && <span> (no market price this run; counted 1:1 as the exit currency)</span>}
                      {r.priceSource === "missing" && <span className="text-amber-700"> · not counted in totals</span>}
                      {r.depegBps != null && r.depegBps >= scan.policy.depegWatchBps && <span className="text-red-700"> · {pct(r.depegBps)} off peg</span>}
                      <Ev ids={[r.holdingEvidence, r.priceEvidence]} />
                    </div>
                  </td>
                  <td className={`p-3 font-mono ${over ? "text-red-700 font-semibold" : ""}`}>
                    {r.dex.status === "base" ? "Already USDC" : r.dex.status === "no_route" ? "No DEX route" : `cost ${pct(r.dex.fullImpactBps!)}`}
                    <Ev ids={r.dex.evidence.slice(0, 1)} />
                  </td>
                  <td className="p-3 font-mono">
                    {usd(r.dex.exitableUsd)} · {r.valueUsd ? ((r.dex.exitableUsd / r.valueUsd) * 100).toFixed(0) : 0}%
                    <Ev ids={[r.computedEvidence]} />
                    {r.dex.evidence.length > 1 && <div className="text-xs text-zinc-500">searched with {r.dex.evidence.length - 1} more quotes</div>}
                  </td>
                  <td className="p-3">
                    {r.issuer.who}
                    <div className="text-xs text-zinc-500">{r.issuer.verified ? r.issuer.time : "Terms not yet verified"}</div>
                  </td>
                  <td className="p-3">
                    {r.powers ? (
                      <>
                        <ChangeBadge check={r.powers.check} />
                        <ul className="mt-1 flex flex-col gap-0.5">
                          {r.powers.list.map((p) => (
                            <li key={p.label} className={p.level === "high" ? "font-semibold text-red-700" : p.level === "medium" ? "" : "text-zinc-500"}>{p.label}</li>
                          ))}
                          {r.powers.list.length === 0 && <li className="text-zinc-500">No issuer controls found</li>}
                        </ul>
                        <div className="text-xs text-zinc-500 mt-1">
                          Solana mint account<Ev ids={[r.powers.evidenceId]} />
                          {r.flags?.top10Pct != null && <> · top 10 holders own {r.flags.top10Pct.toFixed(0)}%<Ev ids={[r.flags.evidenceId]} /></>}
                        </div>
                      </>
                    ) : "Not available"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function EvidenceTable({ evidence }: { evidence: Evidence[] }) {
  return (
    <section>
      <h2 className="text-lg font-semibold mb-1">Evidence ({evidence.length} rows)</h2>
      <p className="text-xs text-zinc-500 mb-2">Every external call and every number the code derives from them. Keys are never logged.</p>
      <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800 max-h-[520px] overflow-y-auto">
        <table className="w-full min-w-[960px] text-xs">
          <thead className="sticky top-0 bg-zinc-50 dark:bg-zinc-900 text-left text-zinc-600 dark:text-zinc-400">
            <tr>
              <th className="p-2">ID</th>
              <th className="p-2">Source</th>
              <th className="p-2">Call</th>
              <th className="p-2">Input</th>
              <th className="p-2">Key values</th>
              <th className="p-2">Time (UTC)</th>
            </tr>
          </thead>
          <tbody>
            {evidence.map((e) => (
              <tr key={e.id} id={`ev-${e.id}`} className="border-t border-zinc-200 dark:border-zinc-800 align-top scroll-mt-20">
                <th scope="row" className="p-2 text-left font-mono">{e.id}</th>
                <td className="p-2">
                  {e.source === "coingecko" ? "CoinGecko" : e.source === "jupiter" ? "Jupiter" : e.source === "solana" ? "Solana RPC" : "Computed"}
                  {e.simulated && <span className="ml-1 rounded bg-amber-200 px-1 text-[10px] font-bold text-amber-900">SIMULATED</span>}
                </td>
                <td className="p-2 font-mono">{e.endpoint}</td>
                <td className="p-2">{Object.entries(e.params).map(([k, v]) => `${k}: ${v.length > 24 ? v.slice(0, 6) + "…" + v.slice(-4) : v}`).join(" · ")}</td>
                <td className="p-2 font-mono break-all">{Object.entries(e.summary).map(([k, v]) => `${k}=${v}`).join(" · ")}</td>
                <td className="p-2 font-mono">{e.fetchedAt.slice(11, 19)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
