"use client";

import { useState } from "react";
import type { ScanResult } from "@/lib/exit/scan";
import type { BaselineCheck } from "@/lib/exit/powers";

const usd = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${n.toFixed(0)}`;
const pct = (bps: number) => `${(bps / 100).toFixed(3)}%`;
const SAMPLE = "9DrvZvyWh1HuAoZxvYWMvkf2XCzryCpGgHqrMjyDWpmo";

export default function Home() {
  const [address, setAddress] = useState(SAMPLE);
  const [data, setData] = useState<ScanResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function run(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setData(null);
    const res = await fetch(`/api/scan?address=${encodeURIComponent(address)}`);
    const j = await res.json();
    setLoading(false);
    if (!res.ok) setError(j.error ?? "Scan failed");
    else setData(j);
  }

  const t = data?.totals;
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8 flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold">How much of this treasury can exit today?</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Step 1 build · live data · route checked: sell on DEX in one trade. Lending withdrawal not checked yet.
        </p>
      </header>

      <form onSubmit={run} className="flex flex-wrap gap-2 items-end">
        <label className="flex flex-col gap-1 text-sm">
          Solana address
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="h-11 w-[440px] max-w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 font-mono text-sm"
          />
        </label>
        <button disabled={loading} className="h-11 rounded-md bg-blue-700 px-5 text-sm font-semibold text-white disabled:opacity-60">
          {loading ? "Scanning… (about 30 s)" : "Scan"}
        </button>
      </form>
      {error && <p role="alert" className="text-red-700">{error}</p>}

      {data && t && (
        <>
          <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Tile label="Cash-like assets" value={usd(t.valueUsd)} note={`${data.rows.length} assets · policy max exit cost ${pct(data.policy.maxExitCostBps)}`} />
            <Tile label="Exitable now, one trade per asset" value={usd(t.exitableNowUsd)} note={`${((t.exitableNowUsd / t.valueUsd) * 100).toFixed(1)}% of total`} tone="good" />
            <Tile label="Needs a plan" value={usd(t.needsPlanUsd)} note="Over the cost limit or no DEX route" tone={t.needsPlanUsd > 0 ? "warn" : undefined} />
          </section>

          <section className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-zinc-50 dark:bg-zinc-900 text-left text-xs text-zinc-600 dark:text-zinc-400">
                <tr>
                  <th className="p-3">Asset</th>
                  <th className="p-3">Value</th>
                  <th className="p-3">Sell all in one trade</th>
                  <th className="p-3">Exitable within policy</th>
                  <th className="p-3">Issuer redemption</th>
                  <th className="p-3">What the issuer can do (on-chain)</th>
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.symbol} className="border-t border-zinc-200 dark:border-zinc-800 align-top">
                    <th scope="row" className="p-3 text-left">
                      <div className="font-semibold">{r.symbol}</div>
                      <div className="text-xs font-normal text-zinc-500">{r.name}</div>
                    </th>
                    <td className="p-3 font-mono">
                      {usd(r.valueUsd)}
                      <div className="text-xs text-zinc-500">
                        {Math.round(r.amount).toLocaleString("en-US")} [{r.holdingEvidence}][{r.priceEvidence}]
                      </div>
                    </td>
                    <td className="p-3 font-mono">
                      {r.dex.status === "base" ? "Already USDC" : r.dex.status === "no_route" ? "No DEX route" : `cost ${pct(r.dex.fullImpactBps!)}`}
                      {r.dex.evidence.length > 0 && <div className="text-xs text-zinc-500">[{r.dex.evidence[0]}]</div>}
                    </td>
                    <td className="p-3 font-mono">
                      {usd(r.dex.exitableUsd)} · {r.valueUsd ? ((r.dex.exitableUsd / r.valueUsd) * 100).toFixed(0) : 0}%
                      {r.dex.evidence.length > 1 && (
                        <div className="text-xs text-zinc-500">
                          searched with {r.dex.evidence.length - 1} more quotes [{r.dex.evidence.slice(1).join("][")}]
                        </div>
                      )}
                    </td>
                    <td className="p-3">
                      {r.issuer.who}
                      <div className="text-xs text-zinc-500">
                        {r.issuer.time}
                        {!r.issuer.verified && " · unverified"}
                      </div>
                    </td>
                    <td className="p-3">
                      {r.powers ? (
                        <>
                          <ChangeBadge check={r.powers.check} />
                          <ul className="mt-1 flex flex-col gap-0.5">
                            {r.powers.list.map((p) => (
                              <li key={p.label} className={p.level === "high" ? "font-semibold text-red-700" : p.level === "medium" ? "" : "text-zinc-500"}>
                                {p.label}
                              </li>
                            ))}
                            {r.powers.list.length === 0 && <li className="text-zinc-500">No issuer controls found</li>}
                          </ul>
                          <div className="text-xs text-zinc-500 mt-1">
                            Solana mint account [{r.powers.evidenceId}]
                            {r.flags?.top10Pct != null && <> · top 10 holders own {r.flags.top10Pct.toFixed(0)}% [{r.flags.evidenceId}]</>}
                          </div>
                        </>
                      ) : (
                        "Not available"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
          {data.ignoredSmall > 0 && (
            <p className="text-xs text-zinc-500">
              {data.ignoredSmall} cash-like positions under $1,000 not shown. Other tokens in the wallet are out of scope.
            </p>
          )}

          <section>
            <h2 className="text-lg font-semibold mb-2">Evidence ({data.evidence.length} calls)</h2>
            <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
              <table className="w-full min-w-[900px] text-xs">
                <thead className="bg-zinc-50 dark:bg-zinc-900 text-left text-zinc-600 dark:text-zinc-400">
                  <tr>
                    <th className="p-2">ID</th>
                    <th className="p-2">Source</th>
                    <th className="p-2">Call</th>
                    <th className="p-2">Input</th>
                    <th className="p-2">Key values</th>
                    <th className="p-2">Fetched (UTC)</th>
                  </tr>
                </thead>
                <tbody>
                  {data.evidence.map((e) => (
                    <tr key={e.id} className="border-t border-zinc-200 dark:border-zinc-800 align-top">
                      <th scope="row" className="p-2 text-left font-mono">{e.id}</th>
                      <td className="p-2">{e.source}</td>
                      <td className="p-2 font-mono">{e.endpoint}</td>
                      <td className="p-2">
                        {Object.entries(e.params)
                          .map(([k, v]) => `${k}: ${v.length > 16 ? v.slice(0, 4) + "…" + v.slice(-3) : v}`)
                          .join(" · ")}
                      </td>
                      <td className="p-2 font-mono">{Object.entries(e.summary).map(([k, v]) => `${k}=${v}`).join(" · ")}</td>
                      <td className="p-2 font-mono">{e.fetchedAt.slice(11, 19)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      <footer className="text-xs text-zinc-500 flex flex-wrap justify-between gap-2 border-t border-zinc-200 dark:border-zinc-800 pt-3">
        <span>
          Market data <a className="underline" href="https://www.coingecko.com/en/api/">Powered by CoinGecko API</a> · quotes by Jupiter ·
          balances from Solana RPC
        </span>
        <span>For information only. Not investment advice.</span>
      </footer>
    </main>
  );
}

function Tile({ label, value, note, tone }: { label: string; value: string; note: string; tone?: "good" | "warn" }) {
  const color = tone === "good" ? "text-green-700" : tone === "warn" ? "text-amber-700" : "";
  return (
    <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4">
      <div className="text-sm text-zinc-600 dark:text-zinc-400">{label}</div>
      <div className={`font-mono text-2xl font-semibold mt-1 ${color}`}>{value}</div>
      <div className="text-xs text-zinc-500 mt-1">{note}</div>
    </div>
  );
}

function ChangeBadge({ check }: { check: BaselineCheck }) {
  const day = (iso: string) => iso.slice(0, 10);
  if (check.status === "no_baseline") return <span className="text-xs text-zinc-500">No earlier record to compare</span>;
  if (check.status === "unchanged")
    return <span className="text-xs rounded bg-green-50 text-green-800 px-1.5 py-0.5">Unchanged since {day(check.since)}</span>;
  return (
    <div className="text-xs rounded bg-red-50 text-red-800 px-1.5 py-0.5">
      <strong>Changed since {day(check.since)}:</strong>{" "}
      {check.changes.map((c) => `${c.field} ${c.before.slice(0, 8)} → ${c.after.slice(0, 8)}`).join("; ")}
    </div>
  );
}
