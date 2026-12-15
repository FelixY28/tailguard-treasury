"use client";
import type React from "react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Activity,ChevronDown,RefreshCw, ShieldCheck, Wallet, FlaskConical, ArrowUpRight, FileDown } from "lucide-react";
import type { PatrolResult } from "@/lib/agent/patrol";
import { payment } from "@/lib/exit/payment";
import { Proof, SourceDialog } from "./Proof";
import { SignPanel } from "./SignPanel";
import { Statement, type Citation, fmt } from "./Statement";

type Run=PatrolResult;
const key="tailguard:v3:";
function read<T>(name:string,fallback:T):T{try{return JSON.parse(localStorage.getItem(key+name)??"null")??fallback}catch{return fallback}}
function remember(r:Run){
  try{
    if(r.mode==="live")localStorage.setItem(key+r.scan.address,JSON.stringify(r.snapshot));
    const previous=read<Run[]>("history",[]);
    localStorage.setItem(key+"history",JSON.stringify([r,...previous].slice(0,8)));
  }catch{/* Storage restrictions do not invalidate a scan. */}
}
const clean=(s:string)=>/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s.trim())?s.trim().replaceAll(",",""):"";
function download(run:Run,target:number|null){
  const body={notice:run.mode==="simulated"?"Simulation only. No trades.":"Independent quotes. Refresh before trading.",targetUSDC:target,estimate:payment(run.scan,target),attribution:"Powered by CoinGecko API https://www.coingecko.com/en/api/",report:run};
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(body,null,2)],{type:"application/json"}));
  a.download="Tailguard-"+run.mode+"-"+run.finishedAt.slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
