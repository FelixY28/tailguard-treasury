// Every external call gets an ID (E1, E2, ...) so any number on screen can be traced back.
export type Evidence = {
  id: string;
  source: "coingecko" | "jupiter" | "solana";
  endpoint: string; // never contains a key
  params: Record<string, string>;
  fetchedAt: string;
  summary: Record<string, string | number | null>;
};

export class EvidenceLog {
  items: Evidence[] = [];
  add(e: Omit<Evidence, "id" | "fetchedAt">): string {
    const id = `E${this.items.length + 1}`;
    this.items.push({ ...e, id, fetchedAt: new Date().toISOString() });
    return id;
  }
}
