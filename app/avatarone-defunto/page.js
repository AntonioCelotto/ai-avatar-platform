import Link from "next/link";
import Image from "next/image";
import styles from "./page.module.css";

const title = "AvatarOne Defunto | AvatarOne NDA";
const description = "Un avatar commemorativo che racconta i ricordi della persona cara con volto e voce ricostruiti, su smartphone o Mini Box personalizzata.";
const canonical = "https://www.avatarone.it/avatarone-defunto";
const imageBase = "/avatarone-defunto";
const contactUrl = "https://wa.me/393457980259?text=" + encodeURIComponent("Buongiorno, vorrei ricevere informazioni su AvatarOne Defunto.");

export const metadata = {
  title,
  description,
  alternates: { canonical },
  openGraph: {
    title,
    description,
    url: canonical,
    type: "website",
    images: [{ url: imageBase + "/copertina.webp", width: 1672, height: 941, alt: "Esempio illustrativo di ritratto commemorativo con AvatarOne" }]
  },
  twitter: { card: "summary_large_image", title, description, images: [imageBase + "/copertina.webp"] }
};

const highlights = [
  {
    title: "Volto, voce e ricordi",
    text: "AvatarOne NDA ricostruisce il volto e la voce della persona cara a partire da fotografie, video e registrazioni autorizzati. Le risposte si basano sui racconti e sugli episodi raccolti con la famiglia.",
    image: "materiali.webp",
    alt: "Fotografie, lettere e uno smartphone con contenuti di famiglia"
  },
  {
    title: "Un dialogo con familiari e amici",
    text: "Chi accede all’esperienza può fare domande a voce, chiedere di raccontare un episodio o ripercorrere un ricordo di famiglia. L’interfaccia presenta l’avatar come una ricostruzione generata con intelligenza artificiale.",
    image: "dialogo.webp",
    alt: "Una persona ascolta un avatar commemorativo sullo schermo"
  }
];

export default function MemorialAvatarPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.shell + " " + styles.navigation}>
          <Link className={styles.brand} href="/">
            <Image src="/icon.svg" width={36} height={36} alt="" unoptimized />
            AvatarOne NDA
          </Link>
          <nav aria-label="Navigazione AvatarOne Defunto">
            <a href="#funzioni">Funzioni</a>
            <a href="#installazione">Installazione</a>
            <a href="#costi">Costi</a>
          </nav>
          <a className={styles.button} href="#contatti">Chiedi informazioni</a>
        </div>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="titolo">
          <Image src={imageBase + "/copertina.webp"} alt="" fill priority unoptimized sizes="100vw" className={styles.heroImage} />
          <div className={styles.shell + " " + styles.heroContent}>
            <p className={styles.eyebrow}>Ricordo Eterno</p>
            <h1 id="titolo">AvatarOne<br />Defunto</h1>
            <p className={styles.lead}>Un avatar commemorativo per riascoltare una voce familiare e ritrovare le storie di una persona cara, a partire dai ricordi che scegli di condividere.</p>
            <div className={styles.actions}>
              <a className={styles.button} href="#contatti">Parla con noi</a>
              <a className={styles.outline} href="#funzioni">Scopri come funziona</a>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="funzioni">
          <div className={styles.shell}>
            <h2 id="funzioni">Come funziona l’avatar commemorativo</h2>
            <div className={styles.grid}>
              {highlights.map(({ title, text, image, alt }) => (
                <article className={styles.card} key={title}>
                  <Image src={imageBase + "/" + image} alt={alt} width={900} height={720} unoptimized />
                  <div><h3>{title}</h3><p>{text}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.section + " " + styles.band} aria-labelledby="installazione">
          <div className={styles.shell}>
            <h2 id="installazione">Su smartphone o Mini Box</h2>
            <div className={styles.grid + " " + styles.options}>
              <article>
                <h3>Smartphone</h3>
                <p>Configuriamo l’accesso all’avatar sul telefono, così puoi aprirlo e parlare con lui dal tuo dispositivo.</p>
              </article>
              <article>
                <h3>Mini Box personalizzata</h3>
                <p>Configuriamo l’avatar su un dispositivo compatto con schermo dedicato, pensato per uno spazio di famiglia. La Mini Box viene quotata separatamente.</p>
              </article>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="materiali">
          <div className={styles.shell + " " + styles.split}>
            <div>
              <h2 id="materiali">Cosa serve per crearlo</h2>
              <p className={styles.lead}>La famiglia sceglie i file da condividere dal telefono e dagli archivi di famiglia.</p>
            </div>
            <ul className={styles.materials}>
              <li>Foto nitide del volto e, se disponibili, video della persona.</li>
              <li>Registrazioni vocali chiare, anche da messaggi audio o filmati.</li>
              <li>Una breve biografia, con racconti, lettere o episodi da ricordare.</li>
              <li>Autorizzazione all’uso dei materiali e alla ricostruzione del volto e della voce.</li>
            </ul>
          </div>
        </section>

        <section className={styles.section + " " + styles.band} aria-labelledby="ricordo-eterno">
          <div className={styles.shell + " " + styles.split}>
            <div>
              <h2 id="ricordo-eterno">Il progetto Ricordo Eterno</h2>
              <p className={styles.lead}>Con A-Ricordino inquadri la foto commemorativa per aprire i contenuti in realtà aumentata. Nel Libro dei Ricordi raccogli biografia, foto, video, audio e dediche in uno spazio dedicato.</p>
              <div className={styles.actions}><a className={styles.outline} href="https://www.ricordoeterno.com/">Scopri Ricordo Eterno</a></div>
            </div>
            <Image className={styles.relatedImage} src={imageBase + "/a-ricordino.webp"} alt="Un telefono inquadra la fotografia di un ricordino cartaceo" width={900} height={720} unoptimized />
          </div>
        </section>

        <section className={styles.section} id="contatti" aria-labelledby="costi">
          <div className={styles.shell + " " + styles.split}>
            <div>
              <h2 id="costi">Creazione e configurazione</h2>
              <p className={styles.price}>799,00 €</p>
              <p className={styles.lead}>Prezzo proposto per l’attivazione dell’avatar. Durata di accesso ed eventuale canone si definiscono con l’offerta.</p>
            </div>
            <div className={styles.contact}>
              <h3>Parliamo del tuo progetto</h3>
              <p>Possiamo aiutarti a scegliere i materiali e il formato più adatto alla tua famiglia.</p>
              <a className={styles.button} href={contactUrl}>Scrivici su WhatsApp</a>
            </div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.shell + " " + styles.navigation}>
          <span>AvatarOne NDA · Ricordo Eterno</span>
          <Link href="/avatar#settori">Tutte le soluzioni</Link>
          <Link href="/privacy">Privacy</Link>
        </div>
      </footer>
    </div>
  );
}
