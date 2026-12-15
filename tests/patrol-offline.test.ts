import { describe, expect, it, vi, afterEach } from "vitest";
import { replayPatrol, runPatrol } from "../lib/agent/patrol";
import { isSnapshot, RECORDED } from "../lib/agent/snapshot";
import { validateItem } from "../lib/agent/validator";
import { EvidenceLog } from "../lib/evidence";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe("deterministic patrol and failure behavior", () => {
  it("replays two cases even when a model is configured, without network access", async () => {
    const fn = vi.fn(() => { throw Error("network forbidden"); });
    vi.stubGlobal("fetch", fn);
    vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
    const before = await replayPatrol(true);
    const stress = await replayPatrol();
    expect(before.scenario?.changes).toHaveLength(0);
    expect(before.brief.status).not.toBe("act");
    expect(stress.brief.status).toBe("act");
    expect(stress.brief.source).toBe("rules_fallback");
    expect(stress.model).toBe("Rules only");
    expect(stress.tokens.prompt).toBe(0);
    expect(stress.run.map(r => r.tool)).toEqual(["scan_treasury", "compare_with_previous_run", "check_liquidity_pools", "build_exit_plan"]);
    expect(stress.scan.evidence.every(r => r.simulated)).toBe(true);
    const pool = stress.scan.evidence.find(e => e.endpoint.endsWith("/pools"))!;
    expect(Object.values(pool.summary)).toContain(1104000);
    expect(Object.values(pool.summary)).toContain(18505454);
    const row = stress.scan.rows.find(r => r.symbol === "USDG")!;
    const output = stress.scan.evidence.find(e => e.id === row.dex.exitableEvidence)!.summary.out_usdc;
    expect(output).toBe(row.dex.usdcOut);
    expect(output).toBeLessThan(row.dex.exitableUsd);
    expect(stress.plan).not.toBeNull();
    expect(fn).not.toHaveBeenCalled();
  });
  it("does not pretend a missing key is an AI call", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "");
    const p = await runPatrol({ mode:"simulated", address:"" });
    expect(p.brief.headline).toContain("not configured");
    expect(p.brief.source).toBe("rules_fallback");
  });
  it("falls back without exposing a provider exception", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("PRIVATE_REMOTE_RESPONSE")));
    const p = await runPatrol({ mode:"simulated", address:"" });
    expect(p.brief.source).toBe("rules_fallback");
    expect(JSON.stringify(p)).not.toContain("PRIVATE_REMOTE_RESPONSE");
    expect(p.plan).not.toBeNull();
  });
  it("rejects a model that contradicts the rule severity", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
    const data = {status:"all_clear",headline:"Everything is fine.",findings:[],actions:[]};
    const tool = {id:"a",type:"function",function:{name:"submit_brief",arguments:JSON.stringify(data)}};
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({choices:[{message:{tool_calls:[tool]}}]})));
    const p = await runPatrol({ mode:"simulated", address:"" });
    expect(p.brief.status).toBe("act");
    expect(p.brief.source).toBe("rules_fallback");
    expect(p.brief.headline).not.toContain("Everything");
  });
  it("supports a discretionary tool call, a grounded finding and a blocked action", async () => {
    const reference = await replayPatrol();
    const evidence_ids = [reference.scan.rows.find(r => r.symbol === "USDG")!.computedEvidence];
    vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
    const reply = (name:string, args:unknown) => Response.json({
      choices:[{message:{tool_calls:[{id:name, type:"function", function:{name, arguments:JSON.stringify(args)}}]}}],
      usage:{prompt_tokens:12,completion_tokens:3},
    });
    const provider = vi.fn()
      .mockResolvedValueOnce(reply("check_liquidity_pools", {symbol:"USDG"}))
      .mockResolvedValueOnce(reply("submit_brief", {
        status:"act", headline:"Simulated USDG stress.",
        findings:[{text:"USDG full-sale impact is 4.12%.", evidence_ids}],
        actions:[{text:"Exit PYUSD at 4.12%.", evidence_ids}],
      }));
    vi.stubGlobal("fetch", provider);
    const p = await runPatrol({mode:"simulated",address:""});
    expect(p.brief.source).toBe("agent");
    expect(p.brief.findings).toHaveLength(1);
    expect(p.brief.actions).toHaveLength(0);
    expect(p.brief.blocked).toHaveLength(1);
    expect(p.run.map(r => r.tool)).toEqual(["scan_treasury","check_liquidity_pools","submit_brief","build_exit_plan"]);
    expect(p.tokens).toEqual({prompt:24,completion:6});
    for (const [, init] of provider.mock.calls) expect(init.body).not.toContain(RECORDED.address);
  });
  it("does not accept recorded, simulated or malformed browser histories", () => {
    expect(isSnapshot(RECORDED)).toBe(false);
    const live = { ...RECORDED, mode:"live", at:"2024-01-01T00:00:00.000Z" };
    expect(isSnapshot(live)).toBe(true);
    expect(isSnapshot({ ...live, address:undefined })).toBe(false);
    expect(isSnapshot({ ...live, assets:{ USDG:{ amount:"hello" } } })).toBe(false);
  });
  it("adds a labeled pool comparison when the model skips it, after verifying the brief", async () => {
    const reference = await replayPatrol();
    const evidence_ids = [reference.scan.rows.find(r => r.symbol === "USDG")!.computedEvidence];
    const args = {status:"act", headline:"Simulated USDG stress.", findings:[
      {text:"USDG full-sale impact is 4.12%.", evidence_ids},
      {text:"USDG dropped 4.12% below peg.", evidence_ids}
    ], actions:[]};
    vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
    const tool = {id:"a",type:"function",function:{name:"submit_brief",arguments:JSON.stringify(args)}};
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({choices:[{message:{tool_calls:[tool]}}]})));
    const p = await runPatrol({mode:"simulated",address:""});
    expect(p.brief.source).toBe("agent");
    expect(p.brief.blocked).toHaveLength(1);
    expect(p.brief.findings).toHaveLength(1);
    expect(p.run.map(r => r.tool)).toEqual(["scan_treasury","submit_brief","check_liquidity_pools","build_exit_plan"]);
    expect(p.run[2].note).toMatch(/^Rules: USDG:/);
    expect(p.scan.evidence.some(e => e.id === p.run[2].evidence[0] && e.params.token === "USDG" && e.simulated)).toBe(true);
  });
});

