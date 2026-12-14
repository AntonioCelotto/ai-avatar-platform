import Image from "next/image";
import Link from "next/link";
import styles from "./memorial-promotion.module.css";

export default function MemorialPromotion() {
  return (
    <section className={"section " + styles.section} id="ricordo-eterno" aria-labelledby="memorial-promotion-title">
      <article className={styles.offer}>
        <div className={styles.copy}>
          <p className="eyebrow">Ricordo Eterno</p>
          <h2 id="memorial-promotion-title">AvatarOne Defunto</h2>
          <p>Un avatar commemorativo che racconta i ricordi di una persona cara con volto e voce ricostruiti da foto, video e registrazioni autorizzati.</p>
          <p>Disponibile su smartphone o su una Mini Box personalizzata per la famiglia.</p>
          <Link className={styles.cta} href="/avatarone-defunto">Scopri AvatarOne Defunto</Link>
        </div>
        <Image
          className={styles.image}
          src="/avatarone-defunto/dialogo.webp"
          alt="Una persona ascolta un avatar commemorativo sullo schermo"
          width={900}
          height={720}
          unoptimized
        />
      </article>
    </section>
  );
}
