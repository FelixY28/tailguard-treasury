// The patrol agent. The model chooses which tools to call and when to stop; code computes every
// number; the validator blocks any brief item whose numbers are not in the evidence it cites.
import { ASSETS } from "../assets";
import { EvidenceLog } from "../evidence";
import { getPools } from "../data/coingecko";
import { quoteToUsdc } from "../data/jupiter";
import { DEFAULT_POLICY, LIVE, scan, type Policy, type ScanResult } from "../exit/scan";
import { evaluate, type Finding } from "../exit/findings";
import { buildPlan, type PlanStep } from "../exit/plan";
import { chat, MODEL, type ChatMessage, type ToolSpec } from "./llm";
import { simulatedSources, SCENARIO } from "./scenario";
import { compare, RECORDED, toSnapshot, type Snapshot } from "./snapshot";
import { validateBrief, type BriefItem, type Checked } from "./validator";

export type RunStep = { n: number; tool: string; args: string; ms: number; evidence: string[]; note: string };
export type Brief = { status: "all_clear" | "watch" | "act"; headline: string; findings: Checked[]; actions: Checked[]; blocked: Checked[]; source: "agent" | "rules_fallback" };
export type PatrolResult = {
  mode: "live" | "simulated";
  scenario: typeof SCENARIO | null;
  startedAt: string;
  finishedAt: string;
  model: string;
  scan: ScanResult;
  ruleFindings: Finding[];
  plan: { steps: PlanStep[]; sellNowUsd: number; costNowUsd: number; evidenceId: string } | null;
  brief: Brief;
  run: RunStep[];
  snapshot: Snapshot;
  tokens: { prompt: number; completion: number };
};

const TOOLS: ToolSpec[] = [
  { type: "function", function: { name: "scan_treasury", description: "Read the treasury's cash-like holdings, prices, one-trade exit cost, how much can exit within policy, issuer controls, and the rule-based policy findings. Call this first.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
  { type: "function", function: { name: "compare_with_previous_run", description: "What changed since the previous patrol run (amounts, prices, exit cost).", parameters: { type: "object", properties: {}, additionalProperties: false } } },
  { type: "function", function: { name: "check_liquidity_pools", description: "Top DEX pools for one asset from CoinGecko on-chain data: reserves and 24h volume. Use it to explain why exit cost moved.", parameters: { type: "object", properties: { symbol: { type: "string", description: "Asset symbol, e.g. USDG" } }, required: ["symbol"], additionalProperties: false } } },
  { type: "function", function: { name: "quote_exit", description: "Ask Jupiter for the cost of selling a given amount of one asset for USDC. Use it to test a smaller sale size.", parameters: { type: "object", properties: { symbol: { type: "string" }, amount: { type: "number", description: "Token amount to sell, at most the holding" } }, required: ["symbol", "amount"], additionalProperties: false } } },
  { type: "function", function: { name: "build_exit_plan", description: "Build the step-by-step exit plan (what can be sold now within policy, what needs time or the issuer). Call it when any asset cannot fully exit within policy.", parameters: { type: "object", properties: {}, additionalProperties: false } } },
  {
    type: "function",
    function: {
      name: "submit_brief",
      description: "Finish the patrol with a brief for the treasury manager. Every number must be copied from a tool result and every item must list the evidence IDs (E#) it relies on.",
      parameters: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["all_clear", "watch", "act"] },
          headline: { type: "string", description: "One sentence, no more than 20 words." },
          findings: { type: "array", items: { type: "object", properties: { text: { type: "string" }, evidence_ids: { type: "array", items: { type: "string" } } }, required: ["text", "evidence_ids"] } },
          actions: { type: "array", items: { type: "object", properties: { text: { type: "string" }, evidence_ids: { type: "array", items: { type: "string" } } }, required: ["text", "evidence_ids"] } },
        },
        required: ["status", "headline", "findings", "actions"],
        additionalProperties: false,
      },
    },
  },
];

