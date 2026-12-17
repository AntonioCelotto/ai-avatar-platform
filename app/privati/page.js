import Link from "next/link";
import ResponsiveNav from "../responsive-nav";
import "../landing.css";
import "../landing-scroll.css";
import "../settori/sector-pages.css";
import styles from "./privati.module.css";

export const metadata = {
  title: "AvatarOne per privati | Pet e Ricordo Eterno",
  description: "Crea l’avatar del tuo cane o gatto con AvatarOne Pet o custodisci i racconti di una persona cara con Ricordo Eterno.",
  alternates: { canonical: "https://www.avatarone.it/privati" }
};

export default function PrivatiPage() {
  return (
    <div className="landing">
      <ResponsiveNav />
      <main className={styles.main}>
        <header className={styles.intro}>
          <p className="eyebrow">AvatarOne per privati</p>
          <h1>Un avatar per le storie di famiglia</h1>
          <p>Un progetto per dare voce al tuo animale e uno per custodire i racconti di una persona cara.</p>
        </header>

        <div className={styles.projects}>
          <article className={styles.pet}>
            <img src="/avatarone-pet.webp" width="1055" height="570" alt="Gli avatar di tre cani e di un gatto rosso" />
            <div className={styles.copy}>
              <h2>AvatarOne Pet</h2>
              <p>Da una foto del tuo cane o gatto creiamo un avatar che parla. Scegli la voce, raccontaci il suo carattere e condividilo con chi vuoi.</p>
              <Link href="/pet">Crea l’avatar del tuo animale <span aria-hidden="true">→</span></Link>
            </div>
          </article>

          <article className={styles.memorial}>
            <img src="/avatarone-defunto/dialogo.webp" width="900" height="720" alt="Una persona ascolta i racconti di un avatar commemorativo sullo schermo" />
            <div className={styles.copy}>
              <h2>Ricordo Eterno</h2>
              <p>Custodisci le storie di una persona cara in un avatar commemorativo, a partire dalle foto, dalle registrazioni e dai ricordi che la famiglia sceglie di condividere.</p>
              <Link href="/avatarone-defunto">Scopri come custodire un ricordo <span aria-hidden="true">→</span></Link>
            </div>
          </article>
        </div>
      </main>

      <footer className="footer">
        © 2026 NDA · AvatarOne <Link href="/">Home</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Condizioni</Link>
      </footer>
    </div>
  );
}
