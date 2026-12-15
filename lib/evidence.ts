// Every external call (and every number the code derives from them) gets an ID (E1, E2, ...)
// so any number on screen or in the agent's brief can be traced back.
export type Evidence = {
  id: string;
  source: "coingecko" | "jupiter" | "solana" | "computed";
  endpoint: string; // never contains a key
  params: Record<string, string>;
  fetchedAt: string;
  summary: Record<string, string | number | null>;
  simulated?: boolean; // true = stress-test scenario data, never live
};

export class EvidenceLog {
  items: Evidence[] = [];
  constructor(private simulated = false) {}
  add(e: Omit<Evidence, "id" | "fetchedAt" | "simulated">, fetchedAt?: string): string {
    const id = `E${this.items.length + 1}`;
    this.items.push({ ...e, id, fetchedAt: fetchedAt ?? new Date().toISOString(), ...(this.simulated ? { simulated: true } : {}) });
    return id;
  }
  get(id: string) {
    return this.items.find((e) => e.id === id);
  }
}
