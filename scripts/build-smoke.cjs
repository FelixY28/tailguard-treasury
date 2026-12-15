// Serve generated HTML/assets through an in-process Playwright router. No network or real funds.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||"playwright");
const path=require("node:path"), assert=require('node:assert/strict');
delete process.env.DEEPSEEK_API_KEY;
const handler=require('../.next/server/app/api/patrol/route.js').routeModule.userland.POST;
const submit=body=>handler(new Request("https://tailguard.invalid/api/patrol",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}));
(async()=>{
 assert.equal((await submit({mode:"live",address:"invalid"})).status,400);
 for(let i=0;i<10;i++){
   const r=await(await submit({mode:"simulated",replay:true,baseline:i%2===0})).json();
   assert.equal(r.brief.source,"rules_fallback");
   assert.equal(r.scan.evidence.every(x=>x.simulated),true);
   assert.equal(r.brief.status==="act",i%2===1)
 }
 console.log("PASS 10 compiled handler replays and invalid address rejection");
 const browser=await chromium.launch({headless:true});
 try{
 const p=await browser.newPage({viewport:{width:1360,height:940}});p.setDefaultTimeout(8000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route("**/*",async route=>{
 const req=route.request(),url=new URL(req.url()),f=url.pathname;
 if(url.hostname!=="tailguard.invalid")return route.abort();
 if(f==="/")return route.fulfill({path:path.resolve(".next/server/app/index.html")});
 if(f.startsWith("/_next/static/"))return route.fulfill({path:path.resolve(".next/static",f.slice(14))});
 if(f==="/api/patrol"&&req.postDataJSON().mode==="simulated"){
 const r=await submit(req.postDataJSON());return route.fulfill({status:r.status,contentType:"application/json",body:await r.text()})}
 return route.abort()
 });
 await p.goto("https://tailguard.invalid/");
 const click=async s=>p.getByText(s,{exact:true}).first().click();
 await click("Before");await p.getByText("617,986 USDC to spare").waitFor();
 await click("Liquidity shock");await click("Run AI patrol");await p.getByText(/Rules only · AI unavailable/).waitFor();
 await click("Live wallet");await p.getByText(/Can this wallet cover/).waitFor();await p.locator('.walletbox input').first().fill("invalid");await click("Run patrol");await p.getByText(/Enter a valid public/).waitFor();
 assert.equal(await p.locator("#sign").count(),0);
 await click('Stress test');await click('12.5M');await p.getByText(/Without selling USDG/).waitFor();
 assert.deepEqual(errors,[]);console.log("PASS built page hydration, no-key fallback, mode separation and validation");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
