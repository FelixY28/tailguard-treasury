"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { PatrolResult } from "@/lib/agent/patrol";
import { AssetTable, BriefCard, EvidenceTable, PlanTable, RunLog, SignPanel, Tiles } from "./ui";

const SAMPLE = "9DrvZvyWh1HuAoZxvYWMvkf2XCzryCpGgHqrMjyDWpmo";
const AUTO_MINUTES = 5;
type HistoryItem = { at: string; mode: string; status: string; headline: string };
const HISTORY_KEY = "tailguard:history";
const subscribe = (cb: () => void) => { window.addEventListener("tailguard-history", cb); window.addEventListener("storage", cb); return () => { window.removeEventListener("tailguard-history", cb); window.removeEventListener("storage", cb); }; };

export default function Home() {
  const [mode, setMode] = useState<"live" | "simulated">("simulated");
  const [address, setAddress] = useState(SAMPLE);
  const [result, setResult] = useState<PatrolResult | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [auto, setAuto] = useState(false);
  const historyRaw = useSyncExternalStore(subscribe, () => localStorage.getItem(HISTORY_KEY) ?? "[]", () => "[]");
  const history = useMemo<HistoryItem[]>(() => { try { return JSON.parse(historyRaw); } catch { return []; } }, [historyRaw]);
  const [signSymbol, setSignSymbol] = useState("USDG");
  const busy = useRef(false);

  const run = useCallback(async (m: "live" | "simulated") => {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    const key = `tailguard:last:${address}`;
    let previous = null;
    try { previous = m === "live" ? JSON.parse(localStorage.getItem(key) ?? "null") : null; } catch { /* ignore */ }
    try {
      const res = await fetch("/api/patrol", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode: m, address, previous }) });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error ?? "Patrol failed");
      const r = j as PatrolResult;
      setResult(r);
      if (m === "live") localStorage.setItem(key, JSON.stringify(r.snapshot));
      let prev: HistoryItem[] = [];
      try { prev = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "[]"); } catch { /* ignore */ }
      localStorage.setItem(HISTORY_KEY, JSON.stringify([{ at: r.finishedAt, mode: m, status: r.brief.status, headline: r.brief.headline }, ...prev].slice(0, 12)));
      window.dispatchEvent(new Event("tailguard-history"));
      document.title = r.brief.status === "act" ? "⚠ ACT · Tailguard Treasury" : "Tailguard Treasury";
    } catch (e) {
      setError(e instanceof Error ? e.message : "Patrol failed");
    }
    setLoading(false);
    busy.current = false;
  }, [address]);

  // Autonomous patrol while the page is open: the agent re-runs on a timer and the history records each run.
  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => run("live"), AUTO_MINUTES * 60_000);
    return () => clearInterval(t);
  }, [auto, run]);

  const sim = result?.mode === "simulated" ? result.scenario : null;

  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8 flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm font-semibold text-violet-700">Tailguard Treasury · patrol agent</p>
        <h1 className="text-3xl font-semibold">Could this treasury get its cash back today?</h1>
        <p className="text-zinc-600 dark:text-zinc-400 max-w-3xl">
          An AI agent checks a Solana treasury&apos;s stablecoins and tokenized T-bills: how much can be sold for USDC within policy, what changed since the last run, and why. Code computes every number; the agent explains and proposes; a person signs.
        </p>
      </header>

      <section className="flex flex-col gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 p-4">
        <div role="radiogroup" aria-label="Data" className="flex flex-wrap gap-2">
          {([["live", "Live wallet"], ["simulated", "Stress test (simulated)"]] as const).map(([v, label]) => (
            <button key={v} role="radio" aria-checked={mode === v} onClick={() => setMode(v)}
              className={`rounded-full px-4 py-1.5 text-sm font-semibold border ${mode === v ? (v === "simulated" ? "bg-amber-400 border-amber-500 text-black" : "bg-blue-700 border-blue-700 text-white") : "border-zinc-300 dark:border-zinc-700"}`}>
              {label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-end gap-2">
          {mode === "live" ? (
            <label className="flex flex-col gap-1 text-sm">
              Treasury wallet (Solana)
              <input value={address} onChange={(e) => setAddress(e.target.value.trim())} className="h-11 w-[440px] max-w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-transparent px-3 font-mono text-sm" />
            </label>
          ) : (
            <p className="text-sm max-w-xl">Replays a real wallet snapshot with a hypothetical USDG liquidity drain applied. Every changed number is listed and labelled.</p>
          )}
          <button disabled={loading} onClick={() => run(mode)} className="h-11 rounded-md bg-violet-700 px-5 text-sm font-semibold text-white disabled:opacity-60">
            {loading ? "Agent is patrolling…" : "Run patrol now"}
          </button>
          {mode === "live" && (
            <label className="flex items-center gap-2 text-sm h-11">
              <input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
              Patrol every {AUTO_MINUTES} min while this page is open
            </label>
          )}
        </div>
        {error && <p role="alert" className="text-red-700">{error}</p>}
      </section>

      {sim && (
        <section className="rounded-xl border-2 border-amber-400 bg-amber-50 dark:bg-amber-950 p-4 text-sm">
          <p className="font-bold text-amber-900 dark:text-amber-200">SIMULATED DATA · {sim.title}</p>
          <p className="mt-1">{sim.disclaimer} Base snapshot recorded {sim.baseRecordedAt.slice(0, 16).replace("T", " ")} UTC from live APIs.</p>
          <ul className="mt-2 list-disc pl-5">
            {sim.changes.map((c, i) => <li key={i}>{c.text}</li>)}
          </ul>
        </section>
      )}

      {result && (
        <>
          <BriefCard r={result} />
          <Tiles scan={result.scan} />
          <RunLog r={result} />
          <PlanTable r={result} onSign={(s) => { setSignSymbol(s); document.getElementById("sign")?.scrollIntoView({ behavior: "smooth" }); }} />
        </>
      )}

      <SignPanel symbol={signSymbol} setSymbol={setSignSymbol} />

      {result && (
        <>
          <AssetTable scan={result.scan} />
          <EvidenceTable evidence={result.scan.evidence} />
        </>
      )}

      {history.length > 0 && (
        <section>
          <h2 className="text-lg font-semibold mb-2">Patrol history (this browser)</h2>
          <ul className="text-sm flex flex-col gap-1">
            {history.map((h, i) => (
              <li key={i} className="flex flex-wrap gap-2">
                <span className="font-mono text-xs text-zinc-500">{h.at.slice(0, 19).replace("T", " ")}</span>
                <span className={`text-xs font-bold ${h.status === "act" ? "text-red-700" : h.status === "watch" ? "text-amber-700" : "text-green-700"}`}>{h.status.toUpperCase()}</span>
                {h.mode === "simulated" && <span className="text-xs rounded bg-amber-200 px-1 text-amber-900">SIMULATED</span>}
                <span>{h.headline}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="text-xs text-zinc-500 flex flex-wrap justify-between gap-2 border-t border-zinc-200 dark:border-zinc-800 pt-3">
        <span>
          Market and pool data <a className="underline" href="https://www.coingecko.com/en/api/">Powered by CoinGecko API</a> · quotes and swaps by Jupiter · balances and issuer controls from Solana RPC · agent model by DeepSeek
        </span>
        <span>For information only. Not investment advice.</span>
      </footer>
    </main>
  );
}
