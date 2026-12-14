import Image from "next/image";
import Link from "next/link";
import styles from "./hotel/hotel.module.css";

export default function HotelPromotion() {
  return (
    <section className={"section " + styles.promotionSection} id="hotel-resort" aria-labelledby="hotel-promotion-title">
      <article className={styles.promotion}>
        <div className={styles.promotionCopy}>
          <p className={styles.eyebrow}>Ospitalità</p>
          <h2 id="hotel-promotion-title">AvatarOne Hotel &amp; Resort</h2>
          <p>Sofia accoglie gli ospiti in reception, li accompagna dal telefono con un link al check-in e risponde in camera dalla Mini Box.</p>
          <p>Il totem Experience a figura intera si può collegare al gestionale per check-in, check-out e richieste di servizio.</p>
          <Link className={styles.button} href="/hotel">Scopri AvatarOne Hotel &amp; Resort</Link>
        </div>
        <Image className={styles.promotionImage} src="/hotel-resort/reception.webp" alt="Sofia accoglie gli ospiti sullo schermo del Box da banco" width={880} height={560} unoptimized />
      </article>
    </section>
  );
}
