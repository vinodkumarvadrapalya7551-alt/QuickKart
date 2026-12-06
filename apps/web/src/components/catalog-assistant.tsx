"use client";

import { useState } from "react";
import type { FormEvent } from "react";

type CatalogItem = {
  sku: string;
  name: string;
  unit: string;
  pricePaise: number;
  mrpPaise: number;
  available: boolean;
  tags: string[];
  category: { name: string };
};

type Turn = {
  role: "user" | "assistant";
  content: string;
  items?: CatalogItem[];
  mode?: string;
  source?: "database" | "demo";
  aiEnabled?: boolean;
};

export default function CatalogAssistant({ onAdd }: { onAdd: (item: CatalogItem) => void }) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const prompt = message.trim();
    if (!prompt || busy) return;

    setMessage("");
    setError("");
    setTurns((current) => [...current, { role: "user", content: prompt }]);
    setBusy(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: prompt }),
        cache: "no-store",
      });
      const result = await response.json() as {
        message?: string;
        items?: CatalogItem[];
        mode?: string;
        source?: "database" | "demo";
        aiEnabled?: boolean;
        error?: { message?: string };
      };
      if (!response.ok) throw new Error(result.error?.message || "The assistant could not complete that search");
      setTurns((current) => [...current, {
        role: "assistant",
        content: result.message || "Here are the catalog results.",
        items: result.items || [],
        mode: result.mode,
        source: result.source,
        aiEnabled: result.aiEnabled,
      }]);
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : "The assistant could not complete that search");
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className="assistant-widget">
      {open && (
        <section className="assistant-panel" aria-label="QuickKart catalog assistant">
          <header className="assistant-header">
            <div><strong>QuickKart assistant</strong><small>Catalog search only</small></div>
            <button type="button" aria-label="Close assistant" onClick={() => setOpen(false)}>×</button>
          </header>
          <div className="assistant-messages" aria-live="polite">
            {!turns.length && <p className="assistant-intro">Ask me to find groceries or wellness products from our catalog.</p>}
            {turns.map((turn, index) => (
              <article className={`assistant-turn ${turn.role}`} key={`${turn.role}-${index}`}>
                <p>{turn.content}</p>
                {turn.items?.map((item) => (
                  <div className="assistant-product" key={item.sku}>
                    <div><strong>{item.name}</strong><small>{item.unit} · ₹{(item.pricePaise / 100).toFixed(2)} · {item.available ? "In stock" : "Currently unavailable"}</small></div>
                    <button type="button" disabled={!item.available} onClick={() => onAdd(item)}>ADD</button>
                  </div>
                ))}
                {turn.role === "assistant" && turn.mode && (
                  <small className="assistant-mode">
                    {turn.source === "demo" ? "Sample catalog · local development" : turn.mode === "llm-catalog-tool" ? "AI catalog search" : turn.aiEnabled ? "AI available · catalog search used" : "Catalog search · LLM not configured"}
                  </small>
                )}
              </article>
            ))}
            {busy && <p className="assistant-status">Searching the catalog…</p>}
            {error && <p className="assistant-error" role="alert">{error}</p>}
          </div>
          <form className="assistant-form" onSubmit={sendMessage}>
            <input value={message} onChange={(event) => setMessage(event.target.value)} maxLength={500} placeholder="Try “show me apples”" aria-label="Ask the catalog assistant" />
            <button type="submit" disabled={busy || !message.trim()}>Send</button>
          </form>
          <small className="assistant-disclaimer">Not for medical or payment advice. Catalog availability can change.</small>
        </section>
      )}
      <button className="assistant-launcher" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? "Close assistant" : "Ask QuickKart"}
      </button>
    </aside>
  );
}
