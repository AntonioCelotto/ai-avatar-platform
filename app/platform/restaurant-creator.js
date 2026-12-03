"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RestaurantCreator() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  async function createClient(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const input = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/restaurant-clients", {
        method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(input)
      });
      const value = await response.json();
      if (!response.ok) throw new Error(value.error || "Creazione non riuscita.");
      setResult(value);
      form.reset();
      router.refresh();
    } catch (reason) {
      setError(reason.message || "Creazione non riuscita.");
    } finally {
      setBusy(false);
    }
  }

  return <>
    <form className="platform-creator-card" onSubmit={createClient}>
      <strong>Nuovo cliente Mia Restaurant</strong>
      <p>Crea il totem del locale e pubblica il suo menu dal gestore dedicato.</p>
      <div className="creator-fields">
        <label>Nome del locale<input name="companyName" placeholder="Es. Green Bar Alessandria" minLength={2} maxLength={100} required /></label>
        <label>Nome della persona digitale<input name="avatarName" defaultValue="Mia" maxLength={40} required /></label>
        <label>URL HTTPS del logo<input name="logo" type="url" placeholder="https://…" maxLength={2048} /></label>
        <label>Colore del totem<input name="accent" type="color" defaultValue="#b9d642" /></label>
      </div>
      <button type="submit" className="creator-publish" disabled={busy}>{busy ? "Creazione in corso…" : "Crea cliente Mia Restaurant"}</button>
    </form>
    {error ? <p role="alert" className="creator-message creator-message--error">{error}</p> : null}
    {result ? <div className="creator-result" role="status">
      <div><strong>Cliente Mia Restaurant creato</strong><small>Il menu diventa visibile sul totem quando pubblichi le voci dal gestore.</small></div>
      <div className="creator-result-actions"><a href={result.menuPath}>Configura il menu</a><a href={result.publicPath} target="_blank" rel="noreferrer">Apri il totem</a></div>
    </div> : null}
  </>;
}
