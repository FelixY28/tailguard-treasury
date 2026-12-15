"use client";
import type React from "react";

import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight, ChevronDown, Search, X } from "lucide-react";
import type { PatrolResult } from "@/lib/agent/patrol";
import type { Evidence } from "@/lib/evidence";
import css from "./proof.module.css";
import historicalLive from "@/docs/submission/agent-eval-live.json";
import historicalStress from "@/docs/submission/agent-eval-simulated.json";

const names = {
  coingecko: "CoinGecko", solana: "Solana", jupiter: "Jupiter", computed: "Tailguard",
};
const tools: Record<string, string> = {
  scan_treasury: "Check balances, prices and exit limits",
  compare_with_previous_run: "Compare with the last snapshot",
  check_liquidity_pools: "Inspect trading pools",
  quote_exit: "Test another sale size",
  build_exit_plan: "Calculate exit options",
  submit_brief: "Submit findings for validation",
};
const fieldLabels: Record<string, string> = {
  held_usdc: "Spendable balance", quoted_usdc: "From eligible sales", total_usdc: "Payment capacity",
  without_usdg_usdc: "Capacity excluding USDG", remaining_mark_usd: "Residual after exclusions",
  incomplete_assets: "Incomplete data", token_price_usd: "Token price", usdc_price_usd: "USDC price",
  exitable_usd: "Market value within limit", exitable_now_usd: "Market value within limit",
  exitable_amount: "Tokens within limit", exitable_pct: "Share within limit", exitable_now_pct: "Share within limit",
  price_impact_pct: "Price impact", out_usdc: "Quoted output", usdc_out: "Quoted output",
  sell_all_cost_pct: "Full sale impact", sell_all_loss_usd: "Estimated impact at market value",
  max_exit_cost_pct: "Price impact limit", max_exit_cost_bps: "Limit in basis points",
  needs_plan_usd: "Residual market value", value_usd: "Market value", depeg_pct: "Distance from $1",
  depeg_watch_pct: "Watch threshold", depeg_act_pct: "Action threshold",
  min_position_usd: "Position minimum", top10_pct: "Top 10 holder share", tokenAccounts: "Token accounts",
};
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 8 });
const money = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
function stamp(iso: string) {
  return iso.slice(0, 19).replace("T", " ") + " UTC";
}
function mode(run: PatrolResult) {
  return run.mode === "live" ? "Live snapshot" : run.scenario?.changes.length === 0 ? "Simulated baseline" : "Simulated stress test";
}
function provider(e: Evidence) {
  return e.source === "jupiter" && e.simulated ? "Quote model" : names[e.source];
}
function explain(e: Evidence) {
  const path = e.endpoint, p = e.params;
  if (e.source === "jupiter" && !p.sell) return [p.asset + " quote unavailable", "No output was verified for this request."];
  if (e.source === "jupiter") return ["Sell " + p.sell.replace(/^[\d.]+(?= )/, n => number.format(Number(n))) + " for USDC", e.summary.error
    ? "No output was verified for this request." : e.simulated
    ? "The model divides the sale value by the USDC price and deducts the modeled price impact. This quote cannot be executed."
    : "The output is a quote at this size. Refresh before signing. Settlement may differ."];
  if (path.includes("getTokenAccounts")) return ["Wallet balances" + (p.program ? " (" + p.program + ")" : ""), "Token amounts held in the scanned wallet."];
  if (path.includes("getMultipleAccounts")) return ["Token permissions", "The mint accounts show the powers available to token administrators."];
  if (path.includes("token_price")) return ["Market prices", "USD per token, used to value balances. A market price alone cannot tell you what a large sale will return."];
  if (path.includes("/pools")) return [p.token + " trading pools", "Reserves and 24-hour volume for the selected pools. Pool reserves alone cannot establish how much a trade will return."];
  if (path.includes("/info")) return [p.token + " holder profile", "Holder count and share held by the largest addresses, where reported."];
  if (path.includes("treasury policy")) return ["Treasury limits", "Price impact measures the effect of sale size. The watch and action thresholds measure distance from $1."];
  if (path.includes("capacity") && p.asset === "USDC") return ["Spendable USDC", "Available USDC is counted in token units. No sale is required."];
  if (path.includes("capacity")) return [p.asset + " exit capacity", "The largest tested amount inside the impact limit, valued at market price. Quoted USDC proceeds are measured separately."];
  if (path.includes("totals")) return ["Treasury totals", "USD values use token balances and market prices. Payment capacity uses USDC held plus eligible quote outputs."];
  if (path.includes("compare")) return ["Changes since the previous snapshot", "Compare the same positions across two observations."];
  if (path.includes("plan")) return ["Exit options", "These estimates describe possible actions. They do not trigger any transfers."];
  return [path, "Values recorded during this patrol."];
}
function Fields({ e, run, inputs = false, compact = false }: { e: Evidence; run: PatrolResult; inputs?: boolean; compact?: boolean }) {
  const prices = e.endpoint.includes("token_price");
  const totals = ["value_usd","held_usdc","quoted_usdc","total_usdc","without_usdg_usdc","remaining_mark_usd","incomplete_assets"];
  const capacity = ["spendable_amount","price_usd","sell_all_cost_pct","exitable_amount","usdc_out","needs_plan_usd"];
  const keys = compact && e.endpoint.includes("totals") ? totals : compact && e.endpoint.includes("capacity") ? capacity : null;
  const fields = inputs ? { endpoint: e.endpoint, ...e.params } : e.summary;
  const rows = keys ? keys.filter(k => k in fields).map(k => [k, e.summary[k]] as const) : Object.entries(fields);
  return <dl className={css.fields}>
    {rows.map(([key, val]) => {
      const asset = prices && !inputs && run.scan.rows.find(r => r.mint.slice(0, 6) === key);
      const label = asset ? asset.symbol : key === "usdc_out" && e.params.asset === "USDC" ? "Spendable USDC" :
        fieldLabels[key] ?? key.replace(/_pct|_usd$/g, "").replaceAll("_", " ").replace(/^./, c => c.toUpperCase());
      let display = val == null ? "Unavailable" : val === "" ? "None" : String(val);
      if (typeof val === "number") {
        display = compact && Math.abs(val) >= 100 && !key.includes("price") && !key.includes("_pct") ? money.format(val) : number.format(val);
        if (prices || key.endsWith("_usd") || /_price_(before|now)$/.test(key)) display = "$" + display;
        else if (key.includes("_pct")) display += "%";
        else if (key.endsWith("_bps")) display += " bps";
        else if (key.includes("usdc") || key === "usdc_out") display += " USDC";
      }
      return <div key={key}><dt title={key}>{label}</dt><dd>{display}</dd></div>;
    })}
  </dl>;
}
function Attribution() {
  return <a className={css.credit} href="https://www.coingecko.com/en/api/" target="_blank" rel="noopener noreferrer">Powered by CoinGecko API</a>;
}
function Observed({ run }: { run: PatrolResult }) {
  return <p className={css.muted}><strong className={run.mode === "simulated" ? css.amber : undefined}>{mode(run)}</strong>
    {run.scenario ? " based on wallet data recorded " + stamp(run.scenario.baseRecordedAt) + ". Times below show when the replay ran." : " captured " + stamp(run.scan.scannedAt) + "."}</p>;
}

