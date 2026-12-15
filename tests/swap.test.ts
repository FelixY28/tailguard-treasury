import { afterEach, describe, it, expect, vi } from "vitest";
import { PublicKey, TransactionInstruction, TransactionMessage, VersionedTransaction } from "@solana/web3.js";
import { createHash } from "node:crypto";
import { ASSETS, USDC_MINT } from "../lib/assets";
import { POST as draft } from "../app/api/swap/draft/route";
import { POST as relay } from "../app/api/swap/send/route";
import { getHoldings } from "../lib/data/solana";
import { quoteToUsdc } from "../lib/data/jupiter";
import { EvidenceLog } from "../lib/evidence";

const mint = ASSETS.find(a => a.symbol === "USDT")!.mint;
// Public fixture only, no private key, no signing or network.
const owner = new PublicKey(Buffer.from("d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a","hex"));
const input = { owner: owner.toBase58(), address: owner.toBase58(), mode:"live", amount: "1", symbol: "USDT" };
let client = 0; // each call is a separate visitor, so the per-client draft limit does not mask the checks under test
const req = (changes = {}) => new Request("https://example.test", { method: "POST", headers: { "x-forwarded-for": `10.0.0.${++client}` }, body: JSON.stringify({...input,...changes}) });
const quote = { swapMode:"ExactIn", inputMint:mint, outputMint:USDC_MINT, inAmount:"1000000", outAmount:"999000", otherAmountThreshold:"994005",
  slippageBps:50, priceImpactPct:"0.001", routePlan:[{swapInfo:{label:"Demo"}}] };
const account = (balance: number, state:string) => ({ account:{data:{parsed:{info:{mint,tokenAmount:{uiAmount:balance},state}}}} });
function mocked(changes = {}, tx = fixture()) {
  const fetcher = vi.fn()
    .mockResolvedValueOnce(Response.json({result:{value:[account(4,"frozen"),account(2,"initialized")]}}))
    .mockResolvedValueOnce(Response.json({result:{value:[]}}))
    .mockResolvedValueOnce(Response.json({...quote,...changes}))
    .mockResolvedValueOnce(Response.json({swapTransaction:tx}));
  vi.stubGlobal("fetch",fetcher);
  return fetcher;
}
function fixture(changes:{input?:number; dest?:string; payer?:PublicKey; slip?:number} = {}) {
  const programId = new PublicKey("JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4");
  const token = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
  const ata = (m: string) => PublicKey.findProgramAddressSync([owner.toBuffer(),token.toBuffer(),new PublicKey(m).toBuffer()],
    new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL"))[0];
  const data = Buffer.alloc(35);
  createHash("sha256").update("global:route").digest().copy(data,0,0,8);
  data.writeBigUInt64LE(BigInt(changes.input ?? 1_000_000),16);
  data.writeBigUInt64LE(BigInt(999_000),24);
  data.writeUInt16LE(changes.slip ?? 50,32);
  const ix = new TransactionInstruction({programId,data,keys:[token,owner,ata(mint),ata(changes.dest ?? USDC_MINT),programId]
    .map((pubkey,i)=>({pubkey,isSigner:i===1,isWritable:i===2 || i===3}))});
  const msg = new TransactionMessage({payerKey:changes.payer ?? owner,recentBlockhash:owner.toBase58(),instructions:[ix]}).compileToV0Message();
  return Buffer.from(new VersionedTransaction(msg).serialize()).toString("base64");
}
afterEach(()=>vi.unstubAllGlobals());

describe("live-only small drafts",()=>{
  it("never accepts arbitrary relay requests", async()=>expect((await relay()).status).toBe(410));
  it.each([{mode:"simulated"},{address:"another"},{symbol:"USDC"},{amount:"25.000001"},{amount:"-1"},{amount:"0.0000001"},{amount:"NaN"}])("rejects invalid input before I/O %j",async change=>{
    const f = mocked();
    expect((await draft(req(change))).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it("preserves marked balance but separates frozen units", async()=>{
    mocked();
    const log=new EvidenceLog();
    expect((await getHoldings(input.owner,log))[0]).toMatchObject({amount:6,frozenAmount:4});
    expect(log.items[0].summary.USDT_frozen).toBe(4);
  });
  it("blocks drafts using frozen funds",async()=>{
    const f = mocked();
    expect((await draft(req({amount:"3"}))).status).toBe(400);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it.each([{outputMint:mint},{inAmount:"5000000"},{slippageBps:51},{priceImpactPct:"0.00501"},{otherAmountThreshold:"1"},{outAmount:"26000000"}])("blocks unsafe quote %j",async change=>{
    const f = mocked(change);
    expect((await draft(req())).ok).toBe(false);
    expect(f).toHaveBeenCalledTimes(3);
  });
  it.each([{input:26_000_000},{dest:mint},{slip:51},{payer:new PublicKey(mint)}])("blocks mismatched message %j",async change=>{
    mocked({},fixture(change));
    expect((await draft(req())).ok).toBe(false);
  });
  it("returns an unsigned, expiring, exact-input draft",async()=>{
    mocked();
    const res = await draft(req());
    const data = await res.json();
    expect(data).toMatchObject({summary:{sell:"1 USDT",expectedUsdc:0.999,receiveAtLeastUsdc:0.994005}});
    expect(data.expiresAt).toBeLessThanOrEqual(Date.now()+30_000);
  });
  it("separates provider failures from an explicit no route",async()=>{
    vi.stubGlobal("fetch",vi.fn().mockResolvedValueOnce(Response.json({}, {status:503})).mockResolvedValueOnce(Response.json({errorCode:"NO_ROUTES_FOUND"},{status:400})));
    const log=new EvidenceLog();
    expect(await quoteToUsdc(mint,"USDT",6,1,log)).toMatchObject({ok:false,reason:"unavailable"});
    expect(await quoteToUsdc(mint,"USDT",6,1,log)).toMatchObject({ok:false,reason:"no route"});
  });
});
