import Link from "next/link";
import { primaNotaAccount } from "../prima-nota-promotion";
import styles from "./prima-nota.module.css";

export const metadata = {
  title: "NDA Prima Nota · by AvatarOne",
  description: "Prima nota aziendale con lettura di scontrini e fatture, cassa, banca, carte ed esportazione Excel.",
  alternates: { canonical: "https://www.avatarone.it/prima-nota" }
};

const features = [
  ["Leggi scontrini e fatture", "Carica foto e PDF. Il sistema propone i dati che riesce a leggere e tu confermi il movimento."],
  ["Riunisci cassa, banca e carte", "Registra entrate e uscite di cassa, importa gli estratti conto da CSV e collega i giustificativi ai movimenti."],
  ["Chiedi a Mia cosa controllare", "L’assistente guidata ti aiuta a vedere le verifiche in sospeso, controllare i saldi e preparare il riepilogo."],
  ["Consegna il registro del mese", "Controlla i saldi, chiudi il periodo e scarica la prima nota in Excel per il commercialista."]
];

export default function PrimaNotaPage() {
  return (
    <main className={styles.page}>
      <nav className={styles.top} aria-label="Navigazione Prima Nota">
        <Link href="/">AvatarOne</Link>
        <a className={styles.secondary} href={primaNotaAccount}>Accedi all’area aziende</a>
      </nav>
      <section className={styles.hero} aria-labelledby="prima-nota-title">
        <div>
          <p className={styles.byline}>NDA Europe Srl · by AvatarOne</p>
          <h1 id="prima-nota-title">NDA Prima Nota</h1>
          <p>Organizza documenti, incassi e spese. A fine mese hai il registro pronto da condividere con il commercialista.</p>
          <div className={styles.actions}>
            <a className={styles.primary} href={primaNotaAccount}>Accedi all’area aziende</a>
            <a className={styles.secondary} href="#funzioni">Scopri le funzioni</a>
          </div>
        </div>
        <figure className={styles.photo}>
          <img src="/prima-nota/primanota-ufficio.webp" alt="Due colleghi controllano incassi e spese con il portatile e le ricevute" width="1200" height="800" fetchPriority="high" decoding="async" />
        </figure>
      </section>
      <section className={styles.details} id="funzioni" aria-labelledby="prima-nota-features">
        <h2 id="prima-nota-features">Cosa puoi fare con Prima Nota</h2>
        <div className={styles.grid}>
          {features.map(([title, description]) => (
            <article key={title}>
              <h3>{title}</h3>
              <p>{description}</p>
            </article>
          ))}
        </div>
      </section>
      <section className={styles.offer} aria-labelledby="prima-nota-price">
        <div>
          <h2 id="prima-nota-price">59 € + IVA al mese per azienda</h2>
          <p>Per aziende con partita IVA italiana. Pagamento tramite bonifico a NDA Europe Srl, con fattura.</p>
        </div>
        <a className={styles.primary} href={primaNotaAccount}>Accedi all’area aziende</a>
      </section>
      <footer className={styles.footer}><Link href="/">Torna alla home AvatarOne</Link><span>NDA Europe Srl · P. IVA 13437020012</span></footer>
    </main>
  );
}
