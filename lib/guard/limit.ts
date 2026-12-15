// Usage limits for routes that spend paid or rate-limited calls (CoinGecko, Jupiter, Solana RPC, the model).
// In-memory per server instance: it stops a single visitor or a burst from draining the keys' quota,
// but it is not a global quota across serverless instances. Set provider-side budgets as well.

type Bucket = { hits: number[] };

export type LimitConfig = { windowMs: number; perClient: number; perDay: number };

export const DEFAULT_LIMITS: LimitConfig = {
  windowMs: 10 * 60_000,
  perClient: Number(process.env.PATROL_LIMIT_PER_10MIN || 6),
  perDay: Number(process.env.PATROL_LIMIT_PER_DAY || 300),
};

export class Limiter {
  private clients = new Map<string, Bucket>();
  private day = "";
  private dayCount = 0;
  constructor(private cfg: LimitConfig = DEFAULT_LIMITS, private now: () => number = Date.now) {}

  /** Records one call for `client` and says whether it may proceed. */
  take(client: string): { ok: true } | { ok: false; retryAfterSec: number; reason: "client" | "day" } {
    const t = this.now();
    const today = new Date(t).toISOString().slice(0, 10);
    if (today !== this.day) { this.day = today; this.dayCount = 0; }
    if (this.dayCount >= this.cfg.perDay) {
      const midnight = Date.parse(today + "T00:00:00Z") + 86_400_000;
      return { ok: false, reason: "day", retryAfterSec: Math.ceil((midnight - t) / 1000) };
    }
    const b = this.clients.get(client) ?? { hits: [] };
    b.hits = b.hits.filter((h) => t - h < this.cfg.windowMs);
    if (b.hits.length >= this.cfg.perClient) {
      this.clients.set(client, b);
      return { ok: false, reason: "client", retryAfterSec: Math.ceil((b.hits[0] + this.cfg.windowMs - t) / 1000) };
    }
    b.hits.push(t);
    this.clients.set(client, b);
    this.dayCount++;
    if (this.clients.size > 5000) this.prune(t);
    return { ok: true };
  }

  private prune(t: number) {
    for (const [k, b] of this.clients) if (!b.hits.some((h) => t - h < this.cfg.windowMs)) this.clients.delete(k);
  }
}

/** Short-lived cache for results whose inputs do not change (the recorded stress test). */
export class TtlCache<T> {
  private store = new Map<string, { at: number; value: T }>();
  constructor(private ttlMs: number, private now: () => number = Date.now) {}
  get(key: string): T | undefined {
    const e = this.store.get(key);
    if (!e) return undefined;
    if (this.now() - e.at >= this.ttlMs) { this.store.delete(key); return undefined; }
    return e.value;
  }
  set(key: string, value: T) { this.store.set(key, { at: this.now(), value }); }
}

/** Best-effort client key. On Vercel the first x-forwarded-for entry is the visitor's address. */
export function clientKey(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || req.headers.get("x-real-ip") || "unknown";
}

export function tooMany(retryAfterSec: number, reason: "client" | "day") {
  const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
  const error = reason === "day"
    ? "This demo has reached today's limit for live checks. The recorded simulation still works."
    : `Too many checks from this connection. Try again in about ${minutes} min, or use the recorded simulation.`;
  return Response.json({ error }, { status: 429, headers: { "Retry-After": String(retryAfterSec) } });
}

// One limiter per route family, shared across requests in this server instance.
export const patrolLimiter = new Limiter();
export const draftLimiter = new Limiter({ ...DEFAULT_LIMITS, perClient: 4 });
