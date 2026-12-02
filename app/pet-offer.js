import { orderWhatsAppUrl } from "./lib/order-whatsapp";
import "./pet-offer.css";

const price = "199 €";
const monthlyPrice = "19 € al mese";
const inclusions = [
  "Ritratto da una foto",
  "Voce a scelta",
  "Personalità AI su misura",
  "Link da condividere",
];

const orderUrl = orderWhatsAppUrl(
  `Ciao, vorrei ordinare AvatarOne Pet (${price} + ${monthlyPrice}). Come posso inviarti la foto e i dettagli del mio animale?`
);

export function PetPromotion() {
  return (
    <section className="pet-promotion" aria-labelledby="pet-promotion-title">
      <div className="pet-promotion-copy">
        <p className="eyebrow">AvatarOne Pet</p>
        <h2 id="pet-promotion-title">Il tuo animale, il suo avatar.</h2>
        <p>Da una foto, un avatar che parla. Scegli la voce e raccontaci il suo carattere, poi condividilo con chi vuoi.</p>
        <a className="pet-offer-cta" href="#avatarone-pet">Scopri il pacchetto Pet</a>
      </div>
      <img
        src="/avatarone-pet.webp"
        alt="Gli avatar di Ugo, Ralf e Stella accanto a un gatto rosso"
        width="1055"
        height="570"
        loading="lazy"
        decoding="async"
      />
    </section>
  );
}

export function PetPackage() {
  return (
    <article className="pet-package" id="avatarone-pet" aria-labelledby="pet-package-title">
      <div>
        <h3 id="pet-package-title">AvatarOne Pet</h3>
        <p className="pet-package-price"><strong>{price}</strong> + {monthlyPrice}</p>
        <a className="pet-offer-cta" href={orderUrl}>Ordina via WhatsApp</a>
      </div>
      <ul>
        {inclusions.map((item) => <li key={item}>{item}</li>)}
      </ul>
    </article>
  );
}
