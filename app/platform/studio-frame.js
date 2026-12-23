"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import LogoutButton from "./logout-button";
import "./studio-frame.css";

const overview = "/platform";
const navigation = [
  ["Panoramica", overview, "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z"],
  ["Persone digitali", overview + "#persone-digitali", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M5 21v-2a7 7 0 0 1 14 0v2"],
  ["Crea avatar", overview + "#nuovo-cliente", "M12 5v14 M5 12h14"],
  ["Knowledge", overview + "/knowledge", "M6 3h8l4 4v14H6z M14 3v5h4 M9 12h6 M9 16h6"],
  ["Skill e integrazioni", overview + "/skills", "M12 2l1.8 6.2L20 10l-6.2 1.8L12 18l-1.8-6.2L4 10l6.2-1.8z M19 15v6 M16 18h6"],
  ["Accessi clienti", overview + "/client-access", "M9 10a4 4 0 1 0-4-4 4 4 0 0 0 4 4 M12 9l8 8 M16 13l-2 2 M19 16l-2 2"],
  ["Configurazione e collaudo", overview + "#launch-center", "M5 3h14v18H5z M8 8h8 M8 12l2 2 4-4 M8 17h8"],
  ["Experience Studio", "/dashboard/experience", "M3 5h18v14H3z M10 9l5 3-5 3z"]
];

function subscribeHash(update) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

function activeLocation(pathname, hash) {
  if (pathname === overview) {
    return navigation.some(([, href]) => href === overview + hash) ? overview + hash : overview;
  }
  return pathname;
}

export default function StudioFrame({ children }) {
  const pathname = usePathname();
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => "");
  const current = activeLocation(pathname, hash);
  const title = navigation.find(([, href]) => href === current)?.[0] ?? "Studio AvatarOne";

  return (
    <div className="studio-workspace">
      <aside className="studio-sidebar">
        <Link className="studio-brand" href={overview}>
          <span className="studio-mark" aria-hidden="true">A<span>1</span></span>
          <span>AvatarOne <small>New Digital App</small></span>
        </Link>
        <div className="studio-nav-title">Studio AvatarOne</div>
        <nav className="studio-nav" aria-label="Menu Studio AvatarOne">
          {navigation.map(([label, href, icon]) => (
            <a key={href} href={href} aria-current={href === current ? href.includes("#") ? "location" : "page" : undefined}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={icon} /></svg>
              {label}
            </a>
          ))}
        </nav>
        <div className="studio-sidebar-footer"><LogoutButton /></div>
      </aside>

      <div className="studio-workspace-content">
        <header className="studio-topbar">
          <span>{title}</span>
          <span className="studio-badge studio-badge--info">Amministrazione</span>
        </header>
        {children}
      </div>
    </div>
  );
}
