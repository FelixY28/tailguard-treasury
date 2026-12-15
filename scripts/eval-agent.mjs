// Runs the patrol agent N times and checks each run independently of the app.
// Usage: node scripts/eval-agent.mjs <simulated|live> [runs] [baseUrl] [address]
// Pass rule: every shown number re-validates against the evidence it cites, every cited ID exists,
// the status matches the rule-based severity, and a planted fake number is always blocked.
import { writeFileSync, mkdirSync } from "node:fs";
import { validateItem } from "../lib/agent/validator.ts";

const mode = process.argv[2] === "live" ? "live" : "simulated";
const runs = Number(process.argv[3] || 10);
const base = process.argv[4] || "http://localhost:3005";
const address = process.argv[5] || "9DrvZvyWh1HuAoZxvYWMvkf2XCzryCpGgHqrMjyDWpmo";

const rows = [];
let failures = 0;
for (let i = 1; i <= runs; i++) {
  const t0 = Date.now();
  const res = await fetch(`${base}/api/patrol`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ mode, address }) });
  const r = await res.json();
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  if (!res.ok) { failures++; rows.push({ run: i, ok: false, error: r.error }); console.log(`run ${i}: ERROR ${r.error}`); continue; }

  const ev = r.scan.evidence;
  const ids = new Set(ev.map((e) => e.id));
  const policy = [r.scan.policyEvidence];
  const shown = [...r.brief.findings, ...r.brief.actions];
  const problems = [];
  for (const item of shown) {
    const v = validateItem({ text: item.text, evidence_ids: item.evidence_ids }, ev, policy);
    if (!v.ok) problems.push(`shown item fails re-check: ${v.problems.join("; ")}`);
    for (const id of item.evidence_ids) if (!ids.has(id)) problems.push(`missing ${id}`);
  }
  const expected = r.ruleFindings.some((f) => f.severity === "act") ? "act" : r.ruleFindings.length ? "watch" : "all_clear";
  if (r.brief.status !== expected) problems.push(`status ${r.brief.status}, rules say ${expected}`);
  if (r.brief.source !== "agent") problems.push("agent did not submit a brief");
  if (mode === "simulated" && !ev.every((e) => e.simulated)) problems.push("a simulated run has an unlabelled evidence row");

  // Planted number: copy a shown item, inject a value that is in no evidence row; it must be blocked.
  const victim = shown.find((x) => x.evidence_ids.length) ?? { text: "Exit cost", evidence_ids: [r.scan.totals.evidence] };
  const planted = validateItem({ text: `${victim.text} Extra loss 7.77% ($123,457).`, evidence_ids: victim.evidence_ids }, ev, policy);
  if (planted.ok) problems.push("planted number was NOT blocked");

  const tools = r.run.map((s) => s.tool).join(" > ");
  const numbers = shown.reduce((n, x) => n + (x.text.match(/\d/g) ? (x.text.match(/\$?\d[\d,]*(\.\d+)?\s*(%|bps|[KMB])?/g) || []).length : 0), 0);
  const ok = problems.length === 0;
  if (!ok) failures++;
  rows.push({ run: i, ok, status: r.brief.status, shown: shown.length, numbers, blocked: r.brief.blocked.length, plantedBlocked: !planted.ok, tools, secs: Number(secs), tokens: r.tokens.prompt + r.tokens.completion, problems });
  console.log(`run ${i}: ${ok ? "PASS" : "FAIL"} · ${r.brief.status} · ${shown.length} items, ${numbers} numbers · blocked ${r.brief.blocked.length} · planted blocked: ${!planted.ok} · ${secs}s · ${tools}${problems.length ? "\n   " + problems.join("\n   ") : ""}`);
}

const summary = {
  mode, runs, passed: runs - failures, at: new Date().toISOString(),
  numbersChecked: rows.reduce((s, r) => s + (r.numbers || 0), 0),
  itemsBlockedByValidator: rows.reduce((s, r) => s + (r.blocked || 0), 0),
  plantedBlocked: rows.filter((r) => r.plantedBlocked).length,
  avgSeconds: Number((rows.reduce((s, r) => s + (r.secs || 0), 0) / rows.length).toFixed(1)),
  avgTokens: Math.round(rows.reduce((s, r) => s + (r.tokens || 0), 0) / rows.length),
  rows,
};
mkdirSync(new URL("../docs/submission/", import.meta.url), { recursive: true });
writeFileSync(new URL(`../docs/submission/agent-eval-${mode}.json`, import.meta.url), JSON.stringify(summary, null, 2) + "\n");
console.log(`\n${summary.passed}/${runs} runs passed · ${summary.numbersChecked} numbers shown and checked · ${summary.itemsBlockedByValidator} items blocked · planted number blocked in ${summary.plantedBlocked}/${runs} · avg ${summary.avgSeconds}s, ${summary.avgTokens} tokens`);
process.exit(failures ? 1 : 0);