const SYSTEM = `You are Tailguard, a patrol agent for a Solana treasury that holds dollar cash: stablecoins and tokenized T-bill funds.
Your job on each run: find out whether the treasury could get its cash back today within its policy, explain anything that changed, and tell the manager what to do.

How to work:
- Start with scan_treasury. Then decide yourself what else to check. Call compare_with_previous_run to see what moved. When an asset's exit cost or price moved, call check_liquidity_pools for it to find the cause. When an asset cannot fully exit within policy, call build_exit_plan. You may call quote_exit to test a smaller sale.
- Do not call tools you do not need. When nothing is wrong, say so briefly.
- Finish by calling submit_brief exactly once.

Rules for the brief:
- Every number you write must be copied from a tool result, with the same value. Do not compute new numbers (no sums, differences or ratios of your own). If you need a number that no tool gave you, leave it out.
- Do not speculate or add comparisons and conclusions that no tool result supports. Each sentence states a fact from a tool, or a proposal that follows directly from one.
- Each finding and action lists the evidence IDs (E#) whose values it uses. Cite the specific rows, not all of them.
- status: "act" if any rule-based finding has severity act; "watch" if only watch; otherwise "all_clear".
- Write money as $5.78M, $116.3K or $116,311 and costs as 0.42%; never write internal field names such as exitable_now_usd.
- Plain English for a finance reader. No hype. Issuer controls such as "can move tokens from any wallet" are powers, not evidence of misuse; do not imply wrongdoing.
- At most 3 findings and 3 actions. Each is one short sentence of no more than 30 words. The page already shows the treasury totals, so do not restate them in a finding.
- A finding says what is wrong, how big, and why (for example, which pool shrank). Leave out detail a finance lead does not need to decide, such as unrelated pools.
- Actions are proposals; a human approves and signs any trade.`;

function compactScan(s: ScanResult, findings: Finding[]) {
  return {
    data_mode: s.mode,
    scanned_at: s.scannedAt,
    policy: { evidence: s.policyEvidence, max_exit_cost_pct: s.policy.maxExitCostBps / 100, depeg_watch_pct: s.policy.depegWatchBps / 100, depeg_act_pct: s.policy.depegActBps / 100 },
    totals: { evidence: s.totals.evidence, value_usd: Math.round(s.totals.valueUsd), exitable_now_usd: Math.round(s.totals.exitableNowUsd), needs_plan_usd: Math.round(s.totals.needsPlanUsd) },
    assets: s.rows.map((r) => ({
      symbol: r.symbol,
      evidence: r.computedEvidence,
      quote_evidence: r.dex.evidence[0] ?? null,
      price_evidence: r.priceEvidence,
      value_usd: Math.round(r.valueUsd),
      price_usd: r.priceUsd != null ? Number(r.priceUsd.toFixed(4)) : null,
      depeg_pct: r.depegBps != null ? Number((r.depegBps / 100).toFixed(2)) : null,
      one_trade_cost_pct: r.dex.fullImpactBps != null ? Number((r.dex.fullImpactBps / 100).toFixed(3)) : r.dex.status === "base" ? 0 : null,
      exitable_usd: Math.round(r.dex.exitableUsd),
      exitable_pct: r.valueUsd ? Number(((r.dex.exitableUsd / r.valueUsd) * 100).toFixed(1)) : 0,
      issuer_controls: r.powers ? { evidence: r.powers.evidenceId, list: r.powers.list.filter((p) => p.level !== "info").map((p) => p.label), change: r.powers.check.status } : null,
      issuer_redemption: `${r.issuer.who}${r.issuer.verified ? "" : " (unverified)"}`,
    })),
    rule_findings: findings.map((f) => ({ severity: f.severity, asset: f.symbol, text: f.text, evidence: f.evidence })),
  };
}

