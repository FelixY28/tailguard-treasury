// Pass an absolute local demo path. Provide Playwright via PLAYWRIGHT_MODULE or npm install --no-save playwright.
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {pathToFileURL}=require('node:url'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true,downloadsPath:process.env.TG_DOWNLOADS||path.resolve("../qa-downloads")});
 try{
 for(const width of [1360,375]){
 const p=await browser.newPage({acceptDownloads:true,viewport:{width,height:900},offline:false,isMobile:width===375,hasTouch:width===375});
 p.setDefaultTimeout(5500); await p.route(/^https?:/,route=>route.abort());
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto(pathToFileURL(path.resolve(process.argv[2]||'../Tailguard.html')).href);
 const tap=async text=>p.getByText(text,{exact:true}).first().click();
 const has=async text=>assert.ok((await p.locator('body').innerText()).includes(text),text);
 const layout=async()=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 await p.waitForSelector('h1'); await has('261,752 USDC short');await layout();
 await tap('Before');await has('617,986 USDC to spare');
 await tap('Liquidity shock');await tap('12.5M');await has('238,248 USDC to spare');await has('122,556 USDC');await has('Act');
 await tap('7M');await has('Covered by USDC on hand');
 await tap('Clear');await has('Enter a payment');await tap('13M');
 const due=p.locator('#due');
 for(const [x,y] of [['12,5','Use a positive amount'],['1,,00','Use a positive amount'],['0','Use a positive amount'],['12,738,248.36','0.002552 USDC short'],['12650000','requires converting some USDG']]){
   await due.fill(x);await has(y)
 }
 await tap('13M');await tap('Partial swap');await has('115,692.25');await has('already included');
 await tap('Check redemption');await has('Terms unverified');await tap('Wait & recheck');await has('377,444');
 await tap('4.12%');await p.locator('dialog[open]').waitFor();await has('Full-size price impact');
 await tap('See all sources');await has('27 of 27');await layout();
 await p.getByRole('searchbox').fill('xyz-not-a-token');await has('0 of 27');
 await p.getByText('No records found.',{exact:false}).first().click();await has('27 of 27');
 await p.locator('.archive summary').click();await has('Earlier simulated shock');await layout();
 await tap('Today');await tap('$18.5M to $1.10M');await p.locator('dialog[open]').waitFor();await has('1,104,000');
 await p.keyboard.press('Escape');
 await p.evaluate(()=>{const create=URL.createObjectURL.bind(URL);URL.createObjectURL=blob=>{window.reportBlob=blob;return create(blob)}});
 const dl=p.waitForEvent('download');await tap('Export report');
 const event=await dl;
 assert.match(event.suggestedFilename(),/^Tailguard-simulated.*json$/);
 const r=JSON.parse(await p.evaluate(()=>window.reportBlob.text()));
 if(await event.failure())console.log("Download event fired. Browser canceled disk write; validating source blob.");
 else assert.deepEqual(JSON.parse(fs.readFileSync(await event.path(),'utf8')),r);
 assert.equal(r.targetUSDC,13000000);assert.equal(r.report.mode,'simulated');assert.ok(r.report.scan.evidence.every(e=>e.simulated));assert.ok(r.report.plan.steps.every(x=>!x.signable));
 assert.ok(!await p.locator('#sign').count());assert.deepEqual(errors,[]);
 console.log('PASS',width,'desktop/mobile decision flow, input, options, sources, archive, export, signing isolation');
 await p.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})



