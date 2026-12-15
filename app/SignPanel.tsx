"use client";

import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";
import { VersionedTransaction } from "@solana/web3.js";
import { useEffect, useState } from "react";
import { ASSETS, USDC_MINT } from "../lib/assets";
import type { ScanResult } from "../lib/exit/scan";
import type { makeDraft } from "../lib/data/swap";
import styles from "./SignPanel.module.css";

type Draft = Awaited<ReturnType<typeof makeDraft>>;
const supported = ASSETS.filter((a) => a.pegType === "usd" && a.mint !== USDC_MINT && a.symbol !== "BUIDL");

export function SignPanel({ scan }: { scan: ScanResult }) {
  const { publicKey } = useWallet();
  if (scan.mode !== "live") return null;
  return <section id="sign" className={styles.panel}>
    <div className={styles.row}>
      <h3>Review a small swap</h3>
      <WalletMultiButton />
    </div>
    <p>This uses real funds on Solana mainnet. Up to 25 stablecoin units and 25 USDC quoted, plus SOL fees. Only you can approve a swap.</p>
    {publicKey?.toBase58() === scan.address ?
      <Swap key={scan.address + scan.scannedAt} owner={scan.address} /> :
      <p role="status">{publicKey ? "The connected wallet differs from this scan. Run a live check with your own address first." :
        "Connect the wallet you scanned to request a fresh Jupiter quote."}</p>}
  </section>;
}

function Swap({owner}: {owner:string}) {
  const {connection} = useConnection();
  const {publicKey, sendTransaction, connected} = useWallet();
  const [symbol, setSymbol] = useState("USDT");
  const [amount, setAmount] = useState("1");
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState("");
  const [signature, setSignature] = useState("");
  const ready = connected && publicKey?.toBase58() === owner && !busy;

  useEffect(() => {
    if (!draft) return;
    const timer = setTimeout(() => {
      setDraft(null);
      setMessage("Quote expired. Request a new draft.");
    }, Math.max(0, draft.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [draft]);

  function reset() { setDraft(null); setMessage(""); setSignature(""); }

  async function quote() {
    if (!ready) return;
    setBusy(true); reset();
    try {
      const res = await fetch("/api/swap/draft", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: "live", address: owner, owner, symbol, amount }),
        signal: AbortSignal.timeout(40_000),
      });
      const j = await res.json();
      if (!res.ok) { setMessage(j.error || "No quote available."); return; }
      if (j.owner !== owner || j.summary.sell !== amount + " " + symbol || !(j.expiresAt > Date.now())) throw Error();
      setDraft(j);
    } catch { setMessage("No fresh draft available. Request a new quote."); }
    finally { setBusy(false); }
  }
  async function approve() {
    if (!ready || !draft || !publicKey) return;
    setBusy(true); reset();
    try {
      const tx = VersionedTransaction.deserialize(Uint8Array.from(atob(draft.transaction), c => c.charCodeAt(0)));
      if (!tx.message.staticAccountKeys[0].equals(publicKey) || tx.signatures.length !== 1 ||
          draft.owner !== owner || draft.expiresAt <= Date.now() || draft.summary.sell !== amount + " " + symbol) {
        setMessage("Draft expired or wallet changed. Request a new quote."); return;
      }
      const sig = await sendTransaction(tx, connection, {skipPreflight: false, maxRetries: 2});
      setSignature(sig);
    } catch { setMessage("Wallet cancelled or submission failed. Check wallet activity before retrying."); }
    finally { setBusy(false); }
  }

  return <>
    <div className={styles.row}>
      <label>Sell<select disabled={busy} value={symbol} onChange={(e) => {reset(); setSymbol(e.target.value);}}>
        {supported.map((a) => <option key={a.mint}>{a.symbol}</option>)}
      </select></label>
      <label>Amount<input value={amount} disabled={busy} inputMode="decimal" maxLength={12} onChange={(e) => {reset(); setAmount(e.target.value);}} /></label>
      <button type="button" className={styles.action} disabled={!ready || !Number(amount)} onClick={quote}>
        {busy ? "Waiting…" : "Get Jupiter draft"}
      </button>
    </div>
    {draft && <div className={styles.review}>
      <strong>{draft.summary.sell} → {draft.summary.expectedUsdc} USDC</strong>
      <p>Quoted minimum {draft.summary.receiveAtLeastUsdc} USDC. Impact {draft.summary.priceImpactPct.toFixed(3)}%. Slippage allowance {draft.summary.slippagePct}%. Route via {draft.summary.route}.</p>
      <p>Open within 30 seconds of quote. Check the tokens, amounts and SOL fees in your wallet. Approval submits this swap.</p>
      <button type="button" className={styles.action} disabled={!ready} onClick={approve}>Review in wallet</button>
    </div>}
    <div role="status">{message || (signature && <>Submitted, pending confirmation. <a href={"https://solscan.io/tx/" + encodeURIComponent(signature)} target="_blank" rel="noreferrer">Check Solscan ↗</a></>)}</div>
  </>;
}
