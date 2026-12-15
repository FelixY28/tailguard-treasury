// Gate between the model and the user: every number in a brief item must match a value in the
// evidence rows that item cites. Items that fail are blocked and never shown as findings.
import type { Evidence } from "../evidence";

export type BriefItem = { text: string; evidence_ids: string[] };
export type Checked = BriefItem & { ok: boolean; problems: string[] };

const UNIT: Record<string, number> = { k: 1e3, K: 1e3, m: 1e6, M: 1e6, b: 1e9, B: 1e9, bn: 1e9 };

// Numbers a reader would take as data. Evidence tags, dates and times are not claims.
export function extractNumbers(text: string) {
  const clean = text
    .replace(/\[E\d+\]/g, " ")
    .replace(/\bE\d+\b/g, " ")
    .replace(/\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?/g, " ")
    .replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, " ");
  const out: { raw: string; value: number; unit: "pct" | "bps" | "plain"; step: number }[] = [];
  const re = /(\$)?(\d[\d,]*(?:\.\d+)?)\s*(%|bps|bp|bn|[kKmMbB](?![a-zA-Z]))?/g;
  for (const m of clean.matchAll(re)) {
    // Time windows and ordinals ("24h", "7d", "1st") are wording, not data.
    const next = clean.slice((m.index ?? 0) + m[0].length);
    if (!m[3] && /^(h|d|st|nd|rd|th|-hour|-day|\s*hours?\b|\s*days?\b)/i.test(next)) continue;
    const digits = m[2].replace(/,/g, "");
    let value = Number(digits);
    const u = m[3];
    const decimals = digits.includes(".") ? digits.split(".")[1].length : 0;
    let unit: "pct" | "bps" | "plain" = "plain";
    let step = 10 ** -decimals; // the precision the text shows, e.g. "$1.31M" -> 10,000
    if (u === "%") unit = "pct";
    else if (u === "bps" || u === "bp") unit = "bps";
    else if (u && UNIT[u]) { value *= UNIT[u]; step *= UNIT[u]; }
    // Small bare counts ("3 slices", "2 pools") are wording, not data.
    if (unit === "plain" && !m[1] && !u && value <= 12 && decimals === 0) continue;
    out.push({ raw: m[0].trim(), value, unit, step });
  }
  return out;
}

function evidenceValues(rows: Evidence[]) {
  const vals: number[] = [];
  for (const e of rows) {
    for (const v of [...Object.values(e.summary), ...Object.values(e.params)]) {
      if (typeof v === "number") vals.push(v);
      else if (typeof v === "string") {
        // Values like "250,000 USDG" or "1.5": take the leading number.
        const m = v.match(/^\$?(-?\d[\d,]*(?:\.\d+)?)(?![\d-])/);
        if (m) vals.push(Number(m[1].replace(/,/g, "")));
      }
    }
  }
  return vals;
}

// A written number matches an evidence value if they agree to the precision the text shows
// (e.g. "$1.31M" matches 1,309,381) or within 0.5%. Percent and bps may be written either way.
function matches(n: ReturnType<typeof extractNumbers>[number], vals: number[]) {
  const forms = (v: number) => (n.unit === "pct" ? [v, v * 100] : n.unit === "bps" ? [v, v * 100, v * 10000] : [v]);
  return vals.some((v) => forms(v).some((c) => Math.abs(n.value - c) <= Math.max(Math.abs(c) * 0.005, n.step / 2) + 1e-9));
}

// `implicit` = evidence every item may use without citing (the treasury's own policy limits).
export function validateItem(item: BriefItem, evidence: Evidence[], implicit: string[] = []): Checked {
  const problems: string[] = [];
  const cited = item.evidence_ids.map((id) => evidence.find((e) => e.id === id));
  item.evidence_ids.forEach((id, i) => { if (!cited[i]) problems.push(`cites ${id}, which does not exist`); });
  const extra = implicit.map((id) => evidence.find((e) => e.id === id)).filter((e): e is Evidence => !!e);
  const vals = evidenceValues([...cited.filter((e): e is Evidence => !!e), ...extra]);
  for (const n of extractNumbers(item.text)) {
    if (!matches(n, vals)) problems.push(`"${n.raw}" is not in the cited evidence`);
  }
  if (extractNumbers(item.text).length > 0 && item.evidence_ids.length === 0) problems.push("states numbers but cites no evidence");
  return { ...item, ok: problems.length === 0, problems };
}

export function validateBrief(items: BriefItem[], evidence: Evidence[], implicit: string[] = []) {
  const checked = items.map((i) => validateItem(i, evidence, implicit));
  return { passed: checked.filter((c) => c.ok), blocked: checked.filter((c) => !c.ok) };
}
