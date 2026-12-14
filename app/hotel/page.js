import Image from "next/image";
import Link from "next/link";
import { orderWhatsAppUrl } from "../lib/order-whatsapp";
import styles from "./hotel.module.css";

const title = "AvatarOne Hotel & Resort | Concierge digitale Sofia";
const description = "Sofia accoglie gli ospiti in reception, sullo smartphone e in camera. Scopri il totem Experience integrabile con il gestionale alberghiero per check-in e check-out.";
const canonical = "https://www.avatarone.it/hotel";
const asset = "/hotel-resort";
const contact = orderWhatsAppUrl("Buongiorno, vorrei una demo di AvatarOne Hotel & Resort per la mia struttura.");

export const metadata = {
  title,
  description,
  alternates: { canonical },
  openGraph: {
    title,
    description,
    url: canonical,
    type: "website",
    images: [{ url: asset + "/hero.webp", alt: "Reception di un resort con il concierge digitale Sofia" }]
  },
  twitter: { card: "summary_large_image", title, description, images: [asset + "/hero.webp"] }
};

const channels = [
  ["reception", "Box da banco", "Accoglie gli ospiti in più lingue, spiega i servizi dell’hotel e li indirizza al personale quando serve una conferma.", "Box con Sofia sul banco della reception"],
  ["smartphone", "Link al check-in", "La reception condivide il link via WhatsApp, email o QR. L’ospite apre Sofia nel browser del telefono e può consultarla anche fuori dalla struttura.", "Sofia aperta sullo smartphone di un ospite"],
  ["camera", "Mini Box in camera", "Dalla camera l’ospite può chiedere asciugamani, consultare il menu del room service, conoscere gli orari della spa o organizzare un’uscita.", "Mini Box con Sofia su un tavolino della camera"]
];

const experience = [
  ["Prenotazione e documenti", "L’ospite recupera la prenotazione con codice o QR e verifica i dati estratti dal lettore documenti. Il gestionale riceve i dati confermati."],
  ["Check-in", "Il gestionale conferma l’arrivo. Sofia mostra le indicazioni per la camera, condivide il link ospiti e, se integrato, può avviare il flusso di consegna della chiave."],
  ["Check-out", "Sofia mostra il conto. Con i moduli collegati può avviare il pagamento, chiudere il soggiorno e inviare la ricevuta."],
  ["Taxi e transfer", "Sofia raccoglie orario, destinazione e passeggeri, poi inoltra la richiesta al partner collegato o alla reception."]
];

