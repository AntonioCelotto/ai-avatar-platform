import Link from "next/link";
import styles from "./prima-nota/prima-nota.module.css";

export const primaNotaAccount = "https://mia-prima-nota-nda.new-digital-0805.chatgpt.site/account";

export default function PrimaNotaPromotion() {
  return (
    <section className={styles.promotion} id="prima-nota" aria-labelledby="prima-nota-home-title">
      <div className={styles.promotionCopy}>
        <p className={styles.byline}>by AvatarOne</p>
        <h2 id="prima-nota-home-title">Prima Nota</h2>
        <p>Carica scontrini e fatture, abbina i movimenti di cassa, banca e carte e consegna al commercialista il registro del mese in Excel.</p>
        <div className={styles.actions}>
          <Link className={styles.primary} href="/prima-nota">Scopri Prima Nota</Link>
          <a className={styles.secondary} href={primaNotaAccount}>Accedi all’area aziende</a>
        </div>
      </div>
      <figure className={styles.photo}>
        <img src="/prima-nota/primanota-lavoro.webp" alt="Una professionista registra le spese dell’azienda al computer" width="1200" height="800" loading="lazy" decoding="async" />
      </figure>
    </section>
  );
}
