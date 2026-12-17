"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

export default function ResponsiveNav({ sectorPage = false }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener("resize", close);
    return () => window.removeEventListener("resize", close);
  }, []);

  return <nav className={`landing-nav${open ? " menu-open" : ""}`}>
    <Link className="brand" href="/" onClick={() => setOpen(false)}><img className="landing-brand-mark" src="/icon.svg" alt="Logo AvatarOne"/><div>AvatarOne</div></Link>
    <button className="mobile-menu-button" type="button" aria-label={open ? "Chiudi menu" : "Apri menu"} aria-expanded={open} aria-controls="avatarone-nav-links" onClick={() => setOpen(value => !value)}><span/><span/><span/></button>
    <div className="nav-links" id="avatarone-nav-links">
      <Link href="/avatar" aria-current={pathname === "/avatar" ? "page" : undefined} onClick={() => setOpen(false)}>Per aziende</Link>
      <Link href="/privati" aria-current={pathname === "/privati" ? "page" : undefined} onClick={() => setOpen(false)}>Per privati</Link>
      {sectorPage ? <a href="#vantaggi" onClick={() => setOpen(false)}>Vantaggi</a> : <a href="/#funzioni" onClick={() => setOpen(false)}>Funzioni</a>}
      <a href="/#skill" onClick={() => setOpen(false)}>Skill</a>
      <a href="/mia-yacht" onClick={() => setOpen(false)}>MIA Yacht</a>
      {!sectorPage && <a href="/#pacchetti" onClick={() => setOpen(false)}>Pacchetti</a>}
      <Link href="/avatar/mia-nda" onClick={() => setOpen(false)}>Prova MIA</Link>
      <Link href="/client-login" onClick={() => setOpen(false)}>Area clienti</Link>
      <a className="nav-cta" href={sectorPage ? "#contatti" : "/#contatti"} onClick={() => setOpen(false)}>{sectorPage ? "Richiedi una demo" : "Richiedi preventivo"}</a>
    </div>
  </nav>;
}