export async function runPatrol(opts: { address: string; mode: "live" | "simulated"; previous?: Snapshot | null; policy?: Policy }): Promise<PatrolResult> {
  const startedAt = new Date().toISOString();
  const sim = opts.mode === "simulated" ? simulatedSources() : null;
  const log = new EvidenceLog(!!sim);
  const policy = opts.policy ?? DEFAULT_POLICY;
  const run: RunStep[] = [];
  const tokens = { prompt: 0, completion: 0 };
  let scanned: ScanResult | null = null;
  let findings: Finding[] = [];
  let plan: PatrolResult["plan"] = null;
  const address = sim ? SCENARIO.baseAddress : opts.address;
  const previous = sim ? RECORDED : opts.previous ?? RECORDED;

  const ensureScan = async () => {
    if (!scanned) { scanned = await scan(address, policy, sim ?? LIVE, log); findings = evaluate(scanned); }
    return scanned;
  };
  const assetOf = (sym: unknown) => ASSETS.find((a) => a.symbol.toLowerCase() === String(sym ?? "").toLowerCase());

  async function callTool(name: string, args: Record<string, unknown>): Promise<{ result: unknown; note: string }> {
    switch (name) {
      case "scan_treasury": {
        const s = await ensureScan();
        return { result: compactScan(s, findings), note: `${s.rows.length} assets, ${findings.length} rule findings` };
      }
      case "compare_with_previous_run": {
        const s = await ensureScan();
        const c = compare(previous, s, log);
        return { result: { evidence: c.evidenceId, previous_run_at: c.previousAt, previous_kind: c.previousKind, changes: c.lines }, note: `vs ${c.previousKind} run ${c.previousAt.slice(0, 16)}` };
      }
      case "check_liquidity_pools": {
        const a = assetOf(args.symbol);
        if (!a) return { result: { error: "unknown asset" }, note: "unknown asset" };
        if (a.symbol === "USDC") return { result: { note: "USDC is the exit currency; no pool check needed." }, note: "skipped" };
        const { pools, evidenceId } = sim ? sim.pools(a, log) : await getPools(a.mint, a.symbol, log);
        return { result: { evidence: evidenceId, pools: pools.map((p) => ({ name: p.name, dex: p.dex, reserve_usd: Math.round(p.reserveUsd), volume_24h_usd: Math.round(p.volume24hUsd) })) }, note: `${a.symbol}: ${pools.length} pools` };
      }
      case "quote_exit": {
        const a = assetOf(args.symbol);
        const s = await ensureScan();
        const row = s.rows.find((r) => r.symbol === a?.symbol);
        if (!a || !row) return { result: { error: "asset not held" }, note: "asset not held" };
        const amount = Math.min(Math.max(Number(args.amount) || 0, 1), row.amount);
        const q = sim ? await sim.quote(a, amount, log) : await quoteToUsdc(a.mint, a.symbol, a.decimals, amount, log);
        return { result: q.ok ? { evidence: q.evidenceId, sell: Math.round(amount), cost_pct: Number((q.impactBps / 100).toFixed(3)), out_usdc: Math.round(q.outUsdc) } : { evidence: q.evidenceId, error: q.reason }, note: `${Math.round(amount).toLocaleString("en-US")} ${a.symbol}` };
      }
      case "build_exit_plan": {
        const s = await ensureScan();
        plan = buildPlan(s, log);
        return { result: { evidence: plan.evidenceId, sell_now_usd: Math.round(plan.sellNowUsd), sell_now_est_cost_usd: Math.round(plan.costNowUsd), steps: plan.steps.map((x) => ({ asset: x.symbol, kind: x.kind, text: x.text, evidence: x.evidence })) }, note: `${plan.steps.length} steps` };
      }
      default:
        return { result: { error: `unknown tool ${name}` }, note: "unknown tool" };
    }
  }

  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM },
    { role: "user", content: `Run a patrol now for treasury wallet ${address}. Data mode: ${sim ? `SIMULATED stress test ("${SCENARIO.title}"); say so in the headline` : "live"}. Time: ${startedAt}.` },
  ];
  let submitted: { status: Brief["status"]; headline: string; findings: BriefItem[]; actions: BriefItem[] } | null = null;

  for (let turn = 0; turn < 10 && !submitted; turn++) {
    const { message, usage } = await chat(messages, TOOLS);
    tokens.prompt += usage?.prompt_tokens ?? 0;
    tokens.completion += usage?.completion_tokens ?? 0;
    messages.push({ role: "assistant", content: message.content ?? null, tool_calls: message.tool_calls });
    if (!message.tool_calls?.length) {
      messages.push({ role: "user", content: "Continue: call the tools you need, then submit_brief." });
      continue;
    }
    for (const tc of message.tool_calls) {
      const t0 = Date.now();
      let args: Record<string, unknown> = {};
      try { args = JSON.parse(tc.function.arguments || "{}"); } catch { /* invalid JSON -> empty args */ }
      const before = log.items.length;
      if (tc.function.name === "submit_brief") {
        submitted = {
          status: ["all_clear", "watch", "act"].includes(String(args.status)) ? (args.status as Brief["status"]) : "watch",
          headline: String(args.headline ?? ""),
          findings: Array.isArray(args.findings) ? (args.findings as BriefItem[]) : [],
          actions: Array.isArray(args.actions) ? (args.actions as BriefItem[]) : [],
        };
        run.push({ n: run.length + 1, tool: "submit_brief", args: `${submitted.findings.length} findings, ${submitted.actions.length} actions`, ms: Date.now() - t0, evidence: [], note: submitted.status });
        messages.push({ role: "tool", tool_call_id: tc.id, content: "received" });
        continue;
      }
      let content: string;
      let note: string;
      try {
        const r = await callTool(tc.function.name, args);
        content = JSON.stringify(r.result);
        note = r.note;
      } catch (e) {
        content = JSON.stringify({ error: e instanceof Error ? e.message : "tool failed" });
        note = "error";
      }
      run.push({ n: run.length + 1, tool: tc.function.name, args: Object.keys(args).length ? JSON.stringify(args) : "", ms: Date.now() - t0, evidence: log.items.slice(before).map((e) => e.id), note });
      messages.push({ role: "tool", tool_call_id: tc.id, content });
    }
  }

  const s = await ensureScan();
  const evidence = log.items;
  let brief: Brief;
  if (submitted) {
    const items = [...submitted.findings.map((f) => ({ ...f, kind: "finding" })), ...submitted.actions.map((a) => ({ ...a, kind: "action" }))]
      .map((i) => ({ text: String(i.text ?? ""), evidence_ids: Array.isArray(i.evidence_ids) ? i.evidence_ids.map(String) : [], kind: i.kind }));
    const v = validateBrief(items, evidence, [s.policyEvidence]);
    const headlineCheck = validateBrief([{ text: submitted.headline, evidence_ids: [...new Set(items.flatMap((i) => i.evidence_ids))] }], evidence, [s.policyEvidence]);
    const kindOf = new Map(items.map((i) => [i.text, i.kind]));
    brief = {
      status: submitted.status,
      headline: headlineCheck.passed.length ? submitted.headline : "Brief headline withheld: it contained a number not found in the evidence.",
      findings: v.passed.filter((c) => kindOf.get(c.text) === "finding"),
      actions: v.passed.filter((c) => kindOf.get(c.text) === "action"),
      blocked: [...v.blocked, ...headlineCheck.blocked],
      source: "agent",
    };
  } else {
    brief = {
      status: findings.some((f) => f.severity === "act") ? "act" : findings.length ? "watch" : "all_clear",
      headline: "The agent did not finish; showing the rule-based findings only.",
      findings: findings.map((f) => ({ text: f.text, evidence_ids: f.evidence, ok: true, problems: [] })),
      actions: [],
      blocked: [],
      source: "rules_fallback",
    };
  }
  if (!plan && s.totals.needsPlanUsd > 1) plan = buildPlan(s, log);

  return {
    mode: opts.mode, scenario: sim ? SCENARIO : null, startedAt, finishedAt: new Date().toISOString(), model: MODEL,
    scan: { ...s, evidence: log.items }, ruleFindings: findings, plan, brief, run, snapshot: toSnapshot(s), tokens,
  };
}