export default function HotelPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.shell + " " + styles.nav}>
          <Link className={styles.brand} href="/">
            <Image src="/icon.svg" width={34} height={34} alt="" unoptimized />
            AvatarOne NDA
          </Link>
          <nav aria-label="Navigazione Hotel e Resort">
            <a href="#formati">Box e link</a>
            <a href="#experience">Totem Experience</a>
            <a href="#servizi">Servizi</a>
          </nav>
          <a className={styles.button} href="#contatti">Richiedi una demo</a>
        </div>
      </header>

      <main>
        <section className={styles.hero} aria-labelledby="titolo-hotel">
          <Image className={styles.heroImage} src={asset + "/hero.webp"} alt="" fill priority unoptimized sizes="100vw" />
          <div className={styles.shell + " " + styles.heroContent}>
            <p className={styles.eyebrow}>AvatarOne Hotel &amp; Resort</p>
            <h1 id="titolo-hotel">Sofia, il concierge digitale</h1>
            <p>Accoglie gli ospiti al check-in, li segue sul telefono e risponde in camera. Dal room service alle attività sul territorio, ogni struttura sceglie i servizi da attivare.</p>
            <div className={styles.actions}>
              <a className={styles.button} href="#contatti">Richiedi una demo</a>
              <a className={styles.outline} href="#experience">Scopri il totem Experience</a>
            </div>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="formati">
          <div className={styles.shell}>
            <h2 id="formati">Sofia in reception, sul telefono e in camera</h2>
            <div className={styles.channels}>
              {channels.map(([slug, heading, body, alt]) => (
                <article className={styles.card} key={slug}>
                  <Image src={asset + "/" + slug + ".webp"} alt={alt} width={880} height={560} unoptimized />
                  <div><h3>{heading}</h3><p>{body}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className={styles.section + " " + styles.band} aria-labelledby="experience">
          <div className={styles.shell + " " + styles.experience}>
            <div>
              <p className={styles.eyebrow}>AvatarOne Experience</p>
              <h2 id="experience">Sofia a figura intera davanti alla reception</h2>
              <p className={styles.lead}>Il totem touch è una postazione self-service collegabile al gestionale alberghiero (PMS). L’hotel può scegliere quali operazioni attivare.</p>
              <ol className={styles.workflow}>
                {experience.map(([heading, body]) => (
                  <li key={heading}><h3>{heading}</h3><p>{body}</p></li>
                ))}
              </ol>
              <p className={styles.note}>Le operazioni dipendono dai sistemi collegati. Il personale prende in carico i casi da verificare.</p>
            </div>
            <figure className={styles.kiosk}>
              <Image src={asset + "/totem.webp"} alt="Sofia a figura intera sul totem Experience davanti al banco della reception" width={780} height={975} unoptimized />
              <figcaption>Esempio illustrativo di installazione</figcaption>
            </figure>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="servizi">
          <div className={styles.shell + " " + styles.split}>
            <div>
              <h2 id="servizi">I servizi dell’hotel e del territorio</h2>
              <h3>In struttura</h3>
              <p>Orari, Wi-Fi, parcheggio, ristorante, room service, housekeeping, spa, piscina, animazione e mappe del resort.</p>
              <h3>Fuori struttura</h3>
              <p>Taxi, navette, transfer, spiagge, ristoranti, escursioni e attività selezionate dal concierge.</p>
              <p className={styles.note}>Sofia risponde con i contenuti approvati dall’hotel. Può inoltrare richieste ai reparti o ai partner e confermare la disponibilità quando il sistema collegato la comunica.</p>
            </div>
            <Image className={styles.resort} src={asset + "/resort.webp"} alt="Piscina e terrazza di un resort sul Mediterraneo" width={880} height={560} unoptimized />
          </div>
        </section>

        <section className={styles.section + " " + styles.band} aria-labelledby="demo-sofia">
          <div className={styles.shell + " " + styles.split}>
            <div>
              <h2 id="demo-sofia">Guarda Sofia</h2>
              <p className={styles.lead}>«A che ora viene servita la colazione?» è una delle domande da cui possiamo partire per preparare una demo con i servizi della tua struttura.</p>
              <div className={styles.actions}><a className={styles.outline} href="#contatti">Parliamo della tua struttura</a></div>
            </div>
            <video className={styles.video} controls playsInline preload="none" poster="/sofia-hotel-poster.jpg" aria-label="Video dimostrativo di Sofia, concierge digitale">
              <source src="/sofia-hotel-avatar.mp4" type="video/mp4" />
              <a href="/sofia-hotel-avatar.mp4">Apri il video di Sofia</a>
            </video>
          </div>
        </section>

        <section className={styles.section} aria-labelledby="contatti">
          <div className={styles.shell + " " + styles.contact}>
            <h2 id="contatti">Proviamo Sofia nel tuo hotel o resort</h2>
            <p className={styles.lead}>Partiamo dai servizi della struttura, dai punti in cui vuoi installarla e dal gestionale che usi. Prepariamo una demo su un caso concreto, dal primo arrivo alla richiesta di un ospite in camera.</p>
            <div className={styles.actions}><a className={styles.button} href={contact}>Scrivici su WhatsApp</a></div>
          </div>
        </section>
      </main>

      <footer className={styles.footer}><div className={styles.shell + " " + styles.nav}>
        <span>AvatarOne.it by NDA</span>
        <Link href="/avatar#settori">Tutte le soluzioni</Link>
        <Link href="/privacy">Privacy</Link>
      </div></footer>
    </div>
  );
}
