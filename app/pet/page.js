import Image from "next/image";
import Link from "next/link";
import { PetPackage } from "../pet-offer";
import styles from "./pet.module.css";

const title = "AvatarOne Pet | L’avatar del tuo cane o gatto";
const description = "Da una foto del tuo cane o gatto creiamo un avatar con voce e carattere personalizzati. Parlagli dal tuo telefono e condividi il link con chi vuoi.";
const canonical = "https://www.avatarone.it/pet";
const cover = "/avatarone-pet.webp";

export const metadata = {
  title,
  description,
  alternates: { canonical },
  openGraph: {
    title,
    description,
    url: canonical,
    type: "website",
    images: [{ url: cover, width: 1055, height: 570, alt: "Ugo, Ralf, Stella e un gatto rosso" }]
  },
  twitter: { card: "summary_large_image", title, description, images: [cover] }
};

const steps = [
  ["Mandaci una foto", "Scegli una foto nitida, con il muso ben visibile. Indicaci il nome del tuo cane o gatto."],
  ["Raccontaci il suo carattere", "Scegli la voce e raccontaci come si comporta, cosa gli piace e quali persone o abitudini vuoi ritrovare nelle conversazioni."],
  ["Ricevi il tuo link", "Dopo l’attivazione apri l’avatar dal browser del telefono o del computer e condividi il link con familiari e amici."]
];

const features = [
  ["Ritratto personalizzato", "Partiamo dalla foto del tuo animale per creare il volto del suo avatar."],
  ["Voce a scelta", "Scegli il tono con cui si presenta e racconta le sue giornate."],
  ["Personalità AI su misura", "L’avatar risponde usando le abitudini, le espressioni e i piccoli aneddoti che ci racconti."],
  ["Conversazione e condivisione", "Puoi parlare o scrivere all’avatar dal browser e inviare lo stesso link a chi vuoi."]
];

export default function PetPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.shell + " " + styles.nav}>
          <Link className={styles.brand} href="/">
            <Image src="/icon.svg" width={34} height={34} alt="" unoptimized />
            AvatarOne NDA
          </Link>
          <nav aria-label="Navigazione AvatarOne Pet">
            <a href="#come-funziona">Come funziona</a>
            <a href="#scopri-pet">Esempi</a>
            <a href="#pacchetto-pet">Pacchetto</a>
          </nav>
          <a className={styles.button} href="#pacchetto-pet">Crea il tuo avatar</a>
        </div>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="titolo-pet">
          <div className={styles.shell + " " + styles.heroGrid}>
            <div className={styles.heroCopy}>
              <p className={styles.eyebrow}>AvatarOne Pet</p>
              <h1 id="titolo-pet">Il tuo animale, il suo avatar</h1>
              <p className={styles.lead}>Da una foto del tuo cane o gatto creiamo un avatar che parla. Scegli la voce, raccontaci il suo carattere e condividi il link con chi vuoi.</p>
              <div className={styles.actions}>
                <a className={styles.button} href="#pacchetto-pet">Crea il tuo avatar</a>
                <a className={styles.outline} href="#scopri-pet">Scopri gli esempi</a>
              </div>
            </div>
            <Image className={styles.heroImage} src={cover} alt="Gli avatar di Ugo, Ralf e Stella accanto a un gatto rosso" width={1055} height={570} priority unoptimized />
          </div>
        </section>

        <section className={styles.section} aria-labelledby="come-funziona">
          <div className={styles.shell}>
            <h2 id="come-funziona">Come creiamo il tuo avatar</h2>
            <ol className={styles.steps}>
              {steps.map(([heading, body]) => (
                <li key={heading}><h3>{heading}</h3><p>{body}</p></li>
              ))}
            </ol>
          </div>
        </section>

        <section className={styles.section + " " + styles.band} aria-labelledby="scopri-pet">
          <div className={styles.shell + " " + styles.split}>
            <div>
              <h2 id="scopri-pet">Che carattere ha il tuo avatar?</h2>
              <p className={styles.lead}>Puoi farlo esprimere con un «bau» o un «miao», raccontargli chi fa parte della famiglia e fargli ricordare il suo gioco preferito.</p>
              <div className={styles.actions}>
                <Link className={styles.button} href="/avatar/ugo-new-digital-app">Prova Ugo</Link>
                <Link className={styles.outline} href="/avatar/clio-new-digital-app">Prova Clio</Link>
              </div>
            </div>
            <figure className={styles.example}>
              <figcaption>Esempio di conversazione</figcaption>
              <p><strong>Tu</strong> «Cosa facciamo oggi, Ugo?»</p>
              <p><strong>Ugo</strong> «Bau! Se prendi il guinzaglio, io corro già verso la porta.»</p>
            </figure>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="funzioni-pet">
          <div className={styles.shell}>
            <h2 id="funzioni-pet">Cosa puoi personalizzare</h2>
            <div className={styles.features}>
              {features.map(([heading, body]) => (
                <article key={heading}><h3>{heading}</h3><p>{body}</p></article>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.section + " " + styles.band} aria-labelledby="pacchetto-pet">
          <div className={styles.shell}>
            <h2 id="pacchetto-pet">Il pacchetto Pet</h2>
            <PetPackage />
          </div>
        </section>
      </main>

      <footer className={styles.footer}><div className={styles.shell + " " + styles.nav}>
        <span>AvatarOne.it by NDA</span>
        <Link href="/privati">Soluzioni per privati</Link>
        <Link href="/privacy">Privacy</Link>
      </div></footer>
    </div>
  );
}