export function SourceDialog({ run, ids, title, description, onClose, onExplore }: {
  run: PatrolResult; ids: string[]; title: string; description?: string; onClose: () => void; onExplore: (id: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  const entries = [...new Set(ids)].map(id => run.scan.evidence.find(e => e.id === id)).filter((e): e is Evidence => !!e);
  return <dialog ref={ref} aria-labelledby="source-title" className={css.dialog} onCancel={onClose}
    onClick={ev => { if (ev.target === ev.currentTarget) onClose(); }}>
    <div className={css.shell}>
      <header className={css.heading}>
        <h2 id="source-title">{title}</h2>
        <button type="button" className={css.close} onClick={onClose} aria-label="Close source details"><X size={19} /></button>
      </header>
      <div className={css.scroll}>
        {description && <p className={css.description}>{description}</p>}
        <Observed run={run} />
        <p className={css.muted}>Amounts are rounded for display.</p>
        {entries.length === 0 && <p>No source record is available for this value.</p>}
        {entries.map(e => {
          const [name, reason] = explain(e);
          return <div key={e.id} className={css.source}>
            <h3>{name}</h3>
            <p className={css.muted}>{e.simulated && "Simulated · "}{provider(e)} at {stamp(e.fetchedAt)}</p>
            <p>{reason}</p>
            <Fields run={run} e={e} compact />
            {entries.length > 1 && <button className={css.link} type="button" onClick={() => onExplore(e.id)}>Inspect this record <ArrowRight size={14}/></button>}
          </div>;
        })}
      </div>
      <footer className={css.heading}><Attribution />{entries.length > 0 &&
        <button type="button" className={css.link} onClick={() => onExplore(entries[0].id)}>See all sources <ArrowRight size={15} /></button>}
      </footer>
    </div>
  </dialog>;
}

function Ledger({ run, focus }: { run: PatrolResult; focus: string | null }) {
  const [query, setQuery] = useState("");
  const [source, setSource] = useState("");
  const [open, setOpen] = useState(focus);
  const selected = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!focus) return;
    const frame = requestAnimationFrame(() => {
      selected.current?.focus({ preventScroll: true });
      selected.current?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [focus]);
  const matches = run.scan.evidence.filter(e => (!source || source === e.source) &&
    [explain(e)[0], provider(e), e.endpoint, e.fetchedAt, e.id, ...Object.values(e.params), ...Object.entries(e.summary).flat()].join(" ").toLowerCase().includes(query.toLowerCase().trim()));
  return <section className={css.ledger}>
    <div className={css.heading}>
      <h2>Sources <span aria-live="polite">{matches.length} of {run.scan.evidence.length}</span></h2>
      <div className={css.filters}>
        <label><Search size={15}/><input type="search" aria-label="Search sources" placeholder="Asset, value or ID" value={query} onChange={e => setQuery(e.target.value)} /></label>
        <select aria-label="Filter by source" value={source} onChange={e => setSource(e.target.value)}>
          <option value="">All sources</option>
          {Object.entries(names).map(([k, name]) => <option key={k} value={k}>{k === "jupiter" && run.mode === "simulated" ? "Quote model" : name}</option>)}
        </select>
      </div>
    </div>
    <div className={css.heading}><p className={css.muted}>Open a record to see the inputs and reported values. Summaries may be rounded.</p><Attribution /></div>
    {matches.length === 0 && <button type="button" className={css.link} onClick={() => {setQuery(""); setSource("");}}>No records found. Reset filters</button>}
    {matches.map(e => {
      const [label, reason] = explain(e);
      return <div className={css.record} key={e.id}>
        <button type="button" ref={focus === e.id ? selected : undefined} aria-expanded={open === e.id}
          className={css.row} onClick={() => setOpen(open === e.id ? null : e.id)}>
          <span>{e.id}</span><strong>{label}</strong><span>{provider(e)}</span>
          <span>{e.simulated && <b className={css.amber}>Simulated </b>}{e.fetchedAt.slice(11, 19)} UTC</span><ChevronDown size={16} />
        </button>
        {open === e.id && <div className={css.inside}>
          <div><h3>Inputs</h3><p>{stamp(e.fetchedAt)}</p><Fields run={run} e={e} inputs /></div>
          <div><h3>Recorded values</h3><p>{reason}</p><Fields run={run} e={e}/></div>
        </div>}
      </div>;
    })}
  </section>;
}

export function Proof({ run, history, focus }: { run: PatrolResult; history: PatrolResult[]; focus: string | null }) {
  const [jump, setJump] = useState({ id: focus, count: 0 });
  function inspect(id: string) {
    setJump(prev => ({ id, count: prev.count + 1 }));
  }
  const past = history.filter(h => h.finishedAt !== run.finishedAt && h.scan?.address === run.scan.address);
  return <div className={css.proof}>
    <div className={css.heading}>
      <Observed run={run} />
      <button type="button" className={css.link} onClick={() => inspect(run.scan.evidence[0]?.id)}>Jump to sources <ArrowDown size={15}/></button>
    </div>
    <div className={css.overview}>
      <section>
        <h2>Patrol log</h2>
        <p className={css.muted}>{run.brief.source === "agent" ?  "Rules run the first scan. " + run.model + " selects follow-up checks. " : "Rules generated this brief. "}
          {run.brief.blocked.length > 0 && run.brief.blocked.length + " unverified statements withheld."}</p>
        <ol className={css.steps}>
          {run.run.map(step => <li key={step.n} style={{ "--n": step.n } as React.CSSProperties}>
            <span>{step.n}</span>
            <div><strong>{tools[step.tool] ?? step.tool.replaceAll("_", " ")}</strong>
              <p>{step.note.replaceAll("_", " ")}{step.ms > 0 && " · " + step.ms + " ms"}</p>
            </div>
            {step.evidence.length > 0 && <button type="button" className={css.link} onClick={() => inspect(step.evidence[0])}>
              {step.evidence.length === 1 ? "Source" : step.evidence.length + " sources"} <ArrowDown size={13}/>
            </button>}
          </li>)}
        </ol>
      </section>
      <section>
        <h2>Issuer permissions</h2>
        <p className={css.muted}>{run.scenario ? "Recorded Solana mint settings, replayed unchanged." : "Solana mint settings show what administrators can do."} A permission alone does not show it was used.</p>
        {run.scan.rows.length === 0 && <p>No supported balances to inspect.</p>}
        {run.scan.rows.map(({ symbol, powers }) => <div className={css.power} key={symbol}>
          <strong>{symbol}</strong>
          <div>{powers ? <>
            {powers.list.length ? powers.list.map(x => <p key={x.label}>{x.label}</p>) : <p>No listed permissions found</p>}
            <button type="button" className={css.link} onClick={() => inspect(powers.evidenceId)}>
              {powers.check.status === "no_baseline" ? "No baseline" : (powers.check.status === "changed" ? "Changed since " : "Matches ") + powers.check.since.slice(0,10) + " baseline"}
              <ArrowDown size={13}/>
            </button>
            {powers.check.status === "changed" && powers.check.changes.map(c => <p key={c.field} className={css.amber}>{c.field} changed from {c.before} to {c.after}</p>)}
          </> : "Permissions unavailable"}</div>
        </div>)}
      </section>
    </div>
    {run.mode==="simulated"&&<details className="archive">
      <summary>How did the AI investigate differently? <ChevronDown/></summary>
      <p>Archived tool choices from the earlier build, 15 Dec 2026. These are separate from the report above. The model could request additional checks, never a transfer.</p>
      {[historicalLive,historicalStress].map(log=>{
        const short=[...log.rows].sort((a,b)=>a.tools.length-b.tools.length)[0];
        const row=log.mode==="live"?short:log.rows.find(r=>r.tools.includes("quote_exit"))??short;
        return <div key={log.mode}><b>{log.mode==="live"?"Earlier live wallet":"Earlier simulated shock"} · run {row.run}</b>
        <p>{row.tools.split(" > ").map(tool=>tools[tool]??tool.replaceAll("_"," ")).join(" → ")}</p></div>
      })}
      <p>In {historicalStress.rows.filter(r=>r.tools.includes("quote_exit")).length} of {historicalStress.rows.length} earlier simulated runs, the model requested an extra quote after the standard size checks. The recorded evaluations used a previous validator.</p>
    </details>}
    <Ledger run={run} key={run.finishedAt + jump.count + String(focus)} focus={jump.count ? jump.id : focus} />
    <section className={css.history}>
      <h2>Previous patrols</h2>
      {!past.length && <p className={css.muted}>No earlier patrols for this wallet in this browser.</p>}
      {past.map((h,i) => <div key={h.finishedAt + i}><span>{stamp(h.finishedAt)}</span><strong>{mode(h)}</strong>
        <span>{h.brief.status.replaceAll("_", " ")}</span><p>{h.brief.headline}</p></div>)}
    </section>
  </div>;
}
