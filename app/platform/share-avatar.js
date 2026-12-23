"use client";

import { useState } from "react";

export default function ShareAvatar({ path, name }) {
  const [message, setMessage] = useState("");
  const url = "https://www.avatarone.it" + path;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setMessage("Link copiato");
    } catch {
      setMessage("Copia il link: " + url);
    }
  }

  return (
    <div className="studio-card-actions studio-share">
      <button className="studio-button studio-button--secondary" type="button" onClick={copy}>Copia link</button>
      <a className="studio-button studio-button--secondary" href={`https://wa.me/?text=${encodeURIComponent("Parla con " + name + ": " + url)}`} target="_blank" rel="noreferrer">Condividi WhatsApp</a>
      <a className="studio-button studio-button--secondary" href={`https://api.qrserver.com/v1/create-qr-code/?size=600x600&data=${encodeURIComponent(url)}`} target="_blank" rel="noreferrer">QR code</a>
      {message ? <small role="status">{message}</small> : null}
    </div>
  );
}
