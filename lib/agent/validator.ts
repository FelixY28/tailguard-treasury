// Gate between the model and the user: every number in a brief item must match a value in the
// evidence rows that item cites. Items that fail are blocked and never shown as findings.
import type { Evidence } from "../evidence";

export type BriefItem = { text: string; evidence_ids: string[] };
export type Checked = BriefItem & { ok: boolean; problems: string[] };

const UNIT: Record<string, number> = { k: 1e3, K: 1e3, m: 1e6, M: 1e6, b: 1e9, B: 1e9, bn: 1e9 };

type Metric = "peg" | "impact";
// Narrow guard against swapping a peg deviation and a trade impact, even if
// both are present in the same row. It does not infer arbitrary financial facts.
function metricNear(before: string, after: string): Metric | undefined {
  const left = before.split(/[,;.!?%]|\b(?:and|but|while|versus|vs)\b/i).pop()!.slice(-60);
  if (/^\s*(?:(?:below|above|off|from)\s+(?:(?:the|its)\s+)?(?:\$1\s*)?|de-?)?peg\b/i.test(after)) return "peg";
  if (/^\s*(?:price\s+|exit\s+|sale\s+|trade\s+)?(?:impact|cost)\b/i.test(after)) return "impact";
  if (/\b(?:de-?peg(?:ged|ging)?|peg|peg deviation|off parity)\b/i.test(left)) return "peg";
  if (/\b(?:impact|costs?|selling|sale|exit fee)\b/i.test(left)) return "impact";
}

// Numbers a reader would take as data. Evidence tags, dates and times are not claims.
export function extractNumbers(text: string) {
  const clean = text
    .replace(/\[E\d+\]/g, " ")
    .replace(/\bE\d+\b/g, " ")
    .replace(/\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?/g, " ")
    .replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, " ");
  const out: { raw: string; value: number; unit: "pct" | "bps" | "plain" | "usdc"; step: number; metric?: Metric }[] = [];
  const re = /(\$)?(\d[\d,]*(?:\.\d+)?)\s*(%|bps|bp|bn|[kKmMbB](?![a-zA-Z]))?/g;
  for (const m of clean.matchAll(re)) {
    // Time windows and ordinals ("24h", "7d", "1st") are wording, not data.
    const next = clean.slice((m.index ?? 0) + m[0].length);
    if (!m[3] && !m[1] && /^(h\b|d\b|st\b|nd\b|rd\b|th\b|-hour|-day|\s*hours?\b|\s*days?\b)/i.test(next)) continue;
    const digits = m[2].replace(/,/g, "");
    let value = Number(digits);
    const u = m[3];
    const decimals = digits.includes(".") ? digits.split(".")[1].length : 0;
    let unit: "pct" | "bps" | "plain" | "usdc" = "plain";
    let step = 10 ** -decimals; // the precision the text shows, e.g. "$1.31M" -> 10,000
    if (u === "%") unit = "pct";
    else if (u === "bps" || u === "bp") unit = "bps";
    else if (u && UNIT[u]) { value *= UNIT[u]; step *= UNIT[u]; }
    // Small bare counts ("3 slices", "2 pools") are wording, not data.
    if (unit === "plain" && /^\s*USDC\b/i.test(next)) unit = "usdc";
    if (unit === "plain" && !m[1] && !u && value <= 12 && decimals === 0 && /^\s*(slices?|pools?|assets?|steps?|checks?|trades?)\b/i.test(next)) continue;
    if (/[-−]$/.test(clean.slice(0, m.index))) value *= -1;
    const metric = unit === "pct" || unit === "bps" ? metricNear(clean.slice(0, m.index), next) : undefined;
    out.push({ raw: m[0].trim(), value, unit, step, metric });
  }
  return out;
}

