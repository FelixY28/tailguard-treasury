import {useState,type ReactNode} from "react";
import {ArrowRight,ArrowUpRight,ChevronDown,ChevronRight,CircleAlert,CircleCheck,Scale,Timer,Landmark,ScanSearch} from "lucide-react";
import {payment} from "@/lib/exit/payment";
import type {PatrolResult} from "@/lib/agent/patrol";
export type Citation={title:string,ids:string[],description?:string};
export const fmt=(x:number,d=0)=>x.toLocaleString("en-US",{maximumFractionDigits:d});
const compact=(x:number)=>x>=1e6?(x/1e6).toFixed(2)+"M":x>=1e3?(x/1e3).toFixed(1)+"K":fmt(x,2);
const pct=(bps:number)=>(bps/100).toFixed(2)+"%";
const money=(x:number)=>x>0&&x<1?fmt(x,6):fmt(x);
const cg=<a className="cg" href="https://www.coingecko.com/en/api/" target="_blank" rel="noreferrer">Powered by CoinGecko API <ArrowUpRight/></a>;
type Props={run:PatrolResult,before:PatrolResult,target:number|null,show:(x:Citation)=>void,explore:(id:string|null)=>void,children:ReactNode};

export function Statement({run,before,target,show,explore,children}:Props){
 const {scan:s,ruleFindings:issues,brief}=run;
 const stress=!!run.scenario?.changes.length;
 const sim=run.mode==="simulated";
 const p=payment(s,target), prev=payment(before.scan,target);
 const max=Math.max(1,p.total,target??0);
 const [choice,setChoice]=useState(0);
 const limit=pct(s.policy.maxExitCostBps);
 const lead=issues.find(i=>i.severity==="act")??issues[0];
 const asset=s.rows.find(r=>r.symbol===lead?.symbol);
 const blocked=asset&&asset.dex.status!=="base"&&asset.dex.exitableAmount<asset.amount;
 const usd=asset?.symbol;
 const counted=asset&&asset.priceSource==="coingecko"?asset.dex.usdcOut??0:0;
 const partial=blocked&&counted>0;
 const without=Math.max(0,p.total-counted);
 const alert=issues.some(i=>i.severity==="act");
 const unknown=p.unknown.length>0||!s.rows.length;
 const gap=(p.gap??0)>0;
 const exact=(n:number)=>fmt(n,6);
 const totalIds=[s.totals.evidence,...s.rows.map(r=>r.dex.exitableEvidence??r.holdingEvidence)];
 const formula=exact(p.held)+" USDC held + "+exact(p.quoted)+" USDC from independent "+(sim?"modeled ":"")+"quotes = "+exact(p.total)+" USDC."+(target?" Your payment is "+exact(target)+" USDC. The difference is "+exact(p.gap||p.headroom||0)+" USDC.":"");
 const link=(v:ReactNode,title:string,ids:(string|undefined)[],description?:string)=><button className="source" title={"See source for "+title} onClick={()=>show({title,ids:[...new Set(ids.filter((i):i is string=>!!i))],description})}>{v}</button>;
 const verdict=!s.rows.length?"No reportable balances":!target?money(p.total)+" USDC estimated":gap?money(p.gap!)+" USDC short":target<=p.held?"Covered by USDC on hand":money(p.headroom!)+" USDC to spare";
 const reason=!s.rows.length?"Check the supported assets and minimum position.":!target?"Enter a payment to calculate a shortfall or surplus.":gap?"The payment exceeds the current estimate, even with every qualifying swap.":target<=p.held?"No swap is needed for this payment.":blocked&&target<=without?"Without selling "+usd+", the estimated surplus falls to "+money(without-target)+" USDC.":blocked&&partial?"This estimate requires converting some "+usd+". Without it, you would be "+money(target-without)+" USDC short.":"This payment depends on converting other assets first.";
 const tickets=[
   {name:"Wait & recheck",icon:Timer,body:<>
     {target?<strong>{target<=without?money(without-target)+" USDC to spare without selling "+usd+".":money(target-without)+" USDC would still be needed without "+usd+"."}</strong>:<strong>Defers conversion and leaves the position exposed.</strong>}
     <p>No trade cost now. The price and available liquidity can deteriorate. Recheck before the payment deadline and review any change in issuer controls.</p>
   </>},
   {name:"Partial swap",icon:Scale,body:partial?<><strong>{link(fmt(asset.dex.exitableAmount,2)+" "+usd,"Largest qualifying size tested",[asset.dex.exitableEvidence,asset.computedEvidence])} → {link(fmt(counted,2)+" USDC","Estimated output",[asset.dex.exitableEvidence,asset.computedEvidence])}</strong>
     <p>{pct(asset.dex.exitableImpactBps??0)} price impact for this size (about {link("$"+fmt(asset.dex.exitableUsd*(asset.dex.exitableImpactBps??0)/10000,2),"Estimated price impact in USD",[run.plan?.evidenceId,asset.dex.exitableEvidence,asset.computedEvidence],"Market value of the tested amount multiplied by its price impact. Excludes network fees and slippage.")}). This output is already included above. {fmt(asset.amount-asset.dex.exitableAmount,2)} {usd} stays exposed. Another trade may move the market.</p></>:<><strong>No qualifying partial amount verified.</strong><p>Refresh the quote before considering a conversion. Unavailable routes and unpriced assets cannot fund the estimate.</p></>},
   {name:"Check redemption",icon:Landmark,body:<><strong>Terms unverified. No proceeds counted.</strong><p>Confirm your account eligibility, minimum size, fees, payout currency and settlement time with the issuer. Do not rely on redemption to cover a same-day deadline.</p></>}
 ];
 return <>
 <section className="sheet summary">
   <div className="hero">
    <div aria-live="polite"><div className={"badge "+(unknown?"amber":gap?"red":target?"green":"")}>{gap||unknown?<CircleAlert/>:<CircleCheck/>}{unknown?"Incomplete checks":!target?"Payment capacity":gap?"Funding gap":target<=p.held?"On hand":"Covered if swaps fill"}</div>
    <h1>{link(verdict,"Payment coverage",totalIds,formula)}</h1><p>{reason}</p></div>{children}
   </div>
   {unknown&&<p className="notice warn">Partial estimate. {p.unknown.join(", ")} {p.unknown.length?"— missing data or incomplete checks.":""} Verify before relying on this amount.</p>}
   <div className="water">
     <div className="waterhead"><span>Estimated USDC available</span><b>{link(fmt(p.total,target&&Math.abs(target-p.total)<1?6:2),"Estimated USDC",totalIds,formula)}</b></div>
     <div className="bar" role="img" aria-label={formula}>
      <span style={{width:p.held/max*100+"%"}}/><span style={{width:p.quoted/max*100+"%"}}/><span style={{width:(p.gap??0)/max*100+"%"}}/>
      {target&&<i title="Payment due" style={{left:Math.min(99.97,target/max*100)+"%"}}/>}
     </div>
     <div className="legend"><span><i/>Held {link(money(p.held),"USDC already held",[s.rows.find(r=>r.dex.status==="base")?.holdingEvidence,s.totals.evidence])}</span><span><i/>From swaps {link(money(p.quoted),"Estimated swap output",totalIds,formula)}</span>
      {target&&<span className={gap?"red":"green"}><i/>{gap?"Short":"Surplus"} {link(money(p.gap||p.headroom||0),"Payment difference",totalIds,formula)}</span>}
     </div>
     <p className="fine">{sim?"Modeled swaps":"Independent Jupiter quotes"} at up to {link(limit,"Price impact limit",[s.policyEvidence])} price impact per asset. Routes may overlap. Network fees excluded. Settlement is not guaranteed.</p>
   </div>
   <div className="numbers">
    <div><span>Holdings at market</span><b>{link("$"+compact(s.totals.valueUsd),"Market value in USD",[s.totals.evidence,...s.rows.map(r=>r.computedEvidence)],"Sum of priced balances at their USD marks. This includes the portion outside the limit.")}</b></div>
    <div><span>Outside the estimate</span><b>{link("$"+compact(p.remainingUsd),"Unconverted market value",[s.totals.evidence,...s.rows.filter(r=>r.dex.exitableAmount<r.amount).map(r=>r.computedEvidence)],"Priced balances outside the tested sizes, at market value. This is neither a loss nor the payment shortfall.")}</b></div>
    <div>{stress?<><span>Capacity lost vs. before</span><b className="red">{link(money(prev.total-p.total)+" USDC","Before vs. liquidity shock",totalIds,exact(prev.total)+" USDC before − "+exact(p.total)+" USDC now. Switch to Before to audit the baseline.")}</b></>:<><span>Assets checked</span><b>{link(s.rows.length,"Included positions",[s.totals.evidence])}</b></>}</div>
   </div>
 </section>
 <div className="credit">{cg}<span>Underlined values open their sources.</span></div>
 <section className="sheet investigate">
   <div className="secthead"><h2>{blocked?"What limits "+usd+"?":lead?"What needs attention?":"Policy checks"}</h2><span className={"badge "+(alert?"red":lead?"amber":"green")}>{alert?"Act":lead?"Watch":"All clear"}{lead&&" · "+lead.symbol}</span></div>
   {asset&&blocked&&asset.dex.fullImpactBps!=null&&asset.dex.fullImpactBps>s.policy.maxExitCostBps?<div className="why">
    <div><p>Selling the entire {usd} balance has {link(pct(asset.dex.fullImpactBps),"Full-size price impact",[asset.dex.evidence[0],asset.computedEvidence])} price impact. Your limit is {link(limit,"Policy",[s.policyEvidence])}.</p>
    {stress&&usd==="USDG"&&<p>The simulated USDG / USDC pool shrinks from {link("$18.5M to $1.10M","Modeled pool reserves",s.evidence.filter(e=>e.endpoint.includes("pools")&&JSON.stringify(e.params).includes("USDG")).map(e=>e.id),"Scenario assumption for one Orca pool. Pool reserves alone do not determine the modeled price impact.")}. USDG trades at {link("$"+asset.priceUsd?.toFixed(4),"USDG price",[asset.priceEvidence])}.</p>}</div>
    <div className="detailbar"><div><b>{link(fmt(asset.dex.exitableAmount),"Qualifying size",[asset.computedEvidence,asset.dex.exitableEvidence])}</b> of {fmt(asset.amount)} {usd} within limit</div><div className="mini"><i style={{width:100*asset.dex.exitableAmount/asset.amount+"%"}}/></div><small>Largest qualifying size tested · {asset.dex.evidence.length} {sim?"modeled ":""}quotes</small></div>
   </div>:<p>{lead?link(lead.text,"Policy finding",lead.evidence):"No monitored position triggered a policy rule in this scan."}</p>}
   {issues.length>1&&<details className="more" open={issues.some(i=>["issuer_power_changed","frozen","transfers_paused"].includes(i.code))}><summary>{issues.length} policy findings across {[...new Set(issues.map(x=>x.symbol))].join(", ")} <ChevronDown/></summary>{issues.map((x,i)=><p key={i}>{link(x.text,x.symbol+" policy check",x.evidence)}</p>)}</details>}
   {blocked&&<div className="options"><h3>Compare responses</h3>
    <div className="picks">{tickets.map(({name,icon:Icon},i)=><button key={name} onClick={()=>setChoice(i)} aria-pressed={choice===i}><Icon/>{name}</button>)}</div>
    <div className="answer" aria-live="polite">{tickets[choice].body}</div>
    {gap&&<p className="action">Confirm another funding source or renegotiate the deadline. The estimated gap remains after qualifying swaps.</p>}
   </div>}
   <div className="trail"><ScanSearch/><span>{brief.source==="agent"?"AI patrol":"Rules only"} · {run.run.length} steps, {s.evidence.length} sources</span><button onClick={()=>explore(null)}>Inspect checks <ArrowRight/></button></div>
   {brief.source==="agent"&&<div className="agent"><b>Agent brief</b>{brief.findings.length?brief.findings.map((f,i)=><p key={i}>{link(f.text,"Agent sources",f.evidence_ids)}</p>):<p>{brief.headline}</p>}</div>}
 </section>
 <section className="sheet positions">
 <div className="secthead"><h2>Holdings</h2>{cg}</div>
 <div className="scroll"><table><thead><tr><th>Asset</th><th>Balance</th><th>USD price</th><th>Value</th><th>Full impact</th><th>Est. USDC</th><th>Issuer controls</th></tr></thead><tbody>
 {s.rows.map(r=><tr key={r.mint}><th>{r.symbol}</th><td>{link(fmt(r.amount,2),r.symbol+" balance",[r.holdingEvidence])}</td><td>{r.priceUsd==null?"Missing":link("$"+r.priceUsd.toFixed(4)+(r.priceSource==="par"?"*":""),r.symbol+" price",[r.priceEvidence,r.computedEvidence])}</td><td>{r.priceUsd==null?"—":link("$"+fmt(r.valueUsd),r.symbol+" market value",[r.computedEvidence])}</td>
 <td className={(r.dex.fullImpactBps??0)>s.policy.maxExitCostBps?"red":""}>{r.dex.status==="base"?"Held":link(r.dex.fullImpactBps==null?r.dex.status==="unavailable"?"Unavailable":"No route":pct(r.dex.fullImpactBps),"Price impact",[r.dex.evidence[0],r.computedEvidence])}</td>
 <td>{r.dex.usdcOut==null||r.priceSource==="missing"?"—":link(money(r.dex.usdcOut),r.symbol+" contribution",[r.dex.exitableEvidence,r.computedEvidence])}</td>
 <td><button className="ctrl" onClick={()=>explore(r.powers?.evidenceId??null)}>{r.powers?.check.status==="changed"?"Changed":!r.powers?"Unknown":r.powers.list.some(t=>t.label.includes("move or burn"))?"Move or burn":r.powers.list.some(t=>t.label.includes("freeze"))?"Freeze":"Review"} <ChevronRight/></button></td></tr>)}
 </tbody></table></div>
 <p className="fine">Supported wallet assets only. Minimum non-USDC priced position ${fmt(s.policy.minPositionUsd)}. {s.ignoredSmall} smaller positions omitted. Issuer powers describe capabilities, not use. {s.rows.some(r=>r.priceSource==="par")&&"* USDC valued at par because its price is missing."}</p>
 </section>
 </>
}