export default function Dashboard({stress,before,offline=false}:{stress:Run,before:Run,offline?:boolean}){
  const [live,setLive]=useState(false),[baseline,setBaseline]=useState(false);
  const [address,setAddress]=useState(stress.scenario?.baseAddress??stress.scan.address);
  const [result,setResult]=useState<Run|null>(null),[proof,setProof]=useState(false);
  const [focus,setFocus]=useState<string|null>(null),[source,setSource]=useState<Citation|null>(null);
  const [auto,setAuto]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
  const [example,setExample]=useState("13,000,000"),[actual,setActual]=useState("");
  const [history,setHistory]=useState<Run[]>([]);
  const lock=useRef(false);
  const run=live?result:baseline?before:result??stress;
  const raw=live?actual:example;
  const target=/^\d{1,12}(?:\.\d{1,6})?$/.test(clean(raw))&&Number(clean(raw))>0?Number(clean(raw)):null;
  const update=(s:string)=>(live?setActual:setExample)(s);
  function switchMode(v:boolean){
    if(v===live)return;
    setLive(v);setAuto(false);setProof(false);setSource(null);setResult(null);setError("");setBaseline(false);
  }
  function explore(id:string|null){
    setSource(null);setFocus(id);setHistory(read<Run[]>("history",[]).filter(x=>x.mode===run?.mode&&x.scan.address===run?.scan.address));
    setProof(true);window.scrollTo(0,0);
  }
  const patrol=useCallback(async()=>{
    if(lock.current||offline)return;
    const addr=address.trim();
    if(live&&!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)){setError("Enter a valid public Solana wallet address.");return}
    lock.current=true;setBusy(true);setError("");setSource(null);setProof(false);setBaseline(false);
    if(live)setResult(null);
    try{
      const mode=live?"live":"simulated";
      const response=await fetch("/api/patrol",{method:"POST",headers:{"content-type":"application/json"},
        body:JSON.stringify({mode,address:addr,previous:live?read(addr,null):null}),signal:AbortSignal.timeout(120000)});
      const data=await response.json();
      if(response.status===429){setError(data.error);setAuto(false);return}
      if(!response.ok)throw new Error(data.error||"The scan did not finish.");
      if(data.mode!==mode||(live&&data.scan.address!==addr))throw new Error("The report did not match this wallet.");
      setResult(data);remember(data);
      document.title=(data.brief.status==="act"?"Review required | ":"")+"Tailguard Treasury";
    }catch(e){setError((e instanceof Error?e.message:"Scan unavailable.")+" Check the connection and retry.");setAuto(false)}
    finally{setBusy(false);lock.current=false}
  },[address,live,offline]);
  useEffect(()=>{if(auto&&live){const t=setInterval(patrol,300000);return()=>clearInterval(t)}},[auto,live,patrol]);
  const time=run?.finishedAt.slice(0,16).replace("T"," ");
  const replay=!!run&&!live&&!offline&&!baseline&&run.brief.source!=="agent"&&run.brief.headline.includes("no AI call");
  return <>
    <header className="top"><div className="wrap topin">
      <div className="brand"><svg width="31" height="35" viewBox="0 0 40 44" aria-hidden="true"><defs><clipPath id="shield"><path d="M2 2h36v20q0 12-18 21Q2 34 2 22z"/></clipPath></defs><path fill="#143c39" d="M2 2h36v20q0 12-18 21Q2 34 2 22z"/>{busy&&<g clipPath="url(#shield)"><rect className="sweep" x="0" y="0" width="40" height="7" fill="url(#beam)"/></g>}<linearGradient id="beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7fe0b4" stopOpacity="0"/><stop offset="1" stopColor="#7fe0b4" stopOpacity=".85"/></linearGradient><path fill="none" stroke="#d0f2dd" strokeWidth="4" d="M9 12h22M20 12v20M9 21h5M26 21h5"/></svg><b>Tailguard</b> Treasury</div>
      <nav><button aria-current={!proof?"page":undefined} onClick={()=>setProof(false)}>Today</button><button disabled={!run||busy} aria-current={proof?"page":undefined} onClick={()=>explore(null)}>How we know</button></nav>
      <div className="modes">{!offline?<><button disabled={busy} aria-pressed={!live} onClick={()=>switchMode(false)}><FlaskConical/>Stress test</button><button disabled={busy} aria-pressed={live} onClick={()=>switchMode(true)}><Wallet/>Live wallet</button></>:<span><FlaskConical/>Offline simulation</span>}</div>
    </div></header>
    <main className="wrap page">
      {!live?<section className="sim"><details><summary><span><b>Simulated</b> Solana wallet recorded 15 Dec 2026, 14:45 UTC</span><span className="change">{baseline?"Modeled quotes":"5 changes"} <ChevronDown/></span></summary>
        <p>{run?.scenario?.disclaimer} Quotes use a linear impact model. No transactions can be signed here.</p>
        {run?.scenario?.changes.map(x=><p key={x.text}>{x.text}</p>)}</details>
        <div className="segments"><button disabled={busy} aria-pressed={baseline} onClick={()=>{setBaseline(true);setFocus(null);setProof(false);setError("")}}>Before</button><button disabled={busy} aria-pressed={!baseline} onClick={()=>{setBaseline(false);setFocus(null);setProof(false);setError("")}}>Liquidity shock</button></div>
      </section>:<section className="walletbox">
        <label>Solana public address<input autoComplete="off" value={address} disabled={busy} onChange={e=>{setAddress(e.target.value.trim());setResult(null);setAuto(false);setProof(false);setError("")}}/></label>
        <button disabled={busy} className="solid" onClick={patrol}><RefreshCw/>{busy?"Scanning…":"Run patrol"}</button>
        <label className="timer"><input type="checkbox" disabled={!run||busy} checked={auto} onChange={e=>setAuto(e.target.checked)}/>Recheck every 5 min with this page open</label>
        <small>Read-only scan. Public balances and market data may be sent to the model. Recent reports stay in this browser.</small>
      </section>}
      {busy&&<div role="status" className="trace"><p><Activity/> Checking balances, prices and routes. The report updates when checks finish.</p>
        <ol className="hops" aria-hidden="true">{["Wallet","Balances","Prices","Routes","Policy","Brief"].map((h,i)=><li key={h} style={{"--i":i} as React.CSSProperties}><i/>{h}</li>)}</ol></div>}
      {error&&<p role="alert" className="notice warn">{error} {!live&&"Showing the previous simulation."}</p>}
      {!run&&!busy&&<section className="sheet welcome"><ShieldCheck/><h1>Can this wallet cover a USDC payment?</h1><p>Run a patrol on the sample address or paste a public Solana address. No wallet connection is needed to scan.</p><p>Only supported cash assets above the reporting cutoff are assessed. Never paste a private key.</p></section>}
      {run&&<>
        <div className="tools">
          <span><Activity/>{run.brief.source==="agent"?"AI patrol · "+run.model:run.brief.headline.includes("no AI call")&&!live?"Rules replay":"Rules only · AI unavailable"}{(live||run.brief.source==="agent")&&" · "+time+" UTC"}</span>
          <div>{!live&&!offline&&!baseline&&<button disabled={busy} className={replay?"solid":undefined} onClick={patrol}><RefreshCw className={busy?"spin":""}/>{busy?"Checking…":"Run AI patrol"}</button>}<button onClick={()=>download(run,target)}><FileDown/>Export report</button></div>
        </div>
        {replay&&!busy&&<p className="aihint">This view is rules only. Run the AI patrol to see the agent choose its checks.</p>}
        {proof?<Proof key={run.finishedAt} run={run} history={history} focus={focus}/>:<>
          <Statement key={run.finishedAt+String(baseline)} run={run} before={before} target={target} show={setSource} explore={explore}>
            <div className="target"><label htmlFor="due">Payment due today {live?"":"(example)"}</label><div><input id="due" inputMode="decimal" placeholder="Enter amount" maxLength={22} value={raw} onFocus={()=>{if(target)update(clean(raw))}} onChange={e=>update(e.target.value)} onBlur={()=>{if(target)update(fmt(target,6))}}/><b>USDC</b></div>
              {raw&&!target?<small role="alert">Use a positive amount, e.g. 12500000.50 (up to 6 decimals).</small>:!live?<div className="presets">{[7000000,12500000,13000000].map(n=><button key={n} aria-pressed={target===n} onClick={()=>update(fmt(n))}>{n/1e6}M</button>)}<button onClick={()=>update("")}>Clear</button></div>:<small>Optional. Used only in this browser.</small>}
            </div>
          </Statement>
          {live&&!busy&&!error&&<SignPanel key={run.finishedAt} scan={run.scan}/>}
        </>}
        {source&&<SourceDialog {...source} run={run} onClose={()=>setSource(null)} onExplore={explore}/>}
      </>}
      <footer className="bottom"><a href="https://www.coingecko.com/en/api/" target="_blank" rel="noreferrer">Powered by CoinGecko API <ArrowUpRight/></a><span>Solana balances · {live?"Jupiter quotes":"Simulated quotes"} · For analysis only</span></footer>
    </main>
  </>
}
