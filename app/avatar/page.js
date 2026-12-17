import Image from "next/image";
import Link from "next/link";
import ResponsiveNav from "../responsive-nav";
import PrimaNotaPromotion from "../prima-nota-promotion";
import { sectorCards } from "../settori/sector-data";
import "../landing.css";
import "../landing-scroll.css";
import "../settori/sector-pages.css";
import styles from "./business.module.css";

export const metadata = {
  title: "Avatar AI per aziende e settori | AvatarOne",
  description: "Scopri le soluzioni AvatarOne per aziende e settori, da hotel e ristorazione a immobiliare e Prima Nota.",
  alternates: { canonical: "https://www.avatarone.it/avatar" }
};

export default function AvatarSolutionsPage() {
  return (
    <div className="landing">
      <ResponsiveNav />
      <main>
        <section className={styles.hero} aria-labelledby="titolo-aziende">
          <div className={styles.intro}>
            <p className="eyebrow">AvatarOne per aziende</p>
            <h1 id="titolo-aziende">Una persona digitale per <span>ogni settore</span></h1>
            <p>Un avatar AI che conosce la tua azienda, risponde ai clienti e li accompagna verso il servizio giusto. Sul tuo sito, su tablet o su totem.</p>
            <div className="hero-actions">
              <a className="primary-cta" href="#settori">Scegli il tuo settore</a>
              <Link className="secondary-cta" href="/mia">Prova MIA</Link>
            </div>
          </div>
          <figure className={styles.heroPhoto}>
            <Image
              src="/experience-hardware/totem-shop.webp"
              alt="L’avatar Mia sul totem AvatarOne all’interno di uno showroom"
              width={720}
              height={900}
              priority
              sizes="(max-width: 436px) calc(100vw - 76px), 360px"
            />
            <figcaption>Mia su totem, in showroom</figcaption>
          </figure>
        </section>

        <section className={styles.sectors} id="settori" aria-labelledby="titolo-settori">
          <h2 id="titolo-settori">Soluzioni per settore</h2>
          <div className={styles.grid}>
            {sectorCards.map(([slug, title, description, photo, avatar]) => (
              <Link className={styles.card} href={`/${slug}`} key={slug}>
                <div className={styles.cardPhoto} data-sector={slug}>
                  <Image
                    src={photo}
                    alt=""
                    fill
                    sizes="(max-width: 520px) calc(100vw - 36px), (max-width: 960px) 45vw, 265px"
                  />
                </div>
                <div className={styles.cardCopy}>
                  <h3>{title}</h3>
                  <p>{description}</p>
                  <span>Scopri {avatar} <span aria-hidden="true">→</span></span>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <PrimaNotaPromotion />

        <section className={styles.contact}>
          <div>
            <h2>Hai in mente un altro settore?</h2>
            <p>Raccontaci come vorresti usare il tuo avatar. Prepariamo una demo per la tua azienda.</p>
          </div>
          <Link className="primary-cta" href="/#contatti">Richiedi una demo personalizzata</Link>
        </section>
      </main>
      <footer className="footer">
        © 2026 NDA · AvatarOne <Link href="/">Home</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Condizioni</Link>
      </footer>
    </div>
  );
}