// Only named, typed fields are numeric evidence. Never match arbitrary digits in a
// timestamp, URL, provider error, identifier or free-form note. Keep this file
// importable by the standalone Node eval script (no runtime TS dependencies).
const ticker = /\b(USDC|USDT|PYUSD|USDG|USDS|USDE|USDY|USYC|BUIDL|JUPUSD)\b/gi;
const symbols = (text: string) => [...new Set((text.replaceAll("_", " ").match(ticker) ?? []).map(x => x.toUpperCase()))];
type Fact = { unit: "pct" | "bps" | "usd" | "usdc" | "plain"; value: number; metric?: Metric };
function evidenceValues(rows: Evidence[], subject?: string) {
  const vals: Fact[] = [];
  for (const e of rows) {
    const asset = symbols(e.params.asset || e.params.token || e.params.sell || "")[0];
    if (subject && asset && subject !== asset) continue;
    for (const [key, value] of Object.entries(e.summary)) {
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      const symbol = symbols(key)[0];
      if (subject && symbol && subject !== symbol && !/(?:_usdc$|^usdc_out$)/i.test(key)) continue;
      const metric = /depeg|peg_deviation/i.test(key) ? "peg" : /impact|cost/i.test(key) ? "impact" : undefined;
      if (/(?:^|_)pct(?:_|$)/i.test(key)) vals.push({ unit: "pct", value, metric });
      else if (/(?:^|_)bps(?:_|$)/i.test(key)) vals.push({ unit: "bps", value, metric });
      else if (/(?:_usdc$|^usdc_out$)/i.test(key)) vals.push({ unit: "usdc", value });
      else if (/_usd$|_price_(before|now)$/i.test(key) || e.endpoint.includes("token_price")) {
        // Untagged mint prefixes cannot verify claims about a specific token.
        if (subject && !asset && !symbol && e.endpoint.includes("token_price")) continue;
        vals.push({ unit: "usd", value });
      } else vals.push({ unit: "plain", value });
    }
    const sell = e.params.sell?.match(/^([\d,.]+)\s+[A-Za-z]+$/);
    if (sell) vals.push({ unit: "plain", value: Number(sell[1].replaceAll(",", "")) });
  }
  return vals;
}

// Compare like units at the precision shown. 412 bps = 4.12%, never 412%.
// A blanket relative tolerance would admit a $5,000 error on a $1M quote.
function matches(n: ReturnType<typeof extractNumbers>[number], vals: Fact[]) {
  const unit = n.raw.startsWith("$") ? "usd" : n.unit;
  return vals.some((v) => {
    if (n.metric && n.metric !== v.metric) return false;
    let value = v.value;
    if (unit === "pct" && v.unit === "bps") value /= 100;
    else if (unit === "bps" && v.unit === "pct") value *= 100;
    else if (v.unit !== unit) return false;
    return Math.abs(n.value - value) <= n.step / 2 + 1e-9;
  });
}

// `implicit` = evidence every item may use without citing (the treasury's own policy limits).
export function validateItem(item: BriefItem, evidence: Evidence[], implicit: string[] = []): Checked {
  const problems: string[] = [];
  const cited = item.evidence_ids.map((id) => evidence.find((e) => e.id === id));
  item.evidence_ids.forEach((id, i) => { if (!cited[i]) problems.push(`cites ${id}, which does not exist`); });
  const extra = implicit.map((id) => evidence.find((e) => e.id === id)).filter((e): e is Evidence => !!e);
  const subjects = symbols(item.text);
  const tokens = subjects.filter(x => x !== "USDC");
  if (tokens.length > 1 && extractNumbers(item.text).length) problems.push("ambiguous multi-asset claim");
  const subject = tokens[0] || subjects[0];
  const valid = cited.filter((e): e is Evidence => !!e);
  const vals = evidenceValues([...valid, ...extra], subject);
  if (subject && valid.length && valid.every(e => {
    const symbol = symbols(e.params.asset || e.params.token || e.params.sell || "")[0];
    return !!symbol && symbol !== subject;
  })) problems.push("wrong asset for cited evidence");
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