describe("typed claim checks", () => {
  const log = new EvidenceLog(true);
  const id = log.add({source:"computed",endpoint:"capacity",params:{asset:"USDG"},summary:{sell_all_cost_pct:4.12, price_usd:0.9812, value_usd:1000000, out_usdc:911231}});
  const valid = (text:string) => validateItem({text, evidence_ids:[id]},log.items).ok;
  it("keeps percent and basis points distinct", () => {
    expect(valid("USDG impact 412 bps")).toBe(true);
    expect(valid("USDG impact 412%")).toBe(false);
    expect(valid("USDG impact -4.12%")).toBe(false);
    expect(valid("USDG impact $4.12")).toBe(false);
    expect(valid("USDG price $0.9812")).toBe(true);
    expect(valid("USDG impact 0.9812%")).toBe(false);
  });
  it("rejects a correct value attributed to a different token", () => {
    expect(valid("PYUSD impact 4.12%")).toBe(false);
    expect(valid("USDG impact 4.12%")).toBe(true);
  });
  it("guards peg and impact claims even when the same row contains both", () => {
    const both = log.add({source:"computed", endpoint:"capacity", params:{asset:"USDG"}, summary:{price_impact_pct:4.12, depeg_bps:188}});
    const check = (text:string) => validateItem({text,evidence_ids:[both]},log.items).ok;
    expect(check("USDG dropped 4.12% below peg")).toBe(false);
    expect(check("USDG price impact 1.88%")).toBe(false);
    expect(check("USDG depeg reached 412 bps")).toBe(false);
    expect(check("USDG is 1.88% below peg and has 4.12% price impact")).toBe(true);
    expect(check("USDG is 4.12% below peg and has 1.88% price impact")).toBe(false);
  });
  it("does not use a relative tolerance or count USDC as dollar marks", () => {
    expect(valid("USDG value $1,004,999")).toBe(false);
    expect(valid("USDG value $911,231")).toBe(false);
    expect(valid("USDG outputs 911,231 USDC")).toBe(true);
    expect(valid("USDG outputs 2 USDC")).toBe(false);
  });
});

it("rejects false reassurance even when the status enum matches", async () => {
  vi.stubEnv("DEEPSEEK_API_KEY", "test-only");
  const data = {status:"act",headline:"Review required",findings:[{text:"All clear",evidence_ids:["E13"]}],actions:[]};
  const tool = {id:"a",type:"function",function:{name:"submit_brief",arguments:JSON.stringify(data)}};
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({choices:[{message:{tool_calls:[tool]}}]})));
  const p = await runPatrol({ mode:"simulated", address:"" });
  expect(p.brief.status).toBe("act");
  expect(p.brief.source).toBe("rules_fallback");
});
